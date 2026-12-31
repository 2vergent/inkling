"""End-to-end checks through the HTTP API with the real model."""

import json

import pytest
import torch
from fastapi.testclient import TestClient

from inkling import server
from inkling.concepts import ActiveConcept
from inkling.generate import encode_prompt
from inkling.layer_taps import LayerTaps
from inkling.server import app

# Needs the model files; run with `uv run pytest -m live`.
pytestmark = pytest.mark.live

FRANCE_AND_PARIS = {"layer": 9, "index": 14929}


@pytest.fixture(scope="module")
def client():
    # Long enough to see an answer change, without waiting for whole essays.
    with pytest.MonkeyPatch.context() as patch, TestClient(app) as client:
        patch.setattr(server, "MAX_ANSWER_TOKENS", 40)
        yield client


def ask(client, prompt, steering=None):
    return [event for event in stream(client, prompt, steering) if event["type"] == "frame"]


def stream(client, prompt, steering=None):
    response = client.post("/api/think", json={"prompt": prompt, "steering": steering})
    assert response.status_code == 200
    events = [json.loads(line) for line in response.text.splitlines()]
    assert events[-1]["type"] == "done"
    return events


def text(frames, phase):
    return "".join(frame["text"] for frame in frames if frame["phase"] == phase)


@pytest.fixture(scope="module")
def france(client):
    return ask(client, "What is the capital of France?")


def test_question_is_read_word_by_word_before_the_answer(france):
    assert text(france, "reading") == "What is the capital of France?"
    assert "Paris" in text(france, "answering")
    phases = [frame["phase"] for frame in france]
    assert phases == sorted(phases, reverse=True)


def test_each_word_shows_up_to_eight_concepts_with_links_that_run_forward(france):
    for frame in france:
        shown = {(c["layer"], c["index"]) for c in frame["concepts"]}
        assert len(shown) <= 8
        for link in frame["links"]:
            assert tuple(link["source"]) in shown
            if link["target"] is None:
                assert frame["phase"] == "answering"
            else:
                assert tuple(link["target"]) in shown
                assert link["source"][0] < link["target"][0]


def test_nearly_every_other_active_concept_is_linked(france):
    for frame in france:
        others = {(c["layer"], c["index"]) for c in frame["also_active"]}
        ends = {tuple(end) for k in frame["side_links"] for end in (k["source"], k["target"]) if end}
        assert len(frame["side_links"]) <= len(others)
        assert len(others & ends) >= 0.8 * len(others)


def test_every_measured_link_is_sent_once_and_the_dots_explain_only_part(france):
    for frame in france:
        active = [(c["layer"], c["index"]) for c in frame["concepts"] + frame["also_active"]]
        drawn = [
            (tuple(k["source"]), k["target"] and tuple(k["target"]))
            for k in frame["links"] + frame["side_links"]
        ]
        others = [(active[s], None if t is None else active[t]) for s, t, _ in frame["other_links"]]
        assert len(set(drawn + others)) == len(set(drawn)) + len(others)
        assert all(target is None or source[0] < target[0] for source, target in others)
        assert 0 <= frame["coverage"]["shown"] < frame["coverage"]["extracted"] <= 1


def test_reading_france_wakes_a_france_concept(france):
    reading = next(frame for frame in france if frame["text"].strip() == "France")
    assert any("France" in concept["label"] for concept in reading["concepts"])


@torch.inference_mode()
def test_a_link_matches_rerunning_the_whole_question_without_the_concept(client, france):
    """Links are measured on a cached copy; a full rerun is the slow, obvious way to get them."""
    brain = client.app.state.brain
    first = next(frame for frame in france if frame["phase"] == "answering")
    link = max((k for k in first["links"] if k["target"]), key=lambda k: abs(k["effect"]))
    ids = encode_prompt(brain.tokenizer, "What is the capital of France?")
    layer, index = link["target"]
    strengths = []
    for switched_off in ([], [link["source"]]):
        with LayerTaps(brain.model, brain.dictionaries, None) as taps:
            taps.switched_off = [
                c for c in map(as_concept, first["concepts"]) if [c.layer, c.index] in switched_off
            ]
            brain.model(ids)
            strengths.append(brain.dictionaries[layer].encode(taps.recorded[layer][0])[index].item())
    assert 1 - strengths[1] / strengths[0] == pytest.approx(link["effect"], abs=0.02)


def as_concept(fields) -> ActiveConcept:
    return ActiveConcept(**fields)


def test_boosting_a_concept_changes_the_answer_and_then_wears_off(client):
    prompt = "What should I do this weekend?"
    normal = text(ask(client, prompt), "answering")
    boosted = ask(client, prompt, {**FRANCE_AND_PARIS, "level": 2})
    assert "Bonjour" in text(boosted, "answering")
    assert text(boosted, "reading") == ""
    assert text(ask(client, prompt), "answering") == normal


def test_the_end_says_whether_the_model_stopped_or_hit_the_limit(client, monkeypatch):
    assert stream(client, "What is 7 plus 5?")[-1]["cut_off"] is False
    monkeypatch.setattr(server, "MAX_ANSWER_TOKENS", 3)
    events = stream(client, "What is 7 plus 5?")
    assert events[-1]["cut_off"] is True
    assert sum(event.get("phase") == "answering" for event in events) == 3


def answer_word(frames, word):
    return next(f for f in frames if f["phase"] == "answering" and f["text"].strip() == word)


def effects_of(frame):
    return {leaning["text"]: leaning["effect"] for leaning in frame["leaned_on"]}


def test_answer_words_name_the_question_words_they_depended_on(client, monkeypatch):
    monkeypatch.setattr(server, "MAX_ANSWER_TOKENS", 8)
    story = effects_of(answer_word(ask(client, "Write a short story about a dog who finds a key."), "Barn"))
    assert max(story, key=story.get) == "dog"
    sky = effects_of(answer_word(ask(client, "Why is the sky blue?"), "because"))
    assert max(sky, key=sky.get) == "Why"


def test_each_piece_carries_the_number_the_model_really_used(client, france):
    tokenizer = client.app.state.brain.tokenizer
    for phase, expected in [
        ("reading", "What is the capital of France?"),
        ("answering", text(france, "answering")),
    ]:
        numbers = [frame["piece_id"] for frame in france if frame["phase"] == phase]
        assert numbers == tokenizer.encode(expected, add_special_tokens=False)


def test_the_model_sees_the_markers_the_question_and_its_own_words(client, france):
    question = "What is the capital of France?"
    brain = client.app.state.brain
    prompt = stream(client, question)[0]["pieces"]
    assert [piece["id"] for piece in prompt] == encode_prompt(brain.tokenizer, question)[0].tolist()
    assert "".join(piece["text"] for piece in prompt if piece["role"] == "question") == question
    markers = "".join(piece["text"] for piece in prompt if piece["role"] == "marker")
    assert markers == "<bos><start_of_turn>user\n<end_of_turn>\n<start_of_turn>model\n"

    reading = [frame for frame in france if frame["phase"] == "reading"]
    assert [prompt[frame["seen"] - 1]["id"] for frame in reading] == [frame["piece_id"] for frame in reading]
    answering = [frame["seen"] for frame in france if frame["phase"] == "answering"]
    assert answering == list(range(len(prompt), len(prompt) + len(answering)))


def test_question_pieces_say_which_word_they_belong_to(france):
    reading = [(f["text"].strip(), f["question_word"]) for f in france if f["phase"] == "reading"]
    assert reading == [
        ("What", 0),
        ("is", 1),
        ("the", 2),
        ("capital", 3),
        ("of", 4),
        ("France", 5),
        ("?", None),
    ]


@torch.inference_mode()
def test_looking_back_leaves_the_answer_alone_and_matches_a_full_rerun(client, france):
    """The runs advance on a cache; one uncached pass over the whole text is the obvious way."""
    brain = client.app.state.brain
    ids = encode_prompt(brain.tokenizer, "What is the capital of France?")
    full = brain.model.generate(ids, max_new_tokens=40, do_sample=False)
    written = brain.tokenizer.decode(full[0, ids.shape[1] :], skip_special_tokens=True)
    assert text(france, "answering") == written

    answering = [frame for frame in france if frame["phase"] == "answering"]
    step = next(i for i, frame in enumerate(answering) if "capital" in effects_of(frame))
    upto = full[:, : ids.shape[1] + step]
    chosen = full[0, ids.shape[1] + step]
    visible = torch.ones_like(upto)
    visible[0, ids[0].tolist().index(brain.tokenizer.encode(" capital", add_special_tokens=False)[0])] = 0
    positions = torch.arange(upto.shape[1])[None]
    seen = brain.model(upto).logits[0, -1].softmax(-1)[chosen]
    hidden = (
        brain.model(upto, attention_mask=visible, position_ids=positions).logits[0, -1].softmax(-1)[chosen]
    )
    assert float(1 - hidden / seen) == pytest.approx(effects_of(answering[step])["capital"], abs=0.02)


def test_a_boosted_answer_and_a_question_without_words_can_look_back_too(client, monkeypatch):
    monkeypatch.setattr(server, "MAX_ANSWER_TOKENS", 5)
    boosted = ask(client, "What should I do this weekend?", {**FRANCE_AND_PARIS, "level": 2})
    assert any(frame["leaned_on"] for frame in boosted)
    wordless = ask(client, "?!")
    assert [frame["leaned_on"] for frame in wordless] == [[]] * len(wordless)


def test_bad_requests_are_refused(client):
    unknown = {"prompt": "Hi", "steering": {"layer": 5, "index": 999999, "level": 1}}
    assert client.post("/api/think", json=unknown).status_code == 404
    assert client.post("/api/think", json={"prompt": ""}).status_code == 422
    assert client.post("/api/think", json={"prompt": "x" * 301}).status_code == 422
