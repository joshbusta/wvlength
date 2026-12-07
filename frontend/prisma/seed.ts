import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });


// MusicBrainz release groups. Albums are cached through the same service as a
// first page visit, so they get tracks, genres and Cover Art Archive art.
// Calls MusicBrainz (two requests per uncached album), so run with:
//   NODE_ENV=development node --conditions=react-server --import tsx prisma/seed.ts
const THRILLER_MBID = "f32fab67-77dd-3937-addc-9062e28e4c37";
const OLIVIA_MBID = "4c4eee61-da1e-4115-8eb9-07e5b671fefe";

async function main() {
  const { prisma } = await import("../src/shared/lib/db");
  const { ensureReleaseGroupCached } = await import("../src/features/albums/services/ensureAlbumCached");

  const thriller = await ensureReleaseGroupCached(THRILLER_MBID);
  const other = await ensureReleaseGroupCached(OLIVIA_MBID);
  console.log(" Seeded albums");

  const demoUser = await prisma.user.upsert({
    where: { email: "demo@wvlength.local" },
    update: {
      name: "Demo Listener",
      username: "demolistener",
      bio: "Seed account for local review UI.",
    },
    create: {
      email: "demo@wvlength.local",
      name: "Demo Listener",
      username: "demolistener",
      bio: "Seed account for local review UI.",
    },
  });
  // Full review
  await prisma.review.upsert({
    where: {
      userId_albumId: {
        userId: demoUser.id,
        albumId: thriller.id,
      },
    },
    update: {
      rating: 9,
      body: "Still the blueprint. Every track earns its spot.",
    },
    create: {
      userId: demoUser.id,
      albumId: thriller.id,
      rating: 9,
      body: "Still the blueprint. Every track earns its spot.",
    },
  });
  // “Listened” marker — empty rating + body (your product choice)
  await prisma.review.upsert({
    where: {
      userId_albumId: {
        userId: demoUser.id,
        albumId: other.id,
      },
    },
    update: {
      rating: null,
      body: null,
    },
    create: {
      userId: demoUser.id,
      albumId: other.id,
      rating: null,
      body: null,
    },
  });
  console.log("Seeded albums, demo user, and reviews");
  await prisma.$disconnect();
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });