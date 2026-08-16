import { DiscogsMasterError } from "../discogs/services/getDiscogsMaster";

export function serializeProfileReview(review: {
    id: string;
    rating: number | null;
    body: string | null;
    createdAt: Date;
    updatedAt: Date;
    album: {
        discogsMasterId: number;
        title: string;
        artist: string;
        artworkUrl: string | null;
    };
}) {
    return {
        id: review.id,
        rating: review.rating,
        body: review.body,
        createdAt: review.createdAt.toISOString(),
        updatedAt: review.updatedAt.toISOString(),
        album: {
            discogsMasterId: review.album.discogsMasterId,
            title: review.album.title,
            artist: review.album.artist,
            artworkUrl: review.album.artworkUrl,
        },
    };
}

export type SerializedProfileReview = ReturnType<typeof serializeProfileReview>;