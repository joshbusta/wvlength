/**
 * loadAlbumForPage — album page cache policy.
 *
 * Proves a metadata failure returns null, a visual failure returns the
 * metadata row, and a successful visual write returns that updated row.
 *
 * Out of scope: Discogs fetches, JPEG bytes, and R2 uploads.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { Album } from "@/generated/prisma/client";
import type { DiscogsMaster } from "@/features/discogs/types";

vi.mock("server-only", () => ({}));

const mockEnsureAlbumCached = vi.fn();
const mockEnsureAlbumVisual = vi.fn();

vi.mock("../ensureAlbumCached", () => ({
  ensureAlbumCached: (...args: unknown[]) => mockEnsureAlbumCached(...args),
}));

vi.mock("../ensureAlbumVisual", () => ({
  ensureAlbumVisual: (...args: unknown[]) => mockEnsureAlbumVisual(...args),
}));

import { loadAlbumForPage } from "../loadAlbumForPage";

const master = { id: 123 } as DiscogsMaster;

function metadataAlbum(): Album {
  return {
    id: "album_1",
    discogsMasterId: 123,
    discogsReleaseId: null,
    title: "Test",
    artist: "Artist",
    artworkUrl: "https://i.discogs.com/example.jpg",
    cachedAt: new Date("2026-10-01T00:00:00.000Z"),
    dominantColor: null,
    cachedArtworkUrl: null,
    visualCachedAt: null,
  } as Album;
}

function visualAlbum(): Album {
  return {
    ...metadataAlbum(),
    dominantColor: "#e02040",
    cachedArtworkUrl: "https://cdn.example/albums/album_1.jpg?v=1",
    visualCachedAt: new Date("2026-10-06T00:00:00.000Z"),
  };
}

describe("loadAlbumForPage", () => {
  beforeEach(() => {
    mockEnsureAlbumCached.mockReset();
    mockEnsureAlbumVisual.mockReset();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns null when metadata caching throws and does not cache a visual", async () => {
    mockEnsureAlbumCached.mockRejectedValue(new Error("db down"));

    const result = await loadAlbumForPage(master);

    expect(result).toBeNull();
    expect(mockEnsureAlbumCached).toHaveBeenCalledWith(master);
    expect(mockEnsureAlbumVisual).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining("Failed to cache album"),
      expect.objectContaining({ masterId: 123 }),
    );
  });

  it("returns the metadata row when visual caching throws", async () => {
    const album = metadataAlbum();
    mockEnsureAlbumCached.mockResolvedValue(album);
    mockEnsureAlbumVisual.mockRejectedValue(new Error("r2 down"));

    const result = await loadAlbumForPage(master);

    expect(result).toBe(album);
    expect(mockEnsureAlbumVisual).toHaveBeenCalledWith(album);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining("Failed to cache album visual"),
      expect.objectContaining({ masterId: 123, albumId: "album_1" }),
    );
  });

  it("returns the visual row when both writes succeed", async () => {
    const album = metadataAlbum();
    const visual = visualAlbum();
    mockEnsureAlbumCached.mockResolvedValue(album);
    mockEnsureAlbumVisual.mockResolvedValue(visual);

    const result = await loadAlbumForPage(master);

    expect(result).toBe(visual);
    expect(mockEnsureAlbumCached).toHaveBeenCalledWith(master);
    expect(mockEnsureAlbumVisual).toHaveBeenCalledWith(album);
    expect(console.warn).not.toHaveBeenCalled();
  });
});