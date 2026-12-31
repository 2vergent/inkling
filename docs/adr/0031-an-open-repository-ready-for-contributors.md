# ADR-31: An open repository, ready for contributors

Area: Technology and hosting

**Accepted.** The repository is public on GitHub as `2vergent/inkling`, under the MIT licence, laid out so that people and AI agents can contribute without asking how.
- **Python:** the package is `inkling/`. uv manages Python and its packages from `pyproject.toml` and `uv.lock`; torch comes from the CPU-only index (ADR-18).
- **Model files:** a git-ignored `models/` folder in the repository, overridable with `INKLING_MODELS_DIR`.
- **Page data:** catalogues and recordings are not in Git. They are published as a GitHub Release, and `npm run fetch-data` downloads them, so the page runs without Python or the model.
- **Style:** ruff for Python and Biome for TypeScript, each formatting and linting. Biome rules with findings at adoption are warnings until fixed.
- **Docs:** one file per decision in `docs/adr/`. `AGENTS.md` is the guide for AI agents; `CLAUDE.md` points to it.
- **Why:** a fresh clone used to need a path on one laptop, about 100 MB of generated files and hours of downloads before anything ran.
- **Rejected:** committing the data files (every re-recording would grow the history) and Git LFS (bandwidth limits hit forks).
