# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Start the server (production)
npm start          # node server.js on port 3000

# Start with auto-reload on file changes
npm run dev        # node --watch server.js

# There is no build step, test suite, or linter configured.
```

Open `http://localhost:3000` after starting — **do not open `index.html` directly** as the frontend calls `/api/analyze` and requires the server.

## Architecture

**BAnalyzer** is a resale intelligence tool. The user pastes a second-hand marketplace listing URL (Wallapop, Vinted, Milanuncios); the backend scrapes the page, scores the deal, and returns a structured JSON payload that the frontend renders.

### Request flow

```
Browser form → POST /api/analyze
  └─ server.js (raw Node http, no framework)
       └─ src/analyze.js  analyzeListingUrl()
            ├─ src/lib/marketplaces.js   detectMarketplace / inferCategory / normalizeUrl
            ├─ src/adapters/index.js     getMarketplaceAdapter(key)
            │    ├─ wallapop adapter    (status: "live-fetch" — JSON-LD + __NEXT_DATA__)
            │    ├─ vinted adapter      (status: "live-fetch" — JSON-LD only; no SSR data)
            │    └─ milanuncios adapter (status: "live-fetch" — JSON-LD + regex fallbacks)
            ├─ adapter.extractListing(url)   [only if implemented]
            │    ├─ src/lib/fetch-page.js    fetchPage() — Node fetch, curl fallback
            │    ├─ src/lib/parse.js         JSON-LD / __NEXT_DATA__ extraction
            │    └─ src/lib/wallapop-search/ searchReservedComps() — price comparables
            └─ src/lib/report.js             buildMetricState / buildBlockedProfitability
```

### Key design rule: no invented data
Every metric in the response carries a `status` field (`"missing"` | `"blocked"` | actual value). If a data point cannot be extracted from the real page, its value stays `null` with an honest message. The profitability block is always `"blocked"` until real comparables are available.

### Adapter contract
Each adapter in `src/adapters/<marketplace>/` exports an object with:
- `key`, `name`, `status`, `supportsLiveFetch`, `requiredFields`, `nextSteps`
- `extractListing(url)` — optional async function; `analyze.js` checks for its presence before calling

All three adapters have live extractors. Wallapop parses JSON-LD + `__NEXT_DATA__`. Vinted only exposes JSON-LD (no SSR data — seller fields are client-side rendered and unavailable). Milanuncios uses JSON-LD + regex fallbacks. All call `searchReservedComps()` to find "reservado" listings on Wallapop as price comparables (via Puppeteer headless).

### Frontend (no bundler)
Plain JS files loaded via `<script>` tags in `index.html`:
- `app/helpers.js` — shared formatting utilities
- `app/ui.js` — DOM element accessors
- `app/render.js` — maps API response fields to DOM
- `app/main.js` — form submit handler, calls `POST /api/analyze`

CSS is split by concern across `styles/` (base, layout, cards, comps, responsive).

### Adding a new adapter
1. Create `src/adapters/<marketplace>/index.js` following the adapter contract above.
2. Implement `extractListing(url)` returning `{ title, sellerProfile, metrics, comps }`.
3. Register it in `src/adapters/index.js` → `getMarketplaceAdapter()`.
