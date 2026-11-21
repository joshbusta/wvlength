import { NextResponse } from "next/server";
import { prisma } from "@/shared/lib/db";
import { isMbid, MusicBrainzError } from "@/features/musicbrainz/services/musicbrainz";
import { ensureReleaseGroupCached } from "@/features/albums/services/ensureAlbumCached";
import { serializeReview } from "@/features/reviews/serialize";
import { getCurrentUser } from "@/features/auth/getCurrentUser";

type Params = { params: Promise<{ mbid: string }> };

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
    const { mbid } = await params;

    if (!isMbid(mbid)) {
        return NextResponse.json(
            { error: "Invalid album ID"},
            { status: 400},
        );
    }

    try {
        const album = await ensureReleaseGroupCached(mbid);
        return NextResponse.json(await buildAlbumResponse(album));
    } catch(err) {
        if (err instanceof MusicBrainzError && err.status === 404) {
            return NextResponse.json({ error: "Album not found"}, { status: 404});
        }
        if (err instanceof MusicBrainzError && err.status === 503) {
            return NextResponse.json({ error: "MusicBrainz is busy. Please try again in a moment."}, {status: 503});
        }
        throw err;
    }
}
