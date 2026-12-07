/**
 * Import genres and styles from the Discogs masters data dump (CC0).
 *
 * Usage (cwd must be frontend/)
 *   npm run import:discogs-genres                 # latest monthly dump
 *   npm run import:discogs-genres -- 20261201     # a specific dump date
 *
 * Streams the dump (about 600 MB) without saving it, keeps the masters our
 * albums link to (Album.discogsMasterId), and replaces each matched album's
 * AlbumGenre rows with source "discogs". Other sources are untouched.
 */
import { config } from "dotenv";
import { resolve } from "node:path";
import { Readable } from "node:stream";
import { createGunzip } from "node:zlib";

config({ path: resolve(process.cwd(), ".env.local") });
if (!process.env.DATABASE_URL) {
    config({ path: resolve(process.cwd(), ".env") });
}

const dumpUrl = (date: string) =>
    `https://data.discogs.com/?download=${encodeURIComponent(`data/${date.slice(0, 4)}/discogs_${date}_masters.xml.gz`)}`;

/** The given dump, or the newest one: this month's if it's out, else last month's. */
async function findDump(date?: string): Promise<{ date: string; res: Response }> {
    const now = new Date();
    const candidates = date
        ? [date]
        : [0, 1].map((back) => {
              const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1));
              return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}01`;
          });
    for (const candidate of candidates) {
        const res = await fetch(dumpUrl(candidate));
        if (res.ok && res.body) return { date: candidate, res };
        await res.body?.cancel();
    }
    throw new Error(`No masters dump found for ${candidates.join(" or ")}`);
}

async function main() {
    const { prisma } = await import("../src/shared/lib/db");
    const { readMasters } = await import("../src/features/discogs/services/mastersDump");
    try {
        const albums = await prisma.album.findMany({
            where: { discogsMasterId: { not: null } },
            select: { id: true, discogsMasterId: true },
        });
        const albumByMaster = new Map(albums.map((a) => [a.discogsMasterId!, a.id]));
        const total = await prisma.album.count();

        const { date, res } = await findDump(process.argv[2]);
        console.log(`Reading the ${date} masters dump for ${albumByMaster.size} albums…`);
        const text = Readable.fromWeb(res.body as import("node:stream/web").ReadableStream).pipe(createGunzip()).setEncoding("utf8");

        const rows: { albumId: string; source: "discogs"; kind: "genre" | "style"; name: string }[] = [];
        const matched = new Set<string>();
        let read = 0;
        for await (const master of readMasters(text)) {
            if (++read % 500_000 === 0) console.log(`  ${read.toLocaleString()} masters read`);
            const albumId = albumByMaster.get(master.id);
            if (!albumId) continue;
            matched.add(albumId);
            for (const name of new Set(master.genres)) rows.push({ albumId, source: "discogs", kind: "genre", name });
            for (const name of new Set(master.styles)) rows.push({ albumId, source: "discogs", kind: "style", name });
        }

        // Replace only matched albums' Discogs rows, together, so a failed run changes nothing.
        await prisma.$transaction([
            prisma.albumGenre.deleteMany({ where: { source: "discogs", albumId: { in: [...matched] } } }),
            prisma.albumGenre.createMany({ data: rows }),
        ]);

        const withGenres = new Set(rows.filter((r) => r.kind === "genre").map((r) => r.albumId)).size;
        const withStyles = new Set(rows.filter((r) => r.kind === "style").map((r) => r.albumId)).size;
        console.log(`Done: ${read.toLocaleString()} masters read, ${matched.size} of ${albumByMaster.size} linked masters found.`);
        console.log(`Albums with Discogs genres: ${withGenres} of ${total}. With styles: ${withStyles} of ${total}.`);
        const missing = albums.filter((a) => !matched.has(a.id)).map((a) => a.discogsMasterId);
        if (missing.length) console.log(`Masters not in the dump: ${missing.join(", ")}`);
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
