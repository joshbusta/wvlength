# Albums Feature

Album records, cached artwork and vinyl color, the weekly Billboard set, and album page layout.

## Structure

- **components/**
  - `AlbumLayout.tsx` - Album page shell: gradient, scroll snap, section sizing
  - `AlbumDetails.tsx` - Title, metadata, tracklist; reviews passed as children
  - `AlbumSearch.tsx` - Search page UI

- **services/** (server-only)
  - `ensureAlbumCached.ts` - Upsert the `Album` row from a Discogs master or release
  - `ensureAlbumVisual.ts` - Download artwork, upload it to R2, store `dominantColor`
  - `prepareAlbumArt.ts` - Decode with `sharp` and run `analyzeImageColors`
  - `artworkStorage.ts` - R2 upload (`albums/{id}.jpg`)
  - `loadAlbumForPage.ts` - Metadata then visual cache for the album page
  - `albumStage.ts` - Stage view-model: vinyl color, art URL, capped gradient
  - `billboard.ts` - Billboard 200 fetch
  - `refreshBillboardChart.ts` - Replace the homepage `BillboardAlbum` set

- **types.ts** - Billboard album type (`name`, `artist`)

## Data flow

**Artwork and color.** `ensureAlbumVisual` runs on the server. It downloads the
Discogs image, uploads it to R2, and extracts `dominantColor` with
`analyzeImageColors` on the decoded pixels. Both are stored on the `Album` row.
It does nothing when `dominantColor`, `cachedArtworkUrl`, and `visualCachedAt`
are already set. Clear `dominantColor` to force re-extraction.

**Homepage.** `refreshBillboardChart` runs every Wednesday (Vercel cron,
`/api/cron/billboard`) or with `npm run chart:refresh`. It replaces the
`BillboardAlbum` rows with the current top 10. The homepage reads those rows
joined to `Album` and sorts the stored colors. No color work runs in the browser.

**Album page.** `loadAlbumForPage` caches metadata, then the visual. The first
visit to an uncached album pays for one download and extraction.
`albumStageFromAlbum` turns the row into the vinyl color, art URL, and a
gradient capped at `WHITE_TEXT_MAX_LIGHTNESS` so white text stays readable.
