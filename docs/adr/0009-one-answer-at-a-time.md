# ADR-9: One answer at a time

Area: Model and data

**Working choice.** A lock in `inkling/server.py` queues requests, because the hooks sit on the shared model.
- **Consequence:** visitors would wait for each other once it is public. ADR-21 is the answer to that.
