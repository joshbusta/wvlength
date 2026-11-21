import "server-only";

import { withRetry } from "@/shared/utils/retry";
import type {
    MbRelease,
    MbReleaseGroup,
    MbReleaseGroupSearchResponse,
    MbReleaseSearchResponse,
} from "../types";

// MusicBrainz asks for an identifying User-Agent with a contact URL.
const USER_AGENT = "wvlength/1.0.0 ( https://wvlength.com )";
const MIN_INTERVAL_MS = 1000;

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
        if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
        lastRequestAt = Date.now();
        return fn();
    });
    queue = run.catch(() => {});
    return run;
}

async function mbGet<T>(path: string, params: Record<string, string>): Promise<T> {
    const url = new URL(`https://musicbrainz.org/ws/2/${path}`);
    url.searchParams.set("fmt", "json");
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

    // Each retry goes back through the queue, so retries also respect the spacing.
    return withRetry(
        () =>
            enqueue(async () => {
                const res = await fetch(url.toString(), {
                    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
                    cache: "no-store",
                });
                if (!res.ok) {
                    throw new MusicBrainzError(`MusicBrainz API error: ${res.status}`, res.status);
                }
                return res.json() as Promise<T>;
            }),
        {
            delayMs: 2000,
            shouldRetry: (error) => error instanceof MusicBrainzError && error.status === 503,
        },
    );
}

// Compare titles across sources: ignore case, accents and punctuation
// ("Short n' Sweet" vs "Short N’ Sweet").
function sameTitle(a: string, b: string): boolean {
    const norm = (s: string) =>
        s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
    return norm(a) === norm(b);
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
 * flattened across discs. Empty when the group has no releases.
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
            position: multiDisc ? `${medium.position}-${track.number}` : track.number,
            title: track.title,
            durationMs: track.length,
        })),
    );
}

/** Release-group ID whose title matches exactly (normalized), or null. */
export async function searchReleaseGroup(title: string, artist: string): Promise<string | null> {
    const data = await mbGet<MbReleaseGroupSearchResponse>("release-group", {
        query: `releasegroup:"${escapeLucene(title)}" AND artist:"${escapeLucene(artist)}"`,
        limit: "10",
    });
    return data["release-groups"].find((rg) => sameTitle(rg.title, title))?.id ?? null;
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
