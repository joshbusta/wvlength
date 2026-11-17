"use client";

import Link from "next/link";
import { useState } from "react";
import { useAlbumSearch } from "@/features/discogs/hooks/useAlbumSearch";
import { discogsThumb, useThumbColors } from "@/features/discogs/hooks/useThumbColors";
import { NEUTRAL_VINYL_COLOR } from "@/features/albums/services/albumStage";
import Vinyl from "@/features/visualizer/components/Vinyl";
import { SearchGradient } from "./SearchGradient";

// Matches the row's `h-18` (4.5rem) so blobs line up with rows.
const ROW_HEIGHT = 72;

// Discogs master search titles are "Artist - Title".
function splitTitle(title: string) {
  const i = title.indexOf(" - ");
  return i === -1
    ? { artist: "", name: title }
    : { artist: title.slice(0, i), name: title.slice(i + 3) };
}

export function AlbumSearch({ initialQuery = "" }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const { results, loading, error } = useAlbumSearch(query);
  const colors = useThumbColors(results);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  return (
    <main className="relative isolate min-h-screen overflow-x-clip px-6 pt-20">
      <h1>Search</h1>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search albums…"
        autoFocus
        className="mt-3 w-full max-w-xl"
      />

      {loading && <p className="mt-4 opacity-70">Searching…</p>}

      {error && (<p className="mt-4 text-red-400"> Couldn&apos;t retrieve album info. {error}</p>)}

      {!loading && !error && query.trim().length >= 3 && results.length === 0 && (
        <p className="mt-4 opacity-70">No albums found.</p>
      )}

      <div className="relative mt-4">
        <SearchGradient
          colors={results.map((album) => colors[album.id])}
          hoveredIndex={hoveredIndex}
          rowHeight={ROW_HEIGHT}
        />

        <ul className="max-w-xl" onMouseLeave={() => setHoveredIndex(null)}>
          {results.map((album, index) => {
            const { artist, name } = splitTitle(album.title);

            return (
              <li key={album.id} onMouseEnter={() => setHoveredIndex(index)}>
                <Link
                  href={`/album/${album.id}`}
                  onFocus={() => setHoveredIndex(index)}
                  onBlur={() => setHoveredIndex(null)}
                  className="flex h-18 items-center gap-4 rounded-lg px-3 transition duration-200 hover:scale-[1.02] hover:bg-white/5 focus-visible:scale-[1.02] focus-visible:bg-white/5 motion-reduce:transition-none"
                >
                  <Vinyl
                    size={56}
                    color={colors[album.id] ?? NEUTRAL_VINYL_COLOR}
                    albumArt={discogsThumb(album)}
                    spinning={index === hoveredIndex}
                    className="shrink-0 motion-reduce:[&_.animate-spin]:animate-none"
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{name}</span>
                    <span className="block truncate text-sm opacity-70">
                      {artist}
                      {album.year ? ` · ${album.year}` : ""}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
