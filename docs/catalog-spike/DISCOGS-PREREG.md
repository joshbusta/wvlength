# Follow-up: index plus Discogs (frozen before any Discogs lookup)

Frozen: 2026-12-02, after [RESULTS.md](RESULTS.md) and before any Discogs request.

**Question:** if Discogs fills in what the MusicBrainz index misses, does the combination meet the original bars?

## Bars (unchanged from PREREG.md, applied to the combination)

| Check | Bar |
|---|---|
| Recent sample present in the index **or** on Discogs | at least **90 / 100** |
| Recent sample with art from Cover Art Archive **or** Discogs | at least **80 / 100** |

- The 61 albums the index found keep their result, including their Cover Art Archive art result.
- Only the 39 misses listed in [raw/presence.md](raw/presence.md) are looked up on Discogs.
- An album the index found but without Cover Art Archive art (5 of them) gets a Discogs art check too, since the fill-in source would supply art.

## Matching

- **Search:** Discogs `database/search` by title (with the same edition, " - EP" and " - The Nth Album" suffixes stripped), first with the artist, then with the title alone. Both masters and releases count.
- **Present:** a Discogs result with the same normalized title by the same artist.
  - Discogs uses romanized names (e.g. TAEYEON, not 태연). A non-Latin artist counts as matched when the Discogs credit is the artist's Latin name, using the MusicBrainz credit from [raw/missing-diagnosis.md](raw/missing-diagnosis.md) where one exists.
  - Every manual judgment is written next to its row.
- **Art:** the matched result has a cover image that is not Discogs' placeholder. Image quality isn't judged here.
- **Scope:** live albums and compilations count as present if Discogs has them. They are listed separately, because the index excludes them by choice.
- **Formats:** each match's format is recorded (CD, Vinyl, Cassette, File), so physical and digital coverage can be told apart.
