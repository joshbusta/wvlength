export type Oklch = { L: number; C: number; h: number };

export type ColorVariants = {
  lightCss: string;
  baseCss: string;
  darkCss: string;
  centerCss: string;
  light: Oklch;
  base: Oklch;
  dark: Oklch;
};
