import type { Theme } from '../types.ts';
import { FONT_SANS, esc, svgDoc } from './primitives.ts';
import { palettes } from './theme.ts';

const WIDTH = 854;
const HEIGHT = 150;

// Each wave drifts through three shapes and back to the first over 20 seconds.
const WAVE_1 = [
  'M0 0L 0 70Q 213.5 110 427 80T 854 105L 854 0 Z',
  'M0 0L 0 95Q 213.5 110 427 90T 854 80L 854 0 Z',
  'M0 0L 0 115Q 213.5 85 427 115T 854 80L 854 0 Z',
];
const WAVE_2 = [
  'M0 0L 0 85Q 213.5 130 427 100T 854 110L 854 0 Z',
  'M0 0L 0 100Q 213.5 70 427 70T 854 90L 854 0 Z',
  'M0 0L 0 95Q 213.5 75 427 100T 854 115L 854 0 Z',
];

function wave(shapes: string[], begin?: string): string {
  const values = [...shapes, shapes[0]].join(';');
  return (
    `<path fill="url(#g)" opacity="0.4" d="${shapes[0]}">` +
    `<animate attributeName="d" dur="20s" repeatCount="indefinite" keyTimes="0;0.333;0.667;1"${begin ? ` begin="${begin}"` : ''} values="${values}"/>` +
    '</path>'
  );
}

export function renderBanner(name: string, o: { theme: Theme }): string {
  const p = palettes[o.theme];
  const css =
    '.n{animation:f 1.2s ease-in}' +
    '@keyframes f{from{opacity:0}to{opacity:1}}' +
    '@media (prefers-reduced-motion:reduce){.n{animation:none}}';
  const body =
    '<defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="0%">' +
    `<stop offset="0%" stop-color="${p.banner[0]}"/><stop offset="55%" stop-color="${p.banner[1]}"/><stop offset="100%" stop-color="${p.banner[2]}"/>` +
    '</linearGradient></defs>' +
    wave(WAVE_1) +
    wave(WAVE_2, '-10s') +
    `<text class="n" x="${WIDTH / 2}" y="57" text-anchor="middle" dominant-baseline="middle" font-family="${FONT_SANS}" font-size="42" font-weight="700" fill="${p.bannerText}">${esc(name)}</text>`;
  return svgDoc({ width: WIDTH, height: HEIGHT, title: name, css, body });
}
