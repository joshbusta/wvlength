-- AlterTable
ALTER TABLE "Album" ADD COLUMN     "genres" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "musicbrainzReleaseGroupId" TEXT,
ADD COLUMN     "spotifyAlbumId" TEXT,
ADD COLUMN     "styles" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "tracks" JSONB,
ADD COLUMN     "year" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "Album_musicbrainzReleaseGroupId_key" ON "Album"("musicbrainzReleaseGroupId");

-- CreateIndex
CREATE UNIQUE INDEX "Album_spotifyAlbumId_key" ON "Album"("spotifyAlbumId");

