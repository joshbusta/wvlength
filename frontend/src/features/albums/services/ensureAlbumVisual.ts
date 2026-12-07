import "server-only";
import { prisma } from "@/shared/lib/db";
import type { Album } from "@/generated/prisma/client";
import { prepareAlbumArt } from "./prepareAlbumArt";
import { uploadAlbumArt } from "./artworkStorage";
import { logger } from "@/shared/utils/logger";

const log = logger.context("ensureAlbumVisual");

function hasCachedVisual(album: Album) {
    return Boolean(album.dominantColor && album.cachedArtworkUrl && album.visualCachedAt);
}

/**
 * Cache album artwork in R2 and store the extracted vinyl color on the album row.
 * 
 * Pass the row returned by `ensureAlbumCached`, `ensureReleaseCached`, or
 * `resolveCachedAlbum`. This function reads `artworkUrl` and does not fetch
 * Discogs metadata.
 * 
 * Returns the same row when `artworkUrl` is missing, or when `dominantColor`,
 * `cachedArtworkUrl`, and `visualCachedAt` are already set.
 * Those three fields are written in one update after the JPEG upload succeeds.
 * A download, decode, or upload failure throws and leaves the row unchanged
 * so a later call can retry.
 * 
 * Callers must clear those three fields when `artworkUrl` changes.
 * Otherwise a later call treats the previous visual as fresh.
 * 
 * @param album : Album row whose `artworkUrl` is the current Discogs image, if any.
 * @returns The cached row, or `album` when there is nothing to do
 * @throws When the image download, decode, or R2 fails
 */

export async function ensureAlbumVisual(album: Album): Promise<Album> {
    if (!album.artworkUrl) {
        return album;
    }

    if (hasCachedVisual(album)) {
        return album;
    }

    const response = await fetch(album.artworkUrl, { headers: { "User-Agent": "wvlength/1.0.0" }, });
    if (!response.ok) {
        throw new Error(`Failed to download album artwork ${response.status}`);
    }

    const input = Buffer.from(await response.arrayBuffer());
    const { jpeg, dominantColor } = await prepareAlbumArt(input);
    const cachedArtworkUrl = await uploadAlbumArt(album.id, jpeg);

    return prisma.album.update({
        where: { id: album.id },
        data: { dominantColor, cachedArtworkUrl, visualCachedAt: new Date() },
    });
}

/**
 * `ensureAlbumVisual`, but a failure (usually a 404: Cover Art Archive has no
 * image yet) is logged and the row is returned unchanged. The album then shows
 * the gray vinyl until the daily re-check finds a cover.
 */
export async function tryCacheCover(album: Album): Promise<Album> {
    try {
        return await ensureAlbumVisual(album);
    } catch (error) {
        log.warn("Cover not cached yet", { albumId: album.id, error });
        return album;
    }
}
