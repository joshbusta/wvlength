# Backlog

- **Custom domain for the R2 bucket.** Covers are served from an `r2.dev` URL, which Cloudflare rate-limits and doesn't recommend for production. A custom domain also adds Cloudflare's CDN cache, which then needs purging whenever a cover is deleted.
- **Genre order.** `AlbumGenre` has no weight, so album pages list genres alphabetically. Add a `weight` column (MusicBrainz vote count) and sort by it, as before the move out of `Album.genres`.
