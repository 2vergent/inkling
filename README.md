# Inkling

Watch a small language model think. Ask a question and a real model, Gemma 3 270M, answers it word by
word, while the concepts active inside it light up in a 3D network, with measured links between them.

It is made for curious beginners: plain words, no maths needed, and honest about what is real and what is
simplified.

> **Status:** a working proof of concept. Not hosted yet. See [docs/status.md](docs/status.md).

## Run the page

You need [Node.js](https://nodejs.org) 22.12 or newer. This plays the recorded example answers and needs
no Python or model files.

```sh
npm --prefix web ci
npm --prefix web run fetch-data
npm --prefix web run dev
```

Then open http://localhost:5173.

## Run the model too

Typed questions, boosting a concept and a concept's examples need the model service. You also need
[uv](https://docs.astral.sh/uv/getting-started/installation/), which installs the right Python for you.

1. Install Python and the packages: `uv sync`
2. Put the model files in `models/`, as [docs/data-pipeline.md](docs/data-pipeline.md) describes.
3. Start the service, and wait for "Application startup complete":
   ```sh
   uv run uvicorn inkling.server:app --port 8000
   ```
4. In a second terminal, start the page: `npm --prefix web run dev`

The model runs on the CPU; no graphics card is needed.

## Check your changes

```sh
uv run ruff check . && uv run ruff format --check . && uv run pytest
npm --prefix web run check
npm --prefix web run build
```

`uv run pytest -m live` also runs the tests that load the real model (about two minutes).

## Repository layout

| Path | What it holds |
|---|---|
| `inkling/` | Python package: runs the model, measures concepts and links, serves the HTTP API |
| `web/` | The page: React and Three.js, built with Vite |
| `scripts/` | Builds the data files, records answers, and probes for judging prompts |
| `tests/` | Python tests; the page's tests sit next to its code as `*.test.ts` |
| `data/` | Small hand-checked data files and the source download lists |
| `docs/` | [How it works](docs/architecture.md), [data](docs/data-pipeline.md), [decisions](docs/adr/README.md) |

## Contributing

Contributions are welcome, from people and from AI agents. Start with [CONTRIBUTING.md](CONTRIBUTING.md).
Agents should read [AGENTS.md](AGENTS.md).

## Credits and licences

The code is under the [MIT licence](LICENSE). It builds on:

- [Gemma 3](https://ai.google.dev/gemma) by Google, under the [Gemma Terms of Use](https://ai.google.dev/gemma/terms)
- [Gemma Scope 2](https://huggingface.co/google/gemma-scope-2) by Google DeepMind, under CC BY 4.0
- Concept labels and examples from [Neuronpedia](https://www.neuronpedia.org)

The model weights are not part of this repository.
