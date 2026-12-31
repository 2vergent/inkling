# ADR-30: Both models recorded, with a toggle

Area: What to build next

**Accepted.** All seven example questions are recorded with both models, and "Small model / Bigger model" switches between them. Typed questions and boosts always run live on 270M.
- **Why:** it shows what a bigger model changes, on the same question, while the live service stays small.
- **Where they differ most:** "A train leaves at 3 pm and arrives at 7 pm. How long is the trip?" (270M says 10 hours; 1B works out 4) and "Which animal is the tallest?" (270M says giraffe; 1B says giant panda).
- **Cut off:** 1B reaches the 160-piece limit on the tallest animal and the weekend questions, and the page says so.
- **Two networks:** the models learned different concepts, so the whole network, its regions and its links change with the toggle. 1B has 56,990 dots in ten regions, named by hand.
- **Format:** a recording is the live stream saved to a file, so the page plays both with the same code.
- **Layer numbers:** no studied layer number appears in both models, so layer and index still identify a concept. Adding a third model would need this checked.
- **Unchanged answers:** recordings are never edited, so 1B's `$\boxed{4}$` shows as it was written.
- **Costs:** recording all seven took about 18 minutes with 1B and 4 with 270M. The files are 0.05 to 0.73 MB each compressed, and 1B's network is 1.7 MB. The page pauses for about a second at each switch while it redraws the network.
