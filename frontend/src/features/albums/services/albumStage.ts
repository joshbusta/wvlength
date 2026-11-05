import type { Album } from "@/generated/prisma/client";
import { buildOklchGradient } from "@/shared/lib/color";

/** Highest lightness of album-page gradient's lightest stop */
export const WHITE_TEXT_MAX_LIGHTNESS = 0.90;
/** Neutral vinyl used when album row has no extracted color.  */
export const NEUTRAL_VINYL_COLOR = "#808080";

export type AlbumStage = {
    /** Vinyl hex passed to `Vinyl`. */
    color: string;
    /** Public R2 URL for center label. Omitted when art not cached. */
    albumArt?: string;
    /** CSS `background` value from `buildOklchGradient(color)`. */
    background: string;
};

/**
 * Map a chaced album row to the album-page stage.
 * 
 * Reads the row from `loadAlbumForPage`. Does not fetch Discogs or R2.
 * 
 * `color` is `dominantColor` when it is set.
 * Otherwise it is `NEUTRAL_VINYL_COLOR`.
 * Covers a null album, visual-cache failure, and master with no artwork.
 * 
 * `albumArt` is `cachedArtworkUrl`, or omitted when field is null.
 * `background` is always `buildOkclhGradient(color)`.
 * 
 * Call `buildOklchGradient` with `color`. 
 * Calling with no argument uses `#ff8a00`,
 * because `normalizeHexColor` treats missing hex as orange.
 * 
 * @param album - Row from `loadAlbumForPage`, null when matadata could not be saved.
 * @returns Color, optional cneter art, and stage background with lightness cap.
 */
export function albumStageFromAlbum(album: Album | null): AlbumStage {
    const color = album?.dominantColor ?? NEUTRAL_VINYL_COLOR;
    const albumArt = album?.cachedArtworkUrl ?? undefined;

    return {
        color,
        albumArt,
        background: buildOklchGradient(color, { maxLightness: WHITE_TEXT_MAX_LIGHTNESS }),
    };
}