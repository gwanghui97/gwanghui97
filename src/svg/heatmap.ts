import type { Day } from '../types.ts';
import { round } from './primitives.ts';
import type { Palette } from './theme.ts';

export type Level = 0 | 1 | 2 | 3 | 4;
/** `col` 0 is the oldest week, 52 the newest; `weekday` 0 is Sunday. */
export interface Cell { date: string; count: number; level: Level; col: number; weekday: number }
export interface SnakeOptions { length: number; cycleSeconds: number; regrowSeconds: number }

const COLS = 53;
const ROWS = 7;
const DAY_MS = 86_400_000;

/** Cells the snake travels outside the grid before entering and after leaving. Must exceed its length. */
const LEAD = 6;
/** One step moves the head one cell: lead-in, every grid cell, lead-out. */
const STEPS = COLS * ROWS + 2 * LEAD - 1;
/** How long an eaten cell takes to fade back in, as a share of the cycle. */
const REGROW_FADE_PERCENT = 3.5;

/** `bounds` are the lower limits of levels 1 to 4, e.g. [1, 3, 16, 61]. */
export function levelOf(count: number, bounds: readonly number[]): Level {
  return Math.min(4, bounds.filter((lower) => count >= lower).length) as Level;
}

/** Number of the Sunday-started week a date falls in. 1970-01-01 was a Thursday. */
function weekNumber(date: string): number {
  return Math.floor((Date.parse(`${date}T00:00:00Z`) / DAY_MS + 4) / 7);
}

/** Lays days out GitHub-style: one column per week, the newest week always in the last column. */
export function toCells(days: Day[], bounds: readonly number[]): Cell[] {
  if (days.length === 0) return [];
  const lastWeek = weekNumber(days[days.length - 1].date);
  return days
    .map((d) => ({
      date: d.date,
      count: d.count,
      level: levelOf(d.count, bounds),
      col: COLS - 1 - (lastWeek - weekNumber(d.date)),
      weekday: new Date(`${d.date}T00:00:00Z`).getUTCDay(),
    }))
    .filter((c) => c.col >= 0);
}

/** Position of a cell along the snake's route: down the even columns, up the odd ones. */
export function pathIndex(col: number, weekday: number): number {
  return col * ROWS + (col % 2 === 0 ? weekday : ROWS - 1 - weekday);
}

/**
 * The grid plus a snake that eats its way through it.
 *
 * Everything runs on one clock of `cycleSeconds`. The head reaches route cell k at (k + LEAD) steps.
 * A coloured cell hides at that moment (its animation starts then), stays hidden for `regrowSeconds`
 * and fades back, so only a short trail behind the snake is ever empty.
 */
export function renderHeatmap(
  cells: Cell[],
  o: { x: number; y: number; cell: number; gap: number; palette: Palette; snake: SnakeOptions },
): { body: string; css: string; width: number; height: number } {
  const { x, y, cell, gap, palette, snake } = o;
  const pitch = cell + gap;
  const width = COLS * pitch - gap;
  const height = ROWS * pitch - gap;
  const step = snake.cycleSeconds / STEPS;
  const px = (n: number) => round(n, 2);
  const rect = (c: Cell, extra: string) =>
    `<rect${extra} x="${px(x + c.col * pitch)}" y="${px(y + c.weekday * pitch)}" width="${cell}" height="${cell}" rx="${px(cell / 5)}"/>`;

  // Every day gets an empty square; days with contributions get a coloured square on top that the snake can eat.
  const empty = `<g fill="${palette.levels[0]}">${cells.map((c) => rect(c, '')).join('')}</g>`;
  const filled = ([1, 2, 3, 4] as const)
    .map((level) => {
      const squares = cells
        .filter((c) => c.level === level)
        .map((c) => rect(c, ` class="c" style="animation-delay:${round((pathIndex(c.col, c.weekday) + LEAD) * step, 3)}s"`))
        .join('');
      return squares && `<g fill="${palette.levels[level]}">${squares}</g>`;
    })
    .join('');

  // Segments share the head's keyframes and simply start later, so they follow the same route.
  const segments = Array.from({ length: snake.length }, (_, i) => {
    const fill = palette.snake[Math.min(i, palette.snake.length - 1)];
    const rx = px(i === 0 ? cell / 3 : cell / 5);
    return `<rect class="s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="${rx}" fill="${fill}" style="animation-delay:${round(i * step, 3)}s"/>`;
  }).join('');
  const body =
    `<defs><clipPath id="heat"><rect x="${x}" y="${y}" width="${px(width)}" height="${px(height)}"/></clipPath></defs>` +
    empty +
    filled +
    `<g clip-path="url(#heat)">${segments}</g>`;

  // The route as keyframes: only the corners, with linear motion between them.
  const at = (steps: number) => `${round((steps / STEPS) * 100, 4)}%`;
  const to = (col: number, row: number) => `{transform:translate(${px(col * pitch)}px,${px(row * pitch)}px)}`;
  const route = [`0%${to(-LEAD, 0)}`];
  for (let col = 0; col < COLS; col++) {
    const entryRow = col % 2 === 0 ? 0 : ROWS - 1;
    const first = col * ROWS + LEAD;
    route.push(`${at(first)}${to(col, entryRow)}`, `${at(first + ROWS - 1)}${to(col, ROWS - 1 - entryRow)}`);
  }
  route.push(`100%${to(COLS - 1 + LEAD, ROWS - 1)}`);

  const hiddenUntil = round((snake.regrowSeconds / snake.cycleSeconds) * 100, 4);
  const regrownAt = round(Math.min(100, hiddenUntil + REGROW_FADE_PERCENT), 4);
  const css =
    `.c{animation:eat ${snake.cycleSeconds}s linear infinite}` +
    `@keyframes eat{0%,${hiddenUntil}%{opacity:0}${regrownAt}%,100%{opacity:1}}` +
    `.s{animation:crawl ${snake.cycleSeconds}s linear infinite backwards}` +
    `@keyframes crawl{${route.join('')}}` +
    '@media (prefers-reduced-motion:reduce){.c{animation:none}.s{display:none}}';

  return { body, css, width, height };
}
