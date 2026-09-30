"use client";

import Link from "next/link";

export default function AlbumError({
    error,
    reset,
}: {
    error: Error & { digest?: string};
    reset: () => void;
}) {
    return (
        <main className="min-h-screen px-6 pt-20">
            <h1 className="text-3xl font-arlon font-extrabold">Album Load Failed</h1>
            <p className="mt-2 opacity-70">
                {error.message || "Something went wrong loading album."}
            </p>
            <div className="mt-6 flex gap-4">
                <button type="button" onClick={reset}>
                    Try again
                </button>
                <Link href="/search">Search</Link>
            </div>
        </main>
    );
}