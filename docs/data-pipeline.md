# Data: where it comes from and how to rebuild it

Most contributors never need this page: `npm run fetch-data` downloads everything the page needs.
Read on to run the model locally, rebuild the network, or record answers.

## What is generated, and where it lives

| File | Made by | In Git? |
|---|---|---|
| `web/public/catalogue-<model>.json` | `scripts.build_catalogue` | No: in the data release |
| `web/public/recordings/<question>-<model>.jsonl` | `scripts.record_answers` | No: in the data release |
| `data/examples.sqlite` (about 100 MB) | `scripts.build_examples` | No: rebuild it locally |
| `data/chat_noise-<model>.json` | `scripts.find_chat_noise` | Yes |
| `scripts/region_names.py` | By hand, to match the clusters | Yes |

## Model and source files

They go in `models/` at the repository root (ignored by Git), or wherever `INKLING_MODELS_DIR` points.
All of them together take about 6 GB.

| Folder | Source |
|---|---|
| `gemma-3-270m-it` | Hugging Face mirror `unsloth/gemma-3-270m-it` |
| `gemma-scope-2-270m-it` | Hugging Face `google/gemma-scope-2-270m-it`, `resid_post/layer_N_width_16k_l0_medium/params.safetensors`, saved as `layer_N.safetensors` for layers 5, 9, 12 and 15 |
| `neuronpedia-labels`, `-stats`, `-examples` | Neuronpedia's public dataset bucket. Each line of `data/sources/<folder>.txt` is an address and the path to save it at, inside that folder |
| `gemma-3-1b-it`, `gemma-scope-2-1b-it`, `neuronpedia-1b-labels`, `-stats`, `-examples` | The 1B versions of the same sources, layers 7, 13, 17 and 22. Needed only to rebuild 1B's network or record its answers |

Only the first two are needed to answer typed questions. Concept examples also need `data/examples.sqlite`.

## Rebuild the network

From the repository root, in this order, once with `270m` and once with `1b` as the last word:

```sh
uv run python -m scripts.build_examples 270m
uv run python -m scripts.find_chat_noise 270m
uv run python -m scripts.build_catalogue 270m
```

Re-check `scripts/region_names.py` if the data, the seed or the region count changes.

## Record answers

Add the question to `web/src/recordedQuestions.json`, then run
`uv run python -m scripts.record_answers <model> [question ids]`. Record again after any change to a
frame's fields or to a catalogue. Recordings are never edited by hand (ADR-30).

On Windows, set `PYTHONUTF8=1` if printed labels come out garbled.

## Publish the data release

The page's data is shared as a GitHub Release whose tag is `DATA_RELEASE` in
`web/scripts/fetch-data.mjs`. After changing catalogues or recordings, bump that tag in the same pull
request, and a maintainer publishes the files under the new tag:

```powershell
gh release create data-v2 --title "Page data v2" --notes "What changed" (Get-ChildItem web/public/catalogue-*.json, web/public/recordings/*.jsonl)
```

```sh
gh release create data-v2 --title "Page data v2" --notes "What changed" web/public/catalogue-*.json web/public/recordings/*.jsonl
```

Old releases stay, so older commits can still fetch the data they were built with.

## Licences of the sources

- **Gemma 3** weights are under the [Gemma Terms of Use](https://ai.google.dev/gemma/terms). They are not
  redistributed here.
- **Gemma Scope 2** is under CC BY 4.0, which asks for attribution.
- **Neuronpedia** labels and examples come from its public dataset bucket. Their licence is not yet
  confirmed; check it before hosting (ADR-19).
