# Albums Feature

Album records, cached artwork and vinyl color, the weekly Billboard set, and album page layout.

## Structure

- **components/**
  - `AlbumLayout.tsx` - Album page shell: gradient, scroll snap, section sizing
  - `AlbumDetails.tsx` - Title, metadata, tracklist; reviews passed as children
  - `AlbumSearch.tsx` - Search page UI: result rows with mini vinyls
  - `SearchGradient.tsx` - Color blobs behind the search rows

- **services/** (server-only)
  - `ensureAlbumCached.ts` - `ensureReleaseGroupCached`: create the `Album` row from a MusicBrainz release group once, never refreshed, storing MusicBrainz's Discogs master link. `attachReleaseGroup` links an existing album (kept from Discogs) to a release group
  - `ensureAlbumVisual.ts` - Download artwork, upload it to R2, store `dominantColor`. `tryCacheCover` logs a miss instead of throwing
  - `prepareAlbumArt.ts` - Decode with `sharp` and run `analyzeImageColors`
  - `thumbColor.ts` - Search-only color from a 300px Spotify cover (32x32 downscale, in-memory LRU, nothing stored)
  - `artworkStorage.ts` - R2 upload (`albums/{id}.jpg`)
  - `recheckCovers.ts` - Daily: retry covers for albums showing the gray vinyl, linking albums without a MusicBrainz ID first
  - `loadBillboardArt.ts` - Billboard `{ color, albumArt }` for the homepage and the search page's starting gradient
  - `albumStage.ts` - Stage view-model: vinyl color, art URL, capped gradient
  - `billboard.ts` - Active `ChartSource`: Billboard 200. Non-commercial use only
  - `listenBrainzChart.ts` - Standby `ChartSource`: popular recent albums on ListenBrainz
  - `refreshBillboardChart.ts` - Replace the active chart's `ChartEntry` rows
  - `activeChart.ts` - Which `ChartSource` the homepage shows (Billboard)

- **types.ts** - `ChartEntry` and `ChartSource`

## Data flow

**Artwork and color.** `ensureAlbumVisual` runs on the server. It downloads the
album's `artworkUrl` (Cover Art Archive; never Discogs), uploads it to R2, and extracts `dominantColor` with
`analyzeImageColors` on the decoded pixels. Both are stored on the `Album` row.
It does nothing when `dominantColor`, `cachedArtworkUrl`, and `visualCachedAt`
are already set. Clear `dominantColor` to force re-extraction.

**Homepage.** `refreshBillboardChart` runs every Wednesday (Vercel cron,
`/api/cron/billboard`) or with `npm run chart:refresh`. It replaces the
`ChartEntry` rows for the active source with the current top 10, matched to MusicBrainz. Entries with
no match or cover are skipped, and fewer than 10 ready albums keeps last week's set.
The homepage reads those rows
joined to `Album` and sorts the stored colors. No color work runs in the browser.

**Album page.** `/album/[id]` is keyed by our own `Album.id`. It reads the row
(404 if missing) and nothing else. Rows and their first cover attempt come from
the import routes, which then redirect to
`/album/[id]`: `/album/mb/[mbid]` (`ensureReleaseGroupCached`, two MusicBrainz
requests: the release group and its tracklist) and `/album/spotify/[id]`, which
maps the Spotify album to its MBID first.
`albumStageFromAlbum` turns the row into the vinyl color, art URL, and a
gradient capped at `WHITE_TEXT_MAX_LIGHTNESS` so white text stays readable.

**Search page.** Search results come from Spotify without colors. Each result's
300px cover is sent to `/api/thumb-color`, which calls `getThumbColor`. Responses are
cached as immutable, since Spotify image URLs never change content. These colors
are separate from `Album.dominantColor` and can differ slightly from the album page.
