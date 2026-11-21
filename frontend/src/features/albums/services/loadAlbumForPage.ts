import "server-only";
import type { Album } from "@/generated/prisma/client";
import { logger } from "@/shared/utils/logger";
import { ensureAlbumVisual } from "./ensureAlbumVisual";
import { ensureReleaseGroupCached } from "./ensureAlbumCached";

const log = logger.context("loadAlbumForPage");

/**
 * Album row for the album page, keyed by MusicBrainz release group.
 *
 * Saves metadata first, then artwork and the vinyl hex.
 * The page renders entirely from the row, so a metadata failure throws
 * (a MusicBrainzError with status 404 means the MBID doesn't exist).
 * A visual failure is logged and the metadata row is returned with
 * `dominantColor` and `cachedArtworkUrl` still unset.
 *
 * @param mbid MusicBrainz release-group ID from the URL.
 * @returns The album row, with visuals when they could be cached.
 */
export async function loadAlbumForPage(mbid: string): Promise<Album> {
    const album = await ensureReleaseGroupCached(mbid);
    try {
        return await ensureAlbumVisual(album);
    } catch (error) {
        log.warn("Failed to cache album visual", { mbid, albumId: album.id, error });
        return album;
    }
}
