/**
 * Spotify client — Client Credentials token caching and album search.
 *
 * Proves the token is fetched once and reused until shortly before it
 * expires, search sends the album type and the 10-result cap, and API
 * failures surface as SpotifyError with the upstream status.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/config/env", () => ({
    env: { spotify: { clientId: "id", clientSecret: "secret", hasCredentials: true } },
}));

import { getAlbum, searchAlbums, SpotifyError } from "../spotify";

const mockFetch = vi.fn();
global.fetch = mockFetch;

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const tokenResponse = (value: string) => ok({ access_token: value, expires_in: 3600 });
const gnx = { id: "a1", name: "GNX", artists: [{ id: "kendrick", name: "Kendrick Lamar" }] };
const searchResponse = ok({ albums: { items: [gnx] } });

// The token cache outlives each test, so each one starts two hours later on the
// fake clock, past the previous test's token expiry.
let clock = Date.UTC(2026, 0, 1);

describe("spotify client", () => {
    beforeEach(() => {
        clock += 2 * 3_600_000;
        vi.useFakeTimers({ now: clock });
        mockFetch.mockReset();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("searches albums with the bearer token, album type and a limit of 10", async () => {
        mockFetch.mockResolvedValueOnce(tokenResponse("t1")).mockResolvedValueOnce(searchResponse);

        const albums = await searchAlbums("gnx kendrik");

        expect(albums).toEqual([gnx]);
        const [tokenUrl, tokenInit] = mockFetch.mock.calls[0];
        expect(tokenUrl).toBe("https://accounts.spotify.com/api/token");
        expect(tokenInit.headers.Authorization).toBe(`Basic ${Buffer.from("id:secret").toString("base64")}`);
        expect(tokenInit.body).toBe("grant_type=client_credentials");

        const [searchUrl, searchInit] = mockFetch.mock.calls[1];
        const url = new URL(searchUrl);
        expect(url.pathname).toBe("/v1/search");
        expect(url.searchParams.get("q")).toBe("gnx kendrik");
        expect(url.searchParams.get("type")).toBe("album");
        expect(url.searchParams.get("limit")).toBe("10");
        expect(searchInit.headers.Authorization).toBe("Bearer t1");
    });

    it("reuses the token until a minute before it expires, then fetches a new one", async () => {
        mockFetch
            .mockResolvedValueOnce(tokenResponse("t1"))
            .mockResolvedValueOnce(searchResponse)
            .mockResolvedValueOnce(searchResponse)
            .mockResolvedValueOnce(tokenResponse("t2"))
            .mockResolvedValueOnce(searchResponse);

        await searchAlbums("a");
        vi.advanceTimersByTime(58 * 60_000);
        await searchAlbums("b");
        expect(mockFetch.mock.calls[2][1].headers.Authorization).toBe("Bearer t1");

        vi.advanceTimersByTime(2 * 60_000);
        await searchAlbums("c");
        expect(mockFetch.mock.calls[3][0]).toBe("https://accounts.spotify.com/api/token");
        expect(mockFetch.mock.calls[4][1].headers.Authorization).toBe("Bearer t2");
    });

    it("collapses editions with the same name and artists, keeping the first", async () => {
        const album = (id: string, name: string, artistIds: string[]) => ({
            id,
            name,
            artists: artistIds.map((a) => ({ id: a, name: a })),
        });
        mockFetch.mockResolvedValueOnce(tokenResponse("t1")).mockResolvedValueOnce(
            ok({
                albums: {
                    items: [
                        album("explicit", "CHROMAKOPIA", ["tyler"]),
                        album("clean", "CHROMAKOPIA", ["tyler"]),
                        album("plus", "CHROMAKOPIA +", ["tyler"]),
                        album("other-artist", "CHROMAKOPIA", ["someone"]),
                    ],
                },
            }),
        );

        const albums = await searchAlbums("chromakopia");

        expect(albums.map((a) => a.id)).toEqual(["explicit", "plus", "other-artist"]);
    });

    it("throws a SpotifyError with the upstream status when search fails", async () => {
        mockFetch.mockResolvedValueOnce(tokenResponse("t1")).mockResolvedValueOnce({ ok: false, status: 429 });

        const error = await searchAlbums("x").catch((e: unknown) => e);

        expect(error).toBeInstanceOf(SpotifyError);
        expect((error as SpotifyError).status).toBe(429);
        expect((error as SpotifyError).message).toContain("Rate limit");
    });

    it("fetches one album, including its UPC", async () => {
        mockFetch
            .mockResolvedValueOnce(tokenResponse("t1"))
            .mockResolvedValueOnce(ok({ ...gnx, external_ids: { upc: "602475000000" } }));

        const album = await getAlbum("a1");

        expect(new URL(mockFetch.mock.calls[1][0]).pathname).toBe("/v1/albums/a1");
        expect(album.external_ids?.upc).toBe("602475000000");
    });

    it("throws a SpotifyError when the token request is rejected", async () => {
        mockFetch.mockResolvedValueOnce({ ok: false, status: 400 });

        const error = await searchAlbums("x").catch((e: unknown) => e);

        expect(error).toBeInstanceOf(SpotifyError);
        expect((error as SpotifyError).status).toBe(400);
    });
});
