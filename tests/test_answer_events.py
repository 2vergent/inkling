"""The JSON lines an answer is streamed and recorded as."""

import json

from inkling.answer_events import answer_events
from tests.fake_thinker import FakeThinker


def test_every_event_is_one_json_object_on_its_own_line():
    lines = list(answer_events(FakeThinker(answer=["Yes", "."]), "Is it?", max_tokens=5))

    assert all(line.endswith("\n") and line.count("\n") == 1 for line in lines)
    events = [json.loads(line) for line in lines]
    assert events[0]["type"] == "prompt"
    assert events[-1]["type"] == "done"
    assert events[-1]["seconds"] >= 0


def test_leaving_mid_answer_stops_the_model():
    thinker = FakeThinker(answer=["one", "two", "three"])
    events = answer_events(thinker, "Count", max_tokens=5)
    next(events)
    next(events)
    assert not thinker.closed

    events.close()

    assert thinker.closed
