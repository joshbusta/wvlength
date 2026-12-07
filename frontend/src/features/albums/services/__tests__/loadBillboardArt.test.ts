/**
 * loadBillboardArt — the active chart's rows to { color, albumArt }.
 *
 * Proves albums missing a color or cached artwork are skipped.
 * Out of scope: sorting (processColorQueue) and the search page shuffle.
 */
import { describe, it, expect, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../activeChart", () => ({ activeChart: { id: "billboard" } }));

const { mockFindMany } = vi.hoisted(() => ({ mockFindMany: vi.fn() }));
vi.mock("@/shared/lib/db", () => ({
  prisma: { chartEntry: { findMany: mockFindMany } },
}));

import { loadBillboardArt } from "../loadBillboardArt";

describe("loadBillboardArt", () => {
  it("keeps only albums with both a color and cached artwork", async () => {
    mockFindMany.mockResolvedValueOnce([
      { album: { dominantColor: "#e02040", cachedArtworkUrl: "https://r2/a.jpg" } },
      { album: { dominantColor: null, cachedArtworkUrl: "https://r2/b.jpg" } },
      { album: { dominantColor: "#2040e0", cachedArtworkUrl: null } },
    ]);

    expect(await loadBillboardArt()).toEqual([
      { color: "#e02040", albumArt: "https://r2/a.jpg" },
    ]);
    // only the chart the homepage shows
    expect(mockFindMany).toHaveBeenCalledWith(expect.objectContaining({ where: { source: "billboard" } }));
  });
});
