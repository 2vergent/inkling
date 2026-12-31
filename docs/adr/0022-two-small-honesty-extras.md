# ADR-22: Two small honesty extras

Area: What to build next

**Accepted.** Clicking a dot shows all of its measurable links at that word, in the network and on its card (strongest 8 first). The side panel says how much of the model's activity the dots explain.
- **Measured** over 68 words from 4 questions, averaged over the four layers: the dots explain about 20% on a typical word (range 8 to 77%). All extracted concepts together explain about 90%.
- **Why so low:** the difference is the concepts removed under ADR-6. An earlier estimate of "about 80%" left them out of the sum and was wrong.
- **How:** rebuild the hidden state from the concepts and compare it with the real one, measured from the concept files' own baseline.
- **Cost:** a dot has about 10 links on a typical word, 60 at most. They add about 4 KB per word.
- **Consequence:** never claim the picture shows most of what happens inside.
