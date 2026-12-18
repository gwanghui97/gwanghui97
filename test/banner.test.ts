import test from 'node:test';
import assert from 'node:assert/strict';
import { renderBanner } from '../src/svg/banner.ts';
import { assertSafeSvg } from './helpers.ts';

test('배너', () => {
  const d = renderBanner('gwanghui&Lee', { theme: 'dark' }), l = renderBanner('x', { theme: 'light' });
  assert.match(d, /viewBox="0 0 854 150"/); assert.match(d, /gwanghui&amp;Lee/);
  assert.equal(d.match(/<animate /g)?.length, 2);
  assert.match(d, /#0d1117/); assert.match(l, /#ffffff/); assert.doesNotMatch(l, /#0d1117/);
  assertSafeSvg(d); assertSafeSvg(l);
});
