/**
 * prepareAlbumArt — decode and dominant color.
 *
 * Proves a solid image becomes the quantized hex from analyzeImageColors.
 * Uses an in-memory PNG. Does not fetch, upload, or touch the database.
 *
 * Out of scope: JPEG bytes, R2 keys, and the ensureAlbumVisual skip path.
 */
import { describe, it, expect, vi } from "vitest";
import sharp from "sharp";

vi.mock("server-only", () => ({}));

import { prepareAlbumArt } from "../prepareAlbumArt";

describe("prepareAlbumArt", () => {
  it("returns the quantized hex for a solid-color image", async () => {
    const png = await sharp({
      create: {
        width: 2,
        height: 2,
        channels: 3,
        background: { r: 224, g: 32, b: 64 },
      },
    })
      .png()
      .toBuffer();

    const { dominantColor } = await prepareAlbumArt(png);

    expect(dominantColor).toBe("#e02040");
  });
});
