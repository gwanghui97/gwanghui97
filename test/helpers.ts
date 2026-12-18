import { readFileSync } from 'node:fs';
import type { ContributionData, Day } from '../src/types.ts';

const DAY_MS = 86_400_000;

/** The real contribution snapshot captured on 2026-12-18. */
export function loadFixture(): ContributionData {
  return JSON.parse(readFileSync(new URL('./fixtures/contributions.json', import.meta.url), 'utf8')) as ContributionData;
}

/** Consecutive days starting at `start` ('YYYY-MM-DD'), one per count. */
export function series(start: string, counts: number[]): Day[] {
  const first = Date.parse(`${start}T00:00:00Z`);
  return counts.map((count, i) => ({ date: new Date(first + i * DAY_MS).toISOString().slice(0, 10), count }));
}
