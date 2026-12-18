import test from 'node:test';
import assert from 'node:assert/strict';
import { languageShares } from '../src/stats/languages.ts';
import { renderLanguages } from '../src/svg/languages.ts';
import type { LanguageShare, RepoActivity } from '../src/types.ts';
import { assertSafeSvg } from './helpers.ts';

const L = (name: string, bytes: number, color: string | null = '#111111') => ({ name, color, bytes });
const repos: RepoActivity[] = [
  { commits: 30, languages: [L('TypeScript', 900), L('CSS', 100)] },
  { commits: 10, languages: [L('Python', 500), L('Shell', 500, null)] },
  { commits: 0, languages: [L('Java', 999)] },          // 내 커밋이 없으면 제외
  { commits: 5, languages: [] },                         // 언어가 없으면 제외
];
const pairs = (s: LanguageShare[]) => s.map(x => [x.name, x.percent]);

test('커밋 수로 가중', () => assert.deepEqual(pairs(languageShares(repos, { top: 5, ignore: [] })),
  [['TypeScript', 67.5], ['Python', 12.5], ['Shell', 12.5], ['CSS', 7.5]]));

test('상위 N개와 기타', () => assert.deepEqual(pairs(languageShares(repos, { top: 2, ignore: [] })),
  [['TypeScript', 67.5], ['Python', 12.5], ['기타', 20]]));

test('제외 언어는 분모에서도 뺀다', () => assert.deepEqual(pairs(languageShares(repos, { top: 5, ignore: ['CSS'] })),
  [['TypeScript', 73], ['Python', 13.5], ['Shell', 13.5]]));

test('색이 없으면 회색, 빈 입력은 빈 배열', () => {
  assert.equal(languageShares(repos, { top: 5, ignore: [] }).find(x => x.name === 'Shell')!.color, '#8b949e');
  assert.deepEqual(languageShares([], { top: 5, ignore: [] }), []);
});

test('반올림 오차만으로는 기타를 만들지 않는다', () => {
  const thirds: RepoActivity[] = [{ commits: 3, languages: [L('A', 1), L('B', 1), L('C', 1)] }];
  assert.deepEqual(pairs(languageShares(thirds, { top: 5, ignore: [] })), [['A', 33.3], ['B', 33.3], ['C', 33.3]]);
});

const real: LanguageShare[] = [['TypeScript', '#3178c6', 68.4], ['JavaScript', '#f1e05a', 15.1], ['Python', '#3572A5', 7.1],
  ['Rust', '#dea584', 4], ['PLpgSQL', '#336790', 2.9], ['기타', '', 2.5]].map(([name, color, percent]) => ({ name, color, percent } as LanguageShare));

test('막대: 넓은 판', () => {
  const s = renderLanguages(real, { theme: 'dark', layout: 'wide' });
  assert.match(s, /viewBox="0 0 840 46"/);                                     // 범례 한 줄
  for (const t of ['TypeScript 68.4%', 'Rust 4.0%', '기타 2.5%']) assert.ok(s.includes(`>${t}<`), t);
  const widths = [...s.matchAll(/<rect [^>]*class="seg"[^>]*>/g)].map(m => Number(m[0].match(/ width="([\d.]+)"/)![1]));
  assert.equal(widths.length, 6); assert.ok(Math.abs(widths.reduce((a, b) => a + b, 0) - 840) < 0.5);
  assertSafeSvg(s);
});

test('막대: 좁은 판은 범례가 여러 줄', () => {
  const h = Number(renderLanguages(real, { theme: 'light', layout: 'narrow' }).match(/viewBox="0 0 420 (\d+)"/)![1]);
  assert.ok(h >= 68);
});

test('특수문자와 긴 이름', () => {
  const odd = [['C++', 40], ['C#', 30], ['A&B', 20], ['Jupyter Notebook', 10]].map(([name, percent]) => ({ name, color: '#111111', percent } as LanguageShare));
  const s = renderLanguages(odd, { theme: 'dark', layout: 'narrow' });
  assert.ok(s.includes('A&amp;B 20.0%')); assertSafeSvg(s);
});

test('빈 목록은 오류', () => assert.throws(() => renderLanguages([], { theme: 'dark', layout: 'wide' }), /no language data/));
