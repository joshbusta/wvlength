import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/shared/lib/db";
import { getAlbum, SpotifyError } from "@/features/spotify/services/spotify";
import { MusicBrainzError, resolveReleaseGroupId } from "@/features/musicbrainz/services/musicbrainz";
import { ensureReleaseGroupCached } from "@/features/albums/services/ensureAlbumCached";

type Props = {
  params: Promise<{ spotifyId: string }>;
};

const SPOTIFY_ID = /^[0-9A-Za-z]{22}$/;

/**
 * Search results land here. Maps a Spotify album to its MusicBrainz release
 * group and redirects to /album/[mbid], so album URLs and reviews never depend
 * on Spotify.
 *
 * Known edition: one DB read, then redirect.
 * New edition: Spotify album (for the UPC) → barcode/title match on MusicBrainz →
 * cache the album → remember this Spotify ID → redirect.
 * No match: a "not in our catalog yet" page.
 */
export default async function SpotifyAlbumRedirect({ params }: Props) {
  const { spotifyId } = await params;

  if (!SPOTIFY_ID.test(spotifyId)) {
    notFound();
  }

  const known = await prisma.album.findUnique({
    where: { spotifyAlbumId: spotifyId },
    select: { musicbrainzReleaseGroupId: true },
  });
  if (known?.musicbrainzReleaseGroupId) {
    redirect(`/album/${known.musicbrainzReleaseGroupId}`);
  }

  let spotifyAlbum;
  let mbid: string | null;
  try {
    spotifyAlbum = await getAlbum(spotifyId);
    mbid = await resolveReleaseGroupId({
      upc: spotifyAlbum.external_ids?.upc,
      title: spotifyAlbum.name,
      artist: spotifyAlbum.artists[0]?.name ?? "",
    });

    if (mbid) {
      const album = await ensureReleaseGroupCached(mbid);
      mbid = album.musicbrainzReleaseGroupId;
      // Only the first edition resolved is remembered, so a second edition
      // (explicit/clean) never overwrites it. It just resolves again next time.
      await prisma.album.updateMany({
        where: { id: album.id, spotifyAlbumId: null },
        data: { spotifyAlbumId: spotifyId },
      });
    }
  } catch (err) {
    if (err instanceof SpotifyError && (err.status === 400 || err.status === 404)) {
      notFound();
    }
    if (err instanceof MusicBrainzError && err.status === 503) {
      return (
        <main className="min-h-screen px-6 pt-20">
          <p>MusicBrainz is busy right now, so this album couldn&apos;t load. Try again in a moment.</p>
          <p className="mt-4">
            <Link href="/search">← Back to search</Link>
          </p>
        </main>
      );
    }
    throw err;
  }

  // redirect() throws, so it stays outside the try above.
  if (mbid) {
    redirect(`/album/${mbid}`);
  }

  const artist = spotifyAlbum.artists.map((a) => a.name).join(", ");
  return (
    <main className="min-h-screen px-6 pt-20">
      <h1 className="text-3xl font-arlon font-thin">Not in our catalog yet</h1>
      <p className="mt-2 opacity-70">
        We couldn&apos;t match {spotifyAlbum.name} by {artist} to an album on MusicBrainz, the open
        music database our album pages come from. Once someone adds it there, it will show up here.
      </p>
      <div className="mt-6 flex flex-wrap gap-4">
        <a href={spotifyAlbum.external_urls.spotify} target="_blank" rel="noopener noreferrer">
          Open in Spotify
        </a>
        <a href="https://musicbrainz.org/release/add" target="_blank" rel="noopener noreferrer">
          Add it to MusicBrainz
        </a>
        <Link href="/search">← Back to search</Link>
      </div>
    </main>
  );
}
