import "server-only";
import type { Album } from "@/generated/prisma/client";
import { prisma } from "@/shared/lib/db";
import { logger } from "@/shared/utils/logger";
import { ensureAlbumVisual } from "./ensureAlbumVisual";

const log = logger.context("loadAlbumForPage");

/**
 * Album row for the album page, by our own Album.id.
 *
 * Rows are created by the import routes (/album/mb/[mbid], /album/spotify/[spotifyId]),
 * never here, so this never calls MusicBrainz. Artwork and the vinyl hex are
 * cached on the first view. A visual failure is logged and the row is returned
 * with `dominantColor` and `cachedArtworkUrl` still unset.
 *
 * @param id Album.id from the URL.
 * @returns The album row (with visuals when they could be cached), or null if no row has this id.
 */
export async function loadAlbumForPage(id: string): Promise<Album | null> {
    const album = await prisma.album.findUnique({ where: { id } });
    if (!album) return null;
    try {
        return await ensureAlbumVisual(album);
    } catch (error) {
        log.warn("Failed to cache album visual", { albumId: album.id, error });
        return album;
    }
}
