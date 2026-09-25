"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { SerializedReview } from "../serialize";

type Props = {
    masterId: number;
    myReview: SerializedReview | null;
    isSignedIn: boolean;
    signInSlot?: React.ReactNode;
};

export function ReviewForm({
    masterId,
    myReview,
    isSignedIn,
    signInSlot,
}: Props) {
    const router = useRouter();
    const [rating, setRating] = useState<number | "">(myReview?.rating ?? "");
    const [body, setBody] = useState(myReview?.body ?? "");
    const [isFirstListen, setIsFirstListen] = useState(myReview?.isFirstListen ?? true);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sessionExpired, setSessionExpired] = useState(false);
    const isListenOnly = (rating === "" || rating == null) && body.trim() === "";

    useEffect(() => {
        setRating(myReview?.rating ?? "");
        setBody(myReview?.body ?? "");
        setIsFirstListen(myReview?.isFirstListen ?? true);
    }, [myReview]);

    if (!isSignedIn || sessionExpired) {
        return (
            <div className="mt-4">
              <p className="opacity-70">
                {sessionExpired
                  ? "Session expired — log in again to continue."
                  : "Log in to log a listen or leave a review."}
              </p>
              {signInSlot}
            </div>
        );
    }

    async function onSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError(null);

        const ratingValue = rating === "" ? null: Number(rating);
        const bodyValue = body.trim() === "" ? null: body.trim();

        if (ratingValue !== null && (ratingValue < 1 || ratingValue > 10)) {
            setError("Rating must be between 1 and 10.");
            return;
        }

        setPending(true);

        try {
            const payload = {
                rating: ratingValue,
                body: bodyValue,
                isFirstListen,
            };

            const res = myReview
            ? await fetch(`/api/reviews/${myReview.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            })
            : await fetch(`/api/albums/${masterId}/reviews`, {
                method: "POST",
                headers: {"Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

        if (res.status === 401) {
            setSessionExpired(true);
            return;
        }

        if (res.status === 409) {
            setError("You already reviewed this album");
            router.refresh();
            return;
        }


        if (!res.ok) {
            const data = 
            await (res.json().catch(() => null)) as {
                error?: string;
            } | null;
            setError(data?.error ?? "Something went wrong.");
            return;
        }

        router.refresh();
        } finally {
            setPending(false);
        }
    }
    async function onDelete() {
        if (!myReview) return;
        if (!window.confirm("Delete your review?")) return;

        setError(null);
        setPending(true);
        try {
            const res = await fetch(`/api/reviews/${myReview.id}`, {
                method: "DELETE",
            });

            if (res.status === 401) {
                setSessionExpired(true);
                return;
            }
            if (!res.ok) {
                setError("Could not delete.");
                return;
            }

            setRating("");
            setBody("");
            setIsFirstListen(true);
            router.refresh();

        } finally {
            setPending(false);
        }
    }

    return (
        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <fieldset>
            <legend className="block text-sm opacity-70">Listen type</legend>
            <div className="mt-1 flex gap-4">
              <label className="flex items-center gap-1.5 text-sm">
                <input
                  type="radio"
                  name="isFirstListen"
                  checked={isFirstListen}
                  onChange={() => setIsFirstListen(true)}
                  disabled={pending}
                />
                First listen
              </label>
              <label className="flex items-center gap-1.5 text-sm">
                <input
                  type="radio"
                  name="isFirstListen"
                  checked={!isFirstListen}
                  onChange={() => setIsFirstListen(false)}
                  disabled={pending}
                />
                Repeat
              </label>
            </div>
          </fieldset>

          <div>
            <label htmlFor="rating" className="block text-sm opacity-70">
              Rating (1–10)
            </label>
            <select
              id="rating"
              value={rating}
              onChange={(e) =>
                setRating(e.target.value === "" ? "" : Number(e.target.value))
              }
              disabled={pending}
              className="mt-1"
            >
              <option value="">No rating</option>
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
      
          <div>
            <label htmlFor="body" className="block text-sm opacity-70">
              Review
            </label>
            <textarea
              id="body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              disabled={pending}
              rows={4}
              maxLength={2000}
              className="mt-1 w-full max-w-xl"
              placeholder="What did you think?"
            />
          </div>
      
          {error ? <p className="text-sm text-red-400">{error}</p> : null}
      
          <div className="flex items-center gap-3">
            <button type="submit" disabled={pending}>
              {pending
                ? "Saving…"
                : myReview
                  ? "Save changes"
                  : isListenOnly
                    ? "Log listen"
                    : "Post review"}
            </button>
      
            {myReview ? (
              <button
                type="button"
                onClick={onDelete}
                disabled={pending}
                className="opacity-70"
              >
                Delete
              </button>
            ) : null}
          </div>
        </form>
      );
}