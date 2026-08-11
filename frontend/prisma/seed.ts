import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });


const albums = [
  {
    discogsMasterId: 8883,
    title: "Thriller",
    artist: "Michael Jackson",
    artworkUrl: "https://i.discogs.com/X0i1NYuaGTA3LsiyysmL-w2Nmj7Lv7mUqUvRMWMN884/rs:fit/g:sm/q:90/h:630/w:600/czM6Ly9kaXNjb2dz/LWRhdGFiYXNlLWlt/YWdlcy9SLTI5MTEy/OTMtMTUxNjE0NDE1/NC01NDk5LmpwZWc.jpeg",
  },
  {
    discogsMasterId: 4253262,
    title: "You Seem Pretty Sad For A Girl So In Love",
    artist: "Olivia Rodrigo",
    artworkUrl: "https://i.discogs.com/Uwy_TH8mSQrpZnwREifGnI0-FHKqZMVQP3UzVLyo54o/rs:fit/g:sm/q:90/h:600/w:600/czM6Ly9kaXNjb2dz/LWRhdGFiYXNlLWlt/YWdlcy9SLTM3NjA0/MjM1LTE3ODEyNDE5/MzYtOTUzOC5qcGVn.jpeg",
  },
];

async function main() {
  const { prisma } = await import("../src/shared/lib/db");

  for (const album of albums) {
    await prisma.album.upsert({
      where: { discogsMasterId: album.discogsMasterId },
      update: {
        title: album.title,
        artist: album.artist,
        artworkUrl: album.artworkUrl,
      },
      create: {
        discogsMasterId: album.discogsMasterId,
        title: album.title,
        artist: album.artist,
        artworkUrl: album.artworkUrl,
      },
    });
  }

  console.log(" Seeded albums");
  const albumByMaster = Object.fromEntries(
    (
      await Promise.all(
        albums.map((a) =>
          prisma.album.findUniqueOrThrow({
            where: { discogsMasterId: a.discogsMasterId },
          }),
        ),
      )
    ).map((album) => [album.discogsMasterId, album]),
  );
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
  const thriller = albumByMaster[8883];
  const other = albumByMaster[4253262];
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