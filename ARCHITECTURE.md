# Architecture

Next.js 15 app (App Router) in `frontend/`. Postgres via Prisma, artwork in Cloudflare R2, metadata from Discogs.

## Modules (`frontend/src/`)

| Module | Responsibility |
| --- | --- |
| `app/` | Routes. Pages (`/`, `/search`, `/album/[masterId]`, `/profile`) and API handlers under `app/api/` |
| `features/albums` | `Album` rows, artwork caching to R2, vinyl color extraction, Billboard set, album page and search UI |
| `features/discogs` | Discogs API client, the search hook, field helpers. Stores nothing |
| `features/visualizer` | Visual components: `Vinyl`, scroll-synced gradients, homepage visualizer |
| `features/reviews`, `features/profile`, `features/auth` | Reviews, profiles, current-user lookup (Auth.js) |
| `shared/` | Cross-feature UI, `lib/color` (OKLCH, gradients, `analyzeImageColors`), db client, logger, retry |

## Main flows

- **Album page:** `album/[masterId]/page` → `loadAlbumForPage` → `ensureAlbumCached` (Discogs → `Album` row) → `ensureAlbumVisual` (download → `prepareAlbumArt` → R2 + `dominantColor`)
- **Homepage:** cron `/api/cron/billboard` → `refreshBillboardChart` → `BillboardAlbum` rows. `app/page` → `loadBillboardArt` reads the stored colors
- **Search:** `search/page` → `loadBillboardArt` (shuffled; these are the colors shown before results). Then `AlbumSearch` → `useAlbumSearch` → `/api/discogs?type=search` (10 results). Separately, `useThumbColors` sends each result's thumb to `/api/thumb-color` → `getThumbColor`. The colors feed the row vinyls and `SearchGradient` (one blob per row, colors morph through the registered `--blob-color` property)

## Key decisions

- Color extraction runs only on the server (sharp), never in the browser. It avoids CORS problems and keeps page code light.
- The album page color is stored on `Album` once and reused by every later visit.
- Search colors come from the 150px thumb, aren't persisted, and are cached as immutable over HTTP. Colors arrive after the results so they never slow search down.
- `/api/thumb-color` only fetches `https://i.discogs.com` URLs (SSRF guard).
