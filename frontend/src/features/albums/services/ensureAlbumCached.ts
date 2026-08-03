import "server-only";
import { prisma } from "@/shared/lib/db";
import type { DiscogsMaster } from "@/features/discogs/types";
import { primaryArtist, primaryArtwork } from "@/features/discogs/services/masterFields";


export async function ensureAlbumCached(master: DiscogsMaster) {
  const artworkUrl = primaryArtwork(master);
  const artist = primaryArtist(master);

  return prisma.album.upsert({
    where: { discogsMasterId: master.id },
    create: {
      discogsMasterId: master.id,
      title: master.title,
      artist,
      artworkUrl,
    },
    update: {
      title: master.title,
      artist,
      artworkUrl,
      cachedAt: new Date(),
    },
  });
}