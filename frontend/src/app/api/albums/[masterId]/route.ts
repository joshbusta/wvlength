import { NextResponse } from "next/server";
import { prisma } from "@/shared/lib/db";
import { getDiscogsMaster, DiscogsMasterError } from "@/features/discogs/services/getDiscogsMaster";
import { ensureAlbumCached } from "@/features/albums/services/ensureAlbumCached";
import { serializeReview } from "@/features/reviews/serialize";
import { getCurrentUser } from "@/features/auth/getCurrentUser";

type Params = { params: Promise<{ masterId: string }> };

function serializeAlbum(album: {
    id: string;
    discogsMasterId: number | null;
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

async function buildAlbumResponse(album: {
    id: string;
    discogsMasterId: number | null;
    title: string;
    artist: string;
    artworkUrl: string | null;
    cachedAt: Date;
}) {
    const user = await getCurrentUser();

    const reviews = await prisma.review.findMany({
        where: { albumId: album.id },
        orderBy: {createdAt: "desc" },
        include: {
            user: { select: { id: true, username: true, image: true } },
        },
    });

    const myReview = user ? reviews.find((review) => review.userId === user.id) ?? null : null;

    return {
        album: serializeAlbum(album),
        reviews: reviews.map(serializeReview),
        myReview: myReview ? serializeReview(myReview) : null,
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
        return NextResponse.json(await buildAlbumResponse(existing));
    }

    try {
        const master = await getDiscogsMaster(masterId);
        const album = await ensureAlbumCached(master);

        return NextResponse.json(await buildAlbumResponse(album));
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
    