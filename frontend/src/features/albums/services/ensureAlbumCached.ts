import "server-only";
import { prisma } from "@/shared/lib/db";
import type { Album } from "@/generated/prisma/client";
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
  return { rg, fields, discogsMasterId: discogsMasterLink(rg) };
}

/**
 * The Discogs master MusicBrainz links to this release group (CC0 core data), or
 * null. Stored as `Album.discogsMasterId` to join the Discogs data dumps.
 */
export function discogsMasterLink(rg: MbReleaseGroup): number | null {
  for (const relation of rg.relations ?? []) {
    const id = relation.type === "discogs" && relation.url?.resource.match(/discogs\.com\/master\/(\d+)/)?.[1];
    if (id) return Number(id);
  }
  return null;
}

/** The link, unless another album already has that Discogs master (a duplicate to merge by hand). */
async function freeDiscogsMaster(id: number | null, albumId?: string): Promise<number | null> {
  if (id === null) return null;
  const holder = await prisma.album.findUnique({ where: { discogsMasterId: id }, select: { id: true } });
  return !holder || holder.id === albumId ? id : null;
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

  const { rg, fields, discogsMasterId } = await releaseGroupFields(mbid);
  // Upsert, not create: two first visits can race here; the later one is a no-op.
  const album = await prisma.album.upsert({
    where: { musicbrainzReleaseGroupId: rg.id },
    create: { ...fields, discogsMasterId: await freeDiscogsMaster(discogsMasterId) },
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
 * fetches the new one. Discogs IDs stay, for joining the Discogs data dumps; an
 * album without a master gets the one MusicBrainz links to.
 *
 * @returns The updated row, or null (nothing changed) when another album already
 *   has this release group: a duplicate to merge by hand.
 * @throws MusicBrainzError when the group can't be fetched
 */
export async function attachReleaseGroup(album: Album, mbid: string): Promise<Album | null> {
  const { rg, fields, discogsMasterId } = await releaseGroupFields(mbid);
  const taken = await prisma.album.findUnique({ where: { musicbrainzReleaseGroupId: rg.id }, select: { id: true } });
  if (taken && taken.id !== album.id) return null;

  const updated = await prisma.album.update({
    where: { id: album.id },
    data: {
      ...fields,
      discogsMasterId: album.discogsMasterId ?? (await freeDiscogsMaster(discogsMasterId, album.id)),
      dominantColor: null,
      cachedArtworkUrl: null,
      visualCachedAt: null,
    },
  });
  await addMusicBrainzGenres(album.id, rg);
  return updated;
}
