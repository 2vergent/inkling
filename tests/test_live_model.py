"""End-to-end checks through the HTTP API with the real model."""

import json

import pytest
import torch
from fastapi.testclient import TestClient

from brain.concepts import ActiveConcept
from brain.generate import encode_prompt
from brain.layer_taps import LayerTaps
from brain import server
from brain.server import app

FRANCE_AND_PARIS = {"layer": 9, "index": 14929}


@pytest.fixture(scope="module")
def client():
    # Long enough to see an answer change, without waiting for whole essays.
    with pytest.MonkeyPatch.context() as patch, TestClient(app) as client:
        patch.setattr(server, "MAX_ANSWER_TOKENS", 40)
        yield client


def ask(client, prompt, steering=None):
    return stream(client, prompt, steering)[:-1]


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


def test_bad_requests_are_refused(client):
    unknown = {"prompt": "Hi", "steering": {"layer": 5, "index": 999999, "level": 1}}
    assert client.post("/api/think", json=unknown).status_code == 404
    assert client.post("/api/think", json={"prompt": ""}).status_code == 422
    assert client.post("/api/think", json={"prompt": "x" * 301}).status_code == 422
