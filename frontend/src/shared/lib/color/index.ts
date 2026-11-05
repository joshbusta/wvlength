// Re-export all public APIs from the color modules
export type { Oklch, ColorVariants } from './types';
export type { VariantOptions } from './oklch';

// Hex utilities
export { 
  normalizeHexColor, 
  hexToRgb01, 
  interpolateHexColors 
} from './hex';

// OKLCH utilities
export { 
  rgbToOklch, 
  clamp, 
  oklchToCss, 
  deriveColorVariants 
} from './oklch';

// Gradient builders
export {
  buildOklchGradient,
  buildOklchHorizontalSpan,
  buildLinearFromColors,
  buildOklchRadialGradient,
  buildOklchGrooveGradient,
  buildOklchCompositeLook,
  generateSmoothGradientStops,
  buildScrollableGradient
} from './gradients';

// Color analysis
export {
  quantizeColor,
  calculatePerceivedLightness,
  calculateSaturation,
  analyzeImageColors
} from './analysis';

export type { PixelBuffer } from './analysis';

// Image color extraction
export { extractDominantColorFromImage } from './extraction';
