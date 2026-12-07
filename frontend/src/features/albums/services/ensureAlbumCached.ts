import "server-only";
import { prisma } from "@/shared/lib/db";
import type { Album } from "@/generated/prisma/client";
import type { DiscogsMaster, DiscogsRelease } from "@/features/discogs/types";
import { primaryArtist, primaryArtwork } from "@/features/discogs/services/masterFields";
import {
  coverArtUrl,
  getReleaseGroup,
  getReleaseGroupTracks,
} from "@/features/musicbrainz/services/musicbrainz";
import type { MbReleaseGroup } from "@/features/musicbrainz/types";
import type { AlbumDetailsTrack } from "../components/AlbumDetails";

function formatDuration(ms: number | null): string | undefined {
  if (ms == null) return undefined;
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** The group's metadata, tracklist and cover URL, as stored on `Album`. Two MusicBrainz requests. */
async function releaseGroupFields(mbid: string) {
  const rg = await getReleaseGroup(mbid);
  const tracks: AlbumDetailsTrack[] = (await getReleaseGroupTracks(rg)).map((track) => {
    const duration = formatDuration(track.durationMs);
    return { position: track.position, title: track.title, ...(duration ? { duration } : {}) };
  });
  const fields = {
    // rg.id, not mbid: MusicBrainz answers a merged ID with the surviving group.
    musicbrainzReleaseGroupId: rg.id,
    title: rg.title,
    artist: (rg["artist-credit"] ?? []).map((credit) => credit.name + (credit.joinphrase ?? "")).join(""),
    year: Number.parseInt(rg["first-release-date"]?.slice(0, 4) ?? "", 10) || null,
    tracks,
    artworkUrl: coverArtUrl(rg.id),
  };
  return { rg, fields };
}

function addMusicBrainzGenres(albumId: string, rg: MbReleaseGroup) {
  return prisma.albumGenre.createMany({
    data: (rg.genres ?? []).map((genre) => ({ albumId, source: "musicbrainz" as const, kind: "genre" as const, name: genre.name })),
    skipDuplicates: true,
  });
}

/**
 * Album row for a MusicBrainz release group, created on first request.
 *
 * Reads the database first. MusicBrainz is called only when the row is missing
 * (two requests: the group, then its tracklist), so page views never wait on
 * its rate limit. Stored rows are not refreshed.
 *
 * @throws MusicBrainzError when the group can't be fetched (404 = unknown MBID)
 */
export async function ensureReleaseGroupCached(mbid: string): Promise<Album> {
  const existing = await prisma.album.findUnique({ where: { musicbrainzReleaseGroupId: mbid } });
  if (existing) return existing;

  const { rg, fields } = await releaseGroupFields(mbid);
  // Upsert, not create: two first visits can race here; the later one is a no-op.
  const album = await prisma.album.upsert({
    where: { musicbrainzReleaseGroupId: rg.id },
    create: fields,
    update: {},
  });
  // Kept out of the upsert, which stays a single atomic statement only without nested writes.
  await addMusicBrainzGenres(album.id, rg);
  return album;
}

/**
 * Link an album that has no MusicBrainz ID (one kept from Discogs) to a release
 * group: store the ID, the group's metadata, tracklist and genres, and its Cover
 * Art Archive URL. Clears the cached cover so the next `ensureAlbumVisual`
 * fetches the new one. Discogs IDs stay, for joining the Discogs data dumps.
 *
 * @returns The updated row, or null (nothing changed) when another album already
 *   has this release group: a duplicate to merge by hand.
 * @throws MusicBrainzError when the group can't be fetched
 */
export async function attachReleaseGroup(album: Album, mbid: string): Promise<Album | null> {
  const { rg, fields } = await releaseGroupFields(mbid);
  const taken = await prisma.album.findUnique({ where: { musicbrainzReleaseGroupId: rg.id }, select: { id: true } });
  if (taken && taken.id !== album.id) return null;

  const updated = await prisma.album.update({
    where: { id: album.id },
    data: { ...fields, dominantColor: null, cachedArtworkUrl: null, visualCachedAt: null },
  });
  await addMusicBrainzGenres(album.id, rg);
  return updated;
}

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