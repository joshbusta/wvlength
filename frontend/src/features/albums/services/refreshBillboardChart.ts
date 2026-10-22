import "server-only";
import { fetchBillboard200 } from "./billboard";
import { logger } from "@/shared/utils/logger";
import { getDiscogsMaster, getDiscogsRelease, DiscogsMasterError, searchDiscogsId } from "@/features/discogs/services/getDiscogsMaster";
import { ensureReleaseCached, resolveCachedAlbum } from "./ensureAlbumCached";
import { ensureAlbumVisual } from "./ensureAlbumVisual";
import type { Album } from "@/generated/prisma/client";
import { prisma } from "@/shared/lib/db";

/**
 * Replace the homepage Billboard set with the current top 10.
 * 
 * Resolves each chart row to a Discogs master or release, 
 * then caches artwork and the vinyl hex through `ensureAlbumVisual`. 
 * An album is inserted only when that call returns `dominantColor`
 * and `cachedArtworkUrl`.
 * A later run reuses those fields when the Discogs artwork URL is unchanged.
 * 
 * The `BillboardAlbum` table is replaced in one transaction after at least one album is ready.
 * A failed Billboard fetch, an empty chart, a Discogs 429, or zero ready albums returns without
 * changing the table.
 * One album that cannot be resolved or cached is skipped.
 * 
 * @returns Nothing. The homepage reads `BillboardAlbum` on the next request.
 * @throws When a Discogs or database error is not a per-album miss or a 429.
 * Visual failures are logged and skipped. 
 */
const log = logger.context("refreshBillboardChart");

export async function refreshBillboardChart() {
    let chart;
    try {
        chart = await fetchBillboard200(10);
    } catch (error) {
        log.error("Billboard fetch failed. Keeping the current homepage set", error);
        return;
    }

    if (chart.length === 0) {
        log.warn("Billboard returned no albums. Keeping the current homepage set");
        return;
    }

    log.info("Fetched Billboard names", { count: chart.length});
    const rows: {name: string, artist: string, albumId: string }[] = [];
    const seenAlbumIds = new Set<string>();

    function pushCached(
        album: { name: string; artist: string },
        cached: { id: string},
        ids: { discogsMasterId?: number | null; discogsReleaseId?: number | null },
    ) {
        if (seenAlbumIds.has(cached.id)) {
            log.warn("Skipping chart album; duplicate found", {
                name:album.name,
                artist: album.artist,
            });
            return;
        }
        seenAlbumIds.add(cached.id);
        rows.push({ name: album.name, artist: album.artist ,albumId: cached.id });
        log.info("Cached Discogs album", { billboardName: album.name, albumId: cached.id, ...ids });
    }

    async function cacheVisual(album: Album): Promise <Album | null> {
        const visual = await ensureAlbumVisual(album);
        if (!visual.dominantColor || !visual.cachedArtworkUrl) return null;
        return visual;
    }

    for (const album of chart) {
        
        try {
            const masterId = await searchDiscogsId(album.name, album.artist, "master");

            if (masterId != null) {
                const master = await getDiscogsMaster(masterId);
                const cached = await resolveCachedAlbum(master);
                let visual: Album | null;
                try {
                    visual = await cacheVisual(cached);
                } catch (error) {
                    log.warn("Skipping chart album; visual cache failed", {
                        name: album.name, 
                        artist: album.artist,
                        error,
                    });
                    continue;
                }
                if (!visual) {
                    log.warn("Skipping chart album; artwork was not cached", { name: album.name, artist: album.artist });
                    continue;
                }
                pushCached(album, visual, { discogsMasterId: visual.discogsMasterId})
                continue;
            }

            const releaseId = await searchDiscogsId(album.name, album.artist, "release");
            if (releaseId == null) {
                log.warn ("Skipping chart album; no Discogs master or release", {
                    name: album.name,
                    artist: album.artist,
                });
                continue;
            }
            const release = await getDiscogsRelease(releaseId);

            if (release.master_id > 0) {
                const master = await getDiscogsMaster(release.master_id);
                const cached = await resolveCachedAlbum(master);
                log.info("Resolved release to master", {
                    billboardName: album.name,
                    discogsReleaseId: release.id,
                    discogsMasterId: master.id,
                });
                let visual: Album | null;
                try {
                    visual = await cacheVisual(cached);
                } catch (error) {
                    log.warn("Skipping chart album; visual cache failed", {
                        name: album.name, 
                        artist: album.artist,
                        error,
                    });
                    continue;
                }
                if (!visual) {
                    log.warn("Skipping chart album; artwork was not cached", { name: album.name, artist: album.artist });
                    continue;
                }
                pushCached(album, visual, { discogsMasterId: visual.discogsMasterId });
                continue;
            }

            const cached = await ensureReleaseCached(release);
            let visual: Album | null;
            try {
                visual = await cacheVisual(cached);
            } catch (error) {
                log.warn("Skipping chart album; visual cache failed", {
                    name: album.name, 
                    artist: album.artist,
                    error,
                });
                continue;
            }
            if (!visual) {
                log.warn("Skipping chart album; artwork was not cached", { name: album.name, artist: album.artist });
                continue;
            }
            pushCached(album, visual, { discogsReleaseId: visual.discogsReleaseId });
        } catch (error) {
            if (error instanceof DiscogsMasterError && error.status == 429) {
                log.error("Discogs rate limit. Keeping the current homepage set", error);
                return;
            }
            if (error instanceof DiscogsMasterError) {
                log.warn("Skipping chart album; master fetch failed", {
                    name: album.name,
                    artist: album.artist,
                    status: error.status,
                });
                continue;
            }
            throw error;
        }
    }

    

    if (rows.length === 0) {
        log.warn("No albums resolved. Keeping the current homepage set");
        return;
    }
    await prisma.$transaction([
        prisma.billboardAlbum.deleteMany(),
        prisma.billboardAlbum.createMany({ data: rows}),
    ]);

    log.info("Replaced homepage set", { count: rows.length });
}

