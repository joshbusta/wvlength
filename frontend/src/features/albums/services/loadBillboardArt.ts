import "server-only";
import { prisma } from "@/shared/lib/db";
import type { QueueItem } from "@/shared/lib/color/sorting";
import { activeChart } from "./activeChart";

/**
 * Color and cached artwork for the current Billboard set.
 * Used by the homepage visualizer and the search page's starting gradient.
 *
 * Albums missing either field are skipped. Order is not meaningful:
 * callers sort (`processColorQueue`) or shuffle as they need.
 */
export async function loadBillboardArt(): Promise<QueueItem[]> {
  const entries = await prisma.chartEntry.findMany({
    where: { source: activeChart.id },
    include: { album: true },
  });

  return entries.flatMap((entry): QueueItem[] => {
    const color = entry.album.dominantColor;
    const albumArt = entry.album.cachedArtworkUrl;
    if (!color || !albumArt) return [];
    return [{ color, albumArt }];
  });
}
