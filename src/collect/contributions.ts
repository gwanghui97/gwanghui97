import { graphql } from '../github/graphql.ts';
import type { FetchLike } from '../github/graphql.ts';
import type { ContributionData, Day } from '../types.ts';

const DAY_MS = 86_400_000;
const CALENDAR = 'contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }';

interface Calendar {
  contributionCalendar: {
    totalContributions: number;
    weeks: { contributionDays: { date: string; contributionCount: number }[] }[];
  };
}

function daysOf(calendar: Calendar): Day[] {
  return calendar.contributionCalendar.weeks
    .flatMap((week) => week.contributionDays)
    .map((d) => ({ date: d.date, count: d.contributionCount }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Fetches the default one-year calendar plus every day since the account was created.
 *
 * The calendar already counts private contributions when the user has enabled that on their profile,
 * so the workflow's own token is enough. GitHub limits a contributions query to one year, so the
 * full history is requested as one aliased field per calendar year.
 */
export async function collectContributions(login: string, token: string, fetchImpl?: FetchLike): Promise<ContributionData> {
  const base = await graphql<{ user: ({ createdAt: string; contributionsCollection: Calendar }) | null }>(
    `query($login: String!) { user(login: $login) { createdAt contributionsCollection { ${CALENDAR} } } }`,
    { login },
    token,
    fetchImpl,
  );
  if (!base.user) throw new Error('GitHub user not found');
  const { createdAt, contributionsCollection } = base.user;
  const lastYearDays = daysOf(contributionsCollection);
  if (lastYearDays.length === 0) throw new Error('contribution calendar is empty');

  const firstDate = createdAt.slice(0, 10);
  const lastDate = lastYearDays[lastYearDays.length - 1].date;
  const years: number[] = [];
  for (let year = Number(firstDate.slice(0, 4)); year <= Number(lastDate.slice(0, 4)); year++) years.push(year);
  const yearFields = years
    .map((y) => `y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") { ${CALENDAR} }`)
    .join(' ');
  const history = await graphql<{ user: Record<string, Calendar> | null }>(
    `query($login: String!) { user(login: $login) { ${yearFields} } }`,
    { login },
    token,
    fetchImpl,
  );
  if (!history.user) throw new Error('GitHub user not found');

  // The one-year calendar is what the panel shows, so its values win where the two overlap.
  const byDate = new Map<string, number>();
  for (const calendar of Object.values(history.user)) {
    for (const d of daysOf(calendar)) byDate.set(d.date, Math.max(d.count, byDate.get(d.date) ?? 0));
  }
  for (const d of lastYearDays) byDate.set(d.date, d.count);

  const allTime = [...byDate.entries()]
    .filter(([date]) => date >= firstDate && date <= lastDate)
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));
  for (let i = 1; i < allTime.length; i++) {
    // Streaks are counted by position, so a missing day would silently join two streaks.
    if (Date.parse(allTime[i].date) - Date.parse(allTime[i - 1].date) !== DAY_MS) throw new Error('contribution data has gaps');
  }

  return {
    login,
    createdAt,
    lastYear: { total: contributionsCollection.contributionCalendar.totalContributions, days: lastYearDays },
    allTime,
  };
}
