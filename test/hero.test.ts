import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStats } from '../src/stats/contributions.ts';
import { renderHero } from '../src/svg/hero.ts';
import { estimateWidth } from '../src/svg/primitives.ts';
import type { ContributionStats, Layout, Theme } from '../src/types.ts';
import { assertSafeSvg, loadFixture, series } from './helpers.ts';

const fx = loadFixture(), stats = computeStats(fx);
const O = { levels: [1, 3, 16, 61], snake: { length: 5, cycleSeconds: 20, regrowSeconds: 3.5 } };
const hero = (s: ContributionStats, theme: Theme, layout: Layout) => renderHero(s, fx.lastYear.days, { ...O, theme, layout });

test('실제 데이터, 넓은 판', () => {
  const s = hero(stats, 'dark', 'wide');
  assert.match(s, /viewBox="0 0 840 268"/);
  for (const t of ['7,280', 'contributions in the last year', '🔥 4일', '현재 연속', '12.15 ~', '520일', '최장 연속',
    '2024.12 ~ 2026.05', '270일', '최근 1년 활동일', '9,224', '누적 기여', '2023.06 ~', 'Less', 'More'])
    assert.ok(s.includes(`>${t}<`), t);
  assert.match(s, /font-size="54"/); assertSafeSvg(s);
});

test('좁은 판과 밝은 테마', () => {
  assert.match(hero(stats, 'dark', 'narrow'), /viewBox="0 0 420 316"/);
  const l = hero(stats, 'light', 'wide');
  assert.match(l, /#ebedf0/); assert.doesNotMatch(l, /#161b22/); assertSafeSvg(l);
});

test('연속이 끊긴 상태', () => {
  const s = hero({ ...stats, current: { length: 0, start: null, end: null } }, 'dark', 'wide');
  assert.ok(s.includes('>0일<')); assert.ok(!s.includes('🔥')); assert.ok(!s.includes('12.15'));
});

test('전부 0', () => {
  const z = { lastYearTotal: 0, activeDays: 0, allTimeTotal: 0, since: '2026-12',
    current: { length: 0, start: null, end: null }, longest: { length: 0, start: null, end: null } };
  const s = renderHero(z, series('2026-12-01', [0, 0, 0]), { ...O, theme: 'dark', layout: 'wide' });
  assert.ok(s.includes('>0<')); assertSafeSvg(s);
});

test('큰 숫자는 글자를 줄인다', () => {
  const s = hero({ ...stats, lastYearTotal: 123456789 }, 'dark', 'wide');
  assert.ok(s.includes('>123,456,789<'));
  const size = Number(s.match(/font-size="(\d+)"[^>]*>123,456,789</)![1]);
  assert.ok(size < 54 && estimateWidth('123,456,789', size) <= 278);
});
