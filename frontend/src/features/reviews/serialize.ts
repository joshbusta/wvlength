export function serializeReview(review: {
    id: string;
    rating: number | null;
    body: string | null;
    isFirstListen: boolean;
    createdAt: Date;
    updatedAt: Date;
    user: { id: string; username: string | null; image: string | null };
}) {
    return {
        id: review.id,
        rating: review.rating,
        body: review.body,
        isFirstListen: review.isFirstListen,
        createdAt: review.createdAt.toISOString(),
        updatedAt: review.updatedAt.toISOString(),
        user: {
            id: review.user.id,
            username: review.user.username,
            image: review.user.image,
        },
    };
}

export type SerializedReview = ReturnType<typeof serializeReview>;