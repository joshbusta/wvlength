export type Oklch = { L: number; C: number; h: number };

export function normalizeHexColor(input?: string, fallback = "#ff8a00"): string {
  if (!input || typeof input !== "string") return fallback;
  const raw = input.trim().startsWith("#") ? input.trim() : `#${input.trim()}`;
  if (/^#([0-9a-fA-F]{3})$/.test(raw)) {
    const r = raw[1];
    const g = raw[2];
    const b = raw[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  if (/^#([0-9a-fA-F]{6})$/.test(raw)) return raw;
  return fallback;
}

// Convert hex -> normalized sRGB (0..1)
export function hexToRgb01(hex: string) {
  const value = hex.replace("#", "");
  const r = parseInt(value.substring(0, 2), 16) / 255;
  const g = parseInt(value.substring(2, 4), 16) / 255;
  const b = parseInt(value.substring(4, 6), 16) / 255;
  return { r, g, b } as const;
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

export type ColorVariants = {
  lightCss: string;
  baseCss: string;
  darkCss: string;
  centerCss: string;
  light: Oklch;
  base: Oklch;
  dark: Oklch;
};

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
export function deriveColorVariants(baseColor?: string): ColorVariants {
  const baseHex = normalizeHexColor(baseColor);
  const { r, g, b } = hexToRgb01(baseHex);
  const base = rgbToOklch(r, g, b);

  const { lightDelta, darkDelta } = hueDeltasFor(base.h);

  const light: Oklch = {
    L: clamp(base.L + 0.05, 0, 1),
    C: clamp(base.C * 0.96, 0, 0.4),
    h: (base.h + lightDelta + 360) % 360,
  };

  const dark: Oklch = {
    L: clamp(base.L - 0.05, 0, 1),
    C: clamp(base.C * 1.05, 0, 0.4),
    h: (base.h + darkDelta + 360) % 360,
  };

  const lightCss = oklchToCss(light.L, light.C, light.h);
  const baseCss = oklchToCss(base.L, base.C, base.h);
  const darkCss = oklchToCss(dark.L, dark.C, dark.h);
  const centerCss = baseCss;

  return { lightCss, baseCss, darkCss, centerCss, light, base, dark };
}

// Linear gradient
export function buildOklchGradient(baseColor?: string): string {
  const { lightCss, baseCss, darkCss } = deriveColorVariants(baseColor);
  return `linear-gradient(180deg, ${lightCss} 0%, ${baseCss} 50%, ${darkCss} 100%)`;
}

// Horizontal two-stop gradient toward light or dark variant
export function buildOklchHorizontalSpan(
  baseColor?: string,
  options?: { toward?: "light" | "dark"; direction?: "to-right" | "to-left" }
): string {
  const { lightCss, baseCss, darkCss } = deriveColorVariants(baseColor);
  const toward = options?.toward ?? "dark";
  const direction = options?.direction ?? "to-right";
  const angle = direction === "to-right" ? "90deg" : "270deg";
  const target = toward === "light" ? lightCss : darkCss;
  return `linear-gradient(${angle}, ${baseCss} 0%, ${target} 100%)`;
}

// Build a linear gradient from explicit start/end colors
export function buildLinearFromColors(
  startColor: string,
  endColor: string,
  direction: "to-right" | "to-left" = "to-right"
): string {
  const start = normalizeHexColor(startColor);
  const end = normalizeHexColor(endColor);
  const angle = direction === "to-right" ? "90deg" : "270deg";
  return `linear-gradient(${angle}, ${start} 0%, ${end} 100%)`;
}

// Radial gradient (sunburst style)
export function buildOklchRadialGradient(baseColor?: string): string {
  const { lightCss, baseCss, darkCss } = deriveColorVariants(baseColor);
  return `radial-gradient(circle, ${lightCss} 0%, ${baseCss} 55%, ${darkCss} 100%)`;
}

// Repeating groove effect (concentric rings)
export function buildOklchGrooveGradient(baseColor?: string): string {
  const { baseCss } = deriveColorVariants(baseColor);
  return `repeating-radial-gradient(circle, ${baseCss} 0px, ${baseCss} 6px, transparent 6px, transparent 12px)`;
}

// Composite look (grooves over a radial base)
export function buildOklchCompositeLook(baseColor?: string): string {
  return `${buildOklchGrooveGradient(baseColor)}, ${buildOklchRadialGradient(baseColor)}`;
}
 