# The page: notes for AI agents

Read the [root AGENTS.md](../AGENTS.md) first. These notes add what is specific to `web/`.

- **Three.js stays in `src/scene/`.** React components reach the network only through `BrainView.tsx`
  and `BrainScene`. Geometry and layout maths go in pure modules (`glow`, `labelLayout`, `linkShape`,
  `pickDot`, `viewFit`) with tests next to them.
- **One stream format.** Live answers and recordings are the same JSON lines (`src/think.ts`). Change a
  field in `inkling/answer_events.py` and `think.ts` together, then re-record.
- **Pace lives in `src/timeline.ts`.** `SECONDS_PER_WORD` is three (ADR-10), and `src/usePlayback.ts`
  is the one animation loop that advances it.
- **Pure logic in `.ts`, components in `.tsx`.** Tests sit next to the code as `*.test.ts` and run with
  Vitest. Test what a visitor would notice, not internal state.
- **Models are data.** `src/catalogue.ts` lists the studied models and their four depths. Adding a model
  means a new catalogue and recordings, and checking that no layer number is shared (ADR-30).
- **The look is in `src/style.css` (ADR-32).** Use its tokens (`--line`, `--soft`, `--text-label` and so
  on) rather than new values. Corners are square, and the depth colours in `catalogue.ts` are the only
  colour. Labels for facts (layers, counts, states) use the `.note` style: monospace, upper case.
- **Checks:** `npm run check` (Biome, types, tests) and `npm run build`, run from `web/`.
