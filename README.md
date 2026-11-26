# TIC Market Map

An independent, static one-page map of the organisations approved to test, inspect and certify
products in Europe, organised industry → product type → checker → parent group.
Spec: [SPEC.md](SPEC.md). Decisions and gaps: [docs/DECISIONS.md](docs/DECISIONS.md).

**Status:** the page and the whole pipeline are built and tested. The site still shows **mock data**
(red banner) because collecting NANDO, the EU register of notified bodies, is waiting on decision
D-01 in DECISIONS. The UK register (optional lens) is collected.

## Run it

```sh
# web
cd web && npm install
npm run dev            # http://localhost:5173
npm test               # unit tests (market model, Python parity, search, URL state)
npm run e2e            # Playwright smoke tests at 375 px and 1440 px
npm run screenshots    # writes docs/screenshots/
npm run og             # writes public/og.png (1200×630 hero)
npm run mock           # regenerate mock JSON (until real data exists)

# pipeline (plain Python; `uv sync` also works)
cd pipeline && python3 -m venv .venv && .venv/bin/pip install -e '.[dev]'
.venv/bin/pytest
.venv/bin/tic --help
```

## From sources to site

```sh
cd pipeline
.venv/bin/tic fetch nando     # validates data/seed/nando_manual.csv -> data/clean/nando_notifications.csv
.venv/bin/tic fetch uk        # UK register -> data/clean/uk_register.csv (polite, cached in data/raw/)
.venv/bin/tic build           # transforms + models; writes data/clean/review.md for the builder
.venv/bin/tic export          # web/public/data/*.json + tic_market_map.csv, about.json from .env
.venv/bin/tic check           # counts per legislation, data checks, 15-checker spot-check list
.venv/bin/tic all             # the above in order
```

Inputs the builder maintains are listed in [data/seed/README.md](data/seed/README.md).
