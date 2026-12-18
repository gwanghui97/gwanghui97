import type { ContributionStats, Day, Layout, Theme } from '../types.ts';
import { renderHeatmap, toCells } from './heatmap.ts';
import type { SnakeOptions } from './heatmap.ts';
import { FONT_SANS, esc, estimateWidth, fmt, round, svgDoc } from './primitives.ts';
import { palettes } from './theme.ts';
import type { Palette } from './theme.ts';

interface PanelLayout {
  width: number;
  height: number;
  big: { x: number; y: number; size: number; maxWidth: number };
  caption: { x: number; y: number };
  tiles: {
    anchor: 'start' | 'end';
    /** Anchor x and value baseline of each tile, in tile order. */
    at: readonly (readonly [number, number])[];
    valueSize: number;
    nameSize: number;
    periodSize: number;
    nameDy: number;
    periodDy: number;
  };
  heat: { x: number; y: number; cell: number; gap: number };
  legend: { right: number; y: number };
}

// `wide` is the desktop panel. `narrow` stacks the tiles 2x2 so the text stays legible on a phone.
const LAYOUTS: Record<Layout, PanelLayout> = {
  wide: {
    width: 840,
    height: 268,
    big: { x: 24, y: 66, size: 54, maxWidth: 278 },
    caption: { x: 24, y: 90 },
    tiles: { anchor: 'end', at: [[426, 48], [560, 48], [696, 48], [816, 48]], valueSize: 22, nameSize: 12, periodSize: 10.5, nameDy: 20, periodDy: 36 },
    heat: { x: 24, y: 112, cell: 12, gap: 3 },
    legend: { right: 816, y: 240 },
  },
  narrow: {
    width: 420,
    height: 316,
    big: { x: 18, y: 56, size: 46, maxWidth: 384 },
    caption: { x: 18, y: 78 },
    // Shown at roughly 0.78x on a phone, so the small text is set larger here than in `wide`.
    tiles: { anchor: 'start', at: [[18, 116], [218, 116], [18, 180], [218, 180]], valueSize: 20, nameSize: 13, periodSize: 12, nameDy: 19, periodDy: 35 },
    heat: { x: 18, y: 228, cell: 5.5, gap: 1.75 },
    legend: { right: 402, y: 298 },
  },
};

const LEGEND_CELL = 11;
const LEGEND_GAP = 4;
const LEGEND_FONT = 11;
const LEGEND_TEXT_GAP = 6;

interface Tile { value: string; fill: string; name: string; period: string | null }

const monthDay = (date: string) => `${date.slice(5, 7)}.${date.slice(8, 10)}`; // 2026-12-15 -> 12.15
const yearMonth = (date: string) => `${date.slice(0, 4)}.${date.slice(5, 7)}`; // 2026-12-15 -> 2026.12

function tilesFor(stats: ContributionStats, p: Palette): Tile[] {
  const { current, longest } = stats;
  return [
    current.length > 0 && current.start
      ? { value: `🔥 ${fmt(current.length)}일`, fill: p.hot, name: '현재 연속', period: `${monthDay(current.start)} ~` }
      : { value: '0일', fill: p.muted, name: '현재 연속', period: null },
    {
      value: `${fmt(longest.length)}일`,
      fill: p.text,
      name: '최장 연속',
      period: longest.start && longest.end ? `${yearMonth(longest.start)} ~ ${yearMonth(longest.end)}` : null,
    },
    { value: `${fmt(stats.activeDays)}일`, fill: p.text, name: '최근 1년 활동일', period: null },
    { value: fmt(stats.allTimeTotal), fill: p.text, name: '누적 기여', period: `${yearMonth(stats.since)} ~` },
  ];
}

function text(x: number, y: number, size: number, fill: string, content: string, extra = ''): string {
  return `<text x="${round(x, 2)}" y="${round(y, 2)}" font-size="${size}" fill="${fill}"${extra}>${esc(content)}</text>`;
}

function legend(l: PanelLayout['legend'], p: Palette): string {
  const moreWidth = estimateWidth('More', LEGEND_FONT);
  const cellsWidth = 5 * LEGEND_CELL + 4 * LEGEND_GAP;
  const cellsLeft = l.right - moreWidth - LEGEND_TEXT_GAP - cellsWidth;
  const baseline = l.y + LEGEND_CELL - 1.5;
  const cells = p.levels
    .map((fill, i) => `<rect x="${round(cellsLeft + i * (LEGEND_CELL + LEGEND_GAP), 2)}" y="${l.y}" width="${LEGEND_CELL}" height="${LEGEND_CELL}" rx="2.2" fill="${fill}"/>`)
    .join('');
  return (
    text(cellsLeft - LEGEND_TEXT_GAP, baseline, LEGEND_FONT, p.muted, 'Less', ' text-anchor="end"') +
    cells +
    text(l.right, baseline, LEGEND_FONT, p.muted, 'More', ' text-anchor="end"')
  );
}

/** The centrepiece: last year's total, four stat tiles, the heatmap with its snake, and a legend. */
export function renderHero(
  stats: ContributionStats,
  days: Day[],
  o: { theme: Theme; layout: Layout; levels: readonly number[]; snake: SnakeOptions },
): string {
  const p = palettes[o.theme];
  const l = LAYOUTS[o.layout];
  const heat = renderHeatmap(toCells(days, o.levels), { ...l.heat, palette: p, snake: o.snake });

  // A total with many digits would run into the tiles, so the number shrinks to fit its slot.
  const total = fmt(stats.lastYearTotal);
  const bigSize = Math.min(l.big.size, Math.floor((l.big.size * l.big.maxWidth) / estimateWidth(total, l.big.size)));

  const t = l.tiles;
  const anchor = t.anchor === 'end' ? ' text-anchor="end"' : '';
  const tiles = tilesFor(stats, p)
    .map((tile, i) => {
      const [x, y] = t.at[i];
      return (
        text(x, y, t.valueSize, tile.fill, tile.value, `${anchor} font-weight="650"`) +
        text(x, y + t.nameDy, t.nameSize, p.muted, tile.name, anchor) +
        (tile.period ? text(x, y + t.periodDy, t.periodSize, p.faint, tile.period, anchor) : '')
      );
    })
    .join('');

  const body =
    `<rect x="0.5" y="0.5" width="${l.width - 1}" height="${l.height - 1}" rx="10" fill="${p.panelBg}" stroke="${p.border}"/>` +
    `<g font-family="${FONT_SANS}">` +
    text(l.big.x, l.big.y, bigSize, p.accent, total, ' font-weight="700"') +
    text(l.caption.x, l.caption.y, 13, p.muted, 'contributions in the last year') +
    tiles +
    legend(l.legend, p) +
    '</g>' +
    heat.body;

  return svgDoc({ width: l.width, height: l.height, title: `${total} contributions in the last year`, css: heat.css, body });
}
