# MusicBrainz Feature

Server-side MusicBrainz client. MusicBrainz release groups are the album catalog
of record. Cover art comes from the Cover Art Archive. This feature stores
nothing; the albums feature persists what it fetches.

## Structure

- **services/**
  - `musicbrainz.ts`:
    - `getReleaseGroup`: an album with credits, genres and url-rels
    - `searchReleaseGroup`: fielded title + artist search, exact-title match only
    - `resolveReleaseGroupId`: barcode lookup with a title check, falling back to search
    - `coverArtUrl`
- **types.ts**: response shapes (only the fields we read)

## Rate limits

- MusicBrainz allows about 1 request/second per IP. Above that, every request
  from the IP gets a 503 until the average drops.
- All calls go through one in-process queue spaced 1s apart.
- On a 503, the client backs off 1s, 2s, 4s, 8s (never less than
  `Retry-After`) and retries through the same queue. It gives up once the next
  wait would pass 20s, which rides out overload runs of about 15s.
- When it gives up, album pages show `MusicBrainzBusy`
  (`features/albums/components`). That component re-renders the page every 5s,
  up to 3 times, and only after the previous attempt finishes.
- Each 503 is logged with its `X-RateLimit-Zone`: `global` means MusicBrainz
  is overloaded for everyone, `per-ip` means we're over our own rate.
- The queue is per server instance, so call MusicBrainz only on cache misses,
  never on an ordinary page view.
- The User-Agent must stay contactable (`app/version ( url )`); MusicBrainz
  blocks anonymous clients.
