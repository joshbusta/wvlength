import "server-only";
import sharp from "sharp";
import { analyzeImageColors } from "@/shared/lib/color";

/**
 * Decode downloaded album art for caching.
 * 
 * `dominantColor` comes from the same pixel sampling as `analyzeImageColors`.
 * The image is not resized, and an alpha channel is added so each pixel is RGBA.
 * `analyzeImageColors` reads four bytes per pixel.
 * 
 * `jpeg` is a re-encode of that same image. Pass it to `uploadAlbumArt`.
 * 
 * @param input : Original image bytes from Discogs (JPEG, PNG, or WebP)
 * @returns Dominant `#rrggbb` and the JPEG to store
 * @throws If `input` is empty or sharp cannot decode it. No fallback color.
 */

export async function prepareAlbumArt(input: Buffer): Promise<{
    jpeg: Buffer;
    dominantColor: string;
}> {
    if (input.length == 0) {
        throw new Error("Album artwork is empty")
    }

    const image = sharp(input);

    const { data, info } = await image.clone().ensureAlpha().raw().toBuffer({ resolveWithObject: true });

    if (info.channels !== 4 || data.length !== info.width * info.height * 4) {
        throw new Error("Album artwork did not decode to RGBA");
    }

    const dominantColor = analyzeImageColors({ data, width: info.width, height: info.height });

    const jpeg = await image.clone().jpeg().toBuffer();

    return { jpeg, dominantColor };
}