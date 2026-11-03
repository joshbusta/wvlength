import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getDiscogsMaster,
  DiscogsMasterError,
} from "@/features/discogs/services/getDiscogsMaster";
import { loadAlbumForPage } from "@/features/albums/services/loadAlbumForPage";
import { primaryArtist } from "@/features/discogs/services/masterFields";
import { prisma } from "@/shared/lib/db";
import { getCurrentUser } from "@/features/auth/getCurrentUser";
import { serializeReview, SerializedReview } from "@/features/reviews/serialize";
import { ReviewList } from "@/features/reviews/components/ReviewList";
import { ReviewForm } from "@/features/reviews/components/ReviewForm";
import { signIn } from "@/auth";
import { albumStageFromAlbum } from "@/features/albums/services/albumStage";
import AlbumStage from "@/features/visualizer/components/AlbumStage";
import AlbumDetails from "@/features/albums/components/AlbumDetails";
import AlbumLayout from "@/features/albums/components/AlbumLayout";


type Props = {
  params: Promise<{ masterId: string }>;
};

export default async function AlbumPage({ params }: Props) {
  const { masterId: raw } = await params;
  const masterId = Number(raw);
  

  if (!Number.isInteger(masterId) || masterId <= 0) {
    notFound();
  }

  let master;
  try {
    master = await getDiscogsMaster(masterId);
  } catch (err) {
    if (err instanceof DiscogsMasterError && err.status === 404) {
      notFound();
    }
    if (err instanceof DiscogsMasterError && err.status === 429) {
      return (
        <main className="min-h-screen px-6 pt-20">
          <p>{err.message}</p>
          <p className="mt-4">
            <Link href="/search">← Back to search</Link>
          </p>
        </main>
      );
    }
    throw err;
  }

  const album = await loadAlbumForPage(master);
  const user = await getCurrentUser();
  let reviews: SerializedReview[] = [];
  let myReview: SerializedReview | null = null;
  
  // Query only runs if album exists
  if (album) {
    const rows = await prisma.review.findMany({
      where: { albumId: album.id },
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { id: true, username: true, image: true } },
      },
    });

    reviews = rows.map(serializeReview);
    myReview = user ? reviews.find((review) => review.user.id === user.id) ?? null : null;
  }
  const stage = albumStageFromAlbum(album);
  const artist = primaryArtist(master);
  const tracks = (master.tracklist ?? [])
    .filter((track) => track.type_ !== "heading")
    .slice(0, 12);

  return (
    <AlbumLayout 
      background={stage.background}
      stage={<AlbumStage stage={stage} title={master.title} />} 
      details={
        <AlbumDetails
          title = {master.title}
          artist = {artist}
          year = {master.year}
          genres = {master.genres}
          styles = {master.styles}
          tracks = {tracks}
      >
      <section className="mt-10">
        <h2 className="text-xl font-semibold">Reviews</h2>
          <div className="mt-4">
          <ReviewForm
            masterId={masterId}
            myReview={myReview}
            isSignedIn={!!user}
            signInSlot={
              <form
                action={async () => {
                  "use server";
                  await signIn("google", {
                    redirectTo: `/album/${masterId}`,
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
