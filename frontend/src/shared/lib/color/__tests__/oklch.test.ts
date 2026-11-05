import { describe, it, expect } from "vitest";
import { deriveColorVariants } from "../oklch";

describe("deriveColorVariants maxLightness", () => {
  it("caps a light color's lightest stop and keeps its hue and chroma", () => {
    const raw = deriveColorVariants("#ffd400");                          // L ≈ 0.88
    const capped = deriveColorVariants("#ffd400", { maxLightness: 0.54 });

    // toBeCloseTo: float math (0.54 - 0.05 + 0.05) isn't exactly 0.54
    expect(capped.light.L).toBeCloseTo(0.54, 5);
    expect(capped.base.h).toBeCloseTo(raw.base.h, 5);   // same hue
    expect(capped.base.C).toBeCloseTo(raw.base.C, 5);   // same chroma
  });

  it("leaves a color already under the cap unchanged", () => {
    // Blue L ≈ 0.47, so its light stop ≈ 0.52 < 0.54. Nothing to cap.
    expect(deriveColorVariants("#2040e0", { maxLightness: 0.54 }))
      .toEqual(deriveColorVariants("#2040e0"));
  });

  it("changes nothing when the cap is above the color's lightest stop", () => {
    // Compute the uncapped result first, so the test doesn't
    // assume any particular STOP_STEP or color lightness.
    const uncapped = deriveColorVariants("#2040e0");
  
    // A cap just above the existing light stop: Math.min keeps the raw L,
    // so every field (L, C, h, and the CSS strings) must be identical.
    const capped = deriveColorVariants("#2040e0", {
      maxLightness: uncapped.light.L + 0.01,
    });
  
    expect(capped).toEqual(uncapped);
  });
  
});
