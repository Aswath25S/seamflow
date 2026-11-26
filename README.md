# TIC Market Map

An independent, static one-page map of the organisations approved to test, inspect and certify
products in Europe, organised industry → product type → checker → parent group.
Spec: [SPEC.md](SPEC.md). Decisions and gaps: [docs/DECISIONS.md](docs/DECISIONS.md).

**Status: M0 (scaffold, design system, all sections on mock data).** No number on the page is real yet.

## Run it

```sh
# web
cd web && npm install
npm run dev            # http://localhost:5173
npm test               # unit tests (market model, search, URL state)
npm run e2e            # Playwright smoke tests at 375 px and 1440 px
npm run screenshots    # writes docs/screenshots/
npm run mock           # regenerate mock JSON (M0 only)

# pipeline (plain Python; `uv sync` also works)
cd pipeline && python3 -m venv .venv && .venv/bin/pip install -e '.[dev]'
.venv/bin/pytest
.venv/bin/tic --help
```
