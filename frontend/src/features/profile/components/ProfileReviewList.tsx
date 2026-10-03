import Link from "next/link";
import Image from "next/image";
import type { SerializedProfileReview } from "../serialize";

type Props = {
    reviews: SerializedProfileReview[];
}

function formatDate(iso: string) {
    return new Date(iso).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

function listenTypeLabel(isFirstListen: boolean) {
    return isFirstListen ? "First listen" : "Repeat";
}

function reviewSummary(review: SerializedProfileReview) {
    if (review.rating != null) return `${review.rating}/10`;
    if (review.body) return null;
    return "Listened";
}

export function ProfileReviewList({ reviews }: Props) {
    if (reviews.length == 0) {
        return <p className="mt-2 opacity-70"> No reviews yet.</p>;
    }

    return (
        <ul className="mt-4 space-y-4">
          {reviews.map((review) => (
            <li key={review.id}>
                <Link
                href={`/album/${review.album.discogsMasterId}`}
                className="flex gap-3"
                >
                    {review.album.artworkUrl ? (
                        <Image
                            src={review.album.artworkUrl}
                            alt={`${review.album.title} cover art`}
                            width={64}
                            height={64}
                            className="h-16 w-16 shrink-0 object-cover"
                        />
                    ) : (
                        <div className="h-16 w-16 shrink-0 bg-neutral-700" aria-hidden />
                    )}
                    <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{review.album.title}</p>
                        <p className="truncate opacity-70"> {review.album.artist}</p>
                        <p className="mt-1 text-sm opacity-70">
                            {listenTypeLabel(review.isFirstListen)}
                            {reviewSummary(review) ? ` · ${reviewSummary(review)}` : ""}
                            {" "}
                            <time dateTime={review.createdAt}>
                                {formatDate(review.createdAt)}
                            </time>
                        </p>
                    {review.body ? <p className="mt-1 break-words opacity-90">{review.body}</p> : null}
                    </div>
                </Link>
            </li>
          ))}
        </ul>
      );
}
