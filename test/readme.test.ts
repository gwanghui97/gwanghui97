import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { config } from '../profile.config.ts';
import { extractUrls } from '../scripts/check-links.ts';
import { badgeUrl } from '../src/readme/badges.ts';
import type { LogoReader } from '../src/readme/badges.ts';
import { renderReadme } from '../src/readme/render.ts';
import { testConfig } from './helpers.ts';

const svg = Buffer.from('<svg viewBox="0 0 1 1"><path d="M0 0"/></svg>'), png = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const read: LogoReader = f => (f.endsWith('.png') ? png : svg);
const real: LogoReader = f => readFileSync(new URL(`../assets/logos/${f}`, import.meta.url));

test('일반 뱃지', () => {
  assert.equal(badgeUrl({ label: 'Spring Data JPA', logo: 'spring', color: '6DB33F' }, read),
    'https://img.shields.io/badge/Spring_Data_JPA-161b22?style=for-the-badge&logo=spring&logoColor=6DB33F');
  assert.match(badgeUrl({ label: 'C-3 PO_x', logo: 'c', color: 'fff' }, read), /badge\/C--3_PO__x-161b22/);
});

test('파일 로고', () => {
  const b64 = (s: string | Buffer) => encodeURIComponent(Buffer.from(s).toString('base64'));
  assert.equal(badgeUrl({ label: 'AWS', logo: 'file:aws.svg', color: 'FF9900' }, read),
    `https://img.shields.io/badge/AWS-161b22?style=for-the-badge&logo=data:image/svg%2Bxml;base64,${b64('<svg fill="#FF9900" viewBox="0 0 1 1"><path d="M0 0"/></svg>')}`);
  assert.ok(badgeUrl({ label: 'Querydsl', logo: 'file:querydsl.png' }, read).endsWith(`logo=data:image/png;base64,${b64(png)}`));
});

test('GitHub 이미지 프록시가 받지 못할 만큼 긴 주소는 만들지 않는다', () => {
  // github.com은 뱃지를 camo로 중계하는데, 중계 주소는 원래 주소의 두 배 길이이고 약 8,190자를 넘으면 414로 깨진다.
  assert.throws(() => badgeUrl({ label: 'Big', logo: 'file:big.png' }, () => Buffer.alloc(3000)), /too long for GitHub/);
  for (const group of config.stack) for (const b of group.badges) assert.ok(badgeUrl(b, real).length <= 3900, b.label);
});

test('README 구성', () => {
  const md = renderReadme(testConfig, { rawBase: 'https://raw.example/o', readLogo: read });
  assert.equal(md.match(/https:\/\/img\.shields\.io\/badge\//g)?.length, 3);
  const order = ['<b>One</b>', 'badge/Alpha-', 'badge/AWS-', '<b>Two &amp; more</b>', 'badge/Beta-'].map(t => md.indexOf(t));   // 설정에 적힌 순서 그대로
  assert.ok(order.every((p, i) => p > 0 && (i === 0 || p > order[i - 1])), String(order));
  assert.equal(md.match(/<picture>/g)?.length, 4);
  assert.equal(md.match(/<p><picture>/g)?.length, 4);      // 문단으로 감싸야 그림 사이에 간격이 생긴다
  assert.ok(md.includes('media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="https://raw.example/o/hero-dark-narrow.svg"'));
  assert.ok(md.indexOf('banner-dark.svg') < md.indexOf('typing-dark.svg') && md.indexOf('typing-dark.svg') < md.indexOf('hero-dark-wide.svg')
    && md.indexOf('hero-dark-wide.svg') < md.indexOf('### Tech Stack') && md.indexOf('### Tech Stack') < md.indexOf('### Languages'));
  assert.ok([...md.matchAll(/<img [^>]*>/g)].every(m => / alt="[^"]+"/.test(m[0])));
});

test('언어를 끄면 그 구역이 없다', () => {
  const md = renderReadme({ ...testConfig, languages: { ...testConfig.languages, enabled: false } }, { rawBase: 'https://raw.example/o', readLogo: read });
  assert.equal(md.match(/<picture>/g)?.length, 3); assert.ok(!md.includes('Languages'));
});

test('extractUrls', () => assert.deepEqual(
  extractUrls('<source srcset="https://a/x.svg"><img src="https://a/y.svg"> <img src="https://a/x.svg">'), ['https://a/x.svg', 'https://a/y.svg']));

test('커밋된 README.md는 설정에서 만든 것과 같다', () => {
  const expected = renderReadme(config, { rawBase: `https://raw.githubusercontent.com/${config.login}/${config.login}/${config.outputBranch}`, readLogo: real });
  assert.equal(readFileSync(new URL('../README.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n'), expected);
});
