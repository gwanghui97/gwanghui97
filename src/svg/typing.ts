import type { ContributionStats, Theme } from '../types.ts';
import { FONT_MONO, esc, round, svgDoc } from './primitives.ts';
import { palettes } from './theme.ts';

// All times in milliseconds.
const TYPE_MS = 70;
const ERASE_MS = 35;
const HOLD_MS = 1400;
const GAP_MS = 300;

const HEIGHT = 30;
const CHAR_PITCH = 10.8; // 18px monospace is 0.6em wide
const BASELINE = 21;
const MAX_CELLS = 51;

/**
 * Cells a character takes. Monospace fonts have no Hangul, CJK or emoji, so those are drawn by a
 * fallback font about twice as wide; giving them one cell would stack them on their neighbours.
 */
const cellsOf = (ch: string): number => ((ch.codePointAt(0) ?? 0) >= 0x1100 ? 2 : 1);
const lineCells = (line: string): number => [...line].reduce((sum, ch) => sum + cellsOf(ch), 0);

/** `col` is the cell the character starts at. */
export interface TypingChar { line: number; col: number; ch: string; appear: number; vanish: number }
export interface TypingTimeline { cycle: number; window: number; chars: TypingChar[] }

/**
 * When each character is on screen. Lines are typed left to right, held, then erased right to left.
 * Spaces take their slot in time and position but are not listed.
 *
 * `window` is the longest time one line occupies and `cycle` is at least twice that, which is what
 * lets two plain opacity animations per character express "visible from appear to vanish" (see renderTyping).
 */
export function typingTimeline(lines: string[]): TypingTimeline {
  const chars: TypingChar[] = [];
  let start = 0;
  let window = 0;
  lines.forEach((text, line) => {
    const glyphs = [...text];
    const n = glyphs.length;
    const holdEnd = start + TYPE_MS * n + HOLD_MS;
    let col = 0;
    glyphs.forEach((ch, i) => {
      if (ch !== ' ') chars.push({ line, col, ch, appear: start + TYPE_MS * i, vanish: holdEnd + ERASE_MS * (n - 1 - i) });
      col += cellsOf(ch);
    });
    const end = holdEnd + ERASE_MS * n + GAP_MS;
    window = Math.max(window, end - start);
    start = end;
  });
  return { cycle: Math.max(start, 2 * window), window, chars };
}

/** True while `t` falls in the window of length `length` that opens at `opensAt` and repeats every `cycle`. */
function inWindow(t: number, opensAt: number, length: number, cycle: number): boolean {
  return (((t - opensAt) % cycle) + cycle) % cycle < length;
}

/** What the rendered SVG shows at `tMs`: the overlap of the character's two animation windows. */
export function visibleAt(tl: TypingTimeline, c: TypingChar, tMs: number): boolean {
  return inWindow(tMs, c.appear, tl.window, tl.cycle) && inWindow(tMs, c.vanish - tl.window, tl.window, tl.cycle);
}

export function resolveTypingLines(lines: string[], stats: ContributionStats): string[] {
  return lines.map((line) => line.replaceAll('{longestStreak}', String(stats.longest.length)));
}

/**
 * CSS cannot say "visible between two arbitrary times" with one animation per element without a
 * keyframe rule per character. Instead every character is two nested elements sharing one keyframe
 * rule ("visible for the first `window` ms of each cycle"): the outer one starts at `appear`, the
 * inner one ends at `vanish`. The character shows only while both are visible.
 */
export function renderTyping(lines: string[], o: { theme: Theme }): string {
  if (lines.some((line) => lineCells(line) > MAX_CELLS)) throw new Error('typing line too long');
  const tl = typingTimeline(lines);
  const p = palettes[o.theme];
  const title = lines.join(' / ');
  // Only as wide as the longest line: the README shows this image at a fixed height, and on a phone
  // any spare width would shrink the text along with it.
  const width = Math.ceil(Math.max(1, ...lines.map(lineCells)) * CHAR_PITCH + 2);
  if (tl.chars.length === 0) return svgDoc({ width, height: HEIGHT, title, body: '' });

  const css =
    `.o,.i{opacity:0;animation:v ${tl.cycle}ms step-end infinite}` +
    `@keyframes v{0%{opacity:1}${round((tl.window / tl.cycle) * 100, 4)}%{opacity:0}100%{opacity:0}}` +
    // Without motion: show the first line, still.
    '@media (prefers-reduced-motion:reduce){.o,.i{animation:none}.l0,.l0 .i{opacity:1}}';
  const glyphs = tl.chars
    .map(
      (c) =>
        `<g class="o${c.line === 0 ? ' l0' : ''}" style="animation-delay:${c.appear}ms">` +
        `<text class="i" x="${round(c.col * CHAR_PITCH, 1)}" y="${BASELINE}" style="animation-delay:${c.vanish - tl.window}ms">${esc(c.ch)}</text>` +
        '</g>',
    )
    .join('');
  const body = `<g font-family="${FONT_MONO}" font-size="18" font-weight="500" fill="${p.accent}">${glyphs}</g>`;
  return svgDoc({ width, height: HEIGHT, title, css, body });
}
