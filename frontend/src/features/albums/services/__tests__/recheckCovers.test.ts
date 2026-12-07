/**
 * recheckCovers — daily retry for albums showing the gray vinyl.
 *
 * Proves albums with a MusicBrainz ID get a cover attempt, albums without one
 * are searched and linked first (never fetched otherwise), and a MusicBrainz
 * error or a duplicate release group skips just that album.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));

const m = vi.hoisted(() => ({ findMany: vi.fn(), search: vi.fn(), attach: vi.fn(), tryCover: vi.fn() }));

vi.mock("@/shared/utils/logger", () => {
  const silent = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  return { logger: { context: () => silent } };
});
vi.mock("@/shared/lib/db", () => ({ prisma: { album: { findMany: m.findMany } } }));
vi.mock("@/features/musicbrainz/services/musicbrainz", () => {
  class MusicBrainzError extends Error {
    constructor(message: string, readonly status: number) {
      super(message);
    }
  }
  return { MusicBrainzError, searchReleaseGroup: m.search };
});
vi.mock("../ensureAlbumCached", () => ({ attachReleaseGroup: m.attach }));
vi.mock("../ensureAlbumVisual", () => ({ tryCacheCover: m.tryCover }));

import { recheckCovers } from "../recheckCovers";
import { MusicBrainzError } from "@/features/musicbrainz/services/musicbrainz";

describe("recheckCovers", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    m.tryCover.mockImplementation(async (album: object) => ({ ...album, cachedArtworkUrl: "x" }));
  });

  it("checks the newest 30 albums without a cover", async () => {
    m.findMany.mockResolvedValueOnce([]);

    await recheckCovers();

    expect(m.findMany).toHaveBeenCalledWith({ where: { cachedArtworkUrl: null }, orderBy: { cachedAt: "desc" }, take: 30 });
  });

  it("retries covers for MusicBrainz albums and links others first", async () => {
    m.findMany.mockResolvedValueOnce([
      { id: "mb", musicbrainzReleaseGroupId: "rg-mb", title: "A", artist: "X" },
      { id: "found", musicbrainzReleaseGroupId: null, title: "Bass Persuades", artist: "Miley Cyrus" },
      { id: "missing", musicbrainzReleaseGroupId: null, title: "USB001", artist: "Fred again.." },
    ]);
    m.search.mockImplementation(async (title: string) => (title === "Bass Persuades" ? "rg-found" : null));
    m.attach.mockImplementation(async (album: object, mbid: string) => ({ ...album, musicbrainzReleaseGroupId: mbid }));

    await recheckCovers();

    expect(m.search).toHaveBeenCalledTimes(2);
    expect(m.attach.mock.calls).toEqual([[expect.objectContaining({ id: "found" }), "rg-found"]]);
    // an album still without a MusicBrainz ID never gets a cover attempt
    expect(m.tryCover.mock.calls.map(([album]) => album.id)).toEqual(["mb", "found"]);
  });

  it("skips an album on a MusicBrainz error or a duplicate release group", async () => {
    m.findMany.mockResolvedValueOnce([
      { id: "busy", musicbrainzReleaseGroupId: null, title: "A", artist: "X" },
      { id: "dup", musicbrainzReleaseGroupId: null, title: "B", artist: "Y" },
      { id: "mb", musicbrainzReleaseGroupId: "rg-mb", title: "C", artist: "Z" },
    ]);
    m.search.mockImplementation(async (title: string) => {
      if (title === "A") throw new MusicBrainzError("busy", 503);
      return "rg-taken";
    });
    m.attach.mockResolvedValueOnce(null);

    await recheckCovers();

    expect(m.tryCover.mock.calls.map(([album]) => album.id)).toEqual(["mb"]);
  });
});
