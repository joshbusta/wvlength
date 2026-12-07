"""Run the 30 PREREG searches; print top 3 for each ranking so a human judges pass/fail.

Rankings:
  text   word similarity of query to (title + artist names/aliases), plus title similarity;
         ties broken by MusicBrainz rating votes.
  blend  text score + POP_WEIGHT * ListenBrainz listen count (log-scaled 0..1 within the candidates).

Usage: python3 -I search.py PREREG.md > results.md
"""
import json
import math
import re
import subprocess
import sys
import unicodedata
import ssl
import urllib.request

CTX = ssl.create_default_context(cafile="/etc/ssl/cert.pem")

PSQL = ["psql", "-h", "127.0.0.1", "-p", "54329", "-U", "spike", "-d", "catalog", "-At", "-v", "ON_ERROR_STOP=1"]
CANDIDATES = 300
POP_WEIGHT = 0.4


def norm(s: str) -> str:
    """Same as filter.py norm(); keep both in sync."""
    s = unicodedata.normalize("NFKD", s)
    s = "".join(ch for ch in s if not "̀" <= ch <= "ͯ")
    s = unicodedata.normalize("NFC", s).casefold()
    s = re.sub(r"['’.]", "", s)
    s = "".join(ch if ch.isalnum() else " " for ch in s)
    return " ".join(s.split())


def sql(query: str, **params) -> str:
    args = [a for k, v in params.items() for a in ("-v", f"{k}={v}")]
    return subprocess.run(PSQL + args, input=query, capture_output=True, text=True, check=True).stdout


def candidates(q: str) -> list[dict]:
    out = sql(
        """
        set pg_trgm.word_similarity_threshold = 0.5;
        select coalesce(json_agg(t), '[]') from (
          select id, title, artist_credit, primary_type, secondary_types,
                 left(first_release_date, 4) as year, rating_votes,
                 word_similarity(:'q', doc) as ws, similarity(:'q', ntitle) as ts
          from rg
          where :'q' <% doc
          order by word_similarity(:'q', doc) desc, rating_votes desc
          limit :n
        ) t;
        """,
        q=q,
        n=CANDIDATES,
    )
    return json.loads(out[out.index("["):])


def listens(ids: list[str]) -> dict[str, int]:
    counts = {}
    for i in range(0, len(ids), 100):
        req = urllib.request.Request(
            "https://api.listenbrainz.org/1/popularity/release-group",
            data=json.dumps({"release_group_mbids": ids[i : i + 100]}).encode(),
            headers={"Content-Type": "application/json", "User-Agent": "catalog-spike/0.1"},
        )
        for row in json.load(urllib.request.urlopen(req, timeout=30, context=CTX)):
            counts[row["release_group_mbid"]] = row["total_listen_count"] or 0
    return counts


def label(c: dict) -> str:
    kind = c["primary_type"] + (f"+{c['secondary_types']}" if c["secondary_types"] else "")
    return f"{c['title']} — {c['artist_credit']} ({kind}, {c['year'] or '?'})"


def main() -> None:
    rows = re.findall(r"^\| (\d+) \| `([^`]+)` \| ([TA]) \| (.+?) \|", open(sys.argv[1]).read(), re.M)
    assert len(rows) == 30, len(rows)
    for num, query, kind, expected in rows:
        cands = candidates(norm(query))
        pop = listens([c["id"] for c in cands]) if cands else {}
        top = max([math.log10(1 + v) for v in pop.values()] + [1])
        for c in cands:
            c["text"] = c["ws"] + 0.5 * c["ts"]
            c["listens"] = pop.get(c["id"], 0)
            c["blend"] = c["text"] + POP_WEIGHT * math.log10(1 + c["listens"]) / top
        text = sorted(cands, key=lambda c: (-c["text"], -c["rating_votes"]))[:3]
        blend = sorted(cands, key=lambda c: -c["blend"])[:3]
        print(f"### {num}. `{query}` ({kind}) — expect: {expected}  [{len(cands)} candidates]")
        for name, top3 in (("text", text), ("blend", blend)):
            print(f"- **{name}**")
            for i, c in enumerate(top3, 1):
                print(f"  {i}. {label(c)} · listens {c['listens']:,}")
        print(flush=True)


main()
