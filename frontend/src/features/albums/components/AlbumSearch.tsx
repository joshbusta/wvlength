"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useAlbumSearch } from "@/features/discogs/hooks/useAlbumSearch";

export function AlbumSearch({ initialQuery = "" }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const { results, loading, error } = useAlbumSearch(query);

  return (
    <main className="min-h-screen px-6 pt-20">
      <h1>Search</h1>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search albums…"
        autoFocus
      />

      {loading && <p>Searching…</p>}
      {error && <p>{error}</p>}
      {!loading && !error && query.trim().length >= 2 && results.length === 0 && (
        <p>No albums found.</p>
      )}

      <ul>
        {results.map((album) => {
          const artwork = album.cover_image || album.thumb;

          return (
            <li key={album.id}>
              <Link
                href={`/album/${album.id}`}
                className="flex items-center gap-3 py-2"
              >
                {artwork ? (
                  <Image
                    src={artwork}
                    alt=""
                    width={48}
                    height={48}
                    className="h-12 w-12 shrink-0 object-cover"
                  />
                ) : (
                  <div
                    className="h-12 w-12 shrink-0 bg-neutral-700"
                    aria-hidden
                  />
                )}
                <span>
                  {album.title}
                  {album.year ? ` (${album.year})` : ""}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}