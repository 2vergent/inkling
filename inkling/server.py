"""HTTP edge: streams the whole prompt, then a JSON line per word piece read or written.

Run: uv run uvicorn inkling.server:app --port 8000
"""

import asyncio
import json
import sqlite3
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager, closing
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from inkling.answer_events import Thinker, answer_events
from inkling.assets import EXAMPLES_PATH, load_catalogue, load_dictionaries, load_language_model
from inkling.generate import MAX_ANSWER_TOKENS, Brain, Steering
from inkling.passages import without_markers
from inkling.promoted_words import related_words


class SteeringRequest(BaseModel):
    layer: int
    index: int
    level: float = Field(ge=0, le=3)


class ThinkRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=300)
    steering: SteeringRequest | None = None


def create_app(
    load_thinker: Callable[[], Thinker], examples_path: Path, max_answer_tokens: int = MAX_ANSWER_TOKENS
) -> FastAPI:
    """The API around whatever answers questions: the real model, or a stand-in in tests."""

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        app.state.thinker = await run_in_threadpool(load_thinker)
        yield

    app = FastAPI(lifespan=lifespan)
    # Hooks live on the shared model, so only one answer may be generated at a time.
    one_at_a_time = asyncio.Lock()

    @app.post("/api/think")
    async def think(body: ThinkRequest, request: Request) -> StreamingResponse:
        thinker: Thinker = request.app.state.thinker
        steering = Steering(**body.steering.model_dump()) if body.steering else None
        if steering and steering.index not in thinker.catalogue.get(steering.layer, {}):
            raise HTTPException(
                404,
                f"No concept #{steering.index} in layer {steering.layer}; expected one from the catalogue",
            )
        lines = stream_answer(thinker, body.prompt, steering)
        return StreamingResponse(lines, media_type="application/x-ndjson")

    @app.get("/api/concepts/{layer}/{index}")
    def concept_details(layer: int, index: int) -> dict:
        """The passages that wake a concept, and the words it makes more likely if those are telling."""
        with closing(sqlite3.connect(f"file:{examples_path.as_posix()}?mode=ro", uri=True)) as database:
            row = database.execute(
                "SELECT snippets, promotes FROM examples WHERE layer = ? AND idx = ?", (layer, index)
            ).fetchone()
        if row is None:
            raise HTTPException(404, f"No examples stored for concept #{index} in layer {layer}")
        examples = json.loads(row[0])
        return {
            "examples": [without_markers(example) for example in examples],
            "promotes": related_words(json.loads(row[1]), examples),
        }

    async def stream_answer(thinker: Thinker, prompt: str, steering: Steering | None) -> AsyncIterator[str]:
        async with one_at_a_time:
            events = answer_events(thinker, prompt, max_answer_tokens, steering)
            try:
                while (line := await run_in_threadpool(next, events, None)) is not None:
                    yield line
            finally:
                # Also runs when the visitor leaves mid-answer.
                events.close()

    return app


def load_brain() -> Brain:
    return Brain(*load_language_model(), load_dictionaries(), load_catalogue())


app = create_app(load_brain, EXAMPLES_PATH)
