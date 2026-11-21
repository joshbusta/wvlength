# Architecture

Next.js 15 app (App Router) in `frontend/`. Postgres via Prisma, artwork in Cloudflare R2. Album metadata from MusicBrainz (Cover Art Archive for art), search from Spotify. Billboard still resolves through Discogs (migration in progress).

## Modules (`frontend/src/`)

| Module | Responsibility |
| --- | --- |
| `app/` | Routes. Pages (`/`, `/search`, `/album/[mbid]`, `/album/spotify/[spotifyId]`, `/profile`) and API handlers under `app/api/` |
| `features/albums` | `Album` rows, artwork caching to R2, vinyl color extraction, Billboard set, album page and search UI |
| `features/discogs` | Discogs API client and field helpers, now used only by Billboard. Stores nothing |
| `features/spotify` | Spotify album search (Client Credentials token, cached per instance), the search hooks. Stores nothing |
| `features/musicbrainz` | MusicBrainz client: release-group lookup and search, Spotify barcode → release-group resolution, Cover Art Archive URLs. One rate-limited queue per server instance. Stores nothing |
| `features/visualizer` | Visual components: `Vinyl`, scroll-synced gradients, homepage visualizer |
| `features/reviews`, `features/profile`, `features/auth` | Reviews, profiles, current-user lookup (Auth.js) |
| `shared/` | Cross-feature UI, `lib/color` (OKLCH, gradients, `analyzeImageColors`), db client, logger, retry |

## Main flows

- **Album page:** `album/[mbid]/page` → `loadAlbumForPage` → `ensureReleaseGroupCached` (DB first; on a miss, MusicBrainz group + tracklist → `Album` row) → `ensureAlbumVisual` (Cover Art Archive download → `prepareAlbumArt` → R2 + `dominantColor`). The page renders only from the row
- **Search click:** `album/spotify/[spotifyId]/page` → `Album.spotifyAlbumId` hit → redirect. Miss: Spotify `getAlbum` (UPC) → `resolveReleaseGroupId` (barcode, title-checked, else title + artist search) → `ensureReleaseGroupCached` → remember `spotifyAlbumId` → redirect to `/album/[mbid]`. No match: "not in our catalog yet" page
- **Homepage:** cron `/api/cron/billboard` → `refreshBillboardChart` → `BillboardAlbum` rows. `app/page` → `loadBillboardArt` reads the stored colors
- **Search:** `search/page` → `loadBillboardArt` (shuffled; these are the colors shown before results). Then `AlbumSearch` → `useAlbumSearch` → `/api/spotify?q=` → `searchAlbums` (10 results). Rows link to `/album/spotify/[id]` (see Search click). Separately, `useThumbColors` sends each result's 300px cover to `/api/thumb-color` → `getThumbColor`. The colors feed the row vinyls and `SearchGradient` (one blob per row, colors morph through the registered `--blob-color` property)

## Key decisions

- Color extraction runs only on the server (sharp), never in the browser. It avoids CORS problems and keeps page code light.
- The album page color is stored on `Album` once and reused by every later visit.
- Search colors come from the 300px Spotify cover, aren't persisted, and are cached as immutable over HTTP. Colors arrive after the results so they never slow search down.
- `/api/thumb-color` only fetches `https://i.scdn.co` URLs (SSRF guard).
- Spotify is search only. Its terms allow only temporary caching, so no Spotify metadata is stored as an `Album`, and each row links back to Spotify.
- Album identity is the MusicBrainz release-group ID (CC0, stable). Spotify and Discogs IDs are optional extra columns; a DB check requires at least one external ID.
- MusicBrainz is called only on cache misses, one request at a time, 1s apart. Above about 1 req/s per IP it rejects every request until the rate drops.
