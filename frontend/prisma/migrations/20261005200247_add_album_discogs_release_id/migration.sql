/*
  Warnings:

  - A unique constraint covering the columns `[discogsReleaseId]` on the table `Album` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Album" ADD COLUMN     "discogsReleaseId" INTEGER,
ALTER COLUMN "discogsMasterId" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Album_discogsReleaseId_key" ON "Album"("discogsReleaseId");

ALTER TABLE "Album" ADD CONSTRAINT "Album_has_discogs_id"
CHECK ("discogsMasterId" IS NOT NULL OR "discogsReleaseId" IS NOT NULL);
