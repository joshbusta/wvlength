import type { SerializedReview } from "@/features/reviews/serialize";
import Link from "next/link";

type Props = {
    reviews: SerializedReview[];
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

function reviewSummary(review: SerializedReview) {
    if (review.rating != null) return `${review.rating}/10`;
    if (review.body) return null;
    return "Listened";
}

export function ReviewList({ reviews }: Props) {
    if (reviews.length == 0) {
        return <p className="mt-2 opacity-70"> No reviews yet.</p>;
    }

    return (
        <ul className="mt-4 space-y-4">
          {reviews.map((review) => (
            <li key={review.id}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="opacity-70">
                  {review.user.username ? (
                    <Link href={`/profile/${review.user.username}`} className="hover:underline">
                      {review.user.username}
                    </Link>
                  ) : (
                    "Anonymous"
                  )}
                  {` · ${listenTypeLabel(review.isFirstListen)}`}
                  {reviewSummary(review) ? ` · ${reviewSummary(review)}` : ""}
                </span>
                <time className="shrink-0 opacity-50" dateTime={review.createdAt}>
                  {formatDate(review.createdAt)}
                </time>
              </div>
              {review.body ? <p className="mt-1">{review.body}</p> : null}
            </li>
          ))}
        </ul>
      );
}
