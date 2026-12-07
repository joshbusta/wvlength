/**
 * analyzeImageColors — dominant color from a raw RGBA pixel buffer.
 *
 * Proves the scoring runs on a plain `{ data, width, height }` buffer with no
 * DOM: quantization, the `maxDarkness` lower limit, the saturation/frequency
 * weighting, and the brightest-color fallback when every pixel is too dark.
 *
 * Out of scope: decoding image files (covered by prepareAlbumArt.test.ts).
 */
import { describe, it, expect } from "vitest";
import { analyzeImageColors, type PixelBuffer } from "../analysis";

type Run = [r: number, g: number, b: number, count: number];

/** One-row RGBA image made of solid runs of pixels, as a Node Buffer. */
function pixels(...runs: Run[]): PixelBuffer {
  const bytes: number[] = [];
  for (const [r, g, b, count] of runs) {
    for (let i = 0; i < count; i++) bytes.push(r, g, b, 255);
  }
  return { data: Buffer.from(bytes), width: bytes.length / 4, height: 1 };
}

const RED: Run = [224, 32, 64, 0]; // #e02040, saturation 0.75
const GRAY: Run = [128, 128, 128, 0]; // #808080, saturation 0
const BLACK: Run = [0, 0, 0, 0];

function run([r, g, b]: Run, count: number): Run {
  return [r, g, b, count];
}

describe("analyzeImageColors", () => {
  it.each([
    ["Buffer (sharp)", (bytes: number[]) => Buffer.from(bytes)],
    ["Uint8ClampedArray (canvas)", (bytes: number[]) => new Uint8ClampedArray(bytes)],
  ])("quantizes a solid image from a %s", (_label, toData) => {
    // 230,40,70 floors to multiples of 32 → 224,32,64
    const bytes = Array.from({ length: 4 }, () => [230, 40, 70, 255]).flat();

    const color = analyzeImageColors({ data: toData(bytes), width: 2, height: 2 });

    expect(color).toBe("#e02040");
  });

  it("skips colors darker than maxDarkness even when they are the majority", () => {
    const color = analyzeImageColors(pixels(run(BLACK, 8), run(RED, 2)));

    expect(color).toBe("#e02040");
  });

  it("keeps a dark majority when maxDarkness is lowered to 0", () => {
    // Black: 0.65 * 8/8 = 0.65. Red: 0.35 * 0.75 + 0.65 * 2/8 ≈ 0.43.
    const color = analyzeImageColors(pixels(run(BLACK, 8), run(RED, 2)), { maxDarkness: 0 });

    expect(color).toBe("#000000");
  });

  it("prefers a saturated color once it is frequent enough", () => {
    // Gray: 0.65 * 6/6 = 0.65. Red: 0.35 * 0.75 + 0.65 * 4/6 ≈ 0.70.
    const color = analyzeImageColors(pixels(run(GRAY, 6), run(RED, 4)));

    expect(color).toBe("#e02040");
  });

  it("prefers the frequent color when the saturated one is rare", () => {
    // Gray: 0.65. Red: 0.35 * 0.75 + 0.65 * 1/6 ≈ 0.37.
    const color = analyzeImageColors(pixels(run(GRAY, 6), run(RED, 1)));

    expect(color).toBe("#808080");
  });

  it("falls back to the brightest color when every pixel is too dark", () => {
    // #202020 has perceived lightness 0.125, below the 0.2 default.
    const color = analyzeImageColors(pixels(run(BLACK, 5), [40, 40, 40, 1]));

    expect(color).toBe("#202020");
  });
});
