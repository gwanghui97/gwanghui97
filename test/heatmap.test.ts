import test from 'node:test';
import assert from 'node:assert/strict';
import { levelOf, pathIndex, renderHeatmap, toCells } from '../src/svg/heatmap.ts';
import { palettes } from '../src/svg/theme.ts';
import { loadFixture, series } from './helpers.ts';

const B = [1, 3, 16, 61], SNAKE = { length: 5, cycleSeconds: 20, regrowSeconds: 3.5 };

test('levelOf', () => assert.deepEqual([0, 1, 2, 3, 15, 16, 60, 61, 414].map(c => levelOf(c, B)), [0, 1, 1, 2, 2, 3, 3, 4, 4]));

test('toCells: 실제 데이터', () => {
  const cells = toCells(loadFixture().lastYear.days, B);
  assert.equal(cells.length, 370);
  assert.deepEqual([cells[0].col, cells[0].weekday], [0, 0]);
  assert.deepEqual([cells.at(-1)!.col, cells.at(-1)!.weekday], [52, 5]);
  assert.deepEqual([0, 1, 2, 3, 4].map(l => cells.filter(c => c.level === l).length), [100, 148, 28, 56, 38]);
});

test('toCells: 수요일에 시작하는 300일', () => {
  const cells = toCells(series('2026-02-25', Array(300).fill(1)), B);   // 2026-02-25는 수요일
  assert.equal(cells[0].weekday, 3); assert.equal(cells.at(-1)!.col, 52); assert.equal(cells.length, 300);
});

test('toCells: 400일이면 마지막 53주만', () => {
  const cells = toCells(series('2025-11-01', Array(400).fill(1)), B);
  assert.ok(cells.every(c => c.col >= 0 && c.col <= 52)); assert.equal(cells.at(-1)!.col, 52);
  assert.ok(cells.length < 400);
});

test('pathIndex', () => assert.deepEqual(
  [[0, 0], [0, 6], [1, 6], [1, 0], [52, 6]].map(([c, d]) => pathIndex(c, d)), [0, 6, 7, 13, 370]));

test('renderHeatmap', () => {
  const r = renderHeatmap(toCells(loadFixture().lastYear.days, B), { x: 24, y: 112, cell: 12, gap: 3, palette: palettes.dark, snake: SNAKE });
  assert.equal(r.width, 792); assert.equal(r.height, 102);
  assert.equal(r.body.match(/class="c"/g)?.length, 270);          // 1건 이상인 날만 움직인다
  assert.equal(r.body.match(/class="s"/g)?.length, 5);
  assert.match(r.body, /animation-delay:0\.314s/);                 // 첫 날: (0+6) × 20/382
  assert.match(r.body, /animation-delay:19\.634s/);                // 마지막 날: (369+6) × 20/382
  assert.match(r.css, /1\.5707%/);                                 // 머리가 첫 칸에 닿는 시점 6/382
  assert.match(r.css, /17\.5%/); assert.match(r.css, /prefers-reduced-motion/);
});
