import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { ProfileConfig } from '../profile.config.ts';
import type { FetchLike } from '../src/github/graphql.ts';
import type { ContributionData, Day } from '../src/types.ts';

const DAY_MS = 86_400_000;

/** The real contribution snapshot captured on 2026-12-18. */
export function loadFixture(): ContributionData {
  return JSON.parse(readFileSync(new URL('./fixtures/contributions.json', import.meta.url), 'utf8')) as ContributionData;
}

/**
 * Asserts that `svg` is well-formed (every tag closed, no stray angle brackets) and carries nothing
 * that GitHub would strip or that would phone out: no script, no @import, no URL besides the xmlns.
 */
export function assertSafeSvg(svg: string): void {
  assert.ok(svg.startsWith('<svg '), 'must start with <svg');
  assert.doesNotMatch(svg, /<script/i, 'no script');
  assert.doesNotMatch(svg, /@import/i, 'no @import');
  assert.doesNotMatch(svg.replace(/xmlns(:\w+)?="[^"]*"/g, ''), /https?:|\/\//i, 'no external address');

  const open: string[] = [];
  const tag = /<(\/?)([A-Za-z][\w:-]*)((?:"[^"]*"|[^<>"])*?)(\/?)>/g;
  let last = 0;
  for (const m of svg.matchAll(tag)) {
    assert.doesNotMatch(svg.slice(last, m.index), /[<>]/, `stray angle bracket before offset ${m.index}`);
    last = m.index + m[0].length;
    const [, closing, name, , selfClosing] = m;
    if (closing) assert.equal(open.pop(), name, `unexpected </${name}>`);
    else if (!selfClosing) open.push(name);
  }
  assert.doesNotMatch(svg.slice(last), /[<>]/, 'stray angle bracket at the end');
  assert.deepEqual(open, [], 'unclosed tags');
}

/** Consecutive days starting at `start` ('YYYY-MM-DD'), one per count. */
export function series(start: string, counts: number[]): Day[] {
  const first = Date.parse(`${start}T00:00:00Z`);
  return counts.map((count, i) => ({ date: new Date(first + i * DAY_MS).toISOString().slice(0, 10), count }));
}

/**
 * Stands in for `fetch` against the GraphQL endpoint: `handler` sees each request's query and
 * variables and returns the response to send. Every request is recorded in `calls`.
 */
export function fakeFetch(
  handler: (req: { query: string; variables: any }) => { status?: number; body: unknown },
): FetchLike & { calls: { query: string; variables: any }[] } {
  const calls: { query: string; variables: any }[] = [];
  const fetchImpl: FetchLike = async (_url, init) => {
    const req = JSON.parse(String(init?.body)) as { query: string; variables: any };
    calls.push(req);
    const { status = 200, body } = handler(req);
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  };
  return Object.assign(fetchImpl, { calls });
}

/**
 * A small, fixed profile for tests. Tests of behaviour use this instead of the real profile.config.ts,
 * so editing the real one (new badges, new typing lines) never breaks them.
 */
export const testConfig: ProfileConfig = {
  login: 'octocat',
  displayName: 'Octo Cat',
  typingLines: ['ab', '{longestStreak}-day streak'],
  levels: [1, 3, 16, 61],
  snake: { length: 5, cycleSeconds: 20, regrowSeconds: 3.5 },
  languages: { enabled: true, top: 5, ignore: [], windowDays: 365 },
  outputBranch: 'output',
  stack: [
    { title: 'One', badges: [{ label: 'Alpha', logo: 'alpha', color: 'ffffff' }, { label: 'AWS', logo: 'file:aws.svg', color: 'FF9900' }] },
    { title: 'Two & more', badges: [{ label: 'Beta', logo: 'beta' }] },
  ],
};
