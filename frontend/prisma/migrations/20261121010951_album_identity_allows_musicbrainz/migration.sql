-- Every album still needs an external identity; a MusicBrainz release group now counts.
ALTER TABLE "Album" DROP CONSTRAINT "Album_has_discogs_id";

ALTER TABLE "Album" ADD CONSTRAINT "Album_has_external_id"
CHECK ("discogsMasterId" IS NOT NULL OR "discogsReleaseId" IS NOT NULL OR "musicbrainzReleaseGroupId" IS NOT NULL);
