import type { LanguageShare, Layout, Theme } from '../types.ts';
import { FONT_SANS, esc, estimateWidth, round, svgDoc } from './primitives.ts';
import { palettes } from './theme.ts';

const WIDTHS: Record<Layout, number> = { wide: 840, narrow: 420 };
const BAR_HEIGHT = 10;
const LEGEND_TOP = 24;
const ROW_HEIGHT = 22;
const DOT = 9;
const DOT_GAP = 6;
const ITEM_GAP = 22;
const FONT_SIZE = 13;

/** One stacked bar and, below it, a legend that wraps onto as many rows as it needs. */
export function renderLanguages(shares: LanguageShare[], o: { theme: Theme; layout: Layout }): string {
  if (shares.length === 0) throw new Error('no language data');
  const p = palettes[o.theme];
  const width = WIDTHS[o.layout];
  const colorOf = (s: LanguageShare) => s.color || p.other;
  const labelOf = (s: LanguageShare) => `${s.name} ${s.percent.toFixed(1)}%`;

  // Rounded shares may not add up to exactly 100, so widths are scaled to fill the bar.
  const sum = shares.reduce((total, s) => total + s.percent, 0);
  let barX = 0;
  const segments = shares
    .map((s) => {
      const w = (s.percent / sum) * width;
      const rect = `<rect class="seg" x="${round(barX, 2)}" y="0" width="${round(w, 2)}" height="${BAR_HEIGHT}" fill="${colorOf(s)}"/>`;
      barX += w;
      return rect;
    })
    .join('');

  let x = 0;
  let row = 0;
  const legend = shares
    .map((s) => {
      const label = labelOf(s);
      const itemWidth = DOT + DOT_GAP + estimateWidth(label, FONT_SIZE);
      if (x > 0 && x + itemWidth > width) {
        x = 0;
        row++;
      }
      const cy = LEGEND_TOP + row * ROW_HEIGHT + ROW_HEIGHT / 2;
      const item =
        `<circle cx="${round(x + DOT / 2, 2)}" cy="${cy}" r="${DOT / 2}" fill="${colorOf(s)}"/>` +
        `<text x="${round(x + DOT + DOT_GAP, 2)}" y="${cy + 4.5}">${esc(label)}</text>`;
      x += itemWidth + ITEM_GAP;
      return item;
    })
    .join('');

  const height = LEGEND_TOP + ROW_HEIGHT * (row + 1);
  const body =
    `<defs><clipPath id="bar"><rect width="${width}" height="${BAR_HEIGHT}" rx="${BAR_HEIGHT / 2}"/></clipPath></defs>` +
    `<g clip-path="url(#bar)">${segments}</g>` +
    `<g font-family="${FONT_SANS}" font-size="${FONT_SIZE}" fill="${p.text}">${legend}</g>`;
  return svgDoc({ width, height, title: `Languages: ${shares.map(labelOf).join(', ')}`, body });
}
