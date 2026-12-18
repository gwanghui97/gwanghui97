import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStats } from '../src/stats/contributions.ts';
import type { ContributionData } from '../src/types.ts';
import { loadFixture, series } from './helpers.ts';

test('실제 데이터의 통계', () => {
  assert.deepEqual(computeStats(loadFixture()), {
    lastYearTotal: 7280, activeDays: 270, allTimeTotal: 9224, since: '2023-06',
    current: { length: 4, start: '2026-12-15', end: '2026-12-18' },
    longest: { length: 520, start: '2024-12-14', end: '2026-05-17' },
  });
});

const data = (counts: number[]): ContributionData => {
  const days = series('2026-01-01', counts);
  return { login: 'x', createdAt: '2026-01-01T00:00:00Z', lastYear: { total: counts.reduce((a, b) => a + b, 0), days }, allTime: days };
};

test('오늘 0건이어도 어제까지 이어졌으면 유지', () => {
  assert.deepEqual(computeStats(data([0, 2, 1, 5, 0])).current, { length: 3, start: '2026-01-02', end: '2026-01-04' });
});

test('이틀 연속 0건이면 끊김', () => {
  assert.deepEqual(computeStats(data([3, 3, 0, 0])).current, { length: 0, start: null, end: null });
});

test('전부 0건', () => {
  const s = computeStats(data([0, 0, 0]));
  assert.equal(s.lastYearTotal, 0); assert.equal(s.activeDays, 0); assert.equal(s.allTimeTotal, 0);
  assert.deepEqual(s.longest, { length: 0, start: null, end: null });
  assert.deepEqual(s.current, { length: 0, start: null, end: null });
});

test('최장 연속이 같으면 최근 것', () => {
  assert.deepEqual(computeStats(data([1, 1, 0, 1, 1, 0, 0])).longest, { length: 2, start: '2026-01-04', end: '2026-01-05' });
});
