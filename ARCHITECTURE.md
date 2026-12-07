# Architecture

Next.js 15 app (App Router) in `frontend/`. Postgres via Prisma, artwork in Cloudflare R2. Album metadata from MusicBrainz (Cover Art Archive for art), search from Spotify.

## Modules (`frontend/src/`)

| Module | Responsibility |
| --- | --- |
| `app/` | Routes. Pages (`/`, `/search`, `/album/[id]`, `/album/mb/[mbid]`, `/album/spotify/[spotifyId]`, `/profile`) and API handlers under `app/api/` |
| `features/albums` | `Album` rows, artwork caching to R2, vinyl color extraction, Billboard set, album page and search UI |
| `features/discogs` | Discogs masters data-dump parser (CC0) for genres and styles. No Discogs API calls, no Discogs images |
| `features/spotify` | Spotify album search (Client Credentials token, cached per instance), the search hooks. Stores nothing |
| `features/musicbrainz` | MusicBrainz client: release-group lookup and search, Spotify barcode → release-group resolution, Cover Art Archive URLs. One rate-limited queue per server instance. Stores nothing |
| `features/visualizer` | Visual components: `Vinyl`, scroll-synced gradients, homepage visualizer |
| `features/reviews`, `features/profile`, `features/auth` | Reviews, profiles, current-user lookup (Auth.js) |
| `shared/` | Cross-feature UI, `lib/color` (OKLCH, gradients, `analyzeImageColors`), db client, logger, retry |

## Main flows

- **Album page:** `album/[id]/page` (our `Album.id`) reads the row, else 404. It never calls MusicBrainz or fetches covers. The page and the reviews API render and write only against the row
- **Album import:** `/album/{source}/{externalId}` routes create the row, then redirect to `/album/[id]`. `album/mb/[mbid]/page` → `ensureReleaseGroupCached` (DB first; on a miss, MusicBrainz group + tracklist → `Album` row) → `tryCacheCover` (Cover Art Archive download → `prepareAlbumArt` → R2 + `dominantColor`; on a miss the album shows the gray vinyl)
- **Covers:** daily cron `/api/cron/covers` → `recheckCovers`: the newest 30 albums without a cover. Albums without a MusicBrainz ID are searched and linked first (`attachReleaseGroup`). Covers only come from Cover Art Archive
- **Genres:** monthly, by hand: `npm run import:discogs-genres` streams the Discogs masters dump → albums matched by `discogsMasterId` (kept from Discogs, or MusicBrainz's Discogs link stored when an album is created) → `AlbumGenre` rows with source `discogs`
- **Search click:** `album/spotify/[spotifyId]/page` → `Album.spotifyAlbumId` hit → redirect. Miss: Spotify `getAlbum` (UPC) → `resolveReleaseGroupId` (barcode, title-checked, else title + artist search) → `ensureReleaseGroupCached` → remember `spotifyAlbumId` → redirect to `/album/[id]`. No match: "not in our catalog yet" page
- **Homepage:** weekly cron `/api/cron/billboard` → `refreshBillboardChart` → `ChartSource` (Billboard 200; `listenBrainzChart` is the unscheduled replacement) → match to a MusicBrainz release group → `Album` row + cover → `ChartEntry` rows (with `source`) `app/page` → `loadBillboardArt` reads the stored colors
- **Search:** `search/page` → `loadBillboardArt` (shuffled; these are the colors shown before results). Then `AlbumSearch` → `useAlbumSearch` → `/api/spotify?q=` → `searchAlbums` (10 results). Rows link to `/album/spotify/[id]` (see Search click). Separately, `useThumbColors` sends each result's 300px cover to `/api/thumb-color` → `getThumbColor`. The colors feed the row vinyls and `SearchGradient` (one blob per row, colors morph through the registered `--blob-color` property)

## Key decisions

- Color extraction runs only on the server (sharp), never in the browser. It avoids CORS problems and keeps page code light.
- The album page color is stored on `Album` once and reused by every later visit.
- Search colors come from the 300px Spotify cover, aren't persisted, and are cached as immutable over HTTP. Colors arrive after the results so they never slow search down.
- `/api/thumb-color` only fetches `https://i.scdn.co` URLs (SSRF guard).
- Spotify is search only. Its terms allow only temporary caching, so no Spotify metadata is stored as an `Album`, and each row links back to Spotify.
- Data under a non-commercial licence (Billboard chart rows, MusicBrainz genres) lives in its own table with a `source` column (`ChartEntry`, `AlbumGenre`), so it can be deleted in one step before the app is commercial.
- Album URLs and reviews use our own `Album.id`. External IDs (MusicBrainz release group, Spotify, Discogs) are optional unique columns, and a DB check requires at least one, so a future source can add albums MusicBrainz lacks (see `docs/catalog-spike/`).
- MusicBrainz is called only on cache misses, one request at a time, 1s apart. Above about 1 req/s per IP it rejects every request until the rate drops.
