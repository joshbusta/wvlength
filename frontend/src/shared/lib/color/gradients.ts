import { deriveColorVariants, type VariantOptions } from './oklch';
import { interpolateHexColors } from './hex';

// Linear gradient
export function buildOklchGradient(baseColor?: string, options?: VariantOptions): string {
  const { lightCss, baseCss, darkCss } = deriveColorVariants(baseColor, options);
  return `linear-gradient(180deg, ${lightCss} 0%, ${baseCss} 50%, ${darkCss} 100%)`;
}

// Repeating groove effect (concentric rings)
export function buildOklchGrooveGradient(baseColor?: string): string {
  const { baseCss } = deriveColorVariants(baseColor);
  return `repeating-radial-gradient(circle, ${baseCss} 0px, ${baseCss} 6px, transparent 6px, transparent 12px)`;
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
