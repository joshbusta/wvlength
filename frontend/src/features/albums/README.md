# Albums Feature

Album records, cached artwork and vinyl color, the weekly Billboard set, and album page layout.

## Structure

- **components/**
  - `AlbumLayout.tsx` - Album page shell: gradient, scroll snap, section sizing
  - `AlbumDetails.tsx` - Title, metadata, tracklist; reviews passed as children
  - `AlbumSearch.tsx` - Search page UI: result rows with mini vinyls
  - `SearchGradient.tsx` - Color blobs behind the search rows

- **services/** (server-only)
  - `ensureAlbumCached.ts` - Upsert the `Album` row from a Discogs master or release
  - `ensureAlbumVisual.ts` - Download artwork, upload it to R2, store `dominantColor`
  - `prepareAlbumArt.ts` - Decode with `sharp` and run `analyzeImageColors`
  - `thumbColor.ts` - Search-only color from a 150px Discogs thumb (32x32 downscale, in-memory LRU, nothing stored)
  - `artworkStorage.ts` - R2 upload (`albums/{id}.jpg`)
  - `loadAlbumForPage.ts` - Metadata then visual cache for the album page
  - `loadBillboardArt.ts` - Billboard `{ color, albumArt }` for the homepage and the search page's starting gradient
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

**Search page.** Search results come from Discogs without colors. Each result's
`thumb` is sent to `/api/thumb-color`, which calls `getThumbColor`. Responses are
cached as immutable, since Discogs image URLs never change content. These colors
are separate from `Album.dominantColor` and can differ slightly from the album page.
