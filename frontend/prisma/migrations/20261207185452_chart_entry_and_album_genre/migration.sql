-- Hand-written: Prisma's draft dropped BillboardAlbum and the genre columns.
-- This renames the table and moves the genres instead, so no data is lost.

-- CreateEnum
CREATE TYPE "ChartSourceId" AS ENUM ('billboard', 'listenbrainz');
CREATE TYPE "GenreSource" AS ENUM ('discogs', 'musicbrainz');
CREATE TYPE "GenreKind" AS ENUM ('genre', 'style');

-- BillboardAlbum → ChartEntry. Every existing row came from Billboard.
ALTER TABLE "BillboardAlbum" RENAME TO "ChartEntry";
ALTER TABLE "ChartEntry" RENAME CONSTRAINT "BillboardAlbum_pkey" TO "ChartEntry_pkey";
ALTER TABLE "ChartEntry" RENAME CONSTRAINT "BillboardAlbum_albumId_fkey" TO "ChartEntry_albumId_fkey";
ALTER TABLE "ChartEntry" ADD COLUMN "source" "ChartSourceId" NOT NULL DEFAULT 'billboard';
ALTER TABLE "ChartEntry" ALTER COLUMN "source" DROP DEFAULT;
DROP INDEX "BillboardAlbum_albumId_key";
CREATE UNIQUE INDEX "ChartEntry_source_albumId_key" ON "ChartEntry"("source", "albumId");

-- CreateTable
CREATE TABLE "AlbumGenre" (
    "id" TEXT NOT NULL,
    "albumId" TEXT NOT NULL,
    "source" "GenreSource" NOT NULL,
    "kind" "GenreKind" NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "AlbumGenre_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AlbumGenre_albumId_source_kind_name_key" ON "AlbumGenre"("albumId", "source", "kind", "name");
ALTER TABLE "AlbumGenre" ADD CONSTRAINT "AlbumGenre_albumId_fkey" FOREIGN KEY ("albumId") REFERENCES "Album"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Move Album.genres / Album.styles. Albums created from MusicBrainz got
-- MusicBrainz genres; any others came from the Discogs API.
INSERT INTO "AlbumGenre" ("id", "albumId", "source", "kind", "name")
SELECT gen_random_uuid()::text, t."albumId", t."source"::"GenreSource", t."kind"::"GenreKind", t."name"
FROM (
    SELECT DISTINCT a."id" AS "albumId",
           CASE WHEN a."musicbrainzReleaseGroupId" IS NOT NULL THEN 'musicbrainz' ELSE 'discogs' END AS "source",
           g."kind", g."name"
    FROM "Album" a
    CROSS JOIN LATERAL (
        SELECT 'genre' AS "kind", unnest(a."genres") AS "name"
        UNION ALL
        SELECT 'style', unnest(a."styles")
    ) g
) t;

ALTER TABLE "Album" DROP COLUMN "genres",
DROP COLUMN "styles";
