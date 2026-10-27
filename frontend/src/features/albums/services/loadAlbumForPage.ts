import "server-only";
import type { DiscogsMaster } from "@/features/discogs/types";
import type { Album } from "@/generated/prisma/client";
import { logger } from "@/shared/utils/logger";
import { ensureAlbumVisual } from "./ensureAlbumVisual";
import { ensureAlbumCached } from "./ensureAlbumCached";

const log = logger.context("loadAlbumForPage");

/**
 * Cache a Discogs master for the album page.
 * 
 * Saves metadata first, then artwork and the vinyl hex.
 * The two writes fail independently.
 * A visual failure is logged and the metadata row is returned with
 * `dominantColor` and `cachedArtworkUrl` still unset.
 * A metadata failure is logged and returns null, page skips reviews.
 * 
 * `ensureAlbumCached` clears visual fields when Discogs artwork URL changes.
 * `ensureAlbumVisual` fills them, returns same row when fields already set
 * or master has no artwork.
 * 
 * @param master Discogs master already loaded for this request.
 * @returns The album row for reviews and visuals,
 * or null when metadata could not be saved.
 */
export async function loadAlbumForPage(master: DiscogsMaster): Promise<Album | null> {
    let album: Album;
    try {
        album = await ensureAlbumCached(master);
    } catch (error) {
        log.warn("Failed to cache album", {masterId: master.id, error });
        return null;
    }
    try {
        return await ensureAlbumVisual(album);
    } catch (error) {
        log.warn("Failed to cache album visual", {
            masterId: master.id,
            albumId: album.id,
            error,
        });
        return album;
    }
}