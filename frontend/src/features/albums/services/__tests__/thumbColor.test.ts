/**
 * getThumbColor — thumbnail download, downscale, dominant color, LRU.
 *
 * Proves a solid thumbnail becomes the quantized hex, and that a repeat
 * URL is served from memory without a second download.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import sharp from "sharp";

vi.mock("server-only", () => ({}));

import { getThumbColor } from "../thumbColor";

const mockFetch = vi.fn();
global.fetch = mockFetch;

async function solidPng(r: number, g: number, b: number) {
  return sharp({ create: { width: 150, height: 150, channels: 3, background: { r, g, b } } })
    .png()
    .toBuffer();
}

describe("getThumbColor", () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  it("returns the quantized hex for a solid thumbnail", async () => {
    const png = await solidPng(224, 32, 64);
    mockFetch.mockResolvedValueOnce({ ok: true, arrayBuffer: async () => png });

    const color = await getThumbColor("https://i.discogs.com/solid-red.jpg");

    expect(color).toBe("#e02040");
  });

  it("serves a repeated URL from cache without fetching again", async () => {
    const png = await solidPng(32, 96, 224);
    mockFetch.mockResolvedValueOnce({ ok: true, arrayBuffer: async () => png });

    const first = await getThumbColor("https://i.discogs.com/cached.jpg");
    const second = await getThumbColor("https://i.discogs.com/cached.jpg");

    expect(second).toBe(first);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("throws when the download fails", async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 404 });

    await expect(getThumbColor("https://i.discogs.com/missing.jpg")).rejects.toThrow("404");
  });
});
