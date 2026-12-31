# ADR-26: What it can see (context)

Area: What to build next

**Accepted.** "What it can see", at the top of the side panel: a strip that grows with every piece, because each new piece becomes part of what the model reads next. It also shows the hidden markers around the question, which tell the model who is speaking.
- **Why:** beginners learn that the model has no other memory of the conversation, and that each question here starts fresh.
- **Timing:** a chosen word joins only once it lands, because the model chose it without seeing it.
- **Consequence:** on phones the strip is inside the pull-up sheet, so it isn't seen growing unless the sheet is open.
