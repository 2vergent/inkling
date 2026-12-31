# ADR-4: A live small model, Gemma 3 270M

Area: Model and data

**Accepted.** It runs on the CPU at full precision (float32).
- **Why:** it is small enough for a 2-core, 12 GB VM, and has published concept files and labels.
- **Consequence:** it is often wrong. It said the capital of the state containing Dallas is Dallas. Choose examples with care.
