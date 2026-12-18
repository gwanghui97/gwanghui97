// Usage: npm run generate && npm run preview, then open preview/index.html
// Shows the README the way github.com lays it out, in both themes and at desktop and phone width,
// plus the panel as it looks on a day the streak has broken. Nothing here is published.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { config } from '../profile.config.ts';
import { readAssetLogo } from '../src/readme/badges.ts';
import { renderSections } from '../src/readme/render.ts';
import type { ImageName } from '../src/readme/render.ts';
import { computeStats } from '../src/stats/contributions.ts';
import { renderHero } from '../src/svg/hero.ts';
import type { ContributionData, Layout, Theme } from '../src/types.ts';

const root = new URL('../', import.meta.url);
if (!existsSync(new URL('dist/hero-dark-wide.svg', root))) {
  console.error('dist/ has no images yet. Run `npm run generate` first.');
  process.exit(1);
}

const hasNarrow: Record<ImageName, boolean> = { banner: false, typing: false, hero: true, languages: true };

/** The README body as github.com renders it: headings and the caption become elements, image blocks stay bare. */
function readmeHtml(theme: Theme, layout: Layout): string {
  const image = (name: ImageName) => {
    const file = `../dist/${name}-${theme}${hasNarrow[name] ? `-${layout}` : ''}.svg`;
    return name === 'typing' ? `<img src="${file}" height="30" alt="">` : `<img src="${file}" width="100%" alt="">`;
  };
  return renderSections(config, image, readAssetLogo)
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^(<sub>.*<\/sub>)$/gm, '<p>$1</p>');
}

/** The same panel on a day when the last three days have no contributions. */
function brokenStreakHero(): string {
  const data = JSON.parse(readFileSync(new URL('test/fixtures/contributions.json', root), 'utf8')) as ContributionData;
  const gone = new Set(data.allTime.slice(-3).map((d) => d.date));
  const zero = (days: ContributionData['allTime']) => days.map((d) => (gone.has(d.date) ? { ...d, count: 0 } : d));
  const days = zero(data.lastYear.days);
  const broken: ContributionData = {
    ...data,
    lastYear: { total: days.reduce((sum, d) => sum + d.count, 0), days },
    allTime: zero(data.allTime),
  };
  return renderHero(computeStats(broken), days, { theme: 'dark', layout: 'wide', levels: config.levels, snake: config.snake });
}

// Content widths: github.com shows a profile README about 846px wide on desktop and about 328px on a 360px phone.
const frames: { title: string; theme: Theme; layout: Layout }[] = [
  { title: '어두운 테마 · 데스크톱', theme: 'dark', layout: 'wide' },
  { title: '밝은 테마 · 데스크톱', theme: 'light', layout: 'wide' },
  { title: '어두운 테마 · 휴대폰 (360px)', theme: 'dark', layout: 'narrow' },
  { title: '밝은 테마 · 휴대폰 (360px)', theme: 'light', layout: 'narrow' },
];

const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<title>프로필 README 미리보기</title>
<style>
  body { margin: 0; padding: 32px; background: #21262d; color: #c9d1d9; font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif; }
  h2 { margin: 40px 0 12px; font-size: 14px; font-weight: 600; }
  h2:first-child { margin-top: 0; }
  .frame { box-sizing: border-box; border-radius: 8px; font-size: 16px; line-height: 1.5; overflow-wrap: break-word; }
  .wide { width: 894px; padding: 24px; }
  .narrow { width: 360px; padding: 16px; }
  .dark { background: #0d1117; color: #f0f6fc; }
  .light { background: #ffffff; color: #1f2328; }
  .frame img { max-width: 100%; box-sizing: content-box; border-style: none; }
  .frame h3 { margin: 24px 0 16px; font-size: 1.25em; font-weight: 600; line-height: 1.25; }
  .frame p { margin: 0 0 16px; }
  .frame sub { font-size: 75%; line-height: 0; position: relative; vertical-align: baseline; bottom: -0.25em; }
  .frame > :last-child { margin-bottom: 0; }
</style>
</head>
<body>
${frames.map((f) => `<h2>${f.title}</h2>\n<div class="frame ${f.layout} ${f.theme}">\n${readmeHtml(f.theme, f.layout)}</div>`).join('\n')}
<h2>연속이 끊긴 날 (예시 데이터)</h2>
<div class="frame wide dark"><img src="hero-broken.svg" width="100%" alt=""></div>
</body>
</html>
`;

mkdirSync(new URL('preview/', root), { recursive: true });
writeFileSync(new URL('preview/hero-broken.svg', root), brokenStreakHero());
writeFileSync(new URL('preview/index.html', root), html);
console.log('preview/index.html written');
