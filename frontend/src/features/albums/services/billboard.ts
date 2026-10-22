import "server-only";
import { Album } from '../types';

/**
 * Fetches the top Billboard 200 albums from the external API
 * @param limit - Number of albums to return (default: 10)
 * @returns Promise resolving to array of albums
 * @throws Error if API request fails
 */
export async function fetchBillboard200(limit: number = 10): Promise<Album[]> {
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
    return [{ name: entry.title, artist: entry.artist }];
  });
}

