# Discogs Feature

Discogs API access: search, master and release lookups, and field helpers.
This feature does not store images. Album art is cached in Cloudflare R2 by
the albums feature (see `features/albums/README.md`).

## Structure

- **hooks/**
  - `useAlbumSearch.ts` - Client search hook used by the search page
  - `useThumbColors.ts` - Per-result colors from `/api/thumb-color`, deduped for the session

- **services/**
  - `discogsApi.ts` - Client for the `/api/discogs` proxy route
  - `getDiscogsMaster.ts` - Server-side master/release fetch and search (`getDiscogsMaster`, `getDiscogsRelease`, `searchDiscogsId`)
  - `masterFields.ts` - `primaryArtist` and `primaryArtwork` from a master or release

- **types.ts** - TypeScript types for Discogs API responses

## Images

- Search results show Discogs CDN thumbnails (`i.discogs.com`) through `next/image`. The host is allowed in `next.config.ts`.
- Album pages and the homepage use the R2 copy in `Album.cachedArtworkUrl`. They do not load Discogs images directly.
