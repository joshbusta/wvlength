import "server-only";
import { prisma } from "@/shared/lib/db";
import type { DiscogsMaster, DiscogsRelease } from "@/features/discogs/types";
import { primaryArtist, primaryArtwork } from "@/features/discogs/services/masterFields";

export function visualFieldsForArtworkChange(previousUrl: string | null, nextUrl: string | null ): {
  dominantColor: null;
  cachedArtworkUrl: null;
  visualCachedAt: null;
} | Record<string, never> {
  if (previousUrl === nextUrl) return {};
  return {
    dominantColor: null, cachedArtworkUrl: null, visualCachedAt: null
  };
}
export async function ensureAlbumCached(master: DiscogsMaster) {
  const artworkUrl = primaryArtwork(master);
  const artist = primaryArtist(master);

  const existing = await prisma.album.findUnique({ where: { discogsMasterId: master.id }});

  if (!existing) {
    return prisma.album.create({
      data: {
        discogsMasterId: master.id,
        title: master.title,
        artist,
        artworkUrl
      },
    });
  }

  return prisma.album.upsert({
    where: { discogsMasterId: master.id },
    create: {
      discogsMasterId: master.id,
      title: master.title,
      artist,
      artworkUrl,
      cachedAt: new Date(),
      ...visualFieldsForArtworkChange(existing.artworkUrl, artworkUrl),
    },
    update: {
      title: master.title,
      artist,
      artworkUrl,
      cachedAt: new Date(),
      ...visualFieldsForArtworkChange(existing.artworkUrl, artworkUrl),
    },
  });
}

export async function ensureReleaseCached(release: DiscogsRelease) {
  const artworkUrl = primaryArtwork(release);
  const artist = primaryArtist(release);

  const existing = await prisma.album.findUnique({
    where: { discogsReleaseId: release.id },
  });

  if (existing) {
    return prisma.album.update({
      where: { id: existing.id },
      data: {
        title: release.title,
        artist,
        artworkUrl,
        cachedAt: new Date(),
        ...visualFieldsForArtworkChange(existing.artworkUrl, artworkUrl),
      },
    });
  }

  return prisma.album.create({
    data: {
      discogsReleaseId: release.id,
      title: release.title,
      artist,
      artworkUrl,
    },
  });
}

export async function attachMaster(albumId: string, master: DiscogsMaster) {
  const existing = await prisma.album.findUnique({ where: { id: albumId } });
  if (!existing || existing.discogsMasterId != null) {
    return existing;
  }

  return prisma.album.update({
    where: { id: albumId },
    data: {
      discogsMasterId: master.id,
      title: master.title,
      artist: primaryArtist(master),
      artworkUrl: primaryArtwork(master),
      cachedAt: new Date(),
      ...visualFieldsForArtworkChange(existing.artworkUrl, primaryArtwork(master)),
    },
  });
}

export async function resolveCachedAlbum(master: DiscogsMaster) {
  const existing = await prisma.album.findUnique({
    where: { discogsReleaseId: master.main_release },
  });

  if (existing && existing.discogsMasterId == null) {
    const attached = await attachMaster(existing.id, master);
    if (attached) return attached;
  }

  return ensureAlbumCached(master);
}