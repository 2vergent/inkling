# Contributing to Inkling

Thanks for helping. This page covers setup, the checks a pull request must pass, and the few rules that
keep the project coherent.

## Set up

- **Page only:** Node.js 22.12 or newer, then `npm --prefix web ci` and `npm --prefix web run fetch-data`.
- **Model service too:** also [uv](https://docs.astral.sh/uv/getting-started/installation/), then
  `uv sync`, and the model files described in [docs/data-pipeline.md](docs/data-pipeline.md).

The [README](README.md) says how to run each.

## Before you open a pull request

```sh
uv run ruff check . && uv run ruff format --check . && uv run pytest
npm --prefix web run check
npm --prefix web run build
```

`npm --prefix web run fix` and `uv run ruff format .` fix formatting. CI runs the same checks. If you
changed how the model is run, also run `uv run pytest -m live`, which needs the model files.

## How we work

- **Small pull requests.** One change each, with a description of what a visitor will notice.
- **Tests first for bugs.** A bug fix starts with a test that fails without it. Test behaviour through
  public functions, and keep logic in pure functions so it can be tested without the model or a browser.
- **Plain words in the interface.** Visitors are curious beginners: no jargon without an explanation, and
  say plainly what is real and what is simplified (ADR-1, ADR-3). If you change what the picture shows,
  update `web/src/Reality.tsx`.
- **Decisions are written down.** A change to how the project works, such as a new model, layer,
  dependency or interface idea, gets a new file in [docs/adr](docs/adr/README.md). Open an issue first if
  you are unsure.
- **New dependencies need a reason** in the pull request description.
- **Data files are not committed.** Catalogues and recordings are published as a GitHub Release; see
  [docs/data-pipeline.md](docs/data-pipeline.md).

## Using AI tools

AI-assisted contributions are welcome. [AGENTS.md](AGENTS.md) gives agents the commands and rules. You
are responsible for what you submit: read the diff, run the checks, and say in the pull request which
parts an AI tool wrote.

## Reporting problems

Open an issue with what you did, what you expected and what happened. For security problems, see
[SECURITY.md](SECURITY.md).
