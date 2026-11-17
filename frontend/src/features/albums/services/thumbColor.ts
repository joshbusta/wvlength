import "server-only";
import sharp from "sharp";
import { analyzeImageColors } from "@/shared/lib/color";

const MAX_ENTRIES = 500;

// Per-instance LRU. A Map keeps insertion order, so the first key is the oldest.
const cache = new Map<string, string>();

/**
 * Dominant color of a Discogs search thumbnail, for the search page gradient.
 *
 * Cheaper than `prepareAlbumArt`: the thumb is downscaled to 32x32 before
 * analysis and nothing is stored in R2 or the database. The result can differ
 * slightly from the album page's full-resolution `dominantColor`.
 *
 * @param thumbUrl : An `https://i.discogs.com` thumbnail URL (validated by the route)
 * @returns `#rrggbb`
 * @throws When the download fails or sharp cannot decode the image
 */
export async function getThumbColor(thumbUrl: string): Promise<string> {
    const cached = cache.get(thumbUrl);
    if (cached) {
        // Re-insert to mark as most recently used.
        cache.delete(thumbUrl);
        cache.set(thumbUrl, cached);
        return cached;
    }

    const response = await fetch(thumbUrl, { headers: { "User-Agent": "wvlength/1.0.0" } });
    if (!response.ok) {
        throw new Error(`Failed to download thumbnail ${response.status}`);
    }

    const input = Buffer.from(await response.arrayBuffer());
    const { data, info } = await sharp(input)
        .resize(32, 32, { fit: "cover" })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

    const color = analyzeImageColors({ data, width: info.width, height: info.height });

    cache.set(thumbUrl, color);
    if (cache.size > MAX_ENTRIES) {
        cache.delete(cache.keys().next().value as string);
    }

    return color;
}
