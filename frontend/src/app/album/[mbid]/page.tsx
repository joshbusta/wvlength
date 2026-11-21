import Link from "next/link";
import { notFound } from "next/navigation";
import { isMbid, MusicBrainzError } from "@/features/musicbrainz/services/musicbrainz";
import { loadAlbumForPage } from "@/features/albums/services/loadAlbumForPage";
import type { Album } from "@/generated/prisma/client";
import { prisma } from "@/shared/lib/db";
import { getCurrentUser } from "@/features/auth/getCurrentUser";
import { serializeReview, SerializedReview } from "@/features/reviews/serialize";
import { ReviewList } from "@/features/reviews/components/ReviewList";
import { ReviewForm } from "@/features/reviews/components/ReviewForm";
import { signIn } from "@/auth";
import { albumStageFromAlbum } from "@/features/albums/services/albumStage";
import AlbumStage from "@/features/visualizer/components/AlbumStage";
import AlbumDetails, { type AlbumDetailsTrack } from "@/features/albums/components/AlbumDetails";
import AlbumLayout from "@/features/albums/components/AlbumLayout";


type Props = {
  params: Promise<{ mbid: string }>;
};

export default async function AlbumPage({ params }: Props) {
  const { mbid } = await params;

  if (!isMbid(mbid)) {
    notFound();
  }

  let album: Album;
  try {
    album = await loadAlbumForPage(mbid);
  } catch (err) {
    if (err instanceof MusicBrainzError && err.status === 404) {
      notFound();
    }
    // Only reached on a first visit (cached albums never call MusicBrainz).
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

  const user = await getCurrentUser();
  const rows = await prisma.review.findMany({
    where: { albumId: album.id },
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { id: true, username: true, image: true } },
    },
  });
  const reviews: SerializedReview[] = rows.map(serializeReview);
  const myReview = user ? reviews.find((review) => review.user.id === user.id) ?? null : null;

  const stage = albumStageFromAlbum(album);
  const tracks = ((album.tracks ?? []) as AlbumDetailsTrack[]).slice(0, 12);

  return (
    <AlbumLayout 
      background={stage.background}
      stage={<AlbumStage stage={stage} title={album.title} />} 
      details={
        <AlbumDetails
          title = {album.title}
          artist = {album.artist}
          year = {album.year}
          genres = {album.genres}
          styles = {album.styles}
          tracks = {tracks}
      >
      <section className="mt-10">
        <h2 className="text-xl font-semibold">Reviews</h2>
          <div className="mt-4">
          <ReviewForm
            mbid={mbid}
            myReview={myReview}
            isSignedIn={!!user}
            signInSlot={
              <form
                action={async () => {
                  "use server";
                  await signIn("google", {
                    redirectTo: `/album/${mbid}`,
                  });
                }}
              >
                <button type="submit">Log in</button>
              </form>
            }
          />
          </div>

        <div className="mt-8">
          <ReviewList reviews={reviews} />
        </div>
      </section>
    </AlbumDetails>
    }
  />
  );
};
