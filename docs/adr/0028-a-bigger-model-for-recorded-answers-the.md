# ADR-28: A bigger model for recorded answers, the small one live

Area: What to build next

**Tested; superseded by ADR-30.** The idea was to keep Gemma 3 270M for live questions and use a bigger model alone for the recorded answers in ADR-21.
- **Why it was considered:** recording happens once, so it can be slow, and visitors still see real activity. It also allows a comparison: the same question asked to both, showing where the small one goes wrong.

| | 270M (now) | 1B | 4B | 12B and 27B |
|---|---|---|---|---|
| Layers | 18 | 26 | 34 | 48 for 12B |
| Layers with published labels | 5, 9, 12, 15 | 7, 13, 17, 22 | 9, 17, 22, 29 | 4 for 12B, 5 for 27B |
| Memory | 2.4 GB | 5.4 GB | about 17 GB | far more than the laptop has |
| Time per word | 0.5 s | 1.8 s | about 7 s | needs a rented GPU |

The 270M and 1B figures are measured on the laptop. **The others are estimates**, scaled from model size at full precision (float32).

**1B against 270M**, measured with the same questions and the same concept filter:

| | 270M | 1B |
|---|---|---|
| Easy facts right | 22 of 24 | 24 of 24 |
| Harder questions right | 17 of 24 | 22 of 24 |
| "What is the capital of France?" | 8 pieces | 39 pieces |
| Time per answer word | 0.7 s | 1.8 s |
| Slowest word | 0.85 s | 2.7 s |
| Peak memory | 2.2 GB | 5.4 GB |
| Activity the dots explain, typical answer word | 22% | 24% |
| Activity all extracted concepts explain | 89% | 81% |
| Dots per word | 63 | 69 |

- **Answers:** 1B knows more and reasons better. It also pads short answers, sometimes with invented facts: it called Romeo and Juliet "a collaborative work" and the giant panda the tallest animal.
- **Concepts:** no clearer. Both have good labels ("honey and bees") and odd ones ("thin spagheti").
- **Why not 1B alone:** 270M already gets the page's three factual examples right, in short answers that suit 3 s per word. The picture, which is the point of the page, gains nothing. Recordings would also need a second set of dots, regions and labels.
- **What would change this:** wanting the page to compare a small and a bigger model, or 270M failing on questions chosen for the recordings.
- **Limits of the test:** 48 questions, one run each, most marked by keyword. The concept filter skipped the passage check (ADR-6 data not downloaded for 1B), for both models. Boosting was not tried on 1B, nor was the GPU or VM. 1B's readings matched Neuronpedia's within 1% on 16 samples.
- **Also seen:** Gemma 2 2B (`gemma-2-2b`) has published concepts for all 26 of its layers. It is the base model, not trained to chat, so it would suit finishing a sentence better than answering questions. Not evaluated.
