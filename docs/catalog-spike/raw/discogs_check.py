"""Look up the index misses (and present-without-art albums) on Discogs; print candidates for manual judging.

Rules: ../DISCOGS-PREREG.md. Credentials: DISCOGS_CONSUMER_KEY / DISCOGS_CONSUMER_SECRET from frontend/.env.local.
Usage: python3 -I discogs_check.py <recent.json> <presence.md> <frontend/.env.local> > discogs-candidates.md
"""
import json
import re
import ssl
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

CTX = ssl.create_default_context(cafile="/etc/ssl/cert.pem")
SUFFIX = re.compile(r"\s*[\(\[][^\)\]]*(deluxe|edition|bonus|version|anniversary|remaster|expanded|explicit|ao vivo|feat\.)[^\)\]]*[\)\]]", re.I)


def env(path: str) -> dict[str, str]:
    pairs = (l.split("=", 1) for l in open(path) if "=" in l and not l.lstrip().startswith("#"))
    return {k.strip(): v.strip().strip('"') for k, v in pairs}


def clean_title(t: str) -> str:
    t = SUFFIX.sub("", re.sub(r" - (Single|EP)$", "", t))
    t = re.sub(r" - The \d+\w* (Mini )?Album$", "", t)
    return re.sub(r" EP$", "", t).strip()


def search(auth: str, **params) -> list[dict]:
    url = "https://api.discogs.com/database/search?" + urllib.parse.urlencode({**params, "per_page": 5})
    req = urllib.request.Request(url, headers={"User-Agent": "catalog-spike/0.1", "Authorization": auth})
    for attempt in range(3):
        try:
            return json.load(urllib.request.urlopen(req, timeout=30, context=CTX)).get("results", [])
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            time.sleep(10 * (attempt + 1))
    return []


def main() -> None:
    rows = json.load(open(sys.argv[1]))
    presence = open(sys.argv[2]).read()
    missing = [int(n) for n in re.findall(r"^\| (\d+) \|[^\n]*\| NO \|", presence, re.M)]
    no_art = [int(n) for n in re.findall(r"^\| (\d+) \|[^\n]*\| yes \| no \|", presence, re.M)]
    e = env(sys.argv[3])
    auth = f"Discogs key={e['DISCOGS_CONSUMER_KEY']}, secret={e['DISCOGS_CONSUMER_SECRET']}"
    print(f"{len(missing)} missing, {len(no_art)} present without CAA art\n")
    for n in missing + no_art:
        r = rows[n - 1]
        title = clean_title(r["title"])
        artist = r["artist"].replace("(from URL)", "").strip()
        hits = search(auth, release_title=title, artist=artist)
        how = "title+artist"
        if not hits:
            time.sleep(1.1)
            hits = search(auth, release_title=title)
            how = "title only"
        tag = "missing" if n in missing else "no CAA art"
        print(f"**{n}. {artist} — {r['title']}** ({tag}; searched {how}: `{title}`)")
        for h in hits:
            art = "art" if h.get("cover_image") and "spacer.gif" not in h["cover_image"] else "NO ART"
            fmt = ",".join(dict.fromkeys(h.get("format") or [])) or "?"
            print(f"  - {h['title']} [{h['type']}, {h.get('year', '?')}, {fmt}, {h.get('country', '?')}] {art}")
        if not hits:
            print("  - (no Discogs result)")
        print(flush=True)
        time.sleep(1.1)


main()
