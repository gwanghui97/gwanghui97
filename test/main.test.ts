import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from '../src/main.ts';
import type { RunOptions } from '../src/main.ts';
import type { RepoActivity } from '../src/types.ts';
import { loadFixture, testConfig } from './helpers.ts';

const activity: RepoActivity[] = [{ commits: 3, languages: [{ name: 'TypeScript', color: '#3178c6', bytes: 10 }] }];
const NOW = Date.parse('2026-12-18T06:00:00.123Z');

interface Scratch { outDir: string; outputFile: string }

/** A scratch folder standing in for the workflow's `dist`, optionally holding yesterday's images. */
function scratch(t: { after: (fn: () => void) => void }, previous: string[] = []): Scratch {
  const root = mkdtempSync(join(tmpdir(), 'profile-run-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const outDir = join(root, 'dist');
  if (previous.length) mkdirSync(outDir);
  for (const name of previous) writeFileSync(join(outDir, name), 'yesterday');
  return { outDir, outputFile: join(root, 'github-output') };
}

/** Calls run() with working collectors unless overridden, recording what it prints and what it asks for. */
async function call(s: Scratch, over: { env?: RunOptions['env']; collect?: Partial<NonNullable<RunOptions['collect']>> } = {}) {
  const out: string[] = [], err: string[] = [], asked: unknown[][] = [];
  const code = await run({
    argv: ['--out', s.outDir],
    env: { GITHUB_TOKEN: 'tok', PROFILE_STATS_TOKEN: 'stats-tok', GITHUB_OUTPUT: s.outputFile, ...over.env },
    config: testConfig,
    now: NOW,
    collect: {
      contributions: async (...args) => { asked.push(['contributions', ...args]); return loadFixture(); },
      repoActivity: async (...args) => { asked.push(['repoActivity', ...args]); return { repos: activity, scanned: 1, unreadable: 0 }; },
      ...over.collect,
    },
    out: line => out.push(line),
    err: line => err.push(line),
  });
  return { code, out, err, asked };
}

const text = (dir: string, name: string) => readFileSync(join(dir, name), 'utf8');

test('전부 성공하면 12개를 쓰고 languages=ok를 남긴다', async t => {
  const s = scratch(t), r = await call(s);
  assert.equal(r.code, 0); assert.deepEqual(r.err, []);
  assert.equal(readdirSync(s.outDir).length, 12);
  assert.ok(text(s.outDir, 'hero-dark-wide.svg').startsWith('<svg '));
  assert.equal(readFileSync(s.outputFile, 'utf8'), 'languages=ok\n');
  assert.equal(r.out.at(-1), '12 files, languages=ok');
  // 기여는 기본 토큰으로, 저장소는 통계 토큰으로, 1년 전(밀리초 없이)부터 조회한다
  assert.deepEqual(r.asked, [['contributions', 'octocat', 'tok'], ['repoActivity', 'stats-tok', { sinceIso: '2025-12-18T06:00:00Z' }]]);
});

test('GITHUB_TOKEN이 없으면 아무것도 조회하거나 쓰지 않는다', async t => {
  const s = scratch(t), r = await call(s, { env: { GITHUB_TOKEN: undefined } });
  assert.equal(r.code, 1); assert.deepEqual(r.err, ['GITHUB_TOKEN is required']);
  assert.deepEqual(r.asked, []);
  assert.equal(existsSync(s.outDir), false); assert.equal(existsSync(s.outputFile), false);
});

test('기여 수집이 실패하면 파일을 하나도 건드리지 않는다', async t => {
  const s = scratch(t, ['hero-dark-wide.svg', 'languages-dark-wide.svg']);
  const r = await call(s, { collect: { contributions: async () => { throw new Error('GitHub API HTTP 502'); } } });
  assert.equal(r.code, 1); assert.deepEqual(r.err, ['GitHub API HTTP 502']);
  assert.deepEqual(readdirSync(s.outDir).sort(), ['hero-dark-wide.svg', 'languages-dark-wide.svg']);
  for (const name of readdirSync(s.outDir)) assert.equal(text(s.outDir, name), 'yesterday');
  assert.equal(existsSync(s.outputFile), false);
});

test('언어 수집만 실패하면 나머지를 새로 쓰고 지난 언어 그림은 남긴다', async t => {
  const s = scratch(t, ['hero-dark-wide.svg', 'languages-dark-wide.svg']);
  const r = await call(s, { collect: { repoActivity: async () => { throw new Error('acme/private-thing exploded'); } } });
  assert.equal(r.code, 0);                                    // 실패 표시는 워크플로가 languages 값을 보고 한다
  assert.equal(readdirSync(s.outDir).length, 9);              // 새 그림 8개 + 지난 언어 그림 1개
  assert.ok(text(s.outDir, 'hero-dark-wide.svg').startsWith('<svg '));
  assert.equal(text(s.outDir, 'languages-dark-wide.svg'), 'yesterday');
  assert.equal(readFileSync(s.outputFile, 'utf8'), 'languages=failed\n');
  assert.ok(![...r.out, ...r.err].join('\n').includes('private-thing'));
});

test('통계 토큰이 비어 있으면 저장소를 조회하지 않고 언어만 실패로 남긴다', async t => {
  const s = scratch(t), r = await call(s, { env: { PROFILE_STATS_TOKEN: '' } });   // 비밀값이 없을 때 워크플로가 넘기는 값
  assert.equal(r.code, 0); assert.deepEqual(r.asked.map(a => a[0]), ['contributions']);
  assert.equal(readdirSync(s.outDir).length, 8);
  assert.equal(readFileSync(s.outputFile, 'utf8'), 'languages=failed\n');
});
