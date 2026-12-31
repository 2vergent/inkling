"""One answer as the JSON lines the page plays, whether streamed live or recorded to a file."""

import json
import time
from collections.abc import Iterator
from contextlib import closing
from dataclasses import asdict
from typing import Protocol

from inkling.concepts import ConceptInfo
from inkling.generate import Frame, PromptPiece, Steering


class Thinker(Protocol):
    """What answers a question: `Brain` with the real model, or a stand-in in tests."""

    catalogue: dict[int, dict[int, ConceptInfo]]

    def prompt_pieces(self, prompt: str) -> list[PromptPiece]: ...

    def think(self, prompt: str, max_tokens: int, steering: Steering | None = None) -> Iterator[Frame]: ...


def answer_events(
    thinker: Thinker, prompt: str, max_tokens: int, steering: Steering | None = None
) -> Iterator[str]:
    """The whole prompt, then a line per word piece read or written, then how it ended."""
    started = time.perf_counter()
    yield _line("prompt", pieces=[asdict(piece) for piece in thinker.prompt_pieces(prompt)])
    answered = 0
    # Closing also removes the hooks when a visitor leaves mid-answer.
    with closing(thinker.think(prompt, max_tokens, steering)) as frames:
        for frame in frames:
            answered += frame.phase == "answering"
            yield _line("frame", **asdict(frame))
    # Lets the page tell a finished answer from a dropped connection.
    yield _line("done", seconds=round(time.perf_counter() - started, 2), cut_off=answered == max_tokens)


def _line(event: str, **fields) -> str:
    return json.dumps({"type": event, **fields}) + "\n"
