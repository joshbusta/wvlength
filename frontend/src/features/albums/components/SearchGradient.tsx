import { memo, type CSSProperties } from "react";
import { deriveColorVariants } from "@/shared/lib/color";
import { WHITE_TEXT_MAX_LIGHTNESS } from "@/features/albums/services/albumStage";

const BLOB_HEIGHT = 260;

type SearchGradientProps = {
  /** One entry per result row, in row order. `undefined` while a color loads. */
  colors: (string | undefined)[];
  hoveredIndex: number | null;
  rowHeight: number;
};

/**
 * Soft color blobs behind the search results, one per row.
 *
 * Blobs are keyed by slot (row index), not album, so when the results change
 * each slot's color morphs into the new album's color via the registered
 * `--blob-color` property (see `.search-blob` in globals.css).
 * Hover only changes transform and opacity, so it never triggers layout.
 * Memoized: re-renders only when `colors` (memoized by the caller) or hover change.
 */
export const SearchGradient = memo(function SearchGradient({ colors, hoveredIndex, rowHeight }: SearchGradientProps) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10">
      {colors.map((color, index) => {
        const hovered = index === hoveredIndex;
        const style = {
          "--blob-color": color
            ? deriveColorVariants(color, { maxLightness: WHITE_TEXT_MAX_LIGHTNESS }).baseCss
            : "transparent",
          top: index * rowHeight + rowHeight / 2 - BLOB_HEIGHT / 2,
          height: BLOB_HEIGHT,
          // Alternate sides so the stack reads as a gradient, not a column.
          left: index % 2 === 0 ? "-30%" : "10%",
          opacity: hovered ? 0.95 : hoveredIndex === null ? 0.6 : 0.4,
          transform: `scale(${hovered ? 1.25 : 1})`,
        } as CSSProperties;

        return <div key={index} className="search-blob absolute w-[120%] rounded-full" style={style} />;
      })}
    </div>
  );
});
