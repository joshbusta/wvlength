/**
 * ensureReleaseGroupCached — MusicBrainz release group → Album row.
 *
 * Proves a stored album is returned without calling MusicBrainz, and a new
 * one is built from the group (credits, year, tracks,
 * Cover Art Archive URL) and upserted under the ID MusicBrainz returns.
 *
 * Out of scope: MusicBrainz HTTP (musicbrainz.test.ts) and visuals.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));

const { findUnique, upsert, update, createGenres, getReleaseGroup, getReleaseGroupTracks } = vi.hoisted(() => ({
  findUnique: vi.fn(),
  upsert: vi.fn(),
  update: vi.fn(),
  createGenres: vi.fn(),
  getReleaseGroup: vi.fn(),
  getReleaseGroupTracks: vi.fn(),
}));

vi.mock("@/shared/lib/db", () => ({ prisma: { album: { findUnique, upsert, update }, albumGenre: { createMany: createGenres } } }));
vi.mock("@/features/musicbrainz/services/musicbrainz", () => ({
  getReleaseGroup,
  getReleaseGroupTracks,
  coverArtUrl: (mbid: string) => `https://coverartarchive.org/release-group/${mbid}/front-500`,
}));

import { attachReleaseGroup, ensureReleaseGroupCached } from "../ensureAlbumCached";
import type { Album } from "@/generated/prisma/client";

const MBID = "3c38c1ce-6fe4-4b72-966c-5d8f8d90a86b";

describe("ensureReleaseGroupCached", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    upsert.mockImplementation(async ({ create }) => ({ id: "album_1", ...create }));
  });

  it("returns the stored album without calling MusicBrainz", async () => {
    const stored = { id: "album_1", musicbrainzReleaseGroupId: MBID };
    findUnique.mockResolvedValueOnce(stored);

    expect(await ensureReleaseGroupCached(MBID)).toBe(stored);
    expect(getReleaseGroup).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
  });

  it("builds a new album from the release group and its tracklist", async () => {
    findUnique.mockResolvedValueOnce(null);
    getReleaseGroup.mockResolvedValueOnce({
      id: MBID,
      title: "Finally (Remixes)",
      "first-release-date": "2024-05-31",
      "artist-credit": [
        { name: "Swedish House Mafia", joinphrase: " & " },
        { name: "Alicia Keys" },
      ],
      genres: [
        { name: "house", count: 1 },
        { name: "progressive house", count: 3 },
      ],
    });
    getReleaseGroupTracks.mockResolvedValueOnce([
      { position: "1", title: "Finally (Extended Mix)", durationMs: 245_400 },
      { position: "2", title: "Finally (Acapella)", durationMs: null },
    ]);

    await ensureReleaseGroupCached(MBID);

    expect(upsert).toHaveBeenCalledWith({
      where: { musicbrainzReleaseGroupId: MBID },
      update: {},
      create: {
        musicbrainzReleaseGroupId: MBID,
        title: "Finally (Remixes)",
        artist: "Swedish House Mafia & Alicia Keys",
        year: 2024,
        tracks: [
          { position: "1", title: "Finally (Extended Mix)", duration: "4:05" },
          { position: "2", title: "Finally (Acapella)" },
        ],
        artworkUrl: `https://coverartarchive.org/release-group/${MBID}/front-500`,
        discogsMasterId: null,
      },
    });
  });

  it("stores the Discogs master MusicBrainz links, unless another album has it", async () => {
    const discogs = { relations: [{ type: "discogs", url: { resource: "https://www.discogs.com/master/3728448" } }] };
    findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    getReleaseGroup.mockResolvedValueOnce({ id: MBID, title: "x", ...discogs });
    getReleaseGroupTracks.mockResolvedValueOnce([]);
    await ensureReleaseGroupCached(MBID);
    expect(upsert.mock.calls[0][0].create.discogsMasterId).toBe(3728448);

    findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "album_other" });
    getReleaseGroup.mockResolvedValueOnce({ id: MBID, title: "x", ...discogs });
    getReleaseGroupTracks.mockResolvedValueOnce([]);
    await ensureReleaseGroupCached(MBID);
    expect(upsert.mock.calls[1][0].create.discogsMasterId).toBeNull();
  });

  it("stores the group's genres as MusicBrainz genres, ignoring ones already stored", async () => {
    findUnique.mockResolvedValueOnce(null);
    getReleaseGroup.mockResolvedValueOnce({ id: MBID, title: "x", genres: [{ name: "house", count: 1 }] });
    getReleaseGroupTracks.mockResolvedValueOnce([]);

    await ensureReleaseGroupCached(MBID);

    expect(createGenres).toHaveBeenCalledWith({
      data: [{ albumId: "album_1", source: "musicbrainz", kind: "genre", name: "house" }],
      skipDuplicates: true,
    });
  });

  it("stores under the ID MusicBrainz returns when the requested one was merged", async () => {
    findUnique.mockResolvedValueOnce(null);
    getReleaseGroup.mockResolvedValueOnce({ id: "surviving-id", title: "x" });
    getReleaseGroupTracks.mockResolvedValueOnce([]);

    await ensureReleaseGroupCached("merged-id");

    expect(upsert.mock.calls[0][0].where).toEqual({ musicbrainzReleaseGroupId: "surviving-id" });
    expect(upsert.mock.calls[0][0].create.year).toBeNull();
  });
});

describe("attachReleaseGroup", () => {
  const discogsAlbum = { id: "album_d", discogsMasterId: 42, title: "Old Title" } as Album;

  beforeEach(() => {
    vi.clearAllMocks();
    getReleaseGroup.mockResolvedValue({ id: MBID, title: "New Title", genres: [{ name: "pop", count: 2 }] });
    getReleaseGroupTracks.mockResolvedValue([]);
    update.mockImplementation(async ({ data }) => ({ ...discogsAlbum, ...data }));
  });

  it("links the album, clears its old cover, and keeps its Discogs ID", async () => {
    findUnique.mockResolvedValueOnce(null);

    const linked = await attachReleaseGroup(discogsAlbum, MBID);

    const data = update.mock.calls[0][0].data;
    expect(update.mock.calls[0][0].where).toEqual({ id: "album_d" });
    expect(data).toMatchObject({
      musicbrainzReleaseGroupId: MBID,
      title: "New Title",
      artworkUrl: `https://coverartarchive.org/release-group/${MBID}/front-500`,
      dominantColor: null,
      cachedArtworkUrl: null,
      visualCachedAt: null,
    });
    // its own Discogs ID stays, even though MusicBrainz links none here
    expect(data.discogsMasterId).toBe(42);
    expect(linked?.discogsMasterId).toBe(42);
    expect(createGenres).toHaveBeenCalledWith(expect.objectContaining({ data: [expect.objectContaining({ albumId: "album_d", name: "pop" })] }));
  });

  it("changes nothing when another album already has the release group", async () => {
    findUnique.mockResolvedValueOnce({ id: "album_other" });

    expect(await attachReleaseGroup(discogsAlbum, MBID)).toBeNull();
    expect(update).not.toHaveBeenCalled();
    expect(createGenres).not.toHaveBeenCalled();
  });
});
