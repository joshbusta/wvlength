import type { ChartSourceId } from "@/generated/prisma/client";

/** One album on a chart. `mbid` (MusicBrainz release group) is set when the source knows it. */
export interface ChartEntry {
  name: string;
  artist: string;
  mbid?: string;
}

/** Where the homepage's albums come from. */
export interface ChartSource {
  /** Stored on each `ChartEntry` row, so a source's rows can be replaced or deleted together. */
  id: ChartSourceId;
  /** Up to `limit` albums, most popular first. Throws when the chart can't be fetched. */
  fetchChart(limit: number): Promise<ChartEntry[]>;
}
