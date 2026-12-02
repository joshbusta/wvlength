# Search index spike: bars and test cases (frozen before any results)

Frozen: 2026-12-01, before the dump is imported and before any query runs.
Time budget: 3 evenings, about 10 hours in total. When the budget runs out, the index fails.

## Pass bars (all three must pass)

| Check | Bar |
|---|---|
| Search: expected album in the top 3 (per-row rules below) | at least **27 / 30** |
| Recent sample: present in the index | at least **90 / 100** |
| Recent sample: Cover Art Archive front cover | at least **80 / 100** |

Each search counts once, whether it passes with text match alone or with the popularity blend. Both runs are reported.

## Index scope (fixed)

- MusicBrainz release groups with primary type Album or EP.
- Secondary types Compilation, Live, Remix and DJ-mix are excluded. Mixtape/Street and Soundtrack are **included** (decided 2026-12-02, before the import).
  - A row that fails only because of the exclusions is still a failure. It is reported separately so the scope can be reconsidered after the spike, but the bars don't change.

## Recent sample (100 releases, `recent.json`)

- Rule:
  - All 29 albums in Pitchfork's album-reviews RSS on 2026-12-01.
  - Then Apple Music "most-played albums" released on or after 2026-10-02, taken round-robin in chart order across the US, BR, DE, JP and KR storefronts (the GB feed failed to load), deduplicated, until there are 100.
- sha256: `ad84fce98fd4054de7570b101826ae80476039dce6e194059a28515861baacfb`
- "Present" means a release group whose artist credit and title match after normalization: case, accents, punctuation, and edition suffixes such as "(Deluxe Edition)", "(Bonus Track)" and "(25th Anniversary Edition)". Artists taken from Pitchfork URLs are marked "(from URL)" and matched loosely.

## 30 searches

Pass rules:
- **T** (title or title + artist): the named release group is in the top 3.
- **A** (artist only): all of the top 3 are Album or EP groups credited to that artist, including collaborations and aliases they appear on.

| # | Query | Kind | Expected | Tests |
|---|---|---|---|---|
| 1 | `to pimp a butterfly` | T | Kendrick Lamar, *To Pimp a Butterfly* | plain title |
| 2 | `blonde` | T | Frank Ocean, *Blonde* | short, common word |
| 3 | `red taylor swift` | T | Taylor Swift, *Red* or *Red (Taylor's Version)* | re-recordings |
| 4 | `in rainbows` | T | Radiohead, *In Rainbows* | plain title |
| 5 | `kid a radiohed` | T | Radiohead, *Kid A* | typo in artist |
| 6 | `abey road` | T | The Beatles, *Abbey Road* | typo in title |
| 7 | `rumors fleetwood mac` | T | Fleetwood Mac, *Rumours* | US spelling |
| 8 | `good kid, m.A.A.d city` | T | Kendrick Lamar, *good kid, m.A.A.d city* | punctuation |
| 9 | `good kid maad city` | T | same as #8 | punctuation missing |
| 10 | `bjork homogenic` | T | Björk, *Homogenic* | accent missing |
| 11 | `motomami` | T | Rosalía, *Motomami* | non-English |
| 12 | `un verano sin ti` | T | Bad Bunny, *Un Verano Sin Ti* | Spanish title |
| 13 | `born pink` | T | BLACKPINK, *BORN PINK* | K-pop |
| 14 | `map of the soul 7` | T | BTS, *Map of the Soul: 7* | colon in title |
| 15 | `weezer` | T | any self-titled Weezer album | self-titled, artist = title |
| 16 | `led zeppelin` | T | *Led Zeppelin* (1969) | self-titled |
| 17 | `blue joni mitchell` | T | Joni Mitchell, *Blue* | very common word |
| 18 | `currents` | T | Tame Impala, *Currents* | generic word |
| 19 | `illmatic` | T | Nas, *Illmatic* | unique title |
| 20 | `madvillainy` | T | Madvillain, *Madvillainy* | group credit |
| 21 | `watch the throne` | T | JAY-Z & Kanye West, *Watch the Throne* | joint credit |
| 22 | `nevermind` | T | Nirvana, *Nevermind* (original group, not a live or deluxe group) | reissue noise |
| 23 | `coloring book` | T | Chance the Rapper, *Coloring Book* | digital-first release |
| 24 | `diary 001 clairo` | T | Clairo, *diary 001* | digital EP |
| 25 | `kind of blue` | T | Miles Davis, *Kind of Blue* | jazz, old release |
| 26 | `Phoebe Bridgers` | A | Phoebe Bridgers | artist only |
| 27 | `Bad Bunny` | A | Bad Bunny | artist only, large catalog |
| 28 | `Taylor Swift` | A | Taylor Swift | artist only, re-recordings |
| 29 | `MF DOOM` | A | MF DOOM (incl. Madvillain, DANGERDOOM) | aliases and collaborations |
| 30 | `Toro y Moi` | A | Toro y Moi | artist only, indie |

Rows 26 to 30 are the artist-only searches, the case Discogs handled worst. Swap in your own queries before the first run if you want. After the first run, nothing changes.
