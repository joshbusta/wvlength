# Backlog

- **Custom domain for the R2 bucket.** Covers are served from an `r2.dev` URL, which Cloudflare rate-limits and doesn't recommend for production. A custom domain also adds Cloudflare's CDN cache, which then needs purging whenever a cover is deleted.
- **Genre order.** `AlbumGenre` has no weight, so album pages list genres alphabetically. Add a `weight` column (MusicBrainz vote count) and sort by it, as before the move out of `Album.genres`.
- **Genre display.** Album pages merge genres from every source, so Discogs ("Electronic, Hip Hop") and MusicBrainz ("bomba, chillwave") mix in one list with mixed casing. Decide a display rule, e.g. Discogs genres and styles first, MusicBrainz only when Discogs has none.
- **Cover re-check starvation.** The daily job only looks at the newest 30 albums without a cover; older ones can wait indefinitely if many new albums lack covers.
- **Schedule the genre import.** `npm run import:discogs-genres` is manual; run it monthly outside Vercel (it reads about 600 MB).
