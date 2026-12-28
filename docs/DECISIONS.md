# Inkling: decisions and how to continue

Architecture decision records (ADRs) from the first build session, 30 to 31 December 2026.

**Status words**
- **Accepted:** the user chose or approved it, and it is built unless noted.
- **Working choice:** made while building and in use, but never put to the user as a separate question.
- **Proposed:** recommended, not yet approved or built.

When a decision changes, add a new ADR and mark the old one "Superseded by ADR-N".

## Start here

**What it is:** a web page where curious beginners ask a question and watch a real small language model
answer. The concepts active inside it light up in a 3D network, with measured links between them.

**State:** a working proof of concept on the laptop. Not hosted. The Git repository is local only.

**Next step:** ADR-20, the look-back view. The plan and a mockup are done;
it is waiting for the user's yes to build.

### Run it

Each in its own terminal. Wait for "Application startup complete" in the first, then open http://localhost:5173.

```powershell
& "D:\Installed Apps\llm-brain\venv\Scripts\python.exe" -m uvicorn brain.server:app --app-dir D:\gitrepos\llm-brain --port 8000
```

```powershell
npm --prefix D:\gitrepos\llm-brain\web run dev
```

### Check it

From `D:\gitrepos\llm-brain`. Last full run: 25 Python and 25 web tests passed, and the build succeeded.

```powershell
& "D:\Installed Apps\llm-brain\venv\Scripts\python.exe" -X utf8 -m pytest -q -p no:cacheprovider
```

```powershell
npm --prefix web test
```

```powershell
npm --prefix web run build
```

`tests/test_live_model.py` loads the real model and takes about a minute. It lowers the answer limit to 40.

### Where things are

| Path | What it does |
|---|---|
| `brain/server.py` | HTTP edge: `POST /api/think` (one JSON line per word piece), `GET /api/concepts/{layer}/{index}` |
| `brain/generate.py` | Runs the model word by word and measures effects |
| `brain/layer_taps.py` | Reads and alters the hidden state at the four layers |
| `brain/links.py` | Pure logic: which concepts and links to show |
| `brain/concepts.py` | Pure maths: hidden state to concepts and back |
| `brain/assets.py` | Finds and loads the model files (`BRAIN_MODELS_DIR` overrides the folder) |
| `scripts/` | Builds the data files, plus probes for judging prompts and boosts |
| `web/src/useRuns.ts`, `usePlayback.ts`, `timeline.ts` | Answers received, and the pace they play at |
| `web/src/wholeAnswer.ts` | Pure logic for the end-of-answer summary |
| `web/src/scene/` | Three.js drawing: dots, glow, links, labels, camera |
| `web/src/Reality.tsx` | The "What's really happening?" text. Update it whenever the picture changes |

### Rebuild the data

`web/public/catalogue.json` and `data/examples.sqlite` are generated and ignored by Git, so a fresh
clone needs both. From the project folder, using the Python above, in this order:

1. `python -m scripts.build_examples`
2. `python -m scripts.find_chat_noise`
3. `python -m scripts.build_catalogue`

`scripts/region_names.py` is written by hand to match the clusters. Re-check it if the data, seed or
region count changes.

Source files, under `D:\Installed Apps\llm-brain\models`:

| Folder | Source |
|---|---|
| `gemma-3-270m-it` | Hugging Face mirror `unsloth/gemma-3-270m-it` |
| `gemma-scope-2-270m-it` | Hugging Face `google/gemma-scope-2-270m-it`, `resid_post/layer_N_width_16k_l0_medium/params.safetensors`, saved as `layer_N.safetensors` |
| `neuronpedia-labels`, `-stats`, `-examples` | Neuronpedia's public dataset bucket; every address is in each folder's `urls.txt` |

## Decisions

### Product

#### ADR-1: Curious beginners, with wonder and experimenting
**Accepted.** The aim is both "wow" and the ability to change things. It is a personal project for a subdomain.
- **Why:** Neuronpedia already serves researchers, and Transformer Explainer teaches the maths. We found no polished, no-install site showing real meaning as a brain-like network.
- **Consequence:** plain words in the interface, and no jargon without an explanation.

#### ADR-2: An abstract network, with topic regions
**Accepted.** Dots are concepts, grouped by what their labels mean. It is not a realistic brain.
- **Why:** a real brain shape would claim a likeness that isn't there.
- **Rejected:** arranging by depth, left to right. It could return as a second view.
- **Consequence:** positions and region names are our layout, not something in the model. Never present them as measured.

#### ADR-3: Say plainly what is real
**Working choice.** Activity and links are measured; layout, regions, pace and glow are presentation; labels are AI-written guesses.
- **Consequence:** the page says "examples that make it fire", never "data stored in the dot", and says that the picture is incomplete.

### Model and data

#### ADR-4: A live small model, Gemma 3 270M
**Accepted.** It runs on the CPU at full precision (float32).
- **Why:** it is small enough for a 2-core, 12 GB VM, and has published concept files and labels.
- **Consequence:** it is often wrong. It said the capital of the state containing Dallas is Dallas. Choose examples with care.

#### ADR-5: Concepts come from Gemma Scope 2, at layers 5, 9, 12 and 15
**Working choice.** 16,000 concepts per layer, shown as Early, Middle, Late and Final.
- **Why:** single neurons respond to many unrelated things, while these concepts are more readable. Neuronpedia publishes labels for these four of the 18 layers only.
- **Evidence:** 16 sampled readings were within about 1% of Neuronpedia's values (`scripts/check_against_neuronpedia.py`).

#### ADR-6: Leave out junk concepts
**Accepted.** 57,599 remain. We drop empty labels, very common concepts, ones that fire because of the chat format, and word-list labels their passages don't support.
- **Consequence:** some odd labels remain. "Words it pushes toward" appears only when at least two of the top eight also occur in the concept's passages.

#### ADR-7: Always take the most likely word
**Working choice.** There is no randomness.
- **Why:** when a visitor boosts a concept, any change in the answer was caused by the boost.

#### ADR-8: Links are measured by switching concepts off
**Accepted.** Each active concept is removed in turn and the same word is rerun, as one batch. Effects under 5% are not drawn.
- **Why:** this shows cause. A faster shortcut matched the real results only loosely.
- **Consequence:** about 0.5 s per word on the laptop, and links show influence within one word only (see ADR-20).

#### ADR-9: One answer at a time
**Working choice.** A lock in `brain/server.py` queues requests, because the hooks sit on the shared model.
- **Consequence:** visitors would wait for each other once it is public. ADR-21 is the answer to that.

### Interface

#### ADR-10: Three seconds per word
**Accepted.** Words are read, then answered, building up from Early to Final. Speeds are 0.5×, 1×, 2× and 4×.
- **Why:** the first version, about 80 ms per word, was too fast to follow. The slow pace also hides the measuring time.

#### ADR-11: Eight main concepts, hairlines for the rest
**Accepted.** Two main concepts per depth get a ball, a name and all their links to each other. Every other active concept gets only its strongest link, as a hairline.
- **Why:** the user wanted extra dots connected without crowding. All links together would be hundreds of lines.

#### ADR-12: Light the patch, not the region
**Accepted.** Each active concept lights the dots nearest to it.
- **Why:** lighting whole regions hid which part was in use.

#### ADR-13: Every dot opens
**Accepted.** Any dot can be hovered, clicked, searched for, and switched off, boosted or overloaded. Its card shows real passages that wake it.
- **Consequence:** links exist only for concepts active in the current word. Chat markers are stripped when a card opens; the stored data keeps them.

#### ADR-14: The network fills the screen
**Accepted.** Controls float over it: asking and playback at the bottom, details at the side, and a pull-up panel on phones. Dark theme only, because the glow depends on it.
- **Rejected by the user:** first-visit tips.

#### ADR-15: A "Whole answer" view at the end
**Accepted.** It lists each word with how sure the model was, plus running themes (main concepts in three or more words). The network shows all main concepts without links, and names only the themes.
- **Why:** the side panel showed one word at a time, so the answer never came together. Naming every concept was unreadable.

#### ADR-16: Answers stop at 160 word pieces, and say so
**Accepted** (the user asked for a higher limit; 160 was picked from measurements).
- **Why:** the story, weekend and sky answers run 92 to 155 pieces. Long how-tos and the rain poem are still cut off.
- **Consequence:** up to about 8 minutes of playback at 1×. An answer of exactly 160 pieces is also reported as cut off.

### Technology and hosting

#### ADR-17: Python for the model, React and Three.js for the page
**Working choice.** FastAPI streams JSON lines, SQLite holds the passages, and there is no Node server or MongoDB.
- **Why:** the user knows React. Nothing yet needs accounts or stored user data.

#### ADR-18: Laptop first
**Accepted.** No work on the VM until laptop testing is finished. Software and models go in `D:\Installed Apps`, code in `D:\gitrepos`.

#### ADR-19: Hosting shape
**Proposed.** The page on a static host, the model service on a small always-on VM.
- **Limits:** cap the service at 1 core and 4 GB, because the VM runs other services. The server peaked at 2.4 GB on the laptop.
- **Before launch:** make sure the model service receives no cookies from other apps on the same domain. Add rate limits, and check the licences for Gemma, Gemma Scope and the labels.
- **Unknown:** speed on 2 ARM cores. A second VM could cost money.

### What to build next

#### ADR-20: Look-back view, showing which question words mattered
**Proposed. Recommended next.** Planned and sketched, not approved or built. Hide each question word from the model in turn, and see how much less likely the chosen word becomes.
- **Why:** attention, how the model draws on earlier words, is the biggest thing the picture leaves out.

**What visitors see**
- Question words glow in the answer's gold as each answer word lands. The more a word mattered, the brighter it glows.
- The side panel lists up to three of them with bars, above "Words it considered" and in the same style.
- The heading is "Leaned most on", or "Leaned a little on" when the top word is under 20%.
- With nothing at 5% or more: "No single question word mattered much. It may be going by what it has already written."
- Small words such as "a" stay in, because their effects are real measurements. Punctuation is left out.
- Boosted answers get it too, measured against the boosted answer.

**How to build it**
1. New `brain/look_back.py`: group word pieces into whole words, and keep one parallel run per question word with that word hidden **from the start**. Each has its own attention mask and cache; all advance as one batch.
2. `brain/generate.py`: move those runs forward with each answer word. Drop effects under 5%. Each reading frame says which question word it belongs to, because the page merges blank pieces and so can't rely on position. Each answering frame lists the words it leaned on. `server.py` already sends every field of a frame.
3. `web/src/`: `think.ts` (fields), `Transcript.tsx` and `style.css` (glow), `NowPanel.tsx` (list), `App.tsx` (connects them).
4. `Reality.tsx`: say how it is measured and what it misses.

**How to check it**
- Quick tests: split words are grouped, punctuation is ignored, small effects are dropped.
- Real-model tests: "dog" matters for "Barn…", "Why" for "because", and the answers themselves don't change.
- Web tests: the top three in order, the 20% heading, and the empty case.
- Browser: a normal, a boosted and a longest-length question, on desktop and at phone size.

**Cost, measured on the laptop**

| Question | Before the answer starts | Extra per word | Extra memory |
|---|---|---|---|
| "Why is the sky blue?" (5 words) | 0.2 s | 0.1 s | 32 MB |
| Longest allowed (300 characters, 67 words) | 8 s | 0.3 to 0.5 s | 590 MB |

The 8 seconds is hidden while the question plays, but shows if a visitor skips to the answer. Accepted for now in the plan; revisit on the VM.

- **Evidence:** "dog" was decisive (100%) for "Barn…" and "golden", and "Why" (99%) for "because".
- **Known surprise:** for "Paris", "capital" had only a 9% effect and "France" almost none, because the answer had already said "The capital of France is".
- **Limits:** it covers question words only, not the answer's own words. If two words carry the same clue, hiding either one alone can make both look unimportant.
- **Rejected:** arcs from the question to the new word, because the question sits in a small scrolling box. Hiding words only at the current step, because the model has often absorbed them already. Including the answer's own words, which cost 0.15 to 0.7 s per word that way and grew with length.

#### ADR-21: Recorded answers for the example questions
**Proposed, after ADR-20, 25 and 26.** They start instantly, keep working when the VM is busy, and are the base for share links and a guided story.
- **Why after:** recordings made now would lack the look-back data, and possibly fields the other two need.

#### ADR-22: Two small honesty extras
**Proposed.** Clicking a dot shows all of its links (already measured, roughly 130 to 660 per word overall). One figure says how much activity the concepts explain.
- **Evidence:** the concept files miss about 0 to 6% at Early and 7 to 25% at Final. Concepts removed under ADR-6 come on top.

#### ADR-23: Don't add the other 14 layers
**Proposed.** The concept files exist, but we found no published labels.
- **Cost:** labelling up to 229,000 concepts from about 12 GB of examples, about 1.2 GB more memory, and an estimated 2 s or more per word.

#### ADR-24: Grow towards a shareable explainer
**Proposed.** Order: look-back (ADR-20), show the cuts (ADR-25), what it can see (ADR-26), recorded answers (ADR-21), a 60-second guided story, share links, hosting (ADR-19), then "Change its mind" (two answers side by side). Launch after that.
- **Hold off on:** accounts, payments and many models, until people come back to use it.

- **Outline for the guided story:** your text is cut into pieces → the model reads them in context → concepts light up layer by layer → it scores the next piece → it repeats.

#### ADR-25: Show the cuts (tokenizer)
**Proposed, after ADR-20.** Show where text is split into pieces, each with an ID number.
- **Why:** words already play piece by piece, but nothing says why. It also helps explain why chatbots can struggle with spelling and counting letters.
- **Examples from this model:** "Barnaby" is `Barn` + `aby`, "Rayleigh" is `Ray` + `leigh`, and 12 is `1` then `2`.
- **Size:** small. The ID numbers aren't sent to the page yet.

#### ADR-26: What it can see (context)
**Proposed, after ADR-25.** A strip that grows with every piece, because each new piece becomes part of what the model reads next. It also shows the hidden markers around the question, which tell the model who is speaking.
- **Why:** beginners learn that the model has no other memory of the conversation, and that each question here starts fresh.
- **Size:** small to medium. The markers aren't sent to the page yet.

#### ADR-27: Teach each idea where it happens
**Proposed.** No textbook section.

| Idea | Where it is taught |
|---|---|
| Tokenizer | ADR-25 |
| Context | ADR-26 and ADR-20 |
| Attention | ADR-20 shows its effect |
| Transformer | A short explanation beside the Early to Final path, which shows 4 of 18 layers |
| Next-word scores | Already there, as "Words it considered" |
| Training | One line in "What's really happening?" |

- **Leave out:** attention heads, matrices and vector maths. Transformer Explainer teaches those well; link to it instead.

#### ADR-28: A bigger model for recorded answers, the small one live
**Proposed, pending a test.** Keep Gemma 3 270M for live questions, and use a bigger model for the recorded answers in ADR-21.
- **Why:** recording happens once, so it can be slow, and visitors still see real activity. It also allows a comparison: the same question asked to both, showing where the small one goes wrong.

| | 270M (now) | 1B | 4B | 12B and 27B |
|---|---|---|---|---|
| Layers | 18 | 26 | 34 | 48 for 12B |
| Layers with published labels | 5, 9, 12, 15 | 7, 13, 17, 22 | 9, 17, 22, 29 | 4 for 12B, 5 for 27B |
| Memory | 2.4 GB | about 5 to 6 GB | about 17 GB | far more than the laptop has |
| Time per word | 0.5 s | about 2 s | about 7 s | needs a rented GPU |

The 270M memory and time are measured on the laptop. **The others are estimates**, scaled from model size at full precision (float32).

- **Gains:** better answers, and possibly clearer concepts. Labels are still AI-written.
- **No gain in looks:** still four depths and about the same number of dots.
- **Playback:** 1B should keep up at 1× (3 s per word), but not at 2× or 4×. Look-back adds a little more.
- **Laptop:** 16 GB of memory, so 4B doesn't fit at full precision. The 4 GB GTX 1650 might speed up 1B; not tested, and the installed PyTorch is CPU-only.
- **VM:** 1B breaks the 4 GB cap in ADR-19, and 2 ARM cores may be too slow.
- **Work:** new concept files, rebuilt dots, renamed regions, new layer numbers in `brain/assets.py` and `web/src/catalogue.ts`, and boosting checked again.
- **Test first:** run about 10 of our questions through 1B and 270M, comparing answers, concepts and speed. If 1B isn't clearly better, stay with 270M. The download is about 3 GB into `D:\Installed Apps`, and the app doesn't change.
- **Also seen:** Gemma 2 2B (`gemma-2-2b`) has published concepts for all 26 of its layers. It is the base model, not trained to chat, so it would suit finishing a sentence better than answering questions. Not evaluated.

#### ADR-29: The project is called Inkling
**Accepted.** An inkling is a thought just starting to form, which is what the page shows. It is one word, easy to say, and not tied to one model.
- **Consequence:** the folder stays `llm-brain`, because saved paths depend on it. The page heading has not changed.

## Open questions

1. **Build ADR-20 as sketched?** Recommended: yes.
2. **Is "Inkling" free to use?** Not checked. Check the domain and similar products before share links and hosting.
3. **Main goal: career, audience or income?** Recommended: audience.
4. **Download Gemma 3 1B and run the comparison in ADR-28?** Recommended: yes, before recording any answers.
5. **Put the repository on GitHub?** It is local only for now.

## Not tested yet

- A real phone; only phone-sized browser windows were used.
- Speed on the VM.
- Smoothness of the "Whole answer" view after a very long answer.
- How hairlines react when a concept is hovered.

## Known weak spots

- Some labels are odd or purely grammatical, and theme word lists can include punctuation.
- Boosting often changes nothing in short factual answers, and "Overload" often gives gibberish. Stories show it best.
- Boosting has to wait for the normal answer to finish.
- After a long answer most of the network glows, so patches are less distinct.
