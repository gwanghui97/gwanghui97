import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
