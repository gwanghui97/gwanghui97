import test from 'node:test';
import assert from 'node:assert/strict';
import { collectContributions } from '../src/collect/contributions.ts';
import { collectRepoActivity } from '../src/collect/languages.ts';
import { graphql } from '../src/github/graphql.ts';
import type { FetchLike } from '../src/github/graphql.ts';
import { fakeFetch } from './helpers.ts';

const cal = (days: [string, number][]) => ({ contributionCalendar: {
  totalContributions: days.reduce((a, d) => a + d[1], 0),
  weeks: [{ contributionDays: days.map(([date, contributionCount]) => ({ date, contributionCount })) }] } });

/** Resolves with the error a promise rejects with. */
const failure = (p: Promise<unknown>): Promise<Error> =>
  p.then(() => { throw new Error('expected a rejection'); }, (e: Error) => e);

test('graphql: HTTP 오류와 errors', async () => {
  await assert.rejects(graphql('{x}', {}, 'tok', fakeFetch(() => ({ status: 502, body: {} }))), /GitHub API HTTP 502/);
  const err = await failure(graphql('{x}', {}, 'SECRET', fakeFetch(() => ({ body: { errors: [{ type: 'FORBIDDEN', message: 'repo acme/private-thing' }] } }))));
  assert.match(err.message, /GitHub API error: FORBIDDEN/);
  assert.doesNotMatch(err.message, /private-thing|SECRET/);
});

test('graphql: 형식이 이상한 오류 종류는 그대로 내보내지 않는다', async () => {
  const err = await failure(graphql('{x}', {}, 'tok', fakeFetch(() => ({ body: { errors: [{ type: 'acme/private-thing', message: 'x' }] } }))));
  assert.equal(err.message, 'GitHub API error: UNKNOWN');
});

test('collectContributions: 연도별 조회를 합치고 구간 밖을 버린다', async () => {
  const f = fakeFetch(({ query }) => query.includes('y2025')
    ? { body: { data: { user: { y2025: cal([['2025-12-30', 1], ['2025-12-31', 2]]), y2026: cal([['2026-01-01', 3], ['2026-01-02', 0], ['2026-01-03', 9]]) } } } }
    : { body: { data: { user: { createdAt: '2025-12-31T10:00:00Z', contributionsCollection: cal([['2026-01-01', 3], ['2026-01-02', 0]]) } } } });
  const d = await collectContributions('me', 'tok', f);
  assert.deepEqual(d.lastYear, { total: 3, days: [{ date: '2026-01-01', count: 3 }, { date: '2026-01-02', count: 0 }] });
  assert.deepEqual(d.allTime.map(x => x.date), ['2025-12-31', '2026-01-01', '2026-01-02']);   // 가입 전날과 미래 날짜 제외
  assert.equal(f.calls.length, 2);
});

test('collectContributions: 날짜가 비면 실패', async () => {
  const f = fakeFetch(({ query }) => query.includes('y2026')
    ? { body: { data: { user: { y2026: cal([['2026-01-01', 1], ['2026-01-03', 1]]) } } } }
    : { body: { data: { user: { createdAt: '2026-01-01T00:00:00Z', contributionsCollection: cal([['2026-01-03', 1]]) } } } });
  await assert.rejects(collectContributions('me', 'tok', f), /contribution data has gaps/);
});

const node = (pushedAt: string, commits: number | null) => ({ pushedAt,
  languages: { totalSize: 10, edges: [{ size: 10, node: { name: 'TypeScript', color: '#3178c6' } }] },
  defaultBranchRef: commits === null ? null : { target: { history: { totalCount: commits } } } });
const reposPage = (nodes: unknown[], next: string | null = null) =>
  ({ viewer: { repositories: { pageInfo: { hasNextPage: next !== null, endCursor: next }, nodes } } });
/** The error GitHub sends for an entry (or one field of it) that the token may not read. */
const refused = (...at: (string | number)[]) =>
  ({ type: 'FORBIDDEN', path: ['viewer', 'repositories', 'nodes', ...at], message: 'Resource not accessible by personal access token: acme/private-thing' });
const viewerId = { body: { data: { viewer: { id: 'U1' } } } };

test('collectRepoActivity: 쪽 넘김, 오래된 저장소에서 멈춤, 빈 저장소 건너뜀', async () => {
  const f = fakeFetch(({ query, variables }) => !query.includes('repositories') ? { body: { data: { viewer: { id: 'U1' } } } }
    : variables.cursor === null
      ? { body: { data: { viewer: { repositories: { pageInfo: { hasNextPage: true, endCursor: 'c1' }, nodes: [node('2026-12-01T00:00:00Z', 7), node('2026-11-01T00:00:00Z', null)] } } } } }
      : { body: { data: { viewer: { repositories: { pageInfo: { hasNextPage: true, endCursor: 'c2' }, nodes: [node('2026-10-01T00:00:00Z', 2), node('2024-01-01T00:00:00Z', 5)] } } } } });
  const r = await collectRepoActivity('tok', { sinceIso: '2025-12-18T00:00:00Z' }, f);
  assert.deepEqual(r.repos, [7, 2].map(commits => ({ commits, languages: [{ name: 'TypeScript', color: '#3178c6', bytes: 10 }] })));
  assert.equal(r.scanned, 4); assert.equal(r.unreadable, 0);
  assert.equal(f.calls.length, 3);                                           // viewer + 2쪽, 3쪽째는 요청하지 않는다
  assert.ok(f.calls.every(c => !/nameWithOwner|\bowner\b|\burl\b/.test(c.query)));   // 저장소 이름을 요청하지 않는다
  assert.deepEqual(f.calls[1].variables, { since: '2025-12-18T00:00:00Z', id: 'U1', cursor: null });
});

test('graphql: JSON이 아닌 응답의 내용은 오류 문구에 들어가지 않는다', async () => {
  const raw = (text: string) => async () => new Response(text, { status: 200 });
  for (const body of ['acme/private-thing is down', 'null', '"acme/private-thing"'])
    assert.equal((await failure(graphql('{x}', {}, 'tok', raw(body)))).message, 'GitHub API error: BAD_RESPONSE', body);
});

test('collectRepoActivity: 토큰이 읽지 못하는 저장소는 건너뛰고 수만 센다', async () => {
  const historyRefused = { ...node('2026-11-20T00:00:00Z', 0), defaultBranchRef: { target: null } };   // 커밋 기록만 거부된 저장소
  const f = fakeFetch(({ query, variables }) => !query.includes('repositories') ? viewerId
    : variables.cursor === null ? { body: { data: reposPage([node('2026-12-01T00:00:00Z', 7), historyRefused, null], 'c1'),
        errors: [refused(1, 'defaultBranchRef', 'target', 'history'), refused(2)] } }
    : variables.cursor === 'c1' ? { body: { data: reposPage([null], 'c2'), errors: [refused(0)] } }   // 통째로 못 읽는 쪽
    : { body: { data: reposPage([node('2026-10-01T00:00:00Z', 2)]) } });
  const r = await collectRepoActivity('tok', { sinceIso: '2025-12-18T00:00:00Z' }, f);
  assert.deepEqual(r.repos.map(x => x.commits), [7, 2]);   // 쪽 끝이 비어 있어도 다음 쪽으로 넘어간다
  assert.equal(r.scanned, 5); assert.equal(r.unreadable, 3);
});

test('collectRepoActivity: 그 밖의 오류는 일부 데이터가 왔더라도 실패로 본다', async () => {
  const answer = (errors: unknown[], data: unknown = reposPage([node('2026-12-01T00:00:00Z', 7), null])): FetchLike =>
    fakeFetch(({ query }) => !query.includes('repositories') ? viewerId : { body: { data, errors } });
  const message = async (f: FetchLike) => (await failure(collectRepoActivity('tok', { sinceIso: '2025-12-18T00:00:00Z' }, f))).message;
  assert.equal(await message(answer([{ type: 'RATE_LIMITED', path: ['viewer', 'repositories', 'nodes', 1], message: 'x' }])), 'GitHub API error: RATE_LIMITED');
  assert.equal(await message(answer([{ type: 'FORBIDDEN', path: ['viewer', 'repositories'], message: 'acme/private-thing' }])), 'GitHub API error: FORBIDDEN');   // 어느 저장소인지 알 수 없는 거부
  assert.equal(await message(answer([{ type: 'FORBIDDEN', message: 'acme/private-thing' }], null)), 'GitHub API error: FORBIDDEN');                            // 쓸 데이터가 없다
});
