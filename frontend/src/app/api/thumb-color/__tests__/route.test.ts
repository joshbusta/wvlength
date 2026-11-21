/**
 * Thumb color route — host validation, cache headers, failure status.
 * The color service itself is covered by thumbColor.test.ts.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const { getThumbColor } = vi.hoisted(() => ({ getThumbColor: vi.fn() }));
vi.mock("@/features/albums/services/thumbColor", () => ({ getThumbColor }));

import { GET } from "../route";

const req = (u?: string) =>
  new Request(`http://localhost/api/thumb-color${u ? `?u=${encodeURIComponent(u)}` : ""}`);

describe("GET /api/thumb-color", () => {
  beforeEach(() => {
    getThumbColor.mockReset();
  });

  it("returns the color with an immutable cache header", async () => {
    getThumbColor.mockResolvedValueOnce("#e02040");

    const res = await GET(req("https://i.scdn.co/image/abc"));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ color: "#e02040" });
    expect(res.headers.get("Cache-Control")).toContain("immutable");
  });

  it.each([
    ["missing", undefined],
    ["non-Spotify host", "https://evil.com/x.jpg"],
    ["Discogs host (no longer allowed)", "https://i.discogs.com/x.jpg"],
    ["plain http", "http://i.scdn.co/image/x"],
    ["not a URL", "nope"],
  ])("rejects %s with 400", async (_label, u) => {
    const res = await GET(req(u));

    expect(res.status).toBe(400);
    expect(getThumbColor).not.toHaveBeenCalled();
  });

  it("returns 502 when the thumbnail can't be read", async () => {
    getThumbColor.mockRejectedValueOnce(new Error("boom"));

    const res = await GET(req("https://i.scdn.co/image/broken"));

    expect(res.status).toBe(502);
  });
});
