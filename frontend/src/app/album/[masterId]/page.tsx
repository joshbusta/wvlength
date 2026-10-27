import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getDiscogsMaster,
  DiscogsMasterError,
} from "@/features/discogs/services/getDiscogsMaster";
import { loadAlbumForPage } from "@/features/albums/services/loadAlbumForPage";
import { primaryArtist, primaryArtwork } from "@/features/discogs/services/masterFields";
import { prisma } from "@/shared/lib/db";
import { getCurrentUser } from "@/features/auth/getCurrentUser";
import { serializeReview, SerializedReview } from "@/features/reviews/serialize";
import { ReviewList } from "@/features/reviews/components/ReviewList";
import { ReviewForm } from "@/features/reviews/components/ReviewForm";
import { signIn } from "@/auth";
import { albumStageFromAlbum } from "@/features/albums/services/albumStage";
import AlbumStage from "@/features/visualizer/components/AlbumStage";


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
  const artwork = primaryArtwork(master);
  const tracks = (master.tracklist ?? [])
    .filter((track) => track.type_ !== "heading")
    .slice(0, 12);

  return (
    <main>
      <AlbumStage stage={stage} title={master.title} />
      <div className="min-h-screen px-6 pt-20 pb-16">
        <p className="mb-6">
          <Link href="/search">← Back to search</Link>
        </p>

        <div className="flex flex-col gap-6 md:flex-row md:items-start">
          {artwork ? (
            <Image
              src={artwork}
              alt={`${master.title} cover art`}
              width={300}
              height={300}
              className="h-64 w-64 shrink-0 object-cover md:h-72 md:w-72"
              priority
            />
          ) : (
            <div
              className="h-64 w-64 shrink-0 bg-neutral-700 md:h-72 md:w-72"
              aria-hidden
            />
          )}

          <div>
            <h1 className="text-3xl font-arlon font-extrabold">{master.title}</h1>
            <p className="mt-2 text-xl">{artist}</p>

            <dl className="mt-4 space-y-1 text-sm opacity-80">
              {master.year ? (
                <div>
                  <dt className="inline">Year: </dt>
                  <dd className="inline">{master.year}</dd>
                </div>
              ) : null}
              {master.genres?.length ? (
                <div>
                  <dt className="inline">Genres: </dt>
                  <dd className="inline">{master.genres.join(", ")}</dd>
                </div>
              ) : null}
              {master.styles?.length ? (
                <div>
                  <dt className="inline">Styles: </dt>
                  <dd className="inline">{master.styles.join(", ")}</dd>
                </div>
              ) : null}
            </dl>
          </div>
        </div>

        {tracks.length > 0 ? (
          <section className="mt-10">
            <h2 className="text-xl font-semibold">Tracklist</h2>
            <ol className="mt-3 space-y-1">
              {tracks.map((track, index) => (
                <li key={`${track.position}-${track.title}-${index}`}>
                  <span className="opacity-60">
                    {track.position || index + 1}.{" "}
                  </span>
                  {track.title}
                  {track.duration ? (
                    <span className="opacity-60"> — {track.duration}</span>
                  ) : null}
                </li>
              ))}
            </ol>
          </section>
        ) : null}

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
      </div>
    </main>
  );
}