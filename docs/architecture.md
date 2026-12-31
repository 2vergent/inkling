# How Inkling works

A visitor asks a question. A real small language model (Gemma 3 270M) answers it word piece by word
piece, and the page shows which concepts were active inside the model and how they affected each other.
The concepts come from Gemma Scope 2's sparse autoencoders (ADR-5), and their labels come from Neuronpedia.

## One answer, end to end

1. **The page asks.** `web/src/think.ts` posts the question to `POST /api/think`. For one of the seven
   example questions it fetches a recording from `web/public/recordings/` instead (ADR-21, ADR-30).
2. **The model answers.** `inkling/generate.py` (`Brain.think`) runs the model one word piece at a time,
   always taking the most likely piece (ADR-7). `inkling/layer_taps.py` reads the hidden state at four
   layers, and `inkling/concepts.py` turns it into active concepts.
3. **Links are measured.** For each piece, `generate.py` switches the main concepts off one at a time and
   measures what changes downstream (ADR-8). `inkling/links.py` decides which concepts and links to show.
   `inkling/look_back.py` hides each question word in a parallel run to see which ones mattered (ADR-20).
4. **The server streams.** `inkling/answer_events.py` turns each step into one JSON line, and
   `inkling/server.py` streams them. Recordings are the same stream saved to a file, so the page plays
   both the same way. One answer runs at a time (ADR-9).
5. **The page plays it.** `useRuns.ts` collects the lines, `usePlayback.ts` and `timeline.ts` pace them at
   three seconds per word (ADR-10), and `web/src/scene/` draws the network with Three.js.
6. **A dot opens.** Clicking a concept calls `GET /api/concepts/{layer}/{index}`, which reads example
   passages from `data/examples.sqlite`.

The page without the API still plays recordings, but concept examples and typed questions need the
server.

## Where things are

| Path | What it does |
|---|---|
| `inkling/server.py` | HTTP edge: `POST /api/think` (one JSON line per word piece), `GET /api/concepts/{layer}/{index}`. `create_app` takes the model as an argument, so tests pass a fake |
| `inkling/generate.py` | Runs the model word by word and measures effects |
| `inkling/prompt.py` | Builds the chat prompt, finds the question inside it, and turns tokens into text piece by piece |
| `inkling/layer_taps.py` | Reads and alters the hidden state at the four layers |
| `inkling/answer_events.py` | One answer as JSON lines, shared by the live stream and the recordings |
| `inkling/links.py` | Pure logic: which concepts and links to show (`arrange` picks them for one step) |
| `inkling/look_back.py` | Hides each question word in its own parallel run, to see which mattered |
| `inkling/concepts.py` | Pure maths: hidden state to concepts and back |
| `inkling/assets.py` | Finds and loads the model files (`INKLING_MODELS_DIR` overrides `models/`) |
| `tests/fake_thinker.py` | A stand-in model that replays set frames, for testing the server without the real one |
| `scripts/` | Builds the data files, plus probes for judging prompts and boosts |
| `web/src/useRuns.ts`, `usePlayback.ts`, `timeline.ts` | Answers received, and the pace they play at |
| `web/src/recordedQuestions.json`, `recordings.ts` | Which questions both models were recorded answering |
| `web/src/wholeAnswer.ts` | Pure logic for the end-of-answer summary |
| `web/src/pieces.ts` | Pure logic for what the model can see at each step |
| `web/src/lookBack.ts` | Pure logic for the "Leaned most on" list |
| `web/src/scene/` | Three.js drawing: dots, glow, links, labels, camera. `regions.ts` is the pure maths for where each region sits |
| `web/src/style.css` | The whole look, in one stylesheet (ADR-32). Its tokens are at the top |
| `web/src/Reality.tsx` | The "What's really happening?" text. Update it whenever the picture changes |
| `web/scripts/fetch-data.mjs`, `pageData.mjs` | Downloads the catalogues and recordings from a GitHub Release; `pageData.mjs` holds its pure checks |

## Design rules

- Pure functions compute; thin edges talk to the model, the disk and the network. Most tests need neither
  the model nor the browser.
- The interface uses plain words, and says plainly what is real and what is simplified (ADR-1, ADR-3).
- Decisions live in [docs/adr](adr/README.md).
