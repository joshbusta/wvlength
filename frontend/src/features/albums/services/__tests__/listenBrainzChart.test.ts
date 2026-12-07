/**
 * listenBrainzChart — ranks recent albums by weekly listeners, one per artist.
 *
 * Proves plays don't decide the order, and that old albums, albums without a
 * MusicBrainz ID, and an artist's second album are left out.
 */
import { it, expect, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { listenBrainzChart } from "../listenBrainzChart";

const album = (mbid: string | undefined, artist: string) => ({
  release_group_mbid: mbid,
  release_group_name: `${mbid} title`,
  artist_name: artist,
});

it("ranks recent albums by listeners, one per artist", async () => {
  // Weekly chart in play order; "fans" has the most plays but few listeners.
  const weekly = [album("fans", "Fandom"), album("old", "Classic"), album(undefined, "Unmatched"), album("second", "Popular"), album("top", "Popular"), album("live", "Live Act")];
  const listeners: Record<string, number> = { fans: 5, second: 80, top: 100 };
  const fresh = [...Object.keys(listeners).map((id) => ({ release_group_mbid: id, release_group_primary_type: "Album" })),
    { release_group_mbid: "live", release_group_primary_type: "Album", release_group_secondary_type: "Live" }];

  vi.stubGlobal("fetch", vi.fn(async (input: string) => {
    const url = new URL(input);
    const id = url.pathname.match(/release-group\/(\w+)\/listeners/)?.[1];
    const payload = id
      ? { total_user_count: listeners[id] }
      : url.pathname.includes("fresh-releases")
        ? { releases: fresh }
        : { release_groups: url.searchParams.get("offset") === "0" ? weekly : [] };
    return { ok: true, headers: new Headers(), json: async () => ({ payload }) };
  }));

  const chart = await listenBrainzChart.fetchChart(10);
  vi.unstubAllGlobals();

  expect(chart).toEqual([
    { name: "top title", artist: "Popular", mbid: "top" },
    { name: "fans title", artist: "Fandom", mbid: "fans" },
  ]);
});
