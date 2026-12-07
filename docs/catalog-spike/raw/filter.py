"""Stream release-group.tar.xz -> CSV rows on stdout (for psql \\copy). Counts go to stderr.

Scope (PREREG.md): primary type Album or EP; drop Compilation, Live, Remix, DJ-mix.
Usage: python3 -I filter.py release-group.tar.xz | psql ... -c "\\copy rg from stdin csv"
"""
import csv
import json
import lzma
import sys
import re
import tarfile
import unicodedata
from collections import Counter

KEEP_PRIMARY = {"Album", "EP"}
DROP_SECONDARY = {"Compilation", "Live", "Remix", "DJ-mix"}


def norm(s: str) -> str:
    """Lowercase, strip Latin accents only (keeps kana dakuten), join m.A.A.d -> maad, other punctuation -> space.

    Duplicated in search.py; keep both in sync.
    """
    s = unicodedata.normalize("NFKD", s)
    s = "".join(ch for ch in s if not "̀" <= ch <= "ͯ")
    s = unicodedata.normalize("NFC", s).casefold()
    s = re.sub(r"['’.]", "", s)
    s = "".join(ch if ch.isalnum() else " " for ch in s)
    return " ".join(s.split())

counts = Counter()
out = csv.writer(sys.stdout)
tar = tarfile.open(fileobj=lzma.open(sys.argv[1]), mode="r|")
for member in tar:
    if not member.name.endswith("mbdump/release-group"):
        continue
    for line in tar.extractfile(member):
        rg = json.loads(line)
        counts["total"] += 1
        primary = rg.get("primary-type")
        secondary = rg.get("secondary-types") or []
        if primary not in KEEP_PRIMARY:
            counts[f"drop:primary={primary}"] += 1
            continue
        if DROP_SECONDARY.intersection(secondary):
            counts["drop:secondary"] += 1
            continue
        credit = rg.get("artist-credit") or []
        artist_credit = "".join(c["name"] + (c.get("joinphrase") or "") for c in credit)
        # Credited names, canonical artist names and their aliases, for artist matching.
        names = []
        for c in credit:
            a = c.get("artist") or {}
            names += [c["name"], a.get("name", "")] + [x["name"] for x in a.get("aliases") or []]
        names = list(dict.fromkeys(n for n in names if n))
        # Search text skips aliases: classical artists carry hundreds, making docs 3k+ chars and
        # every query ~20s. Aliases stay in artist_names.
        doc_names = dict.fromkeys(n for c in credit for n in (c["name"], (c.get("artist") or {}).get("name", "")) if n)
        out.writerow([
            rg["id"],
            rg["title"],
            artist_credit,
            " | ".join(names),
            primary,
            ",".join(secondary),
            rg.get("first-release-date") or "",
            (rg.get("rating") or {}).get("votes-count") or 0,
            ",".join(g["name"] for g in rg.get("genres") or []),
            norm(rg["title"]),
            norm(rg["title"] + " " + " ".join(doc_names)),
        ])
        counts["kept"] += 1
        if counts["kept"] % 500_000 == 0:
            print(f"kept {counts['kept']:,} of {counts['total']:,}", file=sys.stderr, flush=True)
    break

print(json.dumps(counts, indent=1), file=sys.stderr)
