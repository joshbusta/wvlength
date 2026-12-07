# Search index spike: results

Run on 2026-12-02 against the MusicBrainz release-group dump of 2026-11-28, using the bars in [PREREG.md](PREREG.md) frozen on 2026-12-01. Ranking was not tuned: `POP_WEIGHT = 0.4` was set before the first run and never changed. About 2 of the 10 budgeted hours went to setup and runs, not counting the download.

## Verdict: FAIL (1 of 3 bars passed)

| Check | Bar | Result | |
|---|---|---|---|
| Search: expected album in top 3 | ≥ 27 / 30 | **29 / 30** with the popularity blend (25 / 30 text-only) | pass |
| Recent sample present | ≥ 90 / 100 | **61 / 100** | **fail** |
| Recent sample with Cover Art Archive art | ≥ 80 / 100 | **56 / 100** | **fail** |

## Search (raw output: [raw/search-results.md](raw/search-results.md))

- **The blend fixes the artist-only searches.** Text-only ranking put tribute albums ("Lullaby Versions of Bad Bunny") and lookalike titles above the real artist. That accounts for 4 of its 5 misses (#26–29). The fifth was #7 `rumors fleetwood mac`.
- **The one blended miss is #29 `MF DOOM`.** Another artist's EP titled "MF Doom" ranks first. It needs a boost when the query matches the artist credit, not the title.
- **Typos, missing punctuation, missing accents and K-pop titles all passed.** That covers `kid a radiohed`, `abey road`, `good kid maad city`, `bjork homogenic` and `map of the soul 7`.
- **Including mixtapes paid off.** Chance the Rapper's *Coloring Book* is typed Album + Mixtape/Street, so it would have failed under the original scope.

## Coverage (raw output: [raw/presence.md](raw/presence.md), [raw/missing-diagnosis.md](raw/missing-diagnosis.md))

| Source | Present | Art |
|---|---|---|
| Pitchfork reviews | 24 / 29 | 24 |
| Apple US | 15 / 16 | 13 |
| Apple DE | 9 / 13 | 8 |
| Apple JP | 7 / 14 | 6 |
| Apple KR | 3 / 15 | 3 |
| Apple BR | 3 / 13 | 2 |

Why the 39 missing albums are missing. I checked each one against live MusicBrainz search. This is diagnosis only and doesn't change the score.

| Cause | Count | Examples |
|---|---|---|
| Not in MusicBrainz at all | 23 | Brazilian "Ao Vivo" releases, K-pop EPs (NCT WISH, RESCENE), Japanese and Korean rap, Rolling Stones *Foreign Tongues, Loose Lips* |
| In MusicBrainz, excluded by our scope | 7 | Live (Kim Deal, back number), Compilation (Slayyyter, ONE OK ROCK), no type yet (Capital Bra, a 2027 pre-release) |
| Added to MusicBrainz after the dump | 5 | TAEYEON, Travis Japan, Marília Mendonça, OWALLOIL, Colde |
| My matcher missed an album that's in the index | 4 | Korean or Portuguese artist name vs. Latin credit (ILLIT, TXT, "Vários intérpretes"), Pitchfork's "Demoed EP" vs. "Demoed" |

Even counting every matcher miss and every post-dump addition as present, the score is 70 / 100. The fail doesn't come from the strict matching.

Art follows presence: 56 of the 61 present albums have art (92%). The 5 without are all under 2 weeks old.

## Other measurements

- **Size:** 2,331,235 release groups take **955 MB** including indexes (170 MB of that is the trigram index). That's above Neon's 0.5 GB free storage.
- **Speed:** 100–365 ms per search on a laptop. A first version took ~22 s: artist aliases were in the search text, and classical works carry hundreds of them. Aliases now stay out of the search text.
- **Japanese and Korean fuzzy search:** this can't be tested on macOS Postgres. Run it on Neon (Linux) before relying on it.
- **MusicBrainz live API:** 14 of 39 lookups got a 503 on the first try during this run.

## Discogs art is out

Per Discogs' API terms, images are Restricted Data, which can't be used commercially. Discogs can't be a cover art source for this app. Without its art, index + Discogs stays at 56 / 100 with art, not the 67 measured in [DISCOGS-RESULTS.md](DISCOGS-RESULTS.md).

## What this says

- MusicBrainz is strong for the US and for critic-reviewed releases:
  - Apple US: 15 of 16.
  - Pitchfork: 24 of 29 measured, and every miss is explained by scope, the matcher, or a compilation that isn't in MusicBrainz.
- It's weak for brand-new non-English releases (KR, BR, JP), mostly because they were never entered, not because of lag.
- Ranking with ListenBrainz popularity works without tuning.
- The coverage bar was set for the whole sample, and it failed. Per the plan, the index does not replace search as the only source.
