import type { LanguageShare, RepoActivity } from '../types.ts';

/** GitHub has no colour for some languages. */
const FALLBACK_COLOR = '#8b949e';
const OTHER_NAME = '기타';

const oneDecimal = (n: number) => Math.round(n * 10) / 10;

/**
 * Language mix weighted by how much the user actually committed.
 *
 * Each repository contributes its own commits, split across its languages by byte share. Weighting by
 * commits instead of summing bytes keeps one vendored or generated blob from dominating the result.
 */
export function languageShares(repos: RepoActivity[], o: { top: number; ignore: string[] }): LanguageShare[] {
  const weights = new Map<string, { weight: number; color: string }>();
  for (const repo of repos) {
    const repoBytes = repo.languages.reduce((sum, l) => sum + l.bytes, 0);
    if (repo.commits <= 0 || repoBytes <= 0) continue;
    for (const l of repo.languages) {
      // Ignored languages keep their slice of the repository; they just drop out of the total.
      if (o.ignore.includes(l.name)) continue;
      const entry = weights.get(l.name) ?? { weight: 0, color: l.color ?? FALLBACK_COLOR };
      entry.weight += (repo.commits * l.bytes) / repoBytes;
      weights.set(l.name, entry);
    }
  }

  const total = [...weights.values()].reduce((sum, e) => sum + e.weight, 0);
  if (total <= 0) return [];

  const ranked = [...weights.entries()]
    .map(([name, e]) => ({ name, color: e.color, percent: oneDecimal((e.weight / total) * 100) }))
    .sort((a, b) => b.percent - a.percent || a.name.localeCompare(b.name, 'en'));
  const top = ranked.slice(0, o.top);
  if (ranked.length <= o.top) return top;

  const other = oneDecimal(100 - top.reduce((sum, s) => sum + s.percent, 0));
  return other > 0 ? [...top, { name: OTHER_NAME, color: '', percent: other }] : top;
}
