import "server-only";
import type { ChartEntry, ChartSource } from "../types";

// Billboard adds these to titles; MusicBrainz doesn't.
const TITLE_SUFFIX = / \((EP|Soundtrack)\)$/;

/**
 * Billboard 200, through a parse.bot scraper. Personal, non-commercial use only:
 * switch to `listenBrainzChart` before the app is commercial.
 */
export const billboardChart: ChartSource = { id: "billboard", fetchChart };

async function fetchChart(limit: number): Promise<ChartEntry[]> {
  const scraperId = process.env.PARSE_SCRAPER_ID;
  const apiKey = process.env.PARSE_API_KEY;
  if (!scraperId || !apiKey) {
    throw new Error("PARSE_SCRAPER_ID and PARSE_API_KEY are required");
  }
  const url = new URL(
    `https://api.parse.bot/scraper/${scraperId}/get_chart`,
  );
  url.searchParams.set("chart_name", "billboard-200");
  const response = await fetch(url, {
    method: "GET",
    headers: { "X-API-Key": apiKey, Accept: "application/json" },
    cache: "no-store",
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(
      `Parse get_chart failed: ${response.status} ${JSON.stringify(body?.error ?? body)}`,
    );
  }

  const body = await response.json();
  const items: { title?: string; artist?: string }[] = body?.data?.items ?? [];

  return items.slice(0, limit).flatMap((entry) => {
    if (!entry.title || !entry.artist) return [];
    return [{ name: entry.title.replace(TITLE_SUFFIX, ""), artist: entry.artist }];
  });
}

