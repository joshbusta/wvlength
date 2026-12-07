import "server-only";
import { MusicBrainzError, searchReleaseGroup } from "@/features/musicbrainz/services/musicbrainz";
import { prisma } from "@/shared/lib/db";
import { logger } from "@/shared/utils/logger";
import { attachReleaseGroup } from "./ensureAlbumCached";
import { tryCacheCover } from "./ensureAlbumVisual";

const log = logger.context("recheckCovers");

// Newest first, so a new release gets its cover as soon as Cover Art Archive has one.
const BATCH = 30;

/**
 * Daily: retry covers for albums that show the gray vinyl.
 *
 * An album with a MusicBrainz ID gets its Cover Art Archive image once someone
 * uploads it. An album without one (kept from Discogs) is first searched on
 * MusicBrainz by title and artist and linked when found. Covers only ever come
 * from Cover Art Archive: an album without a MusicBrainz ID is never fetched.
 * Albums still without a cover are tried again the next day.
 *
 * @throws On database errors.
 */
export async function recheckCovers() {
    const albums = await prisma.album.findMany({
        where: { cachedArtworkUrl: null },
        orderBy: { cachedAt: "desc" },
        take: BATCH,
    });

    let cached = 0;
    for (let album of albums) {
        if (!album.musicbrainzReleaseGroupId) {
            try {
                const mbid = await searchReleaseGroup(album.title, album.artist);
                if (!mbid) continue;
                const linked = await attachReleaseGroup(album, mbid);
                if (!linked) {
                    log.warn("Another album already has this release group; merge them", { albumId: album.id, mbid });
                    continue;
                }
                log.info("Linked album to MusicBrainz", { albumId: album.id, mbid });
                album = linked;
            } catch (error) {
                if (!(error instanceof MusicBrainzError)) throw error;
                log.warn("MusicBrainz lookup failed", { albumId: album.id, status: error.status });
                continue;
            }
        }
        if ((await tryCacheCover(album)).cachedArtworkUrl) cached++;
    }
    log.info("Re-checked covers", { checked: albums.length, cached });
}
