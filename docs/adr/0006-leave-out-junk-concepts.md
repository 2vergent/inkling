# ADR-6: Leave out junk concepts

Area: Model and data

**Accepted.** 57,599 remain. We drop empty labels, very common concepts, ones that fire because of the chat format, and word-list labels their passages don't support.
- **Consequence:** some odd labels remain. "Words it pushes toward" appears only when at least two of the top eight also occur in the concept's passages.
