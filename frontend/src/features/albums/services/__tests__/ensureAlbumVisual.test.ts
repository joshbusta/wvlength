/**
 * ensureAlbumVisual — cache hit.
 *
 * Proves a row that already has a color, public URL, and visualCachedAt
 * is returned as-is. Does not download artwork or call R2.
 *
 * Out of scope: the first-time upload path and artwork URL invalidation.
 * Invalidation is covered by visualFieldsForArtworkChange in the metadata writers.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { Album } from "@/generated/prisma/client";

vi.mock("server-only", () => ({}));

const mockPrepare = vi.fn();
const mockUpload = vi.fn();
const mockUpdate = vi.fn();

vi.mock("../prepareAlbumArt", () => ({
  prepareAlbumArt: (...args: unknown[]) => mockPrepare(...args),
}));

vi.mock("../artworkStorage", () => ({
  uploadAlbumArt: (...args: unknown[]) => mockUpload(...args),
}));

vi.mock("@/shared/lib/db", () => ({
  prisma: {
    album: {
      update: (...args: unknown[]) => mockUpdate(...args),
    },
  },
}));

import { ensureAlbumVisual, tryCacheCover } from "../ensureAlbumVisual";

function freshAlbum(): Album {
  return {
    id: "album_1",
    discogsMasterId: 123,
    discogsReleaseId: null,
    title: "Test",
    artist: "Artist",
    artworkUrl: "https://i.discogs.com/example.jpg",
    cachedAt: new Date("2026-10-01T00:00:00.000Z"),
    dominantColor: "#e02040",
    cachedArtworkUrl: "https://cdn.example/albums/album_1.jpg?v=1",
    visualCachedAt: new Date("2026-10-06T00:00:00.000Z"),
  } as Album;
}

describe("ensureAlbumVisual", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(globalThis, "fetch");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns a fresh row without downloading or uploading", async () => {
    const album = freshAlbum();

    const result = await ensureAlbumVisual(album);

    expect(result).toBe(album);
    expect(fetch).not.toHaveBeenCalled();
    expect(mockPrepare).not.toHaveBeenCalled();
    expect(mockUpload).not.toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});

describe("tryCacheCover", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns the row unchanged when Cover Art Archive has no image yet", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 404 })));
    const album = { id: "album_2", artworkUrl: "https://coverartarchive.org/release-group/x/front-500" } as Album;

    await expect(tryCacheCover(album)).resolves.toBe(album);
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});
