import "server-only";
import type { Album } from "@/generated/prisma/client";
import { MusicBrainzError, searchReleaseGroup } from "@/features/musicbrainz/services/musicbrainz";
import { prisma } from "@/shared/lib/db";
import { logger } from "@/shared/utils/logger";
import type { ChartEntry, ChartSource } from "../types";
import { billboardChart } from "./billboard";
import { ensureReleaseGroupCached } from "./ensureAlbumCached";
import { ensureAlbumVisual } from "./ensureAlbumVisual";

const log = logger.context("refreshBillboardChart");

// Swap for `listenBrainzChart` if parse.bot breaks or the app becomes commercial.
const chartSource: ChartSource = billboardChart;

const SET_SIZE = 10;
// Spare entries, to replace ones with no match or no cover.
const CANDIDATES = 30;

/** Album row with its cover and vinyl color cached, or null when the entry has no match or cover. */
async function prepareEntry(entry: ChartEntry): Promise<Album | null> {
    let album: Album;
    try {
        const mbid = entry.mbid ?? (await searchReleaseGroup(entry.name, entry.artist));
        if (!mbid) return null;
        album = await ensureReleaseGroupCached(mbid);
    } catch (error) {
        if (!(error instanceof MusicBrainzError)) throw error;
        log.warn("MusicBrainz lookup failed", { name: entry.name, status: error.status });
        return null;
    }
    try {
        const visual = await ensureAlbumVisual(album);
        return visual.dominantColor && visual.cachedArtworkUrl ? visual : null;
    } catch (error) {
        // Usually a 404: no Cover Art Archive image yet.
        log.warn("Cover not cached", { name: entry.name, albumId: album.id, error });
        return null;
    }
}

/**
 * Replace the homepage set with the chart's current top 10.
 *
 * Matches each entry to a MusicBrainz release group and caches its cover.
 * Entries without a match or cover are skipped and the next one is used.
 * The set is replaced in one transaction, only when 10 albums are ready;
 * otherwise last week's set stays. Albums prepared by a run that falls short are
 * kept, so the next run is faster.
 *
 * @throws On database errors.
 */
export async function refreshBillboardChart() {
    let chart: ChartEntry[];
    try {
        chart = await chartSource.fetchChart(CANDIDATES);
    } catch (error) {
        log.error("Chart fetch failed. Keeping the current homepage set", error);
        return;
    }

    const rows = new Map<string, { name: string; artist: string; albumId: string }>();
    for (const entry of chart) {
        const album = await prepareEntry(entry);
        if (!album) {
            log.warn("Skipping chart album; no match or cover", { name: entry.name, artist: entry.artist });
            continue;
        }
        rows.set(album.id, { name: entry.name, artist: entry.artist, albumId: album.id });
        if (rows.size === SET_SIZE) break;
    }

    if (rows.size < SET_SIZE) {
        log.warn("Too few albums ready. Keeping the current homepage set", { ready: rows.size });
        return;
    }
    await prisma.$transaction([
        prisma.billboardAlbum.deleteMany(),
        prisma.billboardAlbum.createMany({ data: [...rows.values()] }),
    ]);
    log.info("Replaced homepage set", { count: rows.size });
}
