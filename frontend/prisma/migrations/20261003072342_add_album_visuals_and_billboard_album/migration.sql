-- AlterTable
ALTER TABLE "Album" ADD COLUMN     "cachedArtworkUrl" TEXT,
ADD COLUMN     "dominantColor" TEXT,
ADD COLUMN     "visualCachedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "BillboardAlbum" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "artist" TEXT NOT NULL,
    "albumId" TEXT NOT NULL,

    CONSTRAINT "BillboardAlbum_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BillboardAlbum_albumId_key" ON "BillboardAlbum"("albumId");

-- AddForeignKey
ALTER TABLE "BillboardAlbum" ADD CONSTRAINT "BillboardAlbum_albumId_fkey" FOREIGN KEY ("albumId") REFERENCES "Album"("id") ON DELETE CASCADE ON UPDATE CASCADE;
