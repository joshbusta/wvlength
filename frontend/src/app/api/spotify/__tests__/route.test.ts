/**
 * Spotify search route — query validation, cache headers, error statuses.
 * The Spotify client itself is covered by spotify.test.ts.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const { searchAlbums } = vi.hoisted(() => ({ searchAlbums: vi.fn() }));
vi.mock("@/features/spotify/services/spotify", async () => {
  const actual = await vi.importActual<typeof import("@/features/spotify/services/spotify")>(
    "@/features/spotify/services/spotify"
  );
  return { SpotifyError: actual.SpotifyError, searchAlbums };
});
vi.mock("server-only", () => ({}));

import { GET } from "../route";
import { SpotifyError } from "@/features/spotify/services/spotify";

const req = (q?: string) =>
  new Request(`http://localhost/api/spotify${q === undefined ? "" : `?q=${encodeURIComponent(q)}`}`);

describe("GET /api/spotify", () => {
  beforeEach(() => {
    searchAlbums.mockReset();
  });

  it("returns results with a short shared cache header", async () => {
    searchAlbums.mockResolvedValueOnce([{ id: "a1", name: "GNX" }]);

    const res = await GET(req("gnx"));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ results: [{ id: "a1", name: "GNX" }] });
    expect(searchAlbums).toHaveBeenCalledWith("gnx");
    expect(res.headers.get("Cache-Control")).toContain("s-maxage=3600");
  });

  it.each([
    ["missing", undefined],
    ["empty", ""],
    ["whitespace", "   "],
  ])("rejects a %s query with 400", async (_label, q) => {
    const res = await GET(req(q));

    expect(res.status).toBe(400);
    expect(searchAlbums).not.toHaveBeenCalled();
  });

  it("passes through the Spotify status on API errors, without a cache header", async () => {
    searchAlbums.mockRejectedValueOnce(new SpotifyError("Rate limit exceeded. Please try again later.", 429));

    const res = await GET(req("gnx"));

    expect(res.status).toBe(429);
    expect((await res.json()).error).toContain("Rate limit");
    expect(res.headers.get("Cache-Control")).toBeNull();
  });

  it("returns 502 on unexpected failures", async () => {
    searchAlbums.mockRejectedValueOnce(new TypeError("fetch failed"));

    const res = await GET(req("gnx"));

    expect(res.status).toBe(502);
  });
});
