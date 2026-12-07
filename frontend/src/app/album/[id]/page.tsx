import { notFound } from "next/navigation";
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
  params: Promise<{ id: string }>;
};

// Renders only from the Album row. Rows are created by the import routes
// (/album/mb/[mbid], /album/spotify/[spotifyId]), which redirect here.
export default async function AlbumPage({ params }: Props) {
  const { id } = await params;

  // Read-only: the import routes and the daily re-check cache covers, not page views.
  const album = await prisma.album.findUnique({ where: { id } });
  if (!album) {
    notFound();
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
  const genreRows = await prisma.albumGenre.findMany({ where: { albumId: album.id }, orderBy: { name: "asc" } });
  const namesOf = (kind: string) => [...new Set(genreRows.filter((g) => g.kind === kind).map((g) => g.name))];
  const myReview = user ? reviews.find((review) => review.user.id === user.id) ?? null : null;

  const stage = albumStageFromAlbum(album);
  const tracks = (album.tracks ?? []) as AlbumDetailsTrack[];

  return (
    <AlbumLayout 
      background={stage.background}
      stage={<AlbumStage stage={stage} title={album.title} />} 
      details={
        <AlbumDetails
          title = {album.title}
          artist = {album.artist}
          year = {album.year}
          genres = {namesOf("genre")}
          styles = {namesOf("style")}
          tracks = {tracks}
      >
      <section className="mt-10">
        <h2 className="text-xl font-semibold">Reviews</h2>
          <div className="mt-4">
          <ReviewForm
            albumId={album.id}
            myReview={myReview}
            isSignedIn={!!user}
            signInSlot={
              <form
                action={async () => {
                  "use server";
                  await signIn("google", {
                    redirectTo: `/album/${id}`,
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
