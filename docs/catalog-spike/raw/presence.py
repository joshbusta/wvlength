"""Check the frozen recent sample against the index: present (exact normalized title + artist) and CAA front art.

Usage: python3 -I presence.py recent.json > presence.md
"""
import json
import re
import subprocess
import sys
import unicodedata
import urllib.error
import ssl
import urllib.request

CTX = ssl.create_default_context(cafile="/etc/ssl/cert.pem")

PSQL = ["psql", "-h", "127.0.0.1", "-p", "54329", "-U", "spike", "-d", "catalog", "-At", "-v", "ON_ERROR_STOP=1"]
EDITION = re.compile(r"\s*[\(\[][^\)\]]*(deluxe|edition|bonus|version|anniversary|remaster|expanded|explicit)[^\)\]]*[\)\]]", re.I)


def norm(s: str) -> str:
    """Same as filter.py norm(); keep both in sync."""
    s = unicodedata.normalize("NFKD", s)
    s = "".join(ch for ch in s if not "̀" <= ch <= "ͯ")
    s = unicodedata.normalize("NFC", s).casefold()
    s = re.sub(r"['’.]", "", s)
    s = "".join(ch if ch.isalnum() else " " for ch in s)
    return " ".join(s.split())


def matches(title: str) -> list[dict]:
    out = subprocess.run(
        PSQL + ["-v", f"t={title}"],
        input="select coalesce(json_agg(t), '[]') from (select id, title, artist_credit, doc, first_release_date from rg where ntitle = :'t') t;",
        capture_output=True, text=True, check=True,
    ).stdout
    return json.loads(out)


def has_art(mbid: str) -> bool:
    req = urllib.request.Request(f"https://coverartarchive.org/release-group/{mbid}/front-250", method="HEAD",
                                 headers={"User-Agent": "catalog-spike/0.1"})
    try:
        urllib.request.urlopen(req, timeout=30, context=CTX)
        return True
    except urllib.error.HTTPError as e:
        return e.code in (301, 302, 307)


def main() -> None:
    rows = json.load(open(sys.argv[1]))
    present = art = 0
    print("| # | source | artist | title | present | art | matched |\n|---|---|---|---|---|---|---|")
    for i, r in enumerate(rows, 1):
        title = norm(EDITION.sub("", re.sub(r" - (Single|EP)$", "", r["title"])))
        artist_words = norm(r["artist"].replace("(from URL)", "")).split()
        hit = next((m for m in matches(title) if all(w in m["doc"].split() for w in artist_words)), None)
        got_art = bool(hit) and has_art(hit["id"])
        present += bool(hit)
        art += got_art
        matched = f"{hit['title']} — {hit['artist_credit']} ({hit['first_release_date'] or '?'})" if hit else ""
        print(f"| {i} | {r['source']} | {r['artist']} | {r['title']} | {'yes' if hit else 'NO'} | {'yes' if got_art else 'no'} | {matched} |", flush=True)
    print(f"\n**Present: {present}/{len(rows)} (bar ≥ 90). Art: {art}/{len(rows)} (bar ≥ 80).**")


main()
