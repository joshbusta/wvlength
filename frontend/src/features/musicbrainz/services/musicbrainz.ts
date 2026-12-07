import "server-only";

import { logger } from "@/shared/utils/logger";
import type {
    MbRelease,
    MbReleaseGroup,
    MbReleaseGroupSearchResponse,
    MbReleaseSearchResponse,
} from "../types";

// MusicBrainz asks for an identifying User-Agent with a contact URL.
const USER_AGENT = "wvlength/1.0.0 ( https://wvlength.com )";
const MIN_INTERVAL_MS = 1000;
// 503 retries back off 1s, 2s, 4s, 8s (never less than Retry-After) and stop
// once the next wait would pass the budget. Overload runs of 6s+ were common
// in testing; 20s rides out runs of about 15s.
const RETRY_BUDGET_MS = 20_000;

const log = logger.context("musicbrainz");
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class MusicBrainzError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
        this.name = "MusicBrainzError";
    }
}

// One request at a time, at least MIN_INTERVAL_MS apart. MusicBrainz rate-limits
// per IP at about 1 req/s and answers 503 when exceeded. This queue is per
// server instance, not global (see ARCHITECTURE.md).
let lastRequestAt = 0;
let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const run = queue.then(async () => {
        const wait = lastRequestAt + MIN_INTERVAL_MS - Date.now();
        if (wait > 0) await sleep(wait);
        lastRequestAt = Date.now();
        return fn();
    });
    queue = run.catch(() => {});
    return run;
}

/** Retry-After in ms (MusicBrainz sends whole seconds), or 0 when absent. */
function retryAfterMs(res: Response): number {
    const seconds = Number(res.headers.get("Retry-After"));
    return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 0;
}

async function mbGet<T>(path: string, params: Record<string, string>): Promise<T> {
    const url = new URL(`https://musicbrainz.org/ws/2/${path}`);
    url.searchParams.set("fmt", "json");
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

    const startedAt = Date.now();
    for (let attempt = 1; ; attempt++) {
        // Every attempt goes back through the queue, so retries keep the 1s spacing.
        const res = await enqueue(() =>
            fetch(url.toString(), {
                headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
                cache: "no-store",
            }),
        );
        if (res.ok) return res.json() as Promise<T>;

        // 503 is MusicBrainz declining the request. X-RateLimit-Zone says why:
        // "global" or "search" = their servers are overloaded, "per-ip" = we're
        // over 1 req/s. Retrying before Retry-After almost always fails again.
        const zone = res.headers.get("X-RateLimit-Zone");
        const wait = Math.max(retryAfterMs(res), 1000 * 2 ** (attempt - 1));
        const outOfTime = Date.now() - startedAt + wait > RETRY_BUDGET_MS;
        if (res.status !== 503 || outOfTime) {
            if (res.status === 503) log.warn("Giving up after 503s", { path, attempt, zone });
            throw new MusicBrainzError(`MusicBrainz API error: ${res.status}`, res.status);
        }
        log.warn("503, retrying", { path, attempt, zone, waitMs: wait });
        await sleep(wait);
    }
}

// Compare titles across sources: ignore case, accents and punctuation
// ("Short n' Sweet" vs "Short N’ Sweet"). Letters of any script count. Titles
// that are only symbols ("÷") have none left, so those must match exactly.
function sameTitle(a: string, b: string): boolean {
    const norm = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    return norm(a) ? norm(a) === norm(b) : a === b;
}

// Lucene-escape for fielded queries. `$` isn't a Lucene operator, but unescaped
// "WOR$T GIRL IN AMERICA" failed to match in the spike, so it's escaped too.
function escapeLucene(s: string): string {
    return s.replace(/([+\-&|!(){}[\]^"~*?:\\/$])/g, "\\$1");
}

const MBID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** True for a MusicBrainz ID (lowercase UUID), as used in album URLs. */
export function isMbid(value: string): boolean {
    return MBID_PATTERN.test(value);
}

export async function getReleaseGroup(mbid: string): Promise<MbReleaseGroup> {
    return mbGet<MbReleaseGroup>(`release-group/${mbid}`, {
        inc: "artist-credits+genres+url-rels+releases",
    });
}

/**
 * Tracklist of the group's earliest official release (else its first release),
 * flattened across discs. Positions are plain numbers ("2-3" on multi-disc),
 * never vinyl sides like "A1". Empty when the group has no releases.
 */
export async function getReleaseGroupTracks(
    rg: MbReleaseGroup,
): Promise<{ position: string; title: string; durationMs: number | null }[]> {
    const releases = rg.releases ?? [];
    const official = releases
        .filter((r) => r.status === "Official" && r.date)
        .sort((a, b) => a.date!.localeCompare(b.date!));
    const release = official[0] ?? releases[0];
    if (!release) return [];

    const data = await mbGet<MbRelease>(`release/${release.id}`, { inc: "recordings" });
    const multiDisc = data.media.length > 1;
    return data.media.flatMap((medium) =>
        medium.tracks.map((track) => ({
            position: multiDisc ? `${medium.position}-${track.position}` : String(track.position),
            title: track.title,
            durationMs: track.length,
        })),
    );
}

/**
 * Album or EP whose title matches exactly (normalized), or null. Singles are
 * excluded because a title track's single often outranks its album. Among equal
 * titles, the one with the fewest secondary types (Live, Compilation…) wins.
 */
export async function searchReleaseGroup(title: string, artist: string): Promise<string | null> {
    const data = await mbGet<MbReleaseGroupSearchResponse>("release-group", {
        query: `releasegroup:"${escapeLucene(title)}" AND artist:"${escapeLucene(artist)}" AND primarytype:(album OR ep)`,
        limit: "10",
    });
    const extraTypes = (rg: MbReleaseGroup) => rg["secondary-types"]?.length ?? 0;
    const matches = data["release-groups"].filter((rg) => sameTitle(rg.title, title));
    return matches.sort((a, b) => extraTypes(a) - extraTypes(b))[0]?.id ?? null;
}

/**
 * Map an album from another source (Spotify) to a MusicBrainz release group.
 * Barcode first. Its release group must have the same title, because a barcode
 * can belong to a compilation or anthology group (TTPD in the spike). Otherwise
 * fall back to a fielded title + artist search.
 */
export async function resolveReleaseGroupId(album: {
    upc?: string;
    title: string;
    artist: string;
}): Promise<string | null> {
    if (album.upc) {
        const data = await mbGet<MbReleaseSearchResponse>("release", {
            query: `barcode:${album.upc}`,
            limit: "5",
        });
        const match = data.releases.find(
            (r) => r["release-group"] && sameTitle(r["release-group"].title, album.title),
        );
        if (match?.["release-group"]) return match["release-group"].id;
    }
    return searchReleaseGroup(album.title, album.artist);
}

/** Cover Art Archive front image. Redirects to archive.org; 404 when there is no art. */
export function coverArtUrl(mbid: string, size: 250 | 500 | 1200 = 500): string {
    return `https://coverartarchive.org/release-group/${mbid}/front-${size}`;
}
