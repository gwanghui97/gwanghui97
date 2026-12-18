import test from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../profile.config.ts';
import { generate } from '../src/generate.ts';
import type { GenerateDeps } from '../src/generate.ts';
import type { RepoActivity } from '../src/types.ts';
import { assertSafeSvg, loadFixture } from './helpers.ts';

const activity: RepoActivity[] = [{ commits: 3, languages: [{ name: 'TypeScript', color: '#3178c6', bytes: 10 }] }];
const deps = (over: Partial<GenerateDeps> = {}): GenerateDeps & { logs: string[] } => {
  const logs: string[] = [];
  return { config, contributions: async () => loadFixture(), repoActivity: async () => activity, log: m => logs.push(m), logs, ...over };
};

test('전부 성공하면 12개', async () => {
  const r = await generate(deps());
  assert.equal(r.languages, 'ok'); assert.equal(r.files.size, 12);
  for (const name of ['banner-light.svg', 'typing-dark.svg', 'hero-light-narrow.svg', 'languages-dark-wide.svg']) assert.ok(r.files.has(name), name);
  for (const svg of r.files.values()) assertSafeSvg(svg);
});

test('타이핑 셋째 줄에 최장 연속이 들어간다', async () => {
  const tl = (await generate(deps())).files.get('typing-dark.svg')!;
  assert.equal(tl.match(/<text /g)?.length, 'Full-stackDeveloper'.length + 'BuildingproductswithAIagents'.length + '520-daycontributionstreak'.length);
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
  const d = deps({ repoActivity: async () => [] });
  assert.equal((await generate(d)).languages, 'failed'); assert.ok(d.logs.includes('languages: failed (no data)'));
});

test('꺼 두면 부르지 않는다', async () => {
  let called = false;
  const r = await generate(deps({ config: { ...config, languages: { ...config.languages, enabled: false } }, repoActivity: async () => { called = true; return activity; } }));
  assert.equal(r.languages, 'disabled'); assert.equal(r.files.size, 8); assert.equal(called, false);
});

test('기여 수집이 실패하면 아무것도 만들지 않는다', async () => {
  await assert.rejects(generate(deps({ contributions: async () => { throw new Error('GitHub API HTTP 502'); } })), /HTTP 502/);
});
