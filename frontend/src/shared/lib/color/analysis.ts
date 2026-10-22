// Image color analysis functions
export function quantizeColor(r: number, g: number, b: number, step: number = 32): string {
  const quantizedR = Math.floor(r / step) * step;
  const quantizedG = Math.floor(g / step) * step;
  const quantizedB = Math.floor(b / step) * step;
  
  return `#${quantizedR.toString(16).padStart(2, '0')}${quantizedG.toString(16).padStart(2, '0')}${quantizedB.toString(16).padStart(2, '0')}`;
}

export function calculatePerceivedLightness(r: number, g: number, b: number): number {
  // Standard perceived lightness formula: 0.299*R + 0.587*G + 0.114*B
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

export function calculateSaturation(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max === min ? 0 : (max - min) / (max + min);
}
export type PixelBuffer = {
  data: Uint8ClampedArray | Buffer;
  width: number;
  height: number;
};

export function analyzeImageColors(
  imageData: PixelBuffer,
  options: {
    sampleStep?: number;
    maxDarkness?: number;
    saturationWeight?: number;
    frequencyWeight?: number;
  } = {}
): string {
  const {
    sampleStep = Math.max(1, Math.floor(imageData.data.length / 4 / 1000)),
    maxDarkness = 0.2,
    saturationWeight = 0.35,
    frequencyWeight = 0.65
  } = options;

  const data = imageData.data;
  const colorCounts: { [key: string]: number } = {};
  
  // Sample pixels and count colors
  for (let i = 0; i < data.length; i += sampleStep * 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    
    const colorKey = quantizeColor(r, g, b);
    colorCounts[colorKey] = (colorCounts[colorKey] || 0) + 1;
  }
  
  // Convert color counts to array and sort by frequency
  const sortedColors = Object.entries(colorCounts)
    .map(([color, count]) => ({ color, count }))
    .sort((a, b) => b.count - a.count);
  
  // Find colors that meet brightness criteria
  const acceptableColors: Array<{ 
    color: string; 
    count: number; 
    lightness: number; 
    saturation: number 
  }> = [];
  
  for (const { color, count } of sortedColors) {
    const hex = color.replace('#', '');
    const r = parseInt(hex.substr(0, 2), 16) / 255;
    const g = parseInt(hex.substr(2, 2), 16) / 255;
    const b = parseInt(hex.substr(4, 2), 16) / 255;
    
    const lightness = calculatePerceivedLightness(r, g, b);
    
    if (lightness >= maxDarkness) {
      const saturation = calculateSaturation(r, g, b);
      acceptableColors.push({ color, count, lightness, saturation });
    }
  }
  
  // If we have acceptable colors, sort by saturation and frequency preference
  if (acceptableColors.length > 0) {
    const maxCount = sortedColors[0].count;
    acceptableColors.sort((a, b) => {
      const saturationScore = (b.saturation * saturationWeight) - (a.saturation * saturationWeight);
      const frequencyScore = (b.count / maxCount * frequencyWeight) - (a.count / maxCount * frequencyWeight);
      return saturationScore + frequencyScore;
    });
    
    return acceptableColors[0].color;
  }
  
  // If all colors are too dark, return the brightest one available
  const brightestColor = sortedColors.reduce((brightest, current) => {
    const currentHex = current.color.replace('#', '');
    const currentR = parseInt(currentHex.substr(0, 2), 16) / 255;
    const currentG = parseInt(currentHex.substr(2, 2), 16) / 255;
    const currentB = parseInt(currentHex.substr(4, 2), 16) / 255;
    const currentLightness = calculatePerceivedLightness(currentR, currentG, currentB);
    
    const brightestHex = brightest.color.replace('#', '');
    const brightestR = parseInt(brightestHex.substr(0, 2), 16) / 255;
    const brightestG = parseInt(brightestHex.substr(2, 2), 16) / 255;
    const brightestB = parseInt(brightestHex.substr(4, 2), 16) / 255;
    const brightestLightness = calculatePerceivedLightness(brightestR, brightestG, brightestB);
    
    return currentLightness > brightestLightness ? current : brightest;
  });
  
  return brightestColor.color;
}
