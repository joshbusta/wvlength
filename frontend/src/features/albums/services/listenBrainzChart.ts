import "server-only";
import { withRetry } from "@/shared/utils/retry";
import type { ChartEntry, ChartSource } from "../types";

const API = "https://api.listenbrainz.org/1";
const USER_AGENT = "wvlength/1.0.0 ( https://wvlength.com )";
const RECENT_DAYS = 90; // the most the API allows
const PAGE_SIZE = 100;
const PAGES = 10; // the API's weekly chart stops at 1,000 albums

interface WeeklyAlbum {
  release_group_mbid?: string;
  release_group_name: string;
  artist_name: string;
}

interface FreshRelease {
  release_group_mbid: string;
  release_group_primary_type?: string;
  release_group_secondary_type?: string;
}

// Retries cover dropped connections and the rate limit (about 30 requests per 10s).
function lbGet<T>(path: string): Promise<T> {
  return withRetry(
    async () => {
      const res = await fetch(`${API}/${path}`, { headers: { "User-Agent": USER_AGENT }, cache: "no-store" });
      if (!res.ok) throw new Error(`ListenBrainz API error: ${res.status}`);
      return res.json() as Promise<T>;
    },
    { maxAttempts: 4, delayMs: 5000 },
  );
}

/**
 * "Popular this week" from ListenBrainz: albums released in the last 90 days,
 * ranked by how many people played them last week, one per artist.
 *
 * Not active. It's the fallback if parse.bot breaks and the replacement for
 * Billboard when the app becomes commercial.
 *
 * Ranked by listeners, not plays, because organized fan streaming fills the
 * top of the play count (one group and its members held the whole top 25).
 */
export const listenBrainzChart: ChartSource = {
  id: "listenbrainz",
  async fetchChart(limit: number): Promise<ChartEntry[]> {
    // In parallel: uncached ListenBrainz requests can take 20-40s each.
    const [fresh, ...pages] = await Promise.all([
      lbGet<{ payload: { releases: FreshRelease[] } }>(
        `explore/fresh-releases/?days=${RECENT_DAYS}&past=true&future=false&sort=release_date`,
      ),
      ...Array.from({ length: PAGES }, (_, page) =>
        lbGet<{ payload: { release_groups: WeeklyAlbum[] } }>(
          `stats/sitewide/release-groups?range=week&count=${PAGE_SIZE}&offset=${page * PAGE_SIZE}`,
        ),
      ),
    ]);
    const recent = new Set(
      fresh.payload.releases
        .filter((r) => ["Album", "EP"].includes(r.release_group_primary_type ?? "") && !r.release_group_secondary_type)
        .map((r) => r.release_group_mbid),
    );

    const candidates = new Map<string, WeeklyAlbum>();
    for (const album of pages.flatMap((page) => page.payload.release_groups)) {
      const mbid = album.release_group_mbid;
      if (mbid && recent.has(mbid)) candidates.set(mbid, album);
    }

    const ranked = await Promise.all(
      [...candidates].map(async ([mbid, album]) => {
        const stats = await lbGet<{ payload: { total_user_count: number } }>(
          `stats/release-group/${mbid}/listeners?range=week`,
        );
        return { name: album.release_group_name, artist: album.artist_name, mbid, listeners: stats.payload.total_user_count };
      }),
    );
    ranked.sort((a, b) => b.listeners - a.listeners);

    const artists = new Set<string>();
    return ranked
      .filter(({ artist }) => !artists.has(artist) && artists.add(artist))
      .slice(0, limit)
      .map(({ name, artist, mbid }) => ({ name, artist, mbid }));
  },
};
