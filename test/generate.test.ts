import test from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../profile.config.ts';
import { generate } from '../src/generate.ts';
import type { GenerateDeps } from '../src/generate.ts';
import type { RepoActivity, RepoScan } from '../src/types.ts';
import { assertSafeSvg, loadFixture, testConfig } from './helpers.ts';

const activity: RepoActivity[] = [{ commits: 3, languages: [{ name: 'TypeScript', color: '#3178c6', bytes: 10 }] }];
const scan: RepoScan = { repos: activity, scanned: 1, unreadable: 0 };
const deps = (over: Partial<GenerateDeps> = {}): GenerateDeps & { logs: string[] } => {
  const logs: string[] = [];
  return { config: testConfig, contributions: async () => loadFixture(), repoActivity: async () => scan, log: m => logs.push(m), logs, ...over };
};

test('전부 성공하면 12개', async () => {
  const r = await generate(deps());
  assert.equal(r.languages, 'ok'); assert.equal(r.files.size, 12);
  for (const name of ['banner-light.svg', 'typing-dark.svg', 'hero-light-narrow.svg', 'languages-dark-wide.svg']) assert.ok(r.files.has(name), name);
  for (const svg of r.files.values()) assertSafeSvg(svg);
});

test('타이핑 줄의 {longestStreak}에 최장 연속이 들어간다', async () => {
  const tl = (await generate(deps())).files.get('typing-dark.svg')!;
  assert.match(tl, /<title>ab \/ 520-day streak<\/title>/);
  assert.equal(tl.match(/<text /g)?.length, 'ab'.length + '520-daystreak'.length);
});

test('실제 설정(profile.config.ts)으로도 전부 그려진다', async () => {
  const r = await generate(deps({ config }));
  assert.equal(r.files.size, config.languages.enabled ? 12 : 8);
  for (const svg of r.files.values()) assertSafeSvg(svg);
});

test('토큰이 없으면 언어만 실패', async () => {
  const d = deps({ repoActivity: null }), r = await generate(d);
  assert.equal(r.languages, 'failed'); assert.equal(r.files.size, 8); assert.ok(d.logs.includes('languages: failed (no token)'));
});

test('언어 수집 오류는 내용을 기록하지 않는다', async () => {
  const d = deps({ repoActivity: async () => { throw new Error('acme/private-thing exploded'); } }), r = await generate(d);
  assert.equal(r.languages, 'failed'); assert.equal(r.files.size, 8);
  assert.ok(d.logs.includes('languages: failed (api error)')); assert.ok(!d.logs.join('\n').includes('private-thing'));
});

test('언어 수집이 API 오류면 상태 코드까지만 남긴다', async () => {
  const d = deps({ repoActivity: async () => { throw new Error('GitHub API HTTP 401'); } });
  await generate(d);
  assert.ok(d.logs.includes('languages: failed (api error)')); assert.ok(d.logs.includes('languages: cause: GitHub API HTTP 401'));
});

test('데이터가 비면 실패', async () => {
  const d = deps({ repoActivity: async () => ({ repos: [], scanned: 0, unreadable: 0 }) });
  assert.equal((await generate(d)).languages, 'failed'); assert.ok(d.logs.includes('languages: failed (no data)'));
});

test('꺼 두면 부르지 않는다', async () => {
  let called = false;
  const r = await generate(deps({ config: { ...testConfig, languages: { ...testConfig.languages, enabled: false } }, repoActivity: async () => { called = true; return scan; } }));
  assert.equal(r.languages, 'disabled'); assert.equal(r.files.size, 8); assert.equal(called, false);
});

test('기여 수집이 실패하면 아무것도 만들지 않는다', async () => {
  await assert.rejects(generate(deps({ contributions: async () => { throw new Error('GitHub API HTTP 502'); } })), /HTTP 502/);
});

test('토큰이 읽지 못한 저장소가 있으면 수만 기록하고 나머지로 그린다', async () => {
  const d = deps({ repoActivity: async () => ({ repos: activity, scanned: 9, unreadable: 2 }) }), r = await generate(d);
  assert.equal(r.languages, 'ok'); assert.equal(r.files.size, 12);
  assert.ok(d.logs.includes('languages: 2 of 9 repositories could not be read with this token and were left out'));
});

test('절반 넘게 읽지 못했으면 일부가 읽혔더라도 실패로 남긴다', async () => {
  // 권한이 빠진 토큰은 공개 저장소만 읽는다. 그것만으로 그린 비율은 틀린 그림이므로 지난 그림을 두는 편이 낫다.
  for (const [repos, scanned, unreadable] of [[activity, 9, 5], [[], 9, 9]] as const) {
    const d = deps({ repoActivity: async () => ({ repos: [...repos], scanned, unreadable }) }), r = await generate(d);
    assert.equal(r.languages, 'failed'); assert.equal(r.files.size, 8);
    assert.deepEqual(d.logs, [`languages: ${unreadable} of 9 repositories could not be read with this token and were left out`,
      'languages: failed (token cannot read most repositories)']);
  }
});
