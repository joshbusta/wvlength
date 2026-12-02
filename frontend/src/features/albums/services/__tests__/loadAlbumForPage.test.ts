/**
 * loadAlbumForPage — album page cache policy.
 *
 * Proves an unknown id returns null without touching visuals (the page 404s),
 * a visual failure returns the stored row, and a successful visual write
 * returns that updated row.
 *
 * Out of scope: JPEG bytes and R2 uploads.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { Album } from "@/generated/prisma/client";

vi.mock("server-only", () => ({}));

const mockFindUnique = vi.fn();
const mockEnsureAlbumVisual = vi.fn();

vi.mock("@/shared/lib/db", () => ({
  prisma: { album: { findUnique: (...args: unknown[]) => mockFindUnique(...args) } },
}));

vi.mock("../ensureAlbumVisual", () => ({
  ensureAlbumVisual: (...args: unknown[]) => mockEnsureAlbumVisual(...args),
}));

import { loadAlbumForPage } from "../loadAlbumForPage";

const MBID = "3c38c1ce-6fe4-4b72-966c-5d8f8d90a86b";

function metadataAlbum(): Album {
  return {
    id: "album_1",
    musicbrainzReleaseGroupId: MBID,
    title: "Test",
    artist: "Artist",
    artworkUrl: `https://coverartarchive.org/release-group/${MBID}/front-500`,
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
    mockFindUnique.mockReset();
    mockEnsureAlbumVisual.mockReset();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns null for an unknown id and does not cache a visual", async () => {
    mockFindUnique.mockResolvedValue(null);

    await expect(loadAlbumForPage("missing")).resolves.toBeNull();
    expect(mockFindUnique).toHaveBeenCalledWith({ where: { id: "missing" } });
    expect(mockEnsureAlbumVisual).not.toHaveBeenCalled();
  });

  it("returns the stored row when visual caching throws", async () => {
    const album = metadataAlbum();
    mockFindUnique.mockResolvedValue(album);
    mockEnsureAlbumVisual.mockRejectedValue(new Error("r2 down"));

    const result = await loadAlbumForPage("album_1");

    expect(result).toBe(album);
    expect(mockEnsureAlbumVisual).toHaveBeenCalledWith(album);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining("Failed to cache album visual"),
      expect.objectContaining({ albumId: "album_1" }),
    );
  });

  it("returns the visual row when the visual write succeeds", async () => {
    const album = metadataAlbum();
    const visual = visualAlbum();
    mockFindUnique.mockResolvedValue(album);
    mockEnsureAlbumVisual.mockResolvedValue(visual);

    const result = await loadAlbumForPage("album_1");

    expect(result).toBe(visual);
    expect(mockEnsureAlbumVisual).toHaveBeenCalledWith(album);
    expect(console.warn).not.toHaveBeenCalled();
  });
});
