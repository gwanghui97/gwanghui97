export type Theme = 'dark' | 'light';
export type Layout = 'wide' | 'narrow';

/** One calendar day. `date` is 'YYYY-MM-DD'; lists of days are ascending. */
export interface Day { date: string; count: number }

export interface ContributionData {
  login: string;
  /** ISO timestamp of when the account was created. */
  createdAt: string;
  /** GitHub's default calendar window (about one year, starting on a Sunday). */
  lastYear: { total: number; days: Day[] };
  /** Every day from the join date to the last day of `lastYear`, without gaps. */
  allTime: Day[];
}

export interface Streak { length: number; start: string | null; end: string | null }

export interface ContributionStats {
  lastYearTotal: number;
  activeDays: number;
  allTimeTotal: number;
  /** 'YYYY-MM' of the join date. */
  since: string;
  current: Streak;
  longest: Streak;
}

/** One repository's weight in the language mix. Deliberately carries no name or owner. */
export interface RepoActivity {
  commits: number;
  languages: { name: string; color: string | null; bytes: number }[];
}

/**
 * What a scan of the account's repositories found. `unreadable` counts repositories the token was
 * refused (for example a private repository owned by an organization); they are left out of `repos`.
 */
export interface RepoScan { repos: RepoActivity[]; scanned: number; unreadable: number }

export interface LanguageShare { name: string; color: string; percent: number }
