# ADR-20: Look-back view, showing which question words mattered

Area: What to build next

**Accepted.** Hide each question word from the model in turn, and see how much less likely the chosen word becomes.
- **Why:** attention, how the model draws on earlier words, is the biggest thing the picture leaves out.

**What visitors see**
- Question words glow in the answer's gold as each answer word lands. The more a word mattered, the brighter it glows.
- The side panel lists up to three of them with bars, above "Words it considered" and in the same style.
- The heading is "Leaned most on", or "Leaned a little on" when the top word is under 20%.
- With nothing at 5% or more: "No single question word mattered much. It may be going by what it has already written."
- Small words such as "a" stay in, because their effects are real measurements. Punctuation is left out.
- Boosted answers get it too, measured against the boosted answer.

**How it works**
- One parallel run per question word, with that word hidden **from the start**. All advance as one batch.
- Each reading frame says which question word it belongs to, because the page merges blank pieces and so can't rely on position.
- The glow fades slowly, because at 1× a word stays landed for only 0.6 s.

**Cost, measured on the laptop**

| Question | Before the answer starts | Extra per word | Extra memory |
|---|---|---|---|
| "Why is the sky blue?" (5 words) | 0.2 s | 0.1 s | 32 MB |
| A 300-character question (67 words) | 8 s | 0.3 to 0.5 s | 590 MB |
| Worst case (300 characters of single letters, 150 words) | 36 s | 0.8 s | over 935 MB |

The 8 seconds is hidden while the question plays, but shows if a visitor skips to the answer. A boosted answer has no question to play, so it shows the wait. Accepted for now; revisit on the VM, where the worst case needs a cap on words.

- **Evidence:** "dog" was decisive (100%) for "Barn…" and "golden", and "Why" (99%) for "because".
- **Known surprise:** for "Paris", "capital" had only a 9% effect and "France" almost none, because the answer had already said "The capital of France is".
- **Limits:** on phones, and under a boosted answer, the question can scroll out of view; the side panel still lists the words. It covers question words only, not the answer's own words. If two words carry the same clue, hiding either one alone can make both look unimportant.
- **Rejected:** arcs from the question to the new word, because the question sits in a small scrolling box. Hiding words only at the current step, because the model has often absorbed them already. Including the answer's own words, which cost 0.15 to 0.7 s per word that way and grew with length.
