import Link from "next/link";
import type { ReactNode } from "react";

export type AlbumDetailsTrack = {
    position?: string;
    title: string;
    duration?: string;
};

export type AlbumDetailsProps = {
    title: string;
    artist: string;
    year?: number | null;
    genres?: string[];
    styles?: string[];
    tracks: AlbumDetailsTrack[];
    children?: ReactNode;
};

/**
 * Identity, catalog, tracklist, and reviews for one album page.
 * 
 * Renders below `AlbumStage`. Does not paint vinyl or gradients.
 * Does not fetch Discogs, prisma, or R2.
 * Cover art is the vinyl label on the stage, no second image.
 * 
 * @param title - Album title string
 * @param artist - Primary artist string
 * @param year - Release year
 * @param genres - Genres, omitted when empty
 * @param styles - Styles, omitted when empty
 * @param tracks - Album tracks
 * @param children - Additional children including reviews
 */

export default function AlbumDetails({
    title,
    artist,
    year,
    genres,
    styles,
    tracks,
    children
}: AlbumDetailsProps) {
    return (
        <section 
            aria-labelledby="album-title">
        <p className="mb-6">
        <Link href="/search">← Back to search</Link>
        </p>
        <div>
            <h1 className="text-3xl font-arlon font-extrabold" id="album-title">{title}</h1>
            <p className="mt-2 text-xl">{artist}</p>

            <dl className="mt-4 space-y-1 text-sm opacity-80">
              {year ? (
                <div>
                  <dt className="inline">Year: </dt>
                  <dd className="inline">{year}</dd>
                </div>
              ) : null}
              {genres?.length ? (
                <div>
                  <dt className="inline">Genres: </dt>
                  <dd className="inline">{genres.join(", ")}</dd>
                </div>
              ) : null}
              {styles?.length ? (
                <div>
                  <dt className="inline">Styles: </dt>
                  <dd className="inline">{styles.join(", ")}</dd>
                </div>
              ) : null}
            </dl>
          </div>
          {tracks.length > 0 ? (
          <section className="mt-10">
            <h2 className="text-xl font-semibold">Tracklist</h2>
            <ol className="mt-3 space-y-1">
              {tracks.map((track, index) => (
                <li key={`${track.position}-${track.title}-${index}`}>
                  <span className="opacity-60">
                    {track.position || index + 1}.{" "}
                  </span>
                  {track.title}
                  {track.duration ? (
                    <span className="opacity-60"> — {track.duration}</span>
                  ) : null}
                {children}
                </li>
              ))}
            </ol>
          </section>
        ) : null}
        </section>
    )
}