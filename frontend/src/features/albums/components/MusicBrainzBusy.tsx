"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

const RETRY_DELAY_MS = 5000;
const MAX_RETRIES = 3;

/**
 * Shown when MusicBrainz is overloaded on an album's first visit.
 *
 * Re-renders the page every 5s, up to 3 times, which reruns the server lookup.
 * On success the server returns the album (or redirects to it) and this
 * component goes away. The next retry is scheduled only after the previous
 * refresh finishes, so two lookups never run at once.
 */
export function MusicBrainzBusy() {
  const router = useRouter();
  const [retries, setRetries] = useState(0);
  const [isPending, startTransition] = useTransition();
  const gaveUp = retries >= MAX_RETRIES;

  useEffect(() => {
    if (gaveUp || isPending) return;
    const timer = setTimeout(() => {
      startTransition(() => {
        setRetries((n) => n + 1);
        router.refresh();
      });
    }, RETRY_DELAY_MS);
    return () => clearTimeout(timer);
  }, [retries, gaveUp, isPending, router]);

  function retryNow() {
    startTransition(() => {
      setRetries(0);
      router.refresh();
    });
  }

  return (
    <main className="min-h-screen px-6 pt-20">
      <p aria-live="polite">
        {isPending
          ? "Checking MusicBrainz again…"
          : gaveUp
            ? "MusicBrainz is still busy, so this album couldn't load."
            : "MusicBrainz is busy right now. Trying again in a few seconds…"}
      </p>
      <p className="mt-4 flex gap-4">
        {gaveUp && !isPending && (
          <button type="button" onClick={retryNow}>
            Try again
          </button>
        )}
        <Link href="/search">← Back to search</Link>
      </p>
    </main>
  );
}
