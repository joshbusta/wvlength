import { prisma } from "@/shared/lib/db";
import { processColorQueue, type QueueItem } from "@/shared/lib/color/sorting";
import HomeVisualizer from "@/features/visualizer/components/HomeVisualizer";


export default async function Home() {

  const entries = await prisma.billboardAlbum.findMany({
    include: { album: true },
  });

  const queue = processColorQueue(
    entries.flatMap((entry): QueueItem[] => {
      const color = entry.album.dominantColor;
      const albumArt = entry.album.cachedArtworkUrl;
      if (!color || !albumArt) return [];
      return [{ color, albumArt }];
    }),
  );
  return <HomeVisualizer queue={queue} />;
}
