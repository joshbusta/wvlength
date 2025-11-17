/**
 * Comprehensive unit tests for hex color utilities
 * 
 * Tests color manipulation functions:
 * - normalizeHexColor - various input formats and edge cases
 * - hexToRgb01 - hex to RGB conversion
 * - interpolateHexColors - color blending
 */

import { describe, it, expect } from 'vitest';
import { normalizeHexColor, hexToRgb01, interpolateHexColors } from '../hex';

describe('normalizeHexColor', () => {
  it('should handle valid 6-character hex colors', () => {
    expect(normalizeHexColor('#ff0000')).toBe('#ff0000');
    expect(normalizeHexColor('#FF0000')).toBe('#FF0000');
    expect(normalizeHexColor('#abcdef')).toBe('#abcdef');
    expect(normalizeHexColor('#ABCDEF')).toBe('#ABCDEF');
  });

  it('should handle hex colors without # prefix', () => {
    expect(normalizeHexColor('ff0000')).toBe('#ff0000');
    expect(normalizeHexColor('FF0000')).toBe('#FF0000');
    expect(normalizeHexColor('abc123')).toBe('#abc123');
  });

  it('should expand 3-character hex colors to 6 characters', () => {
    expect(normalizeHexColor('#f00')).toBe('#ff0000');
    expect(normalizeHexColor('#0f0')).toBe('#00ff00');
    expect(normalizeHexColor('#00f')).toBe('#0000ff');
    expect(normalizeHexColor('#abc')).toBe('#aabbcc');
    expect(normalizeHexColor('#FFF')).toBe('#FFFFFF');
  });

  it('should expand 3-character hex colors without # prefix', () => {
    expect(normalizeHexColor('f00')).toBe('#ff0000');
    expect(normalizeHexColor('0f0')).toBe('#00ff00');
    expect(normalizeHexColor('abc')).toBe('#aabbcc');
  });

  it('should return fallback for invalid inputs', () => {
    const fallback = '#ff8a00';
    
    // Invalid format
    expect(normalizeHexColor('#gggggg')).toBe(fallback);
    expect(normalizeHexColor('invalid')).toBe(fallback);
    expect(normalizeHexColor('#12345')).toBe(fallback);
    expect(normalizeHexColor('#1234567')).toBe(fallback);
    expect(normalizeHexColor('rgb(255, 0, 0)')).toBe(fallback);
  });

  it('should return fallback for undefined or null', () => {
    const fallback = '#ff8a00';
    expect(normalizeHexColor(undefined)).toBe(fallback);
    expect(normalizeHexColor(undefined, '#000000')).toBe('#000000');
  });

  it('should use custom fallback when provided', () => {
    expect(normalizeHexColor(undefined, '#000000')).toBe('#000000');
    expect(normalizeHexColor('invalid', '#ffffff')).toBe('#ffffff');
    expect(normalizeHexColor(null as unknown as string, '#123456')).toBe('#123456');
  });

  it('should trim whitespace from input', () => {
    expect(normalizeHexColor('  #ff0000  ')).toBe('#ff0000');
    expect(normalizeHexColor('  ff0000  ')).toBe('#ff0000');
    expect(normalizeHexColor('\t#abc\n')).toBe('#aabbcc');
  });

  it('should handle edge cases', () => {
    expect(normalizeHexColor('')).toBe('#ff8a00');
    expect(normalizeHexColor('   ')).toBe('#ff8a00');
    expect(normalizeHexColor('#')).toBe('#ff8a00');
    expect(normalizeHexColor('##ff0000')).toBe('#ff8a00');
  });

  it('should preserve case sensitivity', () => {
    expect(normalizeHexColor('#AbCdEf')).toBe('#AbCdEf');
    expect(normalizeHexColor('AbCdEf')).toBe('#AbCdEf');
  });
});

describe('hexToRgb01', () => {
  it('should convert hex to normalized RGB (0-1)', () => {
    const result = hexToRgb01('#ff0000');
    expect(result.r).toBeCloseTo(1, 5);
    expect(result.g).toBeCloseTo(0, 5);
    expect(result.b).toBeCloseTo(0, 5);
  });

  it('should convert black correctly', () => {
    const result = hexToRgb01('#000000');
    expect(result.r).toBe(0);
    expect(result.g).toBe(0);
    expect(result.b).toBe(0);
  });

  it('should convert white correctly', () => {
    const result = hexToRgb01('#ffffff');
    expect(result.r).toBeCloseTo(1, 5);
    expect(result.g).toBeCloseTo(1, 5);
    expect(result.b).toBeCloseTo(1, 5);
  });

  it('should convert mixed colors correctly', () => {
    const result1 = hexToRgb01('#808080'); // Gray
    expect(result1.r).toBeCloseTo(0.5019, 4);
    expect(result1.g).toBeCloseTo(0.5019, 4);
    expect(result1.b).toBeCloseTo(0.5019, 4);

    const result2 = hexToRgb01('#ff8000'); // Orange
    expect(result2.r).toBeCloseTo(1, 5);
    expect(result2.g).toBeCloseTo(0.5019, 4);
    expect(result2.b).toBeCloseTo(0, 5);
  });

  it('should handle hex without # prefix', () => {
    const result = hexToRgb01('00ff00');
    expect(result.r).toBe(0);
    expect(result.g).toBeCloseTo(1, 5);
    expect(result.b).toBe(0);
  });

  it('should handle uppercase hex', () => {
    const result = hexToRgb01('#0000FF');
    expect(result.r).toBe(0);
    expect(result.g).toBe(0);
    expect(result.b).toBeCloseTo(1, 5);
  });

  it('should handle mixed case hex', () => {
    const result = hexToRgb01('#AbCdEf');
    expect(result.r).toBeCloseTo(0.6705, 4);
    expect(result.g).toBeCloseTo(0.8039, 4);
    expect(result.b).toBeCloseTo(0.9372, 4);
  });
});

describe('interpolateHexColors', () => {
  it('should interpolate between two colors at 0.0 (return first color)', () => {
    const result = interpolateHexColors('#ff0000', '#0000ff', 0);
    expect(result).toBe('#ff0000');
  });

  it('should interpolate between two colors at 1.0 (return second color)', () => {
    const result = interpolateHexColors('#ff0000', '#0000ff', 1);
    expect(result).toBe('#0000ff');
  });

  it('should interpolate between two colors at 0.5 (return midpoint)', () => {
    const result = interpolateHexColors('#ff0000', '#0000ff', 0.5);
    // Red: 255 -> 0, Blue: 0 -> 255, Green: 0 -> 0
    // Midpoint: (127.5, 0, 127.5) => (127, 0, 127) rounded
    expect(result).toBe('#7f007f'); // Purple
  });

  it('should interpolate black to white', () => {
    const result = interpolateHexColors('#000000', '#ffffff', 0.5);
    // (0,0,0) -> (255,255,255) at 0.5 = (127.5, 127.5, 127.5) = #7f7f7f
    expect(result).toBe('#7f7f7f'); // Gray
  });

  it('should interpolate at different factors', () => {
    const color1 = '#ff0000'; // Red
    const color2 = '#00ff00'; // Green

    const at25 = interpolateHexColors(color1, color2, 0.25);
    const at75 = interpolateHexColors(color1, color2, 0.75);

    // At 0.25: R=191, G=63 (more red)
    expect(at25).toBe('#bf3f00');
    
    // At 0.75: R=63, G=191 (more green)
    expect(at75).toBe('#3fbf00');
  });

  it('should handle colors without # prefix', () => {
    const result = interpolateHexColors('ff0000', '0000ff', 0.5);
    expect(result).toBe('#7f007f');
  });

  it('should handle uppercase colors', () => {
    const result = interpolateHexColors('#FF0000', '#0000FF', 0.5);
    expect(result).toBe('#7f007f');
  });

  it('should handle edge case factors', () => {
    const color1 = '#123456';
    const color2 = '#abcdef';

    // Factor slightly above 0
    const near0 = interpolateHexColors(color1, color2, 0.01);
    expect(near0.startsWith('#')).toBe(true);
    expect(near0.length).toBe(7);

    // Factor slightly below 1
    const near1 = interpolateHexColors(color1, color2, 0.99);
    expect(near1.startsWith('#')).toBe(true);
    expect(near1.length).toBe(7);
  });

  it('should produce valid hex color strings', () => {
    const result = interpolateHexColors('#aabbcc', '#ddeeff', 0.3);
    expect(result).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('should handle same color interpolation', () => {
    const result = interpolateHexColors('#ff0000', '#ff0000', 0.5);
    expect(result).toBe('#ff0000');
  });

  it('should interpolate grayscale colors', () => {
    const result1 = interpolateHexColors('#000000', '#808080', 0.5);
    expect(result1).toBe('#3f3f3f'); // Quarter gray

    const result2 = interpolateHexColors('#808080', '#ffffff', 0.5);
    expect(result2).toBe('#bfbfbf'); // Three-quarter gray
  });

  it('should handle complex color transitions', () => {
    // Orange to cyan
    const result = interpolateHexColors('#ff8000', '#00ffff', 0.5);
    // R: 255->0 (127.5=127), G: 128->255 (191.5=191), B: 0->255 (127.5=127)
    expect(result).toBe('#7fbf7f');
  });
});

