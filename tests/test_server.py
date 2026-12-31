"""The HTTP API, with a scripted stand-in for the model."""

import json
import sqlite3

import pytest
from fastapi.testclient import TestClient

from inkling.generate import Steering
from inkling.server import create_app
from tests.fake_thinker import FakeThinker


def client_for(thinker: FakeThinker, tmp_path, max_answer_tokens: int = 10) -> TestClient:
    return TestClient(create_app(lambda: thinker, tmp_path / "examples.sqlite", max_answer_tokens))


def events_of(response) -> list[dict]:
    assert response.status_code == 200, response.text
    assert response.headers["content-type"] == "application/x-ndjson"
    return [json.loads(line) for line in response.text.splitlines()]


def test_an_answer_streams_the_prompt_then_each_piece_then_how_it_ended(tmp_path):
    with client_for(FakeThinker(answer=["Paris", "."]), tmp_path) as client:
        events = events_of(client.post("/api/think", json={"prompt": "Capital of France?"}))

    assert [event["type"] for event in events] == ["prompt"] + ["frame"] * 5 + ["done"]
    assert [piece["text"] for piece in events[0]["pieces"]] == ["<bos>", "Capital", "of", "France?"]
    assert [(event["phase"], event["text"]) for event in events[1:-1]] == [
        ("reading", "Capital"),
        ("reading", "of"),
        ("reading", "France?"),
        ("answering", "Paris"),
        ("answering", "."),
    ]
    assert events[-1]["cut_off"] is False


def test_an_answer_that_reaches_the_limit_says_it_was_cut_off(tmp_path):
    with client_for(FakeThinker(answer=["on", "and", "on", "and"]), tmp_path, max_answer_tokens=3) as client:
        events = events_of(client.post("/api/think", json={"prompt": "Go"}))

    assert sum(event.get("phase") == "answering" for event in events) == 3
    assert events[-1]["cut_off"] is True


def test_a_boost_reaches_the_model_and_skips_rereading_the_question(tmp_path):
    thinker = FakeThinker(answer=["Bonjour"])
    boost = {"layer": 5, "index": 7, "level": 1.5}
    with client_for(thinker, tmp_path) as client:
        events = events_of(client.post("/api/think", json={"prompt": "Hi there", "steering": boost}))

    assert thinker.steering_received == [Steering(layer=5, index=7, level=1.5)]
    assert [event["phase"] for event in events if event["type"] == "frame"] == ["answering"]


def test_boosting_a_concept_outside_the_catalogue_is_refused_by_name(tmp_path):
    thinker = FakeThinker(answer=["x"])
    with client_for(thinker, tmp_path) as client:
        response = client.post(
            "/api/think", json={"prompt": "Hi", "steering": {"layer": 5, "index": 999, "level": 1}}
        )

    assert response.status_code == 404
    assert "#999 in layer 5" in response.json()["detail"]
    assert thinker.steering_received == []


@pytest.mark.parametrize(
    "body",
    [
        {"prompt": ""},
        {"prompt": "x" * 301},
        {"prompt": "Hi", "steering": {"layer": 5, "index": 7, "level": 3.5}},
        {"prompt": "Hi", "steering": {"layer": 5, "index": 7, "level": -1}},
    ],
    ids=["empty question", "question too long", "boost too strong", "negative boost"],
)
def test_questions_and_boosts_outside_the_limits_are_refused(tmp_path, body):
    thinker = FakeThinker(answer=["x"])
    with client_for(thinker, tmp_path) as client:
        assert client.post("/api/think", json=body).status_code == 422
    assert thinker.steering_received == []


def store_examples(path, layer: int, index: int, snippets: list[dict], promotes: list[str]) -> None:
    with sqlite3.connect(path) as database:
        database.execute(
            "CREATE TABLE examples (layer INT, idx INT, snippets TEXT, grounding REAL, promotes TEXT)"
        )
        database.execute(
            "INSERT INTO examples VALUES (?, ?, ?, 0, ?)",
            (layer, index, json.dumps(snippets), json.dumps(promotes)),
        )
    database.close()


def test_a_concepts_examples_drop_chat_markers_and_list_the_words_it_promotes(tmp_path):
    passage = {"before": "<start_of_turn>user\nbook a guided", "peak": " tour", "after": " and the boat"}
    store_examples(tmp_path / "examples.sqlite", 9, 42, [passage], [" tour", "Tour", "ツアー"])

    with client_for(FakeThinker(answer=[]), tmp_path) as client:
        details = client.get("/api/concepts/9/42").json()

    assert details["examples"] == [{"before": " book a guided", "peak": " tour", "after": " and the boat"}]
    assert details["promotes"] == [" tour", "Tour", "ツアー"]


def test_a_concept_without_stored_examples_is_a_404_naming_it(tmp_path):
    store_examples(tmp_path / "examples.sqlite", 9, 42, [], [])

    with client_for(FakeThinker(answer=[]), tmp_path) as client:
        response = client.get("/api/concepts/9/43")

    assert response.status_code == 404
    assert "#43 in layer 9" in response.json()["detail"]
