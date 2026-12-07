"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { memo, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { SpotifyAlbum } from "@/features/spotify/types";
import { deriveColorVariants } from "@/shared/lib/color";
import { useAlbumSearch } from "@/features/spotify/hooks/useAlbumSearch";
import { spotifyThumb, useThumbColors } from "@/features/spotify/hooks/useThumbColors";
import { NEUTRAL_VINYL_COLOR } from "@/features/albums/services/albumStage";
import Vinyl from "@/features/visualizer/components/Vinyl";
import { SearchGradient } from "./SearchGradient";

// Matches the row's `h-18` (4.5rem) so blobs line up with rows.
const ROW_HEIGHT = 72;
// Blobs always fill this many slots (the Spotify page size).
const SLOT_COUNT = 10;

// Results open through the resolver, which maps the Spotify album to its
// MusicBrainz release group and redirects to /album/[id].
const albumHref = (album: SpotifyAlbum) => `/album/spotify/${album.id}`;

// Small version of the homepage logo wave (AnimatedLogo). Like the logo, the
// path is redrawn each frame between fixed x endpoints: the left end is cut off
// at the pill's edge and the right end bobs like a pen drawing the line.
// ~120 points per frame on requestAnimationFrame, which pauses in background tabs.
//
// Height copied from the logo, relative to the text's 14px cap height
// (logo: wave 80 tall, caps 78 tall → AMPLITUDE 7.2). The wavelength is looser
// than the logo's (0.67 × caps ≈ 9.4), which looked cramped in 64px.
const WAVE_END = 60; // right endpoint in a 64-unit view, inset so the round cap shows
const WAVELENGTH = 13;
const AMPLITUDE = 7.2;
const WAVE_SPEED = 0.003; // radians per ms, same as the homepage logo
const WAVE_STEP = 0.5; // x step; ~19 points per wavelength keeps the peaks smooth
// Vertical center in the 24-unit view. 1 below the middle because the input's
// caps sit low in their line box; this makes the wave overshoot the caps
// equally (~1px) above and below.
const WAVE_CENTER = 13;

function wavePath(phase: number) {
  const points: string[] = [];
  for (let x = 0; x <= WAVE_END; x += WAVE_STEP) {
    const y = WAVE_CENTER + Math.sin((x / WAVELENGTH) * 2 * Math.PI + phase) * AMPLITUDE;
    points.push(`${x},${y.toFixed(2)}`);
  }
  return `M ${points.join(" L ")}`;
}

// Keeps the wave and text dark enough to read on the light glass, whatever the accent.
const INK_MAX_LIGHTNESS = 0.75;

function SearchWave({ color }: { color: string }) {
  const pathRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = requestAnimationFrame(function draw(now) {
      pathRef.current?.setAttribute("d", wavePath(now * WAVE_SPEED));
      frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // -ml-5 cancels the form's pl-5 so the wave starts at the pill's edge;
  // the mask fades the left end so it doesn't run hard into the border.
  // -mr-4.5 pulls the text in so the first letter starts ~2.5px after the
  // wave's tip, the same spacing (0.18 × cap height) as "LENGTH" on the logo.
  return (
    <svg viewBox="0 0 64 24" className="-ml-5 -mr-4.5 h-6 w-16 shrink-0 [mask-image:linear-gradient(to_right,transparent,black_40%)]" aria-hidden>
      <path ref={pathRef} className="search-wave" d={wavePath(0)} fill="none" strokeWidth={1.5} strokeLinecap="round" style={{ stroke: color }} />
    </svg>
  );
}

type AlbumSearchProps = {
  initialQuery?: string;
  /** Shuffled Billboard colors shown before results (and behind slots still loading). */
  idleColors?: string[];
};

type SearchResultRowProps = {
  album: SpotifyAlbum;
  index: number;
  color: string | undefined;
  hovered: boolean;
  /** Must be stable (the state setter) or memo stops helping. */
  onHover: (index: number | null) => void;
};

/**
 * One result row. Memoized so a keystroke, hover, or arriving color only
 * re-renders rows whose own props changed, not all ten vinyls.
 */
const SearchResultRow = memo(function SearchResultRow({ album, index, color, hovered, onHover }: SearchResultRowProps) {
  const artist = album.artists.map((a) => a.name).join(", ");
  const year = album.release_date.slice(0, 4);

  return (
    <li onMouseEnter={() => onHover(index)} className="flex items-center gap-2">
      <Link
        href={albumHref(album)}
        prefetch={false} // the route creates an album row on GET
        onFocus={() => onHover(index)}
        onBlur={() => onHover(null)}
        className="flex h-18 min-w-0 flex-1 items-center gap-4 rounded-lg px-3 transition duration-200 hover:scale-[1.02] hover:bg-white/5 focus-visible:scale-[1.02] focus-visible:bg-white/5 motion-reduce:transition-none"
      >
        <Vinyl
          size={56}
          color={color ?? NEUTRAL_VINYL_COLOR}
          albumArt={spotifyThumb(album)}
          spinning={hovered}
          animateChanges={false}
          className="shrink-0 motion-reduce:[&_.animate-spin]:animate-none"
        />
        <span className="min-w-0">
          <span className="block truncate font-medium">{album.name}</span>
          <span className="block truncate text-sm opacity-70">
            {artist}
            {year ? ` · ${year}` : ""}
          </span>
        </span>
      </Link>
      {/* Spotify's terms require metadata and art to link back to Spotify. */}
      <a
        href={album.external_urls.spotify}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open ${album.name} in Spotify`}
        className="flex shrink-0 items-center gap-1.5 rounded px-2 py-1 text-xs opacity-60 transition-opacity hover:opacity-100 focus-visible:opacity-100"
      >
        {/* Official icon used as a mask so it takes the text color: black in
            light mode, near-white in dark (Spotify allows black or white). */}
        <span
          aria-hidden
          className="h-4 w-4 bg-current [mask:url(/spotify/Spotify_Primary_Logo_RGB_Black.png)_center/contain_no-repeat]"
        />
        Open in Spotify
      </a>
    </li>
  );
});

// Shared default so a missing prop doesn't create a new array every render.
const NO_COLORS: string[] = [];

export function AlbumSearch({ initialQuery = "", idleColors = NO_COLORS }: AlbumSearchProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(initialQuery);
  const { results, loading, error } = useAlbumSearch(query);
  const colors = useThumbColors(results);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // Each slot shows its result's color once loaded, otherwise its Billboard color,
  // so typing morphs straight from chart colors to result colors.
  // Memoized so typing (which only changes `query`) hands SearchGradient the same
  // array and its memo skips the re-render.
  const slotColors = useMemo(
    () =>
      Array.from({ length: SLOT_COUNT }, (_, i) => {
        const album = results[i];
        return (album && colors[album.id]) || idleColors[i % idleColors.length];
      }),
    [results, colors, idleColors],
  );
  const accent = slotColors[0] ?? NEUTRAL_VINYL_COLOR;
  // Wave and text share this darkened accent; the vinyl uses the raw accent.
  const ink = deriveColorVariants(accent, { maxLightness: INK_MAX_LIGHTNESS }).baseCss;

  function openTopResult(e: FormEvent) {
    e.preventDefault();
    if (results[0]) router.push(albumHref(results[0]));
    else inputRef.current?.focus();
  }

  return (
    <main className="relative isolate min-h-screen overflow-x-clip px-6 pt-20">
      <h1 className="sr-only">Search albums</h1>

      {/* Glass search bar */}
      <form
        role="search"
        onSubmit={openTopResult}
        className="mx-auto flex h-16 max-w-2xl items-center gap-4 rounded-full border border-white/45 bg-linear-to-r from-white/60 to-white/15 pl-5 pr-2 shadow-[0_12px_40px_-12px_rgb(0_0_0/0.45),inset_0_1px_0_rgb(255_255_255/0.6)] backdrop-blur-xl backdrop-saturate-150 transition-colors focus-within:border-white/80"
      >
        <SearchWave color={ink} />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search for an album"
          aria-label="Search albums"
          autoFocus
          className="min-w-0 flex-1 bg-transparent font-arlon text-[1.35rem] font-extralight uppercase tracking-normal [-webkit-text-stroke:0.8px_currentColor] outline-none transition-colors duration-700 placeholder:text-current placeholder:opacity-60 motion-reduce:transition-none"
          style={{ color: ink }}
        />
        {/* Vinyl button: the disc spins while loading; the magnifier sits on top,
            outside the spinning layer, so it stays upright. */}
        <button
          type="submit"
          aria-label="Open top result"
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full text-white transition-transform hover:scale-105 motion-reduce:transition-none"
        >
          <Vinyl
            size={48}
            color={accent}
            spinning={loading}
            animateChanges={false}
            className="col-start-1 row-start-1 motion-reduce:[&_.animate-spin]:animate-none"
          />
          <svg viewBox="0 0 24 24" className="z-10 col-start-1 row-start-1 h-4 w-4" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" aria-hidden>
            <circle cx="11" cy="11" r="6.5" />
            <path d="m16 16 4.5 4.5" />
          </svg>
        </button>
      </form>

      {/* The spinning vinyl shows loading visually; this announces it to screen readers. */}
      <p className="sr-only" aria-live="polite">{loading ? "Searching…" : ""}</p>

      {error && (<p className="mx-auto mt-4 max-w-2xl text-red-400"> Couldn&apos;t retrieve album info. {error}</p>)}

      {!loading && !error && query.trim().length >= 3 && results.length === 0 && (
        <p className="mx-auto mt-4 max-w-2xl opacity-70">No albums found.</p>
      )}

      <div className="relative mt-6">
        <SearchGradient
          colors={slotColors}
          hoveredIndex={hoveredIndex}
          rowHeight={ROW_HEIGHT}
        />

        <ul className="mx-auto max-w-2xl" onMouseLeave={() => setHoveredIndex(null)}>
          {results.map((album, index) => (
            <SearchResultRow
              key={album.id}
              album={album}
              index={index}
              color={colors[album.id]}
              hovered={index === hoveredIndex}
              onHover={setHoveredIndex}
            />
          ))}
        </ul>
      </div>
    </main>
  );
}
