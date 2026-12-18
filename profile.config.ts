import type { SnakeOptions } from './src/svg/heatmap.ts';

/** `logo` is a simple-icons name, or `file:<name>` for a file in assets/logos. `color` is the logo colour (hex, no #). */
export interface Badge { label: string; logo: string; color?: string }

export interface ProfileConfig {
  /** GitHub login. Also the name of the profile repository. */
  login: string;
  /** Name shown in the banner. */
  displayName: string;
  /** Lines the typing animation cycles through. `{longestStreak}` becomes the longest streak in days. */
  typingLines: string[];
  /** Lowest daily contribution count for heatmap levels 1 to 4. */
  levels: readonly number[];
  snake: SnakeOptions;
  languages: {
    /** false removes the Languages section and stops collecting it. */
    enabled: boolean;
    /** How many languages are named; the rest become one "other" entry. */
    top: number;
    /** Language names left out of the mix, e.g. ['HTML']. */
    ignore: string[];
    /** How far back commits count, in days. */
    windowDays: number;
  };
  /** Branch the generated images are published to. */
  outputBranch: string;
  /** Tech stack badges, in display order. */
  stack: { title: string; badges: Badge[] }[];
}

export const config: ProfileConfig = {
  login: 'gwanghui97',
  displayName: 'gwanghuiLee',
  typingLines: ['Full-stack Developer', 'Building products with AI agents', '{longestStreak}-day contribution streak'],
  levels: [1, 3, 16, 61],
  snake: { length: 5, cycleSeconds: 20, regrowSeconds: 3.5 },
  languages: { enabled: true, top: 5, ignore: [], windowDays: 365 },
  outputBranch: 'output',
  stack: [],
};
