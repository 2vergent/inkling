# ADR-8: Links are measured by switching concepts off

Area: Model and data

**Accepted.** Each active concept is removed in turn and the same word is rerun, as one batch. Effects under 5% are not drawn.
- **Why:** this shows cause. A faster shortcut matched the real results only loosely.
- **Consequence:** about 0.5 s per word on the laptop, and links show influence within one word only (see ADR-20).
