/**
 * MusicBrainz client — request queue, 503 retry, and Spotify → release-group resolution.
 *
 * Proves calls are spaced at least 1s apart, 503s are retried and other errors
 * aren't, and a barcode that lands on a differently titled release group
 * falls back to the fielded title + artist search.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("server-only", () => ({}));

import {
    getReleaseGroup,
    getReleaseGroupTracks,
    isMbid,
    searchReleaseGroup,
    resolveReleaseGroupId,
    coverArtUrl,
    MusicBrainzError,
} from "../musicbrainz";

const mockFetch = vi.fn();
global.fetch = mockFetch;

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number, headers: Record<string, string> = {}) => ({
    ok: false,
    status,
    headers: new Headers(headers),
    json: async () => ({}),
});
const urlOf = (call: number) => new URL(mockFetch.mock.calls[call][0] as string);

// The queue remembers its last request time across tests, so each test starts
// an hour later on the fake clock to never wait on the previous one.
let clock = Date.UTC(2026, 0, 1);

async function settle<T>(promise: Promise<T>): Promise<T> {
    await vi.runAllTimersAsync();
    return promise;
}

describe("musicbrainz client", () => {
    beforeEach(() => {
        clock += 3_600_000;
        vi.useFakeTimers({ now: clock });
        mockFetch.mockReset();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("fetches a release group with credits, genres, url-rels and releases and an identifying User-Agent", async () => {
        mockFetch.mockResolvedValueOnce(ok({ id: "rg-1", title: "GNX" }));

        const rg = await settle(getReleaseGroup("rg-1"));

        expect(rg.title).toBe("GNX");
        const url = urlOf(0);
        expect(url.pathname).toBe("/ws/2/release-group/rg-1");
        expect(url.searchParams.get("inc")).toBe("artist-credits+genres+url-rels+releases");
        expect(url.searchParams.get("fmt")).toBe("json");
        expect(mockFetch.mock.calls[0][1].headers["User-Agent"]).toMatch(/^wvlength\//);
    });

    it("spaces concurrent requests at least 1s apart", async () => {
        mockFetch.mockResolvedValue(ok({ id: "rg", title: "x" }));

        const both = Promise.all([getReleaseGroup("a"), getReleaseGroup("b")]);
        await vi.advanceTimersByTimeAsync(0);
        expect(mockFetch).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(999);
        expect(mockFetch).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(1);
        expect(mockFetch).toHaveBeenCalledTimes(2);
        await both;
    });

    it("waits for Retry-After before retrying a 503", async () => {
        mockFetch
            .mockResolvedValueOnce(fail(503, { "Retry-After": "2", "X-RateLimit-Zone": "global" }))
            .mockResolvedValueOnce(ok({ id: "rg-1", title: "SOS" }));

        const result = getReleaseGroup("rg-1");
        await vi.advanceTimersByTimeAsync(0);
        expect(mockFetch).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(1999);
        expect(mockFetch).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(1);
        expect(mockFetch).toHaveBeenCalledTimes(2);
        expect((await result).title).toBe("SOS");
    });

    it("backs off 1s, 2s, 4s, 8s and gives up before passing the 20s budget", async () => {
        mockFetch.mockResolvedValue(fail(503, { "Retry-After": "1", "X-RateLimit-Zone": "global" }));

        const result = getReleaseGroup("rg-1").catch((e: unknown) => e);
        const callsAt = async (ms: number) => {
            await vi.advanceTimersByTimeAsync(ms);
            return mockFetch.mock.calls.length;
        };

        expect(await callsAt(0)).toBe(1); // t=0
        expect(await callsAt(1000)).toBe(2); // t=1s
        expect(await callsAt(1999)).toBe(2);
        expect(await callsAt(1)).toBe(3); // t=3s
        expect(await callsAt(4000)).toBe(4); // t=7s
        expect(await callsAt(8000)).toBe(5); // t=15s; a 16s wait would pass 20s
        await vi.runAllTimersAsync();

        const error = await result;
        expect(error).toBeInstanceOf(MusicBrainzError);
        expect((error as MusicBrainzError).status).toBe(503);
        expect(mockFetch).toHaveBeenCalledTimes(5);
    });

    it("retries a 503 and then succeeds", async () => {
        mockFetch.mockResolvedValueOnce(fail(503)).mockResolvedValueOnce(ok({ id: "rg-1", title: "SOS" }));

        const rg = await settle(getReleaseGroup("rg-1"));

        expect(rg.title).toBe("SOS");
        expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it("throws a MusicBrainzError on 404 without retrying", async () => {
        mockFetch.mockResolvedValueOnce(fail(404));

        const error = await settle(getReleaseGroup("missing").catch((e: unknown) => e));

        expect(error).toBeInstanceOf(MusicBrainzError);
        expect((error as MusicBrainzError).status).toBe(404);
        expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it("searches with an escaped fielded query and returns only an exact title match", async () => {
        mockFetch.mockResolvedValueOnce(
            ok({
                "release-groups": [
                    { id: "live", title: "WOR$T GIRL AT COACHELLA" },
                    { id: "album", title: "WOR$T GIRL IN AMERICA" },
                ],
            }),
        );

        const id = await settle(searchReleaseGroup("WOR$T GIRL IN AMERICA", "Slayyyter"));

        expect(id).toBe("album");
        expect(urlOf(0).searchParams.get("query")).toBe(
            'releasegroup:"WOR\\$T GIRL IN AMERICA" AND artist:"Slayyyter" AND primarytype:(album OR ep)',
        );
    });

    it("returns null when no search result has the same title", async () => {
        mockFetch.mockResolvedValueOnce(ok({ "release-groups": [{ id: "x", title: "Something Else" }] }));

        expect(await settle(searchReleaseGroup("Satellites", "Frost Children"))).toBeNull();
    });

    it("searches albums and EPs only, so a title track's single is never picked", async () => {
        mockFetch.mockResolvedValueOnce(ok({ "release-groups": [] }));

        await settle(searchReleaseGroup("Thriller", "Michael Jackson"));

        expect(urlOf(0).searchParams.get("query")).toContain("AND primarytype:(album OR ep)");
    });

    it("prefers the studio album over a live album or compilation with the same title", async () => {
        mockFetch.mockResolvedValueOnce(
            ok({
                "release-groups": [
                    { id: "rg-live", title: "Thriller", "primary-type": "Album", "secondary-types": ["Live"] },
                    { id: "rg-studio", title: "Thriller", "primary-type": "Album" },
                ],
            }),
        );

        expect(await settle(searchReleaseGroup("Thriller", "Michael Jackson"))).toBe("rg-studio");
    });

    it.each([
        ["화양연화", "쩔어"],
        ["÷", "×"],
    ])("doesn't treat %s and %s as the same title", async (wanted, other) => {
        mockFetch.mockResolvedValueOnce(
            ok({ "release-groups": [{ id: "other", title: other }, { id: "wanted", title: wanted }] }),
        );

        expect(await settle(searchReleaseGroup(wanted, "x"))).toBe("wanted");
    });

    it("resolves by barcode when the release group title matches, ignoring case and punctuation", async () => {
        mockFetch.mockResolvedValueOnce(
            ok({ releases: [{ id: "r1", title: "Short N’ Sweet", "release-group": { id: "rg-sns", title: "Short N’ Sweet" } }] }),
        );

        const id = await settle(
            resolveReleaseGroupId({ upc: "602465000000", title: "Short n' Sweet", artist: "Sabrina Carpenter" }),
        );

        expect(id).toBe("rg-sns");
        expect(mockFetch).toHaveBeenCalledTimes(1);
        expect(urlOf(0).searchParams.get("query")).toBe("barcode:602465000000");
    });

    it("falls back to title search when the barcode lands on a differently titled release group", async () => {
        mockFetch
            .mockResolvedValueOnce(
                ok({
                    releases: [
                        { id: "r1", title: "THE ANTHOLOGY", "release-group": { id: "rg-anth", title: "THE TORTURED POETS DEPARTMENT: THE ANTHOLOGY" } },
                    ],
                }),
            )
            .mockResolvedValueOnce(
                ok({ "release-groups": [{ id: "rg-ttpd", title: "THE TORTURED POETS DEPARTMENT" }] }),
            );

        const id = await settle(
            resolveReleaseGroupId({ upc: "1", title: "THE TORTURED POETS DEPARTMENT", artist: "Taylor Swift" }),
        );

        expect(id).toBe("rg-ttpd");
        expect(urlOf(1).pathname).toBe("/ws/2/release-group");
    });

    it("goes straight to title search without a barcode", async () => {
        mockFetch.mockResolvedValueOnce(ok({ "release-groups": [{ id: "rg-dj", title: "Hardcore Software" }] }));

        const id = await settle(resolveReleaseGroupId({ title: "Hardcore Software", artist: "dj_dave" }));

        expect(id).toBe("rg-dj");
        expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it("takes the tracklist from the earliest official release, numbering by position not vinyl side", async () => {
        mockFetch.mockResolvedValueOnce(
            ok({ media: [{ position: 1, tracks: [{ number: "A1", position: 1, title: "wacced out murals", length: 317_000 }] }] }),
        );

        const tracks = await settle(
            getReleaseGroupTracks({
                id: "rg",
                title: "GNX",
                releases: [
                    { id: "promo", title: "GNX", status: "Promotion", date: "2024-11-01" },
                    { id: "later", title: "GNX", status: "Official", date: "2025-02-01" },
                    { id: "first", title: "GNX", status: "Official", date: "2024-11-22" },
                ],
            }),
        );

        expect(urlOf(0).pathname).toBe("/ws/2/release/first");
        expect(urlOf(0).searchParams.get("inc")).toBe("recordings");
        expect(tracks).toEqual([{ position: "1", title: "wacced out murals", durationMs: 317_000 }]);
    });

    it("prefixes positions with the disc number on multi-disc releases", async () => {
        mockFetch.mockResolvedValueOnce(
            ok({
                media: [
                    { position: 1, tracks: [{ number: "A1", position: 1, title: "A", length: null }] },
                    { position: 2, tracks: [{ number: "C1", position: 1, title: "B", length: 1000 }] },
                ],
            }),
        );

        const tracks = await settle(
            getReleaseGroupTracks({ id: "rg", title: "x", releases: [{ id: "r", title: "x" }] }),
        );

        expect(tracks.map((t) => t.position)).toEqual(["1-1", "2-1"]);
    });

    it("returns no tracks, without a request, when the group has no releases", async () => {
        expect(await getReleaseGroupTracks({ id: "rg", title: "x", releases: [] })).toEqual([]);
        expect(mockFetch).not.toHaveBeenCalled();
    });

    it("recognizes MBIDs", () => {
        expect(isMbid("3c38c1ce-6fe4-4b72-966c-5d8f8d90a86b")).toBe(true);
        expect(isMbid("8883")).toBe(false);
        expect(isMbid("3C38C1CE-6FE4-4B72-966C-5D8F8D90A86B")).toBe(false);
    });

    it("builds Cover Art Archive URLs", () => {
        expect(coverArtUrl("rg-1")).toBe("https://coverartarchive.org/release-group/rg-1/front-500");
        expect(coverArtUrl("rg-1", 250)).toBe("https://coverartarchive.org/release-group/rg-1/front-250");
    });
});
