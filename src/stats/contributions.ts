import type { ContributionData, ContributionStats, Day, Streak } from '../types.ts';

const NO_STREAK: Streak = { length: 0, start: null, end: null };

/** `days` has no gaps, so a streak is a run of consecutive entries with count > 0. */
function longestStreak(days: Day[]): Streak {
  let best: Streak = { ...NO_STREAK };
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = days[i].count > 0 ? run + 1 : 0;
    // `>=` so that a later streak of the same length wins.
    if (run > 0 && run >= best.length) best = { length: run, start: days[i - run + 1].date, end: days[i].date };
  }
  return best;
}

/** The streak that is still alive. A last day without contributions does not break it yet. */
function currentStreak(days: Day[]): Streak {
  let end = days.length - 1;
  if (end >= 0 && days[end].count === 0) end--;
  let start = end;
  while (start >= 0 && days[start].count > 0) start--;
  const length = end - start;
  return length > 0 ? { length, start: days[start + 1].date, end: days[end].date } : { ...NO_STREAK };
}

export function computeStats(data: ContributionData): ContributionStats {
  return {
    lastYearTotal: data.lastYear.total,
    activeDays: data.lastYear.days.filter((d) => d.count > 0).length,
    allTimeTotal: data.allTime.reduce((sum, d) => sum + d.count, 0),
    since: data.createdAt.slice(0, 7),
    current: currentStreak(data.allTime),
    longest: longestStreak(data.allTime),
  };
}
