# Spotify Feature

Album search for the search page. Spotify is search only: its terms allow only
temporary caching, so nothing from Spotify is stored as an `Album`. Clicking a
result goes through `/album/spotify/[id]`, which maps it to a MusicBrainz
release group (see `features/musicbrainz`).

## Structure

- **hooks/**
  - `useAlbumSearch.ts`: debounced client search against `/api/spotify`
  - `useThumbColors.ts`: per-result colors from `/api/thumb-color`, deduped for the session. `spotifyThumb` picks the 300px cover.
- **services/**
  - `spotify.ts` (server only): Client Credentials token, cached per server instance and refreshed a minute before it expires. Also `searchAlbums`, capped at 10 results, the development-mode limit.
- **types.ts**: response shapes (only the fields we read)

## Terms

- Each search row links back to the album on Spotify ("Open in Spotify").
- Covers load from `i.scdn.co`, which is allowed in `next.config.ts` and the `/api/thumb-color` SSRF guard.
