import type { Theme } from '../types.ts';

export interface Palette {
  text: string;
  muted: string;
  faint: string;
  panelBg: string;
  border: string;
  /** Green used for the big number and the typing line. */
  accent: string;
  /** Orange used for the live streak. */
  hot: string;
  /** Colour of the "other languages" segment. */
  other: string;
  /** Heatmap colours for levels 0 to 4. */
  levels: readonly [string, string, string, string, string];
  /** Snake segments, head first. */
  snake: readonly string[];
  /** Banner gradient stops at 0%, 55% and 100%. */
  banner: readonly [string, string, string];
  bannerText: string;
}

export const palettes: Record<Theme, Palette> = {
  dark: {
    text: '#e6edf3',
    muted: '#8b949e',
    faint: '#6e7681',
    panelBg: '#0f141b',
    border: '#30363d',
    accent: '#3fb950',
    hot: '#f0883e',
    other: '#6e7681',
    levels: ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'],
    snake: ['#f0f6fc', '#c9d1d9', '#a2abb5', '#7d8590', '#59626d'],
    banner: ['#0d1117', '#0e4429', '#26a641'],
    bannerText: '#f0f6fc',
  },
  light: {
    text: '#1f2328',
    muted: '#59636e',
    faint: '#818b98',
    panelBg: '#f6f8fa',
    border: '#d1d9e0',
    accent: '#1a7f37',
    hot: '#bc4c00',
    other: '#afb8c1',
    levels: ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'],
    snake: ['#1f2328', '#424a53', '#59636e', '#818b98', '#afb8c1'],
    banner: ['#ffffff', '#aceebb', '#4ac26b'],
    bannerText: '#1f2328',
  },
};
