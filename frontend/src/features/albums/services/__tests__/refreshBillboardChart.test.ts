/**
 * refreshBillboardChart — homepage set replacement.
 *
 * Proves a refresh deletes every previous BillboardAlbum row and inserts the
 * new set in one transaction, with only name, artist, and albumId (no rank).
 * Unresolved, uncached, and duplicate albums are skipped. A failed Billboard
 * fetch, an empty chart, a Discogs 429, or zero ready albums leaves the table alone.
 *
 * Out of scope: Discogs HTTP, R2 uploads, color extraction, and the cron route.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Album } from "@/generated/prisma/client";

vi.mock("server-only", () => ({}));

const mockFetchBillboard = vi.fn();
const mockSearchId = vi.fn();
const mockGetMaster = vi.fn();
const mockGetRelease = vi.fn();
const mockResolveCached = vi.fn();
const mockEnsureRelease = vi.fn();
const mockEnsureVisual = vi.fn();
const mockTransaction = vi.fn();
const mockDeleteMany = vi.fn();
const mockCreateMany = vi.fn();

vi.mock("@/shared/utils/logger", () => {
  const silent = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  return { logger: { context: () => silent } };
});

vi.mock("../billboard", () => ({
  fetchBillboard200: (...args: unknown[]) => mockFetchBillboard(...args),
}));

vi.mock("@/features/discogs/services/getDiscogsMaster", () => {
  class DiscogsMasterError extends Error {
    constructor(
      message: string,
      readonly status: number,
    ) {
      super(message);
    }
  }
  return {
    DiscogsMasterError,
    searchDiscogsId: (...args: unknown[]) => mockSearchId(...args),
    getDiscogsMaster: (...args: unknown[]) => mockGetMaster(...args),
    getDiscogsRelease: (...args: unknown[]) => mockGetRelease(...args),
  };
});

vi.mock("../ensureAlbumCached", () => ({
  resolveCachedAlbum: (...args: unknown[]) => mockResolveCached(...args),
  ensureReleaseCached: (...args: unknown[]) => mockEnsureRelease(...args),
}));

vi.mock("../ensureAlbumVisual", () => ({
  ensureAlbumVisual: (...args: unknown[]) => mockEnsureVisual(...args),
}));

vi.mock("@/shared/lib/db", () => ({
  prisma: {
    $transaction: (...args: unknown[]) => mockTransaction(...args),
    billboardAlbum: {
      deleteMany: (...args: unknown[]) => mockDeleteMany(...args),
      createMany: (...args: unknown[]) => mockCreateMany(...args),
    },
  },
}));

import { refreshBillboardChart } from "../refreshBillboardChart";
import { DiscogsMasterError } from "@/features/discogs/services/getDiscogsMaster";

type ChartEntry = { name: string; artist: string };

function chartOf(count: number): ChartEntry[] {
  return Array.from({ length: count }, (_, i) => ({ name: `Album ${i + 1}`, artist: `Artist ${i + 1}` }));
}

/** Master id derived from the chart name, so "Album 3" → 3. */
function masterIdFor(name: string): number {
  return Number(name.replace("Album ", ""));
}

function cachedAlbum(id: string, overrides: Partial<Album> = {}): Album {
  return {
    id,
    discogsMasterId: null,
    discogsReleaseId: null,
    title: id,
    artist: "Artist",
    artworkUrl: `https://i.discogs.com/${id}.jpg`,
    cachedAt: new Date("2026-11-01T00:00:00.000Z"),
    dominantColor: "#e02040",
    cachedArtworkUrl: `https://cdn.example/albums/${id}.jpg?v=1`,
    visualCachedAt: new Date("2026-11-01T00:00:00.000Z"),
    ...overrides,
  } as Album;
}

/** Every chart entry resolves to master N → album_N with a cached visual. */
function resolveAllAsMasters() {
  mockSearchId.mockImplementation(async (name: string, _artist: string, type: string) =>
    type === "master" ? masterIdFor(name) : null,
  );
  mockGetMaster.mockImplementation(async (id: number) => ({ id }));
  mockResolveCached.mockImplementation(async (master: { id: number }) =>
    cachedAlbum(`album_${master.id}`, { discogsMasterId: master.id }),
  );
  mockEnsureVisual.mockImplementation(async (album: Album) => album);
}

/** Rows passed to createMany in the single transaction. */
function insertedRows() {
  expect(mockCreateMany).toHaveBeenCalledTimes(1);
  return mockCreateMany.mock.calls[0][0].data as Record<string, unknown>[];
}

describe("refreshBillboardChart", () => {
  beforeEach(() => {
    // reset, not clear: drop implementations from the previous test too
    vi.resetAllMocks();
    mockDeleteMany.mockReturnValue({ op: "deleteMany" });
    mockCreateMany.mockImplementation((args: unknown) => ({ op: "createMany", args }));
    mockTransaction.mockResolvedValue([]);
  });

  it("replaces the whole set with the new ten in one transaction", async () => {
    mockFetchBillboard.mockResolvedValueOnce(chartOf(10));
    resolveAllAsMasters();

    await refreshBillboardChart();

    expect(mockFetchBillboard).toHaveBeenCalledWith(10);
    // deleteMany with no filter removes every previous row
    expect(mockDeleteMany).toHaveBeenCalledWith();
    // delete runs before insert, together in one transaction
    expect(mockTransaction).toHaveBeenCalledTimes(1);
    expect(mockTransaction.mock.calls[0][0]).toEqual([
      { op: "deleteMany" },
      { op: "createMany", args: expect.anything() },
    ]);

    const rows = insertedRows();
    expect(rows).toHaveLength(10);
    expect(rows[0]).toEqual({ name: "Album 1", artist: "Artist 1", albumId: "album_1" });
    expect(rows[9]).toEqual({ name: "Album 10", artist: "Artist 10", albumId: "album_10" });
    // no rank or week columns
    for (const row of rows) {
      expect(Object.keys(row).sort()).toEqual(["albumId", "artist", "name"]);
    }
  });

  it("skips albums with no Discogs match, no cached visual, or a failed visual", async () => {
    mockFetchBillboard.mockResolvedValueOnce(chartOf(4));
    resolveAllAsMasters();
    // Album 2: no master and no release
    mockSearchId.mockImplementation(async (name: string, _artist: string, type: string) =>
      name === "Album 2" || type !== "master" ? null : masterIdFor(name),
    );
    mockEnsureVisual.mockImplementation(async (album: Album) => {
      // Album 3: artwork never cached
      if (album.id === "album_3") return { ...album, dominantColor: null, cachedArtworkUrl: null };
      // Album 4: download/upload failed
      if (album.id === "album_4") throw new Error("R2 upload failed");
      return album;
    });

    await refreshBillboardChart();

    expect(insertedRows()).toEqual([{ name: "Album 1", artist: "Artist 1", albumId: "album_1" }]);
  });

  it("inserts an album once when two chart entries resolve to the same master", async () => {
    mockFetchBillboard.mockResolvedValueOnce([
      { name: "Album 1", artist: "Artist 1" },
      { name: "Album 1", artist: "Artist 1 feat. Guest" },
      { name: "Album 2", artist: "Artist 2" },
    ]);
    resolveAllAsMasters();

    await refreshBillboardChart();

    expect(insertedRows().map((row) => row.albumId)).toEqual(["album_1", "album_2"]);
  });

  it("falls back to a release when no master is found", async () => {
    mockFetchBillboard.mockResolvedValueOnce(chartOf(2));
    mockSearchId.mockImplementation(async (name: string, _artist: string, type: string) =>
      type === "release" ? 100 + masterIdFor(name) : null,
    );
    // Release 101 belongs to master 7; release 102 has no master
    mockGetRelease.mockImplementation(async (id: number) => ({ id, master_id: id === 101 ? 7 : 0 }));
    mockGetMaster.mockImplementation(async (id: number) => ({ id }));
    mockResolveCached.mockImplementation(async (master: { id: number }) =>
      cachedAlbum(`album_m${master.id}`, { discogsMasterId: master.id }),
    );
    mockEnsureRelease.mockImplementation(async (release: { id: number }) =>
      cachedAlbum(`album_r${release.id}`, { discogsReleaseId: release.id }),
    );
    mockEnsureVisual.mockImplementation(async (album: Album) => album);

    await refreshBillboardChart();

    expect(insertedRows().map((row) => row.albumId)).toEqual(["album_m7", "album_r102"]);
  });

  it.each([
    ["the Billboard fetch fails", () => mockFetchBillboard.mockRejectedValueOnce(new Error("Billboard down"))],
    ["Billboard returns no albums", () => mockFetchBillboard.mockResolvedValueOnce([])],
    [
      "no album resolves",
      () => {
        mockFetchBillboard.mockResolvedValueOnce(chartOf(3));
        mockSearchId.mockResolvedValue(null);
      },
    ],
    [
      "Discogs rate-limits mid-chart",
      () => {
        mockFetchBillboard.mockResolvedValueOnce(chartOf(3));
        resolveAllAsMasters();
        mockGetMaster.mockImplementation(async (id: number) => {
          if (id === 2) throw new DiscogsMasterError("Rate limit exceeded", 429);
          return { id };
        });
      },
    ],
  ])("keeps the current set when %s", async (_label, arrange) => {
    arrange();

    await refreshBillboardChart();

    expect(mockTransaction).not.toHaveBeenCalled();
    expect(mockDeleteMany).not.toHaveBeenCalled();
    expect(mockCreateMany).not.toHaveBeenCalled();
  });

  it("skips one album on a non-429 Discogs error and keeps the rest", async () => {
    mockFetchBillboard.mockResolvedValueOnce(chartOf(3));
    resolveAllAsMasters();
    mockGetMaster.mockImplementation(async (id: number) => {
      if (id === 2) throw new DiscogsMasterError("Discogs API error: 404", 404);
      return { id };
    });

    await refreshBillboardChart();

    expect(insertedRows().map((row) => row.albumId)).toEqual(["album_1", "album_3"]);
  });

  it("rethrows unexpected errors without writing", async () => {
    mockFetchBillboard.mockResolvedValueOnce(chartOf(2));
    resolveAllAsMasters();
    mockResolveCached.mockRejectedValueOnce(new Error("database unavailable"));

    await expect(refreshBillboardChart()).rejects.toThrow("database unavailable");
    expect(mockTransaction).not.toHaveBeenCalled();
  });
});
