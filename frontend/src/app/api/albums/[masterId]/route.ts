import { NextResponse } from "next/server";
import { prisma } from "@/shared/lib/db";
import { getDiscogsMaster, DiscogsMasterError } from "@/features/discogs/services/getDiscogsMaster";
import { ensureAlbumCached } from "@/features/albums/services/ensureAlbumCached";

type Params = { params: Promise<{ masterId: string }> };

function serializeAlbum(album: {
    id: string;
    discogsMasterId: number;
    title: string,
    artist: string,
    artworkUrl: string | null;
    cachedAt: Date;
}) {
    return {
        id: album.id,
        discogsMasterId: album.discogsMasterId,
        title: album.title,
        artist: album.artist,
        artworkUrl: album.artworkUrl,
        cachedAt: album.cachedAt.toISOString(),
    };
}

export async function GET(_req: Request, { params }: Params) {
    const {masterId: raw } = await params;
    const masterId = Number(raw);

    if (!Number.isInteger(masterId) || masterId <= 0) {
        return NextResponse.json(
            { error: "Invalid master ID"},
            { status: 400},
        );
    }

    const existing = await prisma.album.findUnique({
        where: { discogsMasterId: masterId },
    });

    if (existing) {
        return NextResponse.json({
            album: serializeAlbum(existing),
            reviews: [],
        });
    }

    try {
        const master = await getDiscogsMaster(masterId);
        const album = await ensureAlbumCached(master);

        return NextResponse.json({
            album: serializeAlbum(album),
            reviews: [],
        });
    } catch(err) {
        if (err instanceof DiscogsMasterError && err.status === 404) {
            return NextResponse.json({ error: "Album not found"}, { status: 404});
        }
        if (err instanceof DiscogsMasterError && err.status === 429) {
            return NextResponse.json({ error: err.message}, {status: 429});
        }
        throw err;
    }
}
    