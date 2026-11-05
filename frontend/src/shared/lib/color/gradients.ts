import { deriveColorVariants, type VariantOptions } from './oklch';
import { normalizeHexColor } from './hex';
import { interpolateHexColors } from './hex';

// Linear gradient
export function buildOklchGradient(baseColor?: string, options?: VariantOptions): string {
  const { lightCss, baseCss, darkCss } = deriveColorVariants(baseColor, options);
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

// Generate smooth gradient stops from an array of colors
export function generateSmoothGradientStops(colors: string[], totalStops?: number): string {
  if (colors.length === 0) return '';
  
  const stops = [];
  const stopCount = totalStops || Math.max(colors.length * 3, 30);
  
  for (let i = 0; i < stopCount; i++) {
    const progress = i / (stopCount - 1);
    const colorIndex = progress * (colors.length - 1);
    const lowerIndex = Math.floor(colorIndex);
    const upperIndex = Math.min(lowerIndex + 1, colors.length - 1);
    const fraction = colorIndex - lowerIndex;
    
    // Interpolate between colors for smooth blending
    let color;
    if (lowerIndex === upperIndex) {
      color = colors[lowerIndex];
    } else {
      color = interpolateHexColors(colors[lowerIndex], colors[upperIndex], fraction);
    }
    
    const percentage = (i / (stopCount - 1)) * 100;
    stops.push(`${color} ${percentage}%`);
  }
  
  // Ensure the last color extends to the very end
  if (colors.length > 0) {
    const lastColor = colors[colors.length - 1];
    stops.push(`${lastColor} 100%`);
  }
  
  return `linear-gradient(to bottom, ${stops.join(', ')})`;
}

// Build a scrollable gradient from QueueItem colors
export function buildScrollableGradient(colors: string[]): string {
  if (colors.length === 0) return '';
  
  // Use smooth gradient blending but ensure proper height distribution
  // Each color should blend seamlessly into the next
  return generateSmoothGradientStops(colors);
}
