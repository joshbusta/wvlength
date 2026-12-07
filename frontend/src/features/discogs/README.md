# Discogs Feature

Reads the Discogs monthly data dumps (CC0) for genres and styles. The app makes
no Discogs API calls and shows no Discogs images.

## Structure

- **services/**
  - `mastersDump.ts` - Stream the masters dump and parse each master's genres and styles

## Data flow

`npm run import:discogs-genres` (in `frontend/`) streams the latest
`discogs_YYYYMMDD_masters.xml.gz` (about 600 MB) without saving it, keeps the
masters our albums link to (`Album.discogsMasterId`), and replaces their
`AlbumGenre` rows with source `discogs`. Discogs publishes a new dump each
month; run it after the 1st. Album IDs come from the Discogs albums we kept and
from MusicBrainz's Discogs link, stored when an album is created.
