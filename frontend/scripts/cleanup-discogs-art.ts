/**
 * One-time: remove every Discogs image and link Discogs albums to MusicBrainz.
 *
 * Usage (cwd must be frontend/)
 *   npm run cleanup:discogs                          # dry run: prints the plan, changes nothing
 *   npm run cleanup:discogs -- --apply --backup DIR  # backs up to DIR, then makes the changes
 *   npm run cleanup:discogs -- --verify              # only the final checks (re-run after deploying)
 *
 * For each album whose cover came from Discogs:
 *   - single (confirmed on Discogs, no reviews) → delete the album
 *   - same release group as another album       → merge into it (newer review wins)
 *   - MusicBrainz match                          → link it and fetch its Cover Art Archive cover
 *   - no match yet                               → gray vinyl; the daily re-check links it later
 * Every Discogs cover in R2 is deleted, and no artworkUrl points at Discogs afterwards.
 *
 * Discogs IDs stay on every kept album (for joining the Discogs data dumps). Where
 * MusicBrainz links the release group to a different Discogs master with more
 * tracks (ours was the single), the linked one replaces it. Albums with no
 * Discogs master get the one MusicBrainz links to.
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

type IdChange = { albumId: string; title: string; from: number | null; to: number; note: string };

async function main() {
    const apply = process.argv.includes("--apply");
    const verifyOnly = process.argv.includes("--verify");
    const backupArg = process.argv[process.argv.indexOf("--backup") + 1];
    if (apply && (!process.argv.includes("--backup") || !backupArg)) {
        throw new Error("--apply needs --backup DIR");
    }

    const { prisma } = await import("../src/shared/lib/db");
    const { searchReleaseGroup, coverArtUrl, getReleaseGroup } = await import("../src/features/musicbrainz/services/musicbrainz");
    const { attachReleaseGroup, discogsMasterLink } = await import("../src/features/albums/services/ensureAlbumCached");
    const { tryCacheCover } = await import("../src/features/albums/services/ensureAlbumVisual");
    const { S3Client, DeleteObjectCommand, GetObjectCommand, ListObjectsV2Command } = await import("@aws-sdk/client-s3");

    const e = process.env;
    const r2 = new S3Client({
        region: "auto",
        endpoint: `https://${e.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
        credentials: { accessKeyId: e.R2_ACCESS_KEY_ID!, secretAccessKey: e.R2_SECRET_ACCESS_KEY! },
    });
    const coverKey = (albumId: string) => `albums/${albumId}.jpg`;

    /** Discogs master track count. Used only to confirm an ID swap: the CC0 tracklist, read once. */
    const discogsTracks = async (master: number) => {
        await new Promise((r) => setTimeout(r, 1100));
        const res = await fetch(`https://api.discogs.com/masters/${master}`, {
            headers: { "User-Agent": "wvlength-cleanup/1.0", Authorization: `Discogs key=${e.DISCOGS_CONSUMER_KEY}, secret=${e.DISCOGS_CONSUMER_SECRET}` },
        });
        return res.ok ? ((await res.json()) as { tracklist: unknown[] }).tracklist.length : 0;
    };

    async function verify(keptWithoutMb: Set<string>) {
        const discogsUrls = await prisma.album.findMany({ where: { artworkUrl: { contains: "discogs.com" } }, select: { title: true } });
        const keys: string[] = [];
        let token: string | undefined;
        do {
            const page = await r2.send(new ListObjectsV2Command({ Bucket: e.R2_BUCKET, Prefix: "albums/", ContinuationToken: token }));
            keys.push(...(page.Contents ?? []).map((o) => o.Key!));
            token = page.NextContinuationToken;
        } while (token);
        const covers = new Map((await prisma.album.findMany({ select: { id: true, cachedArtworkUrl: true } })).map((a) => [a.id, a.cachedArtworkUrl]));
        const orphans = keys.filter((key) => !covers.get(key.slice("albums/".length, -".jpg".length))?.includes(key));
        const noMb = await prisma.album.findMany({ where: { musicbrainzReleaseGroupId: null }, select: { title: true } });
        const recreated = noMb.filter((a) => !keptWithoutMb.has(a.title));
        console.log("\nVERIFY");
        console.log(`  albums with a Discogs artworkUrl: ${discogsUrls.length}${discogsUrls.length ? ` (${discogsUrls.map((a) => a.title).join(", ")})` : ""}`);
        console.log(`  R2 covers without a matching album cover: ${orphans.length}${orphans.length ? ` (${orphans.join(", ")})` : ""} of ${keys.length} objects`);
        console.log(`  albums without a MusicBrainz ID: ${noMb.length} (expected: ${[...keptWithoutMb].join(", ")})`);
        console.log(`  recreated by the old site since the cleanup: ${recreated.length}${recreated.length ? ` (${recreated.map((a) => a.title).join(", ")})` : ""}`);
    }

    // Kept on purpose without a MusicBrainz match; the daily re-check links them later.
    const KEPT_WITHOUT_MB = new Set(["Bass Persuades", "USB001"]);

    try {
        if (verifyOnly) {
            await verify(KEPT_WITHOUT_MB);
            return;
        }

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
        const byKind = (kind: Plan["kind"]) => albums.filter((a) => plans.get(a.id)!.kind === kind);

        // Discogs master each kept album ends up with, against the one MusicBrainz links.
        const finalMaster = new Map<string, { title: string; mbid: string; master: number | null }>();
        for (const a of byKind("link")) finalMaster.set(a.id, { title: a.title, mbid: (plans.get(a.id) as { mbid: string }).mbid, master: a.discogsMasterId });
        for (const a of byKind("merge")) {
            const { into, mbid } = plans.get(a.id) as Extract<Plan, { kind: "merge" }>;
            const keeper = finalMaster.get(into) ?? (await prisma.album.findUniqueOrThrow({ where: { id: into } }));
            const current = "mbid" in keeper ? keeper.master : keeper.discogsMasterId;
            finalMaster.set(into, { title: keeper.title, mbid, master: current ?? a.discogsMasterId });
        }
        const mbOnly = await prisma.album.findMany({
            where: { musicbrainzReleaseGroupId: { not: null }, discogsMasterId: null, id: { notIn: [...finalMaster.keys()] } },
        });
        for (const a of mbOnly) finalMaster.set(a.id, { title: a.title, mbid: a.musicbrainzReleaseGroupId!, master: null });

        const idChanges: IdChange[] = [];
        const idKept: string[] = [];
        for (const [albumId, { title, mbid, master }] of finalMaster) {
            const linked = discogsMasterLink(await getReleaseGroup(mbid));
            if (!linked || linked === master) continue;
            if (master === null) {
                idChanges.push({ albumId, title, from: null, to: linked, note: "added from MusicBrainz's link" });
                continue;
            }
            const [ours, theirs] = [await discogsTracks(master), await discogsTracks(linked)];
            if (theirs > ours) idChanges.push({ albumId, title, from: master, to: linked, note: `${ours} → ${theirs} tracks` });
            else idKept.push(`${title}: kept ${master} (${ours} tracks); MusicBrainz links ${linked} (${theirs} tracks)`);
        }

        // ── Report ────────────────────────────────────────────────────────
        const titleOf = async (id: string) => (await prisma.album.findUnique({ where: { id } }))?.title ?? id;
        console.log(`\n${albums.length} albums with a Discogs cover; ${albums.filter((a) => a.cachedArtworkUrl).length} of their covers are in R2\n`);

        console.log(`DELETE (${byKind("delete").length} singles)`);
        for (const a of byKind("delete")) console.log(`  ${a.title} | ${a.artist} | Discogs master ${a.discogsMasterId}`);

        console.log(`\nMERGE (${byKind("merge").length})`);
        for (const a of byKind("merge")) {
            const plan = plans.get(a.id) as Extract<Plan, { kind: "merge" }>;
            const keeperReviews = await prisma.review.findMany({ where: { albumId: plan.into } });
            const notes = a.reviews.map((r) => {
                const other = keeperReviews.find((k) => k.userId === r.userId);
                if (!other) return "1 review moves";
                return `same user reviewed both: keeps the ${r.updatedAt > other.updatedAt ? "Discogs copy's" : "kept album's"} newer review`;
            });
            console.log(`  ${a.title} → ${await titleOf(plan.into)} (${plan.into}) | reviews: ${notes.join("; ") || "none"} | chart: ${a.chartEntries.length} | Discogs master ${a.discogsMasterId}`);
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

        console.log(`\nDISCOGS ID CHANGES (${idChanges.length})`);
        for (const c of idChanges) console.log(`  ${c.title}: ${c.from ?? "none"} → ${c.to} (${c.note})`);
        if (idKept.length) console.log(`  not changed:\n    ${idKept.join("\n    ")}`);
        const dropped = [...byKind("delete"), ...byKind("merge")].map((a) => a.discogsMasterId);
        console.log(`  dropped with deleted or merged albums (unless carried to the kept album): ${dropped.join(", ")}`);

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
        console.log(`\nBacked up ${Object.values(tables).flat().length} rows and ${albums.filter((a) => a.cachedArtworkUrl).length} covers to ${dir}`);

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

        // 5. Discogs ID changes, now that merged albums no longer hold their IDs.
        for (const c of idChanges) {
            const holder = await prisma.album.findUnique({ where: { discogsMasterId: c.to }, select: { id: true, title: true } });
            if (holder && holder.id !== c.albumId) {
                console.warn(`Discogs ID not changed for ${c.title}: ${c.to} belongs to ${holder.title}`);
                continue;
            }
            await prisma.album.update({ where: { id: c.albumId }, data: { discogsMasterId: c.to } });
        }

        const linkedNow = await prisma.album.count({ where: { id: { in: byKind("link").map((a) => a.id) }, cachedArtworkUrl: { not: null } } });
        console.log(`\nApplied. Linked albums with a new cover: ${linkedNow} of ${byKind("link").length}.`);
        await verify(KEPT_WITHOUT_MB);
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
