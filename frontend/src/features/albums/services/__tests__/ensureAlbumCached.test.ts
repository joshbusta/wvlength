/**
 * visualFieldsForArtworkChange — artwork URL invalidation.
 *
 * Proves a changed artwork URL clears dominantColor, cachedArtworkUrl,
 * and visualCachedAt. Matching URLs, including both null, leave those
 * fields alone.
 *
 * Out of scope: Prisma writes in ensureAlbumCached, ensureReleaseCached,
 * and attachMaster.
 */
import { describe, it, expect, vi } from "vitest";

vi.mock("server-only", () => ({}));

vi.mock("@/shared/lib/db", () => ({
  prisma: {},
}));

import { visualFieldsForArtworkChange } from "../ensureAlbumCached";

const clearedVisualFields = {
  dominantColor: null,
  cachedArtworkUrl: null,
  visualCachedAt: null,
};

describe("visualFieldsForArtworkChange", () => {
  it("returns an empty object when the artwork URL is unchanged", () => {
    expect(
      visualFieldsForArtworkChange(
        "https://i.discogs.com/example.jpg",
        "https://i.discogs.com/example.jpg",
      ),
    ).toEqual({});
  });

  it("returns an empty object when both URLs are null", () => {
    expect(visualFieldsForArtworkChange(null, null)).toEqual({});
  });

  it("clears visual fields when the artwork URL changes", () => {
    expect(
      visualFieldsForArtworkChange(
        "https://i.discogs.com/old.jpg",
        "https://i.discogs.com/new.jpg",
      ),
    ).toEqual(clearedVisualFields);

    expect(
      visualFieldsForArtworkChange(null, "https://i.discogs.com/new.jpg"),
    ).toEqual(clearedVisualFields);

    expect(
      visualFieldsForArtworkChange("https://i.discogs.com/old.jpg", null),
    ).toEqual(clearedVisualFields);
  });
});
