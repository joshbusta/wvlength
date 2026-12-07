/**
 * refreshBillboardChart — homepage set replacement.
 *
 * Proves entries with no match or cover are replaced by the next chart entry,
 * the set is swapped in one transaction, and fewer than 10 ready albums (or a
 * failed chart fetch) leaves last week's set alone.
 *
 * Out of scope: MusicBrainz HTTP, R2 uploads, color extraction, and the cron route.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));

const m = vi.hoisted(() => ({
  fetchChart: vi.fn(),
  search: vi.fn(),
  ensureGroup: vi.fn(),
  ensureVisual: vi.fn(),
  transaction: vi.fn(),
  deleteMany: vi.fn(),
  createMany: vi.fn(),
}));

vi.mock("@/shared/utils/logger", () => {
  const silent = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  return { logger: { context: () => silent } };
});
vi.mock("../billboard", () => ({ billboardChart: { id: "billboard", fetchChart: m.fetchChart } }));
vi.mock("@/features/musicbrainz/services/musicbrainz", () => {
  class MusicBrainzError extends Error {
    constructor(message: string, readonly status: number) {
      super(message);
    }
  }
  return { MusicBrainzError, searchReleaseGroup: m.search };
});
vi.mock("../ensureAlbumCached", () => ({ ensureReleaseGroupCached: m.ensureGroup }));
vi.mock("../ensureAlbumVisual", () => ({ ensureAlbumVisual: m.ensureVisual }));
vi.mock("@/shared/lib/db", () => ({
  prisma: {
    $transaction: m.transaction,
    chartEntry: { deleteMany: m.deleteMany, createMany: m.createMany },
  },
}));

import { refreshBillboardChart } from "../refreshBillboardChart";
import { MusicBrainzError } from "@/features/musicbrainz/services/musicbrainz";

const chartOf = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ name: `Album ${i + 1}`, artist: `Artist ${i + 1}` }));

const insertedNames = () =>
  m.createMany.mock.calls[0][0].data.map((row: { name: string }) => Number(row.name.replace("Album ", "")));

describe("refreshBillboardChart", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    m.deleteMany.mockReturnValue("delete");
    m.createMany.mockReturnValue("create");
    // "Album 3" → release group rg-3 → album_3 with its cover cached
    m.search.mockImplementation(async (name: string) => name.replace("Album ", "rg-"));
    m.ensureGroup.mockImplementation(async (mbid: string) => ({ id: mbid.replace("rg-", "album_") }));
    m.ensureVisual.mockImplementation(async (album: object) => ({ ...album, dominantColor: "#e02040", cachedArtworkUrl: "x" }));
  });

  it("replaces the set with the top ten in one transaction and stops there", async () => {
    m.fetchChart.mockResolvedValueOnce(chartOf(30));

    await refreshBillboardChart();

    expect(m.transaction.mock.calls).toEqual([[["delete", "create"]]]);
    // only this source's rows are replaced
    expect(m.deleteMany).toHaveBeenCalledWith({ where: { source: "billboard" } });
    expect(insertedNames()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(m.createMany.mock.calls[0][0].data[0]).toEqual({ source: "billboard", name: "Album 1", artist: "Artist 1", albumId: "album_1" });
    expect(m.search).toHaveBeenCalledTimes(10);
  });

  it("takes the next entry when one has no match, no cover, a MusicBrainz error, or is a duplicate", async () => {
    m.fetchChart.mockResolvedValueOnce(chartOf(30));
    m.search.mockImplementation(async (name: string) => {
      if (name === "Album 2") return null;
      if (name === "Album 3") throw new MusicBrainzError("busy", 503);
      return name === "Album 5" ? "rg-1" : name.replace("Album ", "rg-");
    });
    m.ensureVisual.mockImplementation(async (album: { id: string }) => {
      if (album.id === "album_4") throw new Error("Failed to download album artwork 404");
      return { ...album, dominantColor: "#e02040", cachedArtworkUrl: "x" };
    });

    await refreshBillboardChart();

    const ids = m.createMany.mock.calls[0][0].data.map((row: { albumId: string }) => row.albumId);
    expect(ids).toEqual([1, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((n) => `album_${n}`));
  });

  it("uses the chart's own MusicBrainz ID without searching", async () => {
    m.fetchChart.mockResolvedValueOnce(chartOf(10).map((entry, i) => ({ ...entry, mbid: `rg-${i + 1}` })));

    await refreshBillboardChart();

    expect(m.search).not.toHaveBeenCalled();
    expect(m.transaction).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the chart fetch fails", () => m.fetchChart.mockRejectedValueOnce(new Error("down"))],
    ["the chart is empty", () => m.fetchChart.mockResolvedValueOnce([])],
    ["only nine albums are ready", () => m.fetchChart.mockResolvedValueOnce(chartOf(9))],
  ])("keeps last week's set when %s", async (_label, arrange) => {
    arrange();

    await refreshBillboardChart();

    expect(m.transaction).not.toHaveBeenCalled();
    expect(m.deleteMany).not.toHaveBeenCalled();
  });

  it("rethrows database errors without replacing the set", async () => {
    m.fetchChart.mockResolvedValueOnce(chartOf(30));
    m.ensureGroup.mockRejectedValueOnce(new Error("database unavailable"));

    await expect(refreshBillboardChart()).rejects.toThrow("database unavailable");
    expect(m.transaction).not.toHaveBeenCalled();
  });
});
