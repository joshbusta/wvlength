import { Oklch, ColorVariants } from './types';
import { normalizeHexColor, hexToRgb01 } from './hex';

/** How far light and dark stops sit from base in OKLCH lightness. */
const STOP_STEP = 0.20;

export type VariantOptions = {
  /**
   * Highest OKLCH lightness (0-1) allowed for LIGHTEST stopp.
   * Base and dark stops move down by same amount.
   * Omit for true color: callers passing nothing behave the same.
   */
  maxLightness?: number;
}

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

// sRGB (0..1) -> OKLCH
export function rgbToOklch(r01: number, g01: number, b01: number): Oklch {
  const r = srgbToLinear(r01);
  const g = srgbToLinear(g01);
  const b = srgbToLinear(b01);

  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const b2 = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  const C = Math.sqrt(a * a + b2 * b2);
  let h = (Math.atan2(b2, a) * 180) / Math.PI;
  if (h < 0) h += 360;

  return { L, C, h };
}

export function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

export function oklchToCss(L: number, C: number, h: number): string {
  const Lc = clamp(L, 0, 1);
  const Cc = clamp(C, 0, 0.4);
  const hc = ((h % 360) + 360) % 360;
  return `oklch(${Lc} ${Cc} ${hc})`;
}

function hueDeltasFor(h: number) {
  if (h >= 345 || h < 15) {
    return { lightDelta: +30, darkDelta: -30 };
  }
  if (h >= 15 && h < 45) {
    return { lightDelta: +30, darkDelta: -20 };
  }
  if (h >= 45 && h < 75) {
    return { lightDelta: +30, darkDelta: -30 };
  }
  if (h >= 75 && h < 135) {
    return { lightDelta: -30, darkDelta: +30 };
  }
  if (h >= 135 && h < 195) {
    return { lightDelta: -20, darkDelta: +20 };
  }
  if (h >= 195 && h < 255) {
    return { lightDelta: -40, darkDelta: +30 };
  }
  if (h >= 255 && h < 315) {
    return { lightDelta: +30, darkDelta: -30 };
  }
  return { lightDelta: +20, darkDelta: -30 };
}

// Produce color stops for a hue-shifted gradient based on a base color
export function deriveColorVariants(baseColor?: string, options: VariantOptions = {}): ColorVariants {
  const baseHex = normalizeHexColor(baseColor);
  const { r, g, b } = hexToRgb01(baseHex);
  const raw = rgbToOklch(r, g, b);

  const base: Oklch =
  options.maxLightness === undefined
  ? raw
  : { ...raw, L: Math.min(raw.L, options.maxLightness - STOP_STEP) };


  const { lightDelta, darkDelta } = hueDeltasFor(base.h);

  const light: Oklch = {
    L: clamp(base.L + STOP_STEP, 0, 1),
    C: clamp(base.C * 0.96, 0, 0.4),
    h: (base.h + lightDelta + 360) % 360,
  };

  const dark: Oklch = {
    L: clamp(base.L - STOP_STEP, 0, 1),
    C: clamp(base.C * 1.05, 0, 0.4),
    h: (base.h + darkDelta + 360) % 360,
  };

  const lightCss = oklchToCss(light.L, light.C, light.h);
  const baseCss = oklchToCss(base.L, base.C, base.h);
  const darkCss = oklchToCss(dark.L, dark.C, dark.h);
  const centerCss = baseCss;

  return { lightCss, baseCss, darkCss, centerCss, light, base, dark };
}
