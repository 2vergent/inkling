"""HTTP edge: streams the whole prompt, then a JSON line per word piece read or written.

Run: python -m uvicorn brain.server:app --port 8000
"""

import asyncio
import json
import sqlite3
import time
from contextlib import asynccontextmanager, closing
from dataclasses import asdict

from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from brain.assets import EXAMPLES_PATH, load_catalogue, load_dictionaries, load_language_model
from brain.generate import Brain, Steering
from brain.passages import without_markers
from brain.promoted_words import related_words

# Room for the model to finish a short story or explanation by itself.
MAX_ANSWER_TOKENS = 160


class SteeringRequest(BaseModel):
    layer: int
    index: int
    level: float = Field(ge=0, le=3)


class ThinkRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=300)
    steering: SteeringRequest | None = None


@asynccontextmanager
async def load_brain(app: FastAPI):
    app.state.brain = await run_in_threadpool(
        lambda: Brain(*load_language_model(), load_dictionaries(), load_catalogue())
    )
    yield


app = FastAPI(lifespan=load_brain)
# Hooks live on the shared model, so only one answer may be generated at a time.
one_at_a_time = asyncio.Lock()


@app.post("/api/think")
async def think(body: ThinkRequest, request: Request) -> StreamingResponse:
    brain: Brain = request.app.state.brain
    steering = Steering(**body.steering.model_dump()) if body.steering else None
    if steering and steering.index not in brain.catalogue.get(steering.layer, {}):
        raise HTTPException(
            404, f"No concept #{steering.index} in layer {steering.layer}; expected one from the catalogue"
        )
    return StreamingResponse(
        stream_frames(brain, body.prompt, steering), media_type="application/x-ndjson"
    )


@app.get("/api/concepts/{layer}/{index}")
def concept_details(layer: int, index: int) -> dict:
    """The passages that wake a concept, and the words it makes more likely if those are telling."""
    with closing(sqlite3.connect(f"file:{EXAMPLES_PATH.as_posix()}?mode=ro", uri=True)) as database:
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


async def stream_frames(brain: Brain, prompt: str, steering: Steering | None):
    async with one_at_a_time:
        started = time.perf_counter()
        frames = brain.think(prompt, MAX_ANSWER_TOKENS, steering)
        answered = 0
        prompt_pieces = [asdict(piece) for piece in brain.prompt_pieces(prompt)]
        yield json.dumps({"type": "prompt", "pieces": prompt_pieces}) + "\n"
        try:
            while (frame := await run_in_threadpool(next, frames, None)) is not None:
                answered += frame.phase == "answering"
                yield json.dumps({"type": "frame", **asdict(frame)}) + "\n"
        finally:
            # Also runs when the visitor leaves mid-answer, which removes the hooks.
            frames.close()
        # Lets the page tell a finished answer from a dropped connection.
        done = {
            "type": "done",
            "seconds": round(time.perf_counter() - started, 2),
            "cut_off": answered == MAX_ANSWER_TOKENS,
        }
        yield json.dumps(done) + "\n"
