# ADR-25: Show the cuts (tokenizer)

Area: What to build next

**Accepted.** "Show the cuts" boxes every piece of the question and answer, each with its ID number. It is off at first, to keep the text easy to read.
- **Why:** words already play piece by piece, but nothing says why. It also helps explain why chatbots can struggle with spelling and counting letters.
- **Examples from this model:** "Barnaby" is `Barn` + `aby`, "Rayleigh" is `Ray` + `leigh`, and 12 is `1` then `2`.
- **Blank pieces:** the page plays a lone space together with the next piece, but the cuts show both, because the model gets both.
