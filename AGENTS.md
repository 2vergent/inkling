# Guide for AI agents

Inkling shows a small language model (Gemma 3 270M) answering a question, with the concepts active inside
it drawn as a 3D network. Python runs the model and streams JSON lines; a React and Three.js page plays
them. [docs/architecture.md](docs/architecture.md) explains the flow and where each file fits.

## Commands

Run from the repository root.

| Task | Command |
|---|---|
| Install Python and packages | `uv sync` |
| Install the page's packages | `npm --prefix web ci` |
| Download the page's data | `npm --prefix web run fetch-data` |
| Python lint and format check | `uv run ruff check . && uv run ruff format --check .` |
| Python tests (no model needed) | `uv run pytest` |
| Python tests with the real model | `uv run pytest -m live` (about two minutes, needs `models/`) |
| Page: Biome, types and tests | `npm --prefix web run check` |
| Page build | `npm --prefix web run build` |
| Fix formatting | `uv run ruff format .` and `npm --prefix web run fix` |
| Run the model service | `uv run uvicorn inkling.server:app --port 8000` |
| Run the page | `npm --prefix web run dev` (port 5173, proxies `/api` to 8000) |

Before saying a change is done, run the checks for the side you touched and report what ran.

## Rules

- **Pure logic, thin edges.** Decisions live in pure functions (`inkling/links.py`, `inkling/concepts.py`,
  `web/src/*.ts`); the model, disk and network stay at the edges. Test through public functions.
- **Bug fixes start with a failing test.** Never weaken, skip or delete a test to get to green.
- **Plain words for visitors.** Interface text is for curious beginners (ADR-1). If what the picture
  shows changes, update `web/src/Reality.tsx` to match.
- **Recordings are never edited by hand.** They are the model's real output (ADR-30). After changing a
  frame's fields, re-record with `scripts.record_answers` and say so; a maintainer publishes new data.
- **Decisions go in `docs/adr/`.** A new model, layer, dependency or interface idea needs a new ADR file
  and a row in `docs/adr/README.md`. Never rewrite an accepted ADR: supersede it with a new one.
- **No new dependency without a stated reason.**
- **Errors say what failed, for which id, and what was expected.** Never swallow an error.

## Things that trip agents up

- `web/src/recordings.test.ts` reads `web/public/recordings/`. Run `npm --prefix web run fetch-data` first.
- The live tests need model files in `models/` or `INKLING_MODELS_DIR`. Skip them if neither exists, and
  say they were not run.
- Layer and index together identify a concept. No layer number is studied in both models (ADR-30).
- TypeScript has `noUncheckedIndexedAccess`, so `!` after an index you know exists is the accepted style.
- Biome reports some warnings found when it was adopted. Fix one only when it is part of your task.
- Data files (`web/public/catalogue-*.json`, `web/public/recordings/`, `data/examples.sqlite`, `models/`)
  are not committed.

## Where to look

- [docs/architecture.md](docs/architecture.md): how one answer flows, file by file
- [docs/data-pipeline.md](docs/data-pipeline.md): sources, rebuilding and recording
- [docs/adr/README.md](docs/adr/README.md): every decision and its reason
- [docs/status.md](docs/status.md): open questions and known weak spots
- [web/AGENTS.md](web/AGENTS.md): rules for the page
