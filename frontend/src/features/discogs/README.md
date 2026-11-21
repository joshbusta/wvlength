# Discogs Feature

Discogs API access: master and release lookups, and field helpers. Album search
moved to `features/spotify`.
This feature does not store images. Album art is cached in Cloudflare R2 by
the albums feature (see `features/albums/README.md`).

## Structure

- **services/**
  - `discogsApi.ts` - Client for the `/api/discogs` proxy route
  - `getDiscogsMaster.ts` - Server-side master/release fetch and search (`getDiscogsMaster`, `getDiscogsRelease`, `searchDiscogsId`)
  - `masterFields.ts` - `primaryArtist` and `primaryArtwork` from a master or release

- **types.ts** - TypeScript types for Discogs API responses

## Images

- Profile review lists still show the raw Discogs image (`i.discogs.com`) through `next/image`. The host is allowed in `next.config.ts`.
- Album pages and the homepage use the R2 copy in `Album.cachedArtworkUrl`. They do not load Discogs images directly.
