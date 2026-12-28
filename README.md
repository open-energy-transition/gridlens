# GridLens

[![CI](https://github.com/open-energy-transition/gridlens/actions/workflows/ci.yml/badge.svg)](https://github.com/open-energy-transition/gridlens/actions/workflows/ci.yml)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25670123.svg)](https://doi.org/10.5281/zenodo.25670123)
[![Code: MIT](https://img.shields.io/badge/code-MIT-brightgreen.svg)](LICENSE)
[![Data: CC BY 4.0](https://img.shields.io/badge/data-CC%20BY%204.0-brightgreen.svg)](data/LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D22.12-brightgreen.svg)](.nvmrc)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)
[![AI-agent ready](https://img.shields.io/badge/AI%20agent-ready-blueviolet.svg)](AGENTS.md)

*Which tools model the grid, who uses them, and for which decisions.*

[![GridLens: one dot per project for each tool, open source in red and proprietary in amber](public/og-image.png)](https://gridlens.org)

Live at **[gridlens.org](https://gridlens.org)**. GridLens collects public
evidence of the energy system models used by grid operators, utilities,
regulators, consultancies and researchers:
thousands of documented projects for the tools in `src/data/tools.json`,
each with the organizations, countries, grid decision and a source with a
verbatim quote. Built and maintained by
[Open Energy Transition](https://openenergytransition.org/).
Fully client-side: no backend, no database, no paid APIs, no API keys —
everything runs in the browser against a static dataset.

This repo is the canonical public home for both the app and the dataset.

## Why this repo is designed the way it is

The dataset is never finished. Organizations adopt, drop, or switch tools;
new studies surface; entries get corrected or removed as evidence is
re-checked, by human contributors and by LLM research agents following the
same playbook. So the repo is built so that **anyone, with their own AI
coding agent and no other context, can clone it and start contributing**:

- **`AGENTS.md`** is the entry point for an AI agent: repo map, commands,
  both contribution workflows (data + app) and the non-negotiables
  (evidence standards, no backend, changelog discipline).
- **`data/DATA_SCHEMA.md`** documents every field and enum value of
  `data/raw/catalogue.jsonl`, the one file a new finding goes into.
- **`research/RESEARCH_PLAYBOOK.md`** holds the search techniques that
  actually found the evidence (first-person documents, development-bank
  procurement APIs, non-English search, stale-negative re-checks) and how
  claims are checked at scale.
- **`scripts/validate_dataset.py`** + **`scripts/sync_dataset.py`** turn a
  catalogue edit into an app update deterministically.

See **`CONTRIBUTING.md`** for the how-to, whichever kind of contribution
you're making.

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173
```

```bash
npm run build           # type-check (tsc -b) + production build into dist/
npm run test            # vitest, pure-logic regression tests
npm run lint            # oxlint
npm run validate-data   # check data/raw/catalogue.jsonl before syncing
npm run sync-data       # validate, then regenerate data/catalogue_merged.csv + src/data/catalogue.json
npm run audit-data      # recurring-error audit of the published data (CI runs it)
npm run test-scripts    # unit tests for the Python scripts
```

Requirements: Node.js 22.12 or newer (`.nvmrc` pins the version CI uses:
`nvm use`) and npm. Python 3, standard library only, for the data scripts.

`DEPLOYMENT.md` covers publishing (GitHub Pages with the gridlens.org
domain; any static host works).

## What's inside the app

- **Overview** — adoption (open source vs proprietary per year, projects
  per year by tool, most adopted tools), where (world map with a panel per
  country), tools by purpose, grid decisions and who builds the open-source
  tools, plus the latest dataset changes.
- **Tool pages** (`/tools/<tool>`) — where a tool is used, for what, by
  whom, its grid decisions, quotes from the sources, its code contributors,
  service providers and coverage level.
- **Organizations** — every organization with its type, tools, countries
  and latest project.
- **Projects & data** — the full table with configurable columns, CSV
  download and a Report error link per project. Chart dots open one
  project here (`?focus=`).
- **Ask** — questions answered from the data in the browser, optionally
  with an AI provider of the reader's choice.
- **About** — methodology with coverage levels (Bronze, Silver, Gold,
  Diamond: how thoroughly each country and tool has been searched),
  Cite & media (`/about/cite`: how to cite, logos, colours), Changelog,
  Support GridLens (`/about/support`), Contact and Legal.

Filters (country, years, tool, sector, grid decision, impact…) are shared
by every chart and kept in the URL together with each chart's own settings,
so any view can be shared as a link. A project can inform a second grid
decision: filters find it under both, charts count the first. Years shown
as "≈2021" are estimates for documents without a printed date. Every chart
has copy link, download image (PNG) and download data (CSV) buttons.

## Repository layout

```
AGENTS.md                      AI agent entry point — read this first
CONTRIBUTING.md                Human contribution guide
CHANGELOG_MAINTENANCE.md       src/data/changelog.json convention
DEPLOYMENT.md                  How gridlens.org is deployed
CITATION.cff                   How to cite GridLens
.nvmrc                         Node version used by CI

data/
  AGENTS.md                      entry point for data agents
  raw/catalogue.jsonl            The entire dataset, one JSON object per line — edit to add any finding
  raw/incoming/                  Staging dir for parallel research batches (see merge_batches.py)
  schema.json                    machine-checkable field contract (required fields, enums)
  DATA_SCHEMA.md                 field reference + evidence standards
  catalogue_merged.csv           generated, do not hand-edit
  contributor_orgs.json          GitHub company names mapped to organizations (code contributions)
  LICENSE                        CC BY 4.0 (dataset)

research/
  AGENTS.md                      entry point for research agents
  RESEARCH_PLAYBOOK.md           search techniques, taxonomy discipline, parallel agents, evidence checks
  world_country_checklist.csv    per-country search tracker
  known_institutions.csv         generated on demand (npm run export-known-institutions), not committed

scripts/                         Python 3, standard library only
  validate_dataset.py            schema/enum/duplicate/alias checks
  sync_dataset.py                regenerates the merged CSV + the app's JSON
  audit_dataset.py               audits the published data for recurring errors (run in CI)
  check_evidence.py              re-checks quotes, dead links and dates against the sources
  check_links.py                 flags suspicious links a pull request adds (run in CI)
  merge_batches.py               merges parallel research batches into catalogue.jsonl
  export_known_institutions.py   writes research/known_institutions.csv
  fetch_contributors.py          refreshes src/data/contributors.json from GitHub

src/                             React + TypeScript app (Vite + Tailwind v4)
  data/catalogue.json            generated, the dataset the app loads
  data/tools.json                the tracked tools (vendor, licence, categories, last search)
  data/coverage.json             searched countries, reviews and funding (coverage levels)
  data/contributors.json         code contributions per organization (generated)
  data/changelog.json            dataset-change feed shown in the app
  pages/, sections/, components/, lib/, prerender.tsx

public/                          copied into dist/ as is: fonts, tool logos, brand kit, world map, llms.txt, CNAME
```

## How it is built

React 19 + TypeScript + Vite + Tailwind v4 + `react-simple-maps` (world map
from Natural Earth via `world-atlas`, served from `public/geo/`) +
`lucide-react` + `html-to-image` (chart PNG export, loaded on click).
Charts are hand-written SVG, canvas and HTML (one dot per project or
organization where the unit is countable); fonts are self-hosted. No
state-management library; a small router in `src/lib/router.ts` gives every
page a real path.

The build (`vite.config.ts`) keeps the catalogue out of the JavaScript: it
splits `src/data/catalogue.json` into an index (every field the charts
read) and the long texts (sources, quotes, notes), emitted as
content-hashed JSON files the app fetches. It also writes one `index.html`
per page, so GitHub Pages serves each with status 200, and prerenders the
home page's first screen with a small summary, so the headline numbers and
the dot field show before the index arrives.

## How to cite

Open Energy Transition. *GridLens: public evidence of the energy system
models used for grid decisions.* Zenodo.
[doi:10.5281/zenodo.25670123](https://doi.org/10.5281/zenodo.25670123)
(data under CC BY 4.0). This DOI always resolves to the latest release; each
release on Zenodo also has its own DOI (v2026.12.0:
[10.5281/zenodo.25670124](https://doi.org/10.5281/zenodo.25670124)). GitHub's
"Cite this repository" button gives the same from `CITATION.cff`. Quotes in the data remain their authors'; cite the
original source when you use one.

## License

Code: MIT, see `LICENSE`. Dataset (everything under `data/` and the
generated `src/data/catalogue.json`): [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
see `data/LICENSE`; credit "GridLens, Open Energy Transition".
