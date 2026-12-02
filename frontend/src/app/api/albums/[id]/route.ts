import { NextResponse } from "next/server";
import { prisma } from "@/shared/lib/db";
import { serializeReview } from "@/features/reviews/serialize";
import { getCurrentUser } from "@/features/auth/getCurrentUser";

type Params = { params: Promise<{ id: string }> };

function serializeAlbum(album: {
    id: string;
    musicbrainzReleaseGroupId: string | null;
    title: string,
    artist: string,
    artworkUrl: string | null;
    cachedAt: Date;
}) {
    return {
        id: album.id,
        musicbrainzReleaseGroupId: album.musicbrainzReleaseGroupId,
        title: album.title,
        artist: album.artist,
        artworkUrl: album.artworkUrl,
        cachedAt: album.cachedAt.toISOString(),
    };
}

async function buildAlbumResponse(album: {
    id: string;
    musicbrainzReleaseGroupId: string | null;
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
    const { id } = await params;

    const album = await prisma.album.findUnique({ where: { id } });
    if (!album) {
        return NextResponse.json({ error: "Album not found"}, { status: 404});
    }
    return NextResponse.json(await buildAlbumResponse(album));
}
