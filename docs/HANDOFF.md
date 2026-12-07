# Handoff: wvlength catalog (as of 2026-12-07)

For an agent starting with fresh context. Read `CLAUDE.md` (working rules: architecture brief before non-trivial changes, sign-off for new modules/dependencies/schema, small commits, keep `ARCHITECTURE.md` current) and `ARCHITECTURE.md` (module map) first.

## 1. What wvlength is

A personal, non-commercial music review site (Next.js 15 App Router in `frontend/`, Postgres on Neon via Prisma 7, covers in Cloudflare R2, Vercel). People search for an album, open its page (a vinyl rendered from the cover, with a gradient from its color), and log a listen or a 1–10 review. The homepage shows this week's chart as vinyls.

## 2. What's live

- `main` = merge of PR #4 (`48e3c7f7`), deployed to www.wvlength.com on 2026-12-07.
- Database (Neon, shared by production and local dev via `frontend/.env.local`): 60 albums (58 with a MusicBrainz ID, 55 with a Discogs master ID, 58 with an R2 cover), 6 reviews, 10 chart rows (Billboard).
- Genres: Discogs genres for 53 albums and styles for 49 (dump of 2026-12-01); MusicBrainz genres for 51.
- Crons (`frontend/vercel.json`): `/api/cron/billboard` Wednesdays 13:00 UTC; `/api/cron/covers` daily 14:00 UTC. Both need `CRON_SECRET`.
- **Broken in production: search.** `/api/spotify` returns `Spotify token error: 400`. The same credentials work locally, so `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` are missing or wrong in Vercel's Production environment. The owner needs to set them and redeploy.
- Restore points: Neon branch `pre-discogs-cleanup` (state before the cleanup); local backup `~/wvlength-backups/2026-12-07/` (tables as JSON plus the 44 deleted Discogs covers). The owner will delete the local backup after checking the site.

## 3. Architecture and data flow

| Flow | Path |
|---|---|
| Album page | `/album/[id]` (our `Album.id`) reads the row and its `AlbumGenre` rows. Read-only: never calls MusicBrainz or downloads covers. |
| Album import | `/album/mb/[mbid]` and `/album/spotify/[spotifyId]` create the `Album` row (`ensureReleaseGroupCached`: MusicBrainz group + tracklist + genres + Discogs master link), try the cover (`tryCacheCover`), then redirect to `/album/[id]`. Disallowed in `robots.txt`; links use `prefetch={false}`. |
| Search | `AlbumSearch` → `/api/spotify?q=` (Spotify Client Credentials, 10 results). Thumbnail colors via `/api/thumb-color` (`i.scdn.co` only). |
| Homepage | Weekly cron → `refreshBillboardChart` → `activeChart` (`ChartSource`: Billboard 200 via parse.bot; `listenBrainzChart` is built but unscheduled) → `searchReleaseGroup` (albums/EPs only) → album row + Cover Art Archive cover → `ChartEntry` rows (source `billboard`). Entries with no match or cover are skipped; fewer than 10 ready keeps last week's set. |
| Covers | Daily cron → `recheckCovers`: the newest 30 albums without a cover. Albums without a MusicBrainz ID are searched and linked first (`attachReleaseGroup`). Covers come only from Cover Art Archive; the gray vinyl shows until then. |
| Genres | Monthly, by hand: `npm run import:discogs-genres` streams the Discogs masters dump (~600 MB, ~25 s, nothing saved) and replaces matched albums' `AlbumGenre` rows with source `discogs`. |

Schema notes: `Album.id` is the identity; `musicbrainzReleaseGroupId`, `discogsMasterId`, `discogsReleaseId`, `spotifyAlbumId` are optional unique external IDs (a DB check requires at least one). `ChartEntry(source, albumId)` and `AlbumGenre(albumId, source, kind, name)` hold licence-sensitive data by source so it can be deleted in one step. `Album.tracks` is JSON `[{ position, title, duration? }]` from the group's earliest official release.

## 4. Data sources and licence status

| Source | Used for | Licence / terms | Commercial use |
|---|---|---|---|
| MusicBrainz core data (live API) | Album identity, titles, tracklists, Discogs links | CC0 | API: free for non-commercial; commercial needs a MetaBrainz plan ($0 while in stealth, from $100/month for a public product) |
| MusicBrainz genres (supplementary data) | `AlbumGenre` source `musicbrainz` | CC BY-NC-SA 3.0 | No, unless covered by a commercial licence. Delete `source = musicbrainz` otherwise |
| Cover Art Archive | Album covers (cached in R2) | No licence granted; images belong to their copyright owners ("use at your own risk") | Needs legal review, especially the vinyl render |
| Discogs data dumps | `AlbumGenre` source `discogs` (genres, styles) | CC0 | Yes |
| Discogs API and images | Nothing (removed) | Images are Restricted Data, no commercial use | Not used |
| Billboard 200 via parse.bot (scraper) | Homepage chart | No permission found; commercial chart data is licensed through Luminate | No: personal use only. Switch `activeChart` to `listenBrainzChart` and delete `source = billboard` rows |
| ListenBrainz | Standby chart; ranking signal in the search-index test | Dumps CC0; MetaBrainz expects commercial users to pay | Under the MetaBrainz plan |
| Spotify Web API (Development Mode) | Search | Owner needs Premium; shared unpublished quota; 10 results max; terms forbid altering cover art and require logo + link back | Not viable (Extended Quota needs an established business and 250k MAU) |

## 5. Decisions and why

- **Album identity is our own `Album.id`,** with external IDs as optional columns: any source can add albums, and URLs/reviews never depend on one provider.
- **MusicBrainz is the catalog, not Discogs:** Discogs catalogs physical releases (misses digital-only albums), its images can't be used commercially, and artist search was poor. MusicBrainz core data is CC0.
- **Covers only from Cover Art Archive,** with a gray vinyl placeholder and a daily re-check. All Discogs covers were deleted from R2 (not orphaned).
- **Pages never call outside services;** imports and jobs do. MusicBrainz allows ~1 request/second per IP and returns frequent 503s; Vercel's outbound IPs are shared.
- **Non-commercial data lives in tables with a `source` column** (`ChartEntry`, `AlbumGenre`) so it can be removed in one statement before commercializing.
- **Billboard stays for now** (personal project) behind `ChartSource`; ListenBrainz "popular this week" (recent albums, ranked by listeners, one per artist) is the fallback and the commercial replacement. Ranking by plays doesn't work: one fandom filled the top 25.
- **Genres from the Discogs masters dump only** (CC0). The 2 albums with only a Discogs release ID will get genres from user tags later, not from the 10.6 GB releases dump.
- **Where MusicBrainz links a different Discogs master than ours and the linked one is the full album,** MusicBrainz's link wins (two stored IDs were singles).
- **Search goes to an own catalog index (MusicBrainz dump in Postgres), then Spotify is removed.** The spike (`docs/catalog-spike/`) found the right album in the top 3 for 29/30 searches with ListenBrainz popularity, but only 61/100 recent releases were present (weak for new KR/BR/JP releases; Discogs filling gaps reached 71). The owner accepts this for now; the paid Neon plan covers the ~955 MB index (don't slim it).
- **Old `/album/<discogs id>` URLs return 404** (pre-launch, so no redirects).

## 6. Commercialization checklist (before any revenue or public launch)

- [ ] Billboard: switch `activeChart` to `listenBrainzChart`, schedule it, delete `ChartEntry` rows with `source = billboard`; drop the parse.bot env vars.
- [ ] MetaBrainz: sign up for the plan matching the stage (stealth $0 → Bronze $100/month once public) covering the MusicBrainz API, the dumps used by the search index, and ListenBrainz. Ask whether it covers MusicBrainz genres; if not, delete `AlbumGenre` `source = musicbrainz`.
- [ ] Vercel: Hobby is for non-commercial use; move to Pro. Confirm Fluid compute stays on (functions use `maxDuration = 300`).
- [ ] Legal review: displaying Cover Art Archive covers, and rendering them as vinyl labels (a transformation of the artwork).
- [ ] Spotify: removed by then (next phase), so its terms (logo, link back, no altered artwork) no longer apply.

## 7. Next phase, in order

Each step needs an architecture brief and the owner's sign-off per `CLAUDE.md` before code.

1. **Catalog index on paid Neon.** New `features/catalog`: a `CatalogEntry` table built from the MusicBrainz release-group JSON dump (Album and EP, including mixtapes and soundtracks; excluding compilation, live, remix, DJ-mix), trigram search on normalized title + credited/canonical artist names (no aliases: classical aliases made queries take 20 s), ListenBrainz popularity blended in (weight 0.4 in the spike). A refresh job outside Vercel (GitHub Actions or by hand; the dump is 1 GB compressed, 19 GB uncompressed, streamed). Results link to `/album/mb/[mbid]`. The spike's `filter.py`, `search.py` and pass bars are in `docs/catalog-spike/`. Verify CJK trigram matching on Neon (macOS Postgres couldn't).
2. **Remove Spotify.** Search reads the catalog; delete `features/spotify`, `/api/spotify`, `/album/spotify/[spotifyId]`, the thumb-color route's Spotify use, `i.scdn.co` in `next.config.ts`, `SPOTIFY_*`, and (schema change, ask first) `Album.spotifyAlbumId`.
   - Finding while Spotify is still in search: **standard and deluxe Spotify results do not resolve to the same album.** Deluxe editions mostly land on "not in our catalog yet" (*Midnights (3am Edition)*, *GUTS (spilled)*, *Short n' Sweet (Deluxe)*): the barcode's release group title doesn't equal the Spotify title, and the title search finds nothing. *Ctrl (Deluxe)* resolves to MusicBrainz's separate deluxe release group. Singles also get through the barcode path (*Espresso*), because only the title search is restricted to albums. If Spotify must stay longer, fix `resolveReleaseGroupId`: accept a barcode's group when the Spotify title is that group's title plus an edition suffix, and restrict the barcode path to albums/EPs.
3. **Vinyl tracklists, with the edition fix.** Today's tracklist comes from the earliest official release, which sometimes picks a deluxe or odd edition (*Red* shows 22 tracks instead of 16; *It's A Wonderful Life* shows 3). Fix: the base tracklist is the standard edition, defined as the most common total track count among official releases; then prefer that edition's vinyl release so positions read A1, B1. In the test: 21 of 54 albums have such a vinyl release with side numbering, 7 have vinyl entered as 1, 2, 3, and 26 have none (mostly digital-only), so pages will mix both styles.
   - **Design for merging deluxe editions later (don't build the merge yet):** keep one page per release group; the standard edition is the base tracklist; bonus tracks from larger editions will be appended with an edition label (e.g. "Deluxe Edition"). Record which edition the base came from.
   - **Proposed schema change (needs sign-off):** add `Album.tracklistReleaseMbid String?` (the MusicBrainz release the base tracklist came from; its title/format give the edition label). Keep `tracks` as JSON and allow an optional `edition` field per track: `{ position, title, duration?, edition? }`, absent for base tracks, e.g. `"Deluxe Edition"` for appended bonus tracks. No other migration is needed for the merge.
4. **User genre tags.** Let people tag albums (covers the 2 release-only albums and anything Discogs lacks). Store as `AlbumGenre` with a new source (e.g. `user`) or a separate table, to decide in the brief.

## 8. Backlog (`docs/BACKLOG.md`)

- Custom domain for the R2 bucket (`r2.dev` is rate-limited and not for production; a custom domain also brings Cloudflare's cache, which then needs purging when covers are deleted).
- `weight` column on `AlbumGenre` so genres show in vote/source order again (now alphabetical).
- Album pages merge genres from all sources, so Discogs ("Electronic, Hip Hop") and MusicBrainz ("bomba, chillwave") appear in one list with mixed casing. Decide a display rule (e.g. Discogs genres + styles first, MusicBrainz only when Discogs has none).
- The daily re-check only looks at the newest 30 cover-less albums; older ones can starve if many new albums lack covers.
- The monthly genre import is manual; schedule it outside Vercel (it reads ~600 MB).

## 9. How to run things (all from `frontend/`)

| Command | What it does |
|---|---|
| `npm run chart:refresh` | Run the chart job against the database in `.env.local` (Neon = production) |
| `npm run import:discogs-genres [-- YYYYMMDD]` | Import Discogs genres from the latest (or given) masters dump |
| `npm run cleanup:discogs -- --verify` | Check: no Discogs artwork URLs, no orphaned R2 covers, only the 2 expected albums without a MusicBrainz ID |
| `npm test` | Vitest (170 tests at handoff) |

## 10. Gotchas

- **Never start a second `next dev` while the owner's is running** (it shares `.next` and corrupts it). Check `pgrep -fl "next dev"` first; if theirs is up, use it on port 3000.
- **The Prisma CLI targets Neon** (`prisma.config.ts` loads `.env.local`). Production shares that database. For a new migration: generate with `--create-only` against a throwaway local Postgres (`DATABASE_URL=postgresql://…localhost…`), hand-edit it so data is moved rather than dropped, test on a copy of real rows, back up, then `npx prisma migrate deploy`.
- `.next/types` can hold stale route types after renames; `tsc` errors there go away when the dev server regenerates them.
- Vercel preview deploys are behind Vercel Authentication, so they can't be checked with plain HTTP requests.
- MusicBrainz 503s are normal; the client retries within a 20 s budget. Expect slow scripts.
- Vitest here doesn't support `toHaveBeenCalledExactlyOnceWith`.
- Commits end with the co-author line from the session's attribution instructions; the owner prefers one focused commit per step.
