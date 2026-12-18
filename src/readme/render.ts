import type { ProfileConfig } from '../../profile.config.ts';
import { badgeUrl } from './badges.ts';
import type { LogoReader } from './badges.ts';

export type ImageName = 'banner' | 'typing' | 'hero' | 'languages';

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The README body. `image` supplies the markup for each generated image, which lets the published
 * README (theme-aware <picture> elements) and the local preview (plain files) share one layout.
 */
export function renderSections(cfg: ProfileConfig, image: (name: ImageName) => string, readLogo: LogoReader): string {
  // Each image sits in its own paragraph: bare, github.com would lay them out as inline neighbours with no space between.
  const figure = (name: ImageName) => `<p>${image(name)}</p>`;
  const blocks = [figure('banner'), figure('typing'), figure('hero'), '### Tech Stack'];
  for (const group of cfg.stack) {
    const badges = group.badges.map((b) => `<img src="${badgeUrl(b, readLogo)}" alt="${escapeHtml(b.label)}">`).join(' ');
    blocks.push(`<p><b>${escapeHtml(group.title)}</b><br>\n${badges}</p>`);
  }
  if (cfg.languages.enabled) blocks.push('### Languages', '<sub>최근 1년 · 비공개 저장소 포함</sub>', figure('languages'));
  return `${blocks.join('\n\n')}\n`;
}

/**
 * A <picture> that follows the reader's GitHub theme. Images that have a narrow variant also switch
 * to it on small screens; those sources come first because the browser takes the first match.
 */
function picture(base: string, o: { name: string; narrow: boolean; img: string; alt: string }): string {
  const source = (media: string, file: string) => `  <source media="${media}" srcset="${base}/${file}">`;
  const wide = o.narrow ? '-wide' : '';
  const lines = ['<picture>'];
  if (o.narrow) {
    lines.push(
      source('(max-width: 600px) and (prefers-color-scheme: dark)', `${o.name}-dark-narrow.svg`),
      source('(max-width: 600px) and (prefers-color-scheme: light)', `${o.name}-light-narrow.svg`),
    );
  }
  lines.push(
    source('(prefers-color-scheme: dark)', `${o.name}-dark${wide}.svg`),
    source('(prefers-color-scheme: light)', `${o.name}-light${wide}.svg`),
    `  <img src="${base}/${o.name}-dark${wide}.svg" ${o.img} alt="${escapeHtml(o.alt)}">`,
    '</picture>',
  );
  return lines.join('\n');
}

/** The full README.md, with images served from `rawBase` (the raw address of the image branch). */
export function renderReadme(cfg: ProfileConfig, o: { rawBase: string; readLogo: LogoReader }): string {
  const images: Record<ImageName, string> = {
    banner: picture(o.rawBase, { name: 'banner', narrow: false, img: 'width="100%"', alt: cfg.displayName }),
    typing: picture(o.rawBase, { name: 'typing', narrow: false, img: 'height="30"', alt: cfg.typingLines[0] ?? cfg.displayName }),
    hero: picture(o.rawBase, { name: 'hero', narrow: true, img: 'width="100%"', alt: '최근 1년 기여 그래프와 연속 기여 기록' }),
    languages: picture(o.rawBase, { name: 'languages', narrow: true, img: 'width="100%"', alt: '최근 1년 언어 비율' }),
  };
  return (
    '<!-- Generated from profile.config.ts by `npm run readme`. Edit the config, not this file. -->\n\n' +
    renderSections(cfg, (name) => images[name], o.readLogo)
  );
}
