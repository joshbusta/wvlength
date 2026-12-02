import { notFound, redirect } from "next/navigation";
import { isMbid, MusicBrainzError } from "@/features/musicbrainz/services/musicbrainz";
import { ensureReleaseGroupCached } from "@/features/albums/services/ensureAlbumCached";
import { MusicBrainzBusy } from "@/features/albums/components/MusicBrainzBusy";

type Props = {
  params: Promise<{ mbid: string }>;
};

/**
 * Entry point for an album known by its MusicBrainz release group.
 * Creates the Album row on first use (one MusicBrainz lookup), then redirects
 * to /album/[id], so album URLs and reviews never depend on MusicBrainz.
 */
export default async function MusicBrainzAlbumRedirect({ params }: Props) {
  const { mbid } = await params;

  if (!isMbid(mbid)) {
    notFound();
  }

  let albumId: string;
  try {
    albumId = (await ensureReleaseGroupCached(mbid)).id;
  } catch (err) {
    if (err instanceof MusicBrainzError && err.status === 404) {
      notFound();
    }
    if (err instanceof MusicBrainzError && err.status === 503) {
      return <MusicBrainzBusy />;
    }
    throw err;
  }

  // redirect() throws, so it stays outside the try above.
  redirect(`/album/${albumId}`);
}
