# Signal Strategic Dashboard

Signal Strategic Dashboard is a geospatial open-source intelligence (OSINT) workspace for collecting, filtering, mapping, and reviewing strategic signals. It is designed for datasets covering satellite connectivity, launch infrastructure, spectrum and regulatory activity, telecommunications market access, and other domain-specific observations.

The dashboard remains useful without external AI services: signal data, map views, filters, registry exports, impact analysis, watchlists, and local data synchronization all operate without a Gemini key. AI-assisted briefings and dossier assessments are an explicitly enabled server-side capability.

## Capabilities

- **Tactical map** ÔÇö Leaflet-based global map with domain-coded markers, coverage footprints, coordinate-aware signal cards, and multiple basemaps.
- **Signal analysis** ÔÇö Search and filter by module, domain, date, relevance, confidence, location type, horizon, and geolocation status.
- **Registry and matrix views** ÔÇö Sortable, exportable signal registry and a domain-by-horizon impact matrix.
- **Watchlist** ÔÇö Read-only review of observations that have not met their promotion criteria for the main signal feed.
- **Data ingestion and synchronization** ÔÇö Import GeoJSON in the browser, load a mounted dataset, poll URL sources, or bind local files/folders in browsers that support the File System Access API.
- **Unmapped-signal review** ÔÇö Inspect signals without a usable map position.
- **Optional AI assistance** ÔÇö Generate an executive OSINT briefing and a structured signal dossier through server-side Google Gemini calls, with caching, model fallback, and quota cooldown handling.

## Technology

| Area | Implementation |
| --- | --- |
| Application server | Node.js 20+, Express, `tsx` |
| Client | React 19, TypeScript, Vite |
| Styling | Tailwind CSS v4 |
| Mapping and visualization | Leaflet, Three.js, Three-Globe |
| Optional AI provider | `@google/genai` |
| Deployment | Docker and Docker Compose |

## Requirements

- Node.js 20 or later
- npm (or another package manager compatible with `package.json`)
- Optional: a Google Gemini API key for AI-assisted features

## Quick start

```bash
cd /home/anton/Documents/signal-workspace/signal-dashboard
npm install
cp .env.example .env
npm run dev
```

Open <http://localhost:3000>.

The development command starts the Express server and attaches Vite middleware. With AI disabled (the default), no Gemini requests are made and the AI-only controls are hidden.

## Configuration

Copy the supplied template before changing configuration:

```bash
cp .env.example .env
```

| Variable | Purpose | Default |
| --- | --- | --- |
| `PORT` | HTTP listening port | `3000` |
| `NODE_ENV` | Runtime mode (`development` or `production`) | `production` in the template |
| `APP_URL` | Public application URL for deployment reference | `http://localhost:3000` |
| `AI_ENABLED` | Master switch for external LLM functionality; must be the literal value `true` to enable AI routes and UI | `false` |
| `GEMINI_API_KEY` | Google Gemini API key, required when `AI_ENABLED=true` | empty |

To enable Gemini features, configure **both** values:

```dotenv
AI_ENABLED=true
GEMINI_API_KEY=your-gemini-api-key
```

When `AI_ENABLED` is absent, empty, or not `true`, the OSINT Briefing tab and the external strategic-assessment card are not rendered. `POST /api/ai/briefing` and `POST /api/ai/dossier` return `403` in that state. If AI is enabled but no key is available or quota is cooling down, the server reports its rule-based fallback status rather than failing the request.

## Data files and precedence

The server serves data from `/data` with no-cache headers. It selects a project-local `data/` directory when it exists, falling back to the bundled `public/data/` directory for missing files.

| File | Purpose |
| --- | --- |
| `data/signals.geojson` | Active GeoJSON signal feed; overrides the bundled baseline when present |
| `data/watchlist.json` | Watchlist collection used by the Watchlist view |
| `data/graph.json` | Optional knowledge-graph data; the client can derive a graph from signals when needed |

The in-app **Data Ingest** workflow replaces the active browser dataset. `POST /api/feed/upload` can persist a valid `FeatureCollection` to the active server data directory. Mount or copy a dataset to `./data/signals.geojson` for a durable local or containerized deployment.

### GeoJSON requirements

Signals are GeoJSON `Feature` objects in a `FeatureCollection`. Each signal should include an `id`, `properties`, and either a Point geometry or `geometry: null` for an unmapped observation. Important fields include:

```json
{
  "type": "Feature",
  "id": "leo:2026-01-01:S01",
  "geometry": { "type": "Point", "coordinates": [-97.15, 25.99] },
  "properties": {
    "id": "leo:2026-01-01:S01",
    "title": "Example strategic signal",
    "date": "2026-01-01",
    "module": "LEO / satellite internet / space connectivity",
    "subtheme": "Launch Manifest",
    "domain": "Technological",
    "location_type": "Launch Site",
    "location": "Example location",
    "confidence": "High",
    "stakeholder_relevance": "High",
    "horizon": "Now",
    "source_url": "https://example.com/source",
    "status": "signal",
    "geom_kind": "locality",
    "iso3": "USA"
  }
}
```

Coordinates always use GeoJSON order: `[longitude, latitude]`. The map prefers `properties.display_coordinates` when supplied; otherwise it uses `geometry.coordinates`. `truth_coordinates` represents the same ground-truth point as the geometry and must not be plotted as a separate marker. Use `geom_kind: "none"` for observations that should not receive a marker.

## HTTP API

| Method and route | Description |
| --- | --- |
| `GET /api/health` | Returns server status, AI configuration/readiness, selected data directory, and data-file availability. |
| `POST /api/feed/upload` | Validates and writes a GeoJSON `FeatureCollection` to `data/signals.geojson`, then clears AI response caches. |
| `POST /api/ai/briefing` | Accepts `{ "signals": [...] }` and produces a briefing when AI is enabled. Returns `403` when AI is disabled. |
| `POST /api/ai/dossier` | Accepts `{ "signal": { ... } }` and produces a structured assessment when AI is enabled. Returns `403` when AI is disabled. |
| `GET /data/signals.geojson` | Serves the active signal feed. |

AI results are cached in memory. The server tries `gemini-3.8-flash` and then `gemini-3.1-flash-lite`; a quota-related response enables a 60-second cooldown.

## Scripts

```bash
npm run dev      # Start the Express + Vite development server
npm run build    # Build the frontend into dist/
npm start        # Run the production Express server
npm run preview  # Preview the Vite frontend build
npm run lint     # Run TypeScript checking (tsc --noEmit)
npm run clean    # Remove build artifacts
```

For a production run outside Docker:

```bash
npm run build
NODE_ENV=production npm start
```

## Docker

The repository includes a usable `Dockerfile` and `docker-compose.yml`.

```bash
cp .env.example .env
docker compose up --build -d
docker compose logs -f
```

The Compose configuration mounts `./data` at `/app/data`. Add `data/signals.geojson`, `data/watchlist.json`, or `data/graph.json` before starting the container to supply local datasets. Stop the stack with:

```bash
docker compose down
```

## Development notes

- Preserve the no-external-service workflow; data views and synchronization must remain usable with AI disabled.
- Keep GeoJSON coordinate order as `[longitude, latitude]`; Leaflet APIs use `[latitude, longitude]`.
- Use `getDomainColor()` from `src/types/signal.ts` for domain styling so custom domains receive deterministic colors.
- Clear or refresh client and server caches when changing the active dataset.
- Run `npm run lint` after TypeScript changes.

For implementation details and contributor invariants, see [`AGENT.md`](./AGENT.md), [`AGENTS.md`](./AGENTS.md), and [`MEMORY.md`](./MEMORY.md).
