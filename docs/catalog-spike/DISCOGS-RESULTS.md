# Follow-up result: index plus Discogs

Run on 2026-12-02 against the bars in [DISCOGS-PREREG.md](DISCOGS-PREREG.md), which were committed before any Discogs request.
Raw output: [raw/discogs-candidates.md](raw/discogs-candidates.md) (scored) and [raw/discogs-romanized-diagnosis.md](raw/discogs-romanized-diagnosis.md) (diagnostic only).

## Verdict: FAIL

| Check | Bar | Index alone | Index + Discogs |
|---|---|---|---|
| Recent sample present | ≥ 90 / 100 | 61 | **71** |
| Recent sample with art | ≥ 80 / 100 | 56 | **67** |

Discogs filled 10 of the 39 misses, all with art, and added art to 1 of the 5 present-without-art albums (Drake).

| Row | Album | Discogs formats | Note |
|---|---|---|---|
| 9 | La Ola Nocturna (Various) | Vinyl, CD, File | compilation, outside the index's scope |
| 10 | Liz Harris, *Music for Two Films About Water* | Vinyl, File | MusicBrainz types it as a compilation and soundtrack |
| 11 | Weird Baile, *Collected Rips 2004-2024* | File only | compilation |
| 15 | Lambchop, *Demoed* | File only | was an index matcher miss ("Demoed EP") |
| 31 | *Grand Theft Auto VI: The Album* | Vinyl, CD | was an index matcher miss ("Vários intérpretes") |
| 45 | Rammstein, *Live in Mexico City* | Vinyl, CD, File | live |
| 65 | *RAPSTAR 2026 Selection Cypher* | File only | compilation |
| 68 | ONE OK ROCK, *Unreleased Collection* | File only | compilation |
| 80 | The Rolling Stones, *Foreign Tongues, Loose Lips* | Vinyl, CD, File | in scope |
| 94 | NCT WISH, *I Spy* | CD | in scope, K-pop |

So 7 of the 10 fills are live albums or compilations that the index excludes by choice. Only 3 are in-scope albums the index lacked or failed to match.

## Diagnostics (not scored)

- **K-pop:** the hypothesis was that physical CDs would make Discogs cover K-pop. Mostly it didn't: with romanized artist names, Discogs had 3 of 12 Korean misses.
  - NCT WISH and ILLIT, with art.
  - RESCENE, without art.
  - Not TAEYEON, TXT, Kid Milli, Colde or OWALLOIL's new release. Most of these are under two weeks old.
- **Digital-only:** Discogs does list some digital-only releases (`File` format): Lambchop, Weird Baile, ONE OK ROCK and RAPSTAR.
- **Generous upper bound:** count romanized hits, every index matcher miss, and the 5 albums added to MusicBrainz after the dump. Index + Discogs still reaches only about **79 / 100**.
- **What neither source has:** new digital releases from Brazilian sertanejo and funk, Korean and Japanese rap, and recent US rap tapes. Both MusicBrainz and Discogs are crowd-sourced, so releases nobody has entered yet are missing from both. Only a catalog fed by labels and distributors (Deezer, Apple) covers that segment at release time.

## Terms note

- Discogs' API terms say commercial use is "generally permitted", but Discogs may prohibit a use at its discretion.
- Community sources say images are "Restricted Data", separate from the CC0 metadata. I couldn't read the official page (automated fetches are blocked), so this is unconfirmed.
- If true, Discogs is fine for confirming an album exists but uncertain as an art source for a commercial app.

## What this says

- Index + Discogs does not meet the bar, and the gap isn't one Discogs can close.
- What's left is the label-fed new-release segment. That points to a commercial streaming catalog (the Deezer email) as the fill-in source, not Discogs.
- Whatever the fill-in source is, albums need an identity that doesn't depend on a MusicBrainz ID.
