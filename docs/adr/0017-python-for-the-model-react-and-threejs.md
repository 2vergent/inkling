# ADR-17: Python for the model, React and Three.js for the page

Area: Technology and hosting

**Working choice.** FastAPI streams JSON lines, SQLite holds the passages, and there is no Node server or MongoDB.
- **Why:** the user knows React. Nothing yet needs accounts or stored user data.
