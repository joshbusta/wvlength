/**
 * One-time: remove every Discogs image and link Discogs albums to MusicBrainz.
 *
 * Usage (cwd must be frontend/)
 *   npm run cleanup:discogs                          # dry run: prints the plan, changes nothing
 *   npm run cleanup:discogs -- --apply --backup DIR  # backs up to DIR, then makes the changes
 *
 * For each album whose cover came from Discogs:
 *   - single (confirmed on Discogs, no reviews) → delete the album
 *   - same release group as another album       → merge into it (newer review wins)
 *   - MusicBrainz match                          → link it and fetch its Cover Art Archive cover
 *   - no match yet                               → gray vinyl; the daily re-check links it later
 * Every Discogs cover in R2 is deleted, and no artworkUrl points at Discogs afterwards.
 * Discogs IDs and text stay on every kept album (for joining the Discogs data dumps).
 */
import { config } from "dotenv";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

config({ path: resolve(process.cwd(), ".env.local") });
if (!process.env.DATABASE_URL) {
    config({ path: resolve(process.cwd(), ".env") });
}

// Confirmed singles on Discogs (sold as singles; 1-5 tracks, all versions of the
// title track), by discogsMasterId. None has reviews or chart entries.
const SINGLES = new Set([656589, 263330, 13637, 16212, 150915]);

// Albums MusicBrainz credits differently, matched by hand, by discogsMasterId.
const HAND_MATCHED: Record<number, string> = {
    8333: "66fec1fb-c021-3b52-bfc0-9431786a2397", // 13 Blues for Thirteen Moons (Thee Silver Mt. Zion…)
    841853: "6ea55fd7-547f-4fc2-92b7-c7ce70c5b61b", // How Big, How Blue, How Beautiful (Florence + the Machine)
};

type Plan =
    | { kind: "delete" }
    | { kind: "merge"; into: string; mbid: string }
    | { kind: "link"; mbid: string }
    | { kind: "placeholder" };

async function main() {
    const apply = process.argv.includes("--apply");
    const backupArg = process.argv[process.argv.indexOf("--backup") + 1];
    if (apply && (!process.argv.includes("--backup") || !backupArg)) {
        throw new Error("--apply needs --backup DIR");
    }

    const { prisma } = await import("../src/shared/lib/db");
    const { searchReleaseGroup, coverArtUrl } = await import("../src/features/musicbrainz/services/musicbrainz");
    const { attachReleaseGroup } = await import("../src/features/albums/services/ensureAlbumCached");
    const { tryCacheCover } = await import("../src/features/albums/services/ensureAlbumVisual");
    const { S3Client, DeleteObjectCommand, GetObjectCommand } = await import("@aws-sdk/client-s3");

    const e = process.env;
    const r2 = new S3Client({
        region: "auto",
        endpoint: `https://${e.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
        credentials: { accessKeyId: e.R2_ACCESS_KEY_ID!, secretAccessKey: e.R2_SECRET_ACCESS_KEY! },
    });
    const coverKey = (albumId: string) => `albums/${albumId}.jpg`;

    try {
        const albums = await prisma.album.findMany({
            where: { artworkUrl: { contains: "discogs.com" } },
            include: { reviews: true, chartEntries: true },
            orderBy: { cachedAt: "asc" },
        });

        // ── Plan (read-only) ──────────────────────────────────────────────
        const plans = new Map<string, Plan>();
        const claimed = new Map<string, string>(); // mbid → album that keeps it
        for (const album of albums) {
            const master = album.discogsMasterId ?? -1;
            if (SINGLES.has(master)) {
                if (album.reviews.length || album.chartEntries.length) throw new Error(`Single ${album.title} has reviews or chart entries`);
                plans.set(album.id, { kind: "delete" });
                continue;
            }
            const artist = album.artist.replace(/\s*\(\d+\)/g, "").replace(/\*$/, "");
            const mbid = HAND_MATCHED[master] ?? (await searchReleaseGroup(album.title, artist));
            if (!mbid) {
                plans.set(album.id, { kind: "placeholder" });
                continue;
            }
            const existing = await prisma.album.findUnique({ where: { musicbrainzReleaseGroupId: mbid }, select: { id: true } });
            const keeper = existing?.id ?? claimed.get(mbid);
            if (keeper) {
                plans.set(album.id, { kind: "merge", into: keeper, mbid });
            } else {
                claimed.set(mbid, album.id);
                plans.set(album.id, { kind: "link", mbid });
            }
        }

        // ── Report ────────────────────────────────────────────────────────
        const byKind = (kind: Plan["kind"]) => albums.filter((a) => plans.get(a.id)!.kind === kind);
        const titleOf = async (id: string) => (await prisma.album.findUnique({ where: { id } }))?.title ?? id;
        console.log(`\n${albums.length} albums with a Discogs cover; ${albums.filter((a) => a.cachedArtworkUrl).length} of their covers are in R2\n`);

        console.log(`DELETE (${byKind("delete").length} singles)`);
        for (const a of byKind("delete")) console.log(`  ${a.title} | ${a.artist}`);

        console.log(`\nMERGE (${byKind("merge").length})`);
        for (const a of byKind("merge")) {
            const plan = plans.get(a.id) as Extract<Plan, { kind: "merge" }>;
            const keeperReviews = await prisma.review.findMany({ where: { albumId: plan.into } });
            const notes = a.reviews.map((r) => {
                const other = keeperReviews.find((k) => k.userId === r.userId);
                if (!other) return "1 review moves";
                return `same user reviewed both: keeps the ${r.updatedAt > other.updatedAt ? "Discogs copy's" : "kept album's"} newer review`;
            });
            const ids = [a.discogsMasterId && `master ${a.discogsMasterId}`, a.discogsReleaseId && `release ${a.discogsReleaseId}`].filter(Boolean).join(", ");
            console.log(`  ${a.title} → ${await titleOf(plan.into)} (${plan.into}) | reviews: ${notes.join("; ") || "none"} | chart: ${a.chartEntries.length} | Discogs ${ids}`);
        }

        console.log(`\nLINK (${byKind("link").length})`);
        let withCover = 0;
        for (const a of byKind("link")) {
            const plan = plans.get(a.id) as Extract<Plan, { kind: "link" }>;
            const cover = (await fetch(coverArtUrl(plan.mbid), { method: "HEAD" })).ok;
            withCover += cover ? 1 : 0;
            console.log(`  ${a.title} | ${a.artist} → ${plan.mbid}${cover ? "" : " | NO COVER YET (gray vinyl)"}${a.reviews.length ? ` | ${a.reviews.length} reviews` : ""}${a.chartEntries.length ? " | on chart" : ""}`);
        }
        console.log(`  ${withCover} of ${byKind("link").length} have a Cover Art Archive cover`);

        console.log(`\nGRAY VINYL, no MusicBrainz match yet (${byKind("placeholder").length})`);
        for (const a of byKind("placeholder")) console.log(`  ${a.title} | ${a.artist} | Discogs master ${a.discogsMasterId}`);

        if (!apply) {
            console.log("\nDry run: nothing changed.");
            return;
        }

        // ── Backup ────────────────────────────────────────────────────────
        const dir = resolve(backupArg);
        await mkdir(resolve(dir, "covers"), { recursive: true });
        const tables = {
            albums: await prisma.album.findMany(),
            reviews: await prisma.review.findMany(),
            chartEntries: await prisma.chartEntry.findMany(),
            albumGenres: await prisma.albumGenre.findMany(),
        };
        await writeFile(resolve(dir, "tables.json"), JSON.stringify(tables, null, 1));
        for (const a of albums.filter((a) => a.cachedArtworkUrl)) {
            const object = await r2.send(new GetObjectCommand({ Bucket: e.R2_BUCKET, Key: coverKey(a.id) }));
            await writeFile(resolve(dir, "covers", `${a.id}.jpg`), await object.Body!.transformToByteArray());
        }
        console.log(`\nBacked up ${Object.values(tables).flat().length} rows and the covers to ${dir}`);

        // ── Apply ─────────────────────────────────────────────────────────
        // 1. No Discogs image anywhere: delete every R2 cover, clear every Discogs URL.
        for (const a of albums.filter((a) => a.cachedArtworkUrl)) {
            await r2.send(new DeleteObjectCommand({ Bucket: e.R2_BUCKET, Key: coverKey(a.id) }));
        }
        await prisma.album.updateMany({
            where: { id: { in: albums.map((a) => a.id) } },
            data: { artworkUrl: null, cachedArtworkUrl: null, dominantColor: null, visualCachedAt: null },
        });

        // 2. Delete singles.
        await prisma.album.deleteMany({ where: { id: { in: byKind("delete").map((a) => a.id) } } });

        // 3. Merge duplicates. The newer review (by last edit) wins when one person reviewed both.
        for (const a of byKind("merge")) {
            const { into } = plans.get(a.id) as Extract<Plan, { kind: "merge" }>;
            await prisma.$transaction(async (tx) => {
                for (const review of a.reviews) {
                    const other = await tx.review.findUnique({ where: { userId_albumId: { userId: review.userId, albumId: into } } });
                    if (other && other.updatedAt >= review.updatedAt) continue; // deleted with the album
                    if (other) await tx.review.delete({ where: { id: other.id } });
                    await tx.review.update({ where: { id: review.id }, data: { albumId: into } });
                }
                for (const entry of a.chartEntries) {
                    const taken = await tx.chartEntry.findUnique({ where: { source_albumId: { source: entry.source, albumId: into } } });
                    if (!taken) await tx.chartEntry.update({ where: { id: entry.id }, data: { albumId: into } });
                }
                await tx.album.delete({ where: { id: a.id } });
                // Keep the Discogs IDs on the kept album where it has none (one per column).
                const keeper = await tx.album.findUniqueOrThrow({ where: { id: into } });
                await tx.album.update({
                    where: { id: into },
                    data: {
                        discogsMasterId: keeper.discogsMasterId ?? a.discogsMasterId,
                        discogsReleaseId: keeper.discogsReleaseId ?? a.discogsReleaseId,
                    },
                });
            });
        }

        // 4. Link to MusicBrainz and fetch Cover Art Archive covers.
        for (const a of byKind("link")) {
            const { mbid } = plans.get(a.id) as Extract<Plan, { kind: "link" }>;
            const row = await prisma.album.findUniqueOrThrow({ where: { id: a.id } });
            const linked = await attachReleaseGroup(row, mbid);
            if (linked) await tryCacheCover(linked);
            else console.warn(`Not linked, release group taken: ${a.title}`);
        }

        // ── Verify ────────────────────────────────────────────────────────
        const discogsUrls = await prisma.album.count({ where: { artworkUrl: { contains: "discogs.com" } } });
        let coversLeft = 0;
        for (const a of albums) {
            try {
                await r2.send(new GetObjectCommand({ Bucket: e.R2_BUCKET, Key: coverKey(a.id) }));
                if (!(await prisma.album.findUnique({ where: { id: a.id } }))?.cachedArtworkUrl?.includes(coverKey(a.id))) coversLeft++;
            } catch {
                // gone, as intended
            }
        }
        const linkedNow = await prisma.album.count({ where: { id: { in: byKind("link").map((a) => a.id) }, cachedArtworkUrl: { not: null } } });
        console.log(`\nDone. Discogs artworkUrl left: ${discogsUrls}. Discogs covers left in R2: ${coversLeft}. Linked albums with a new cover: ${linkedNow}.`);
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
