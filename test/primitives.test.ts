import test from 'node:test';
import assert from 'node:assert/strict';
import { esc, estimateWidth, fmt, svgDoc } from '../src/svg/primitives.ts';
import { assertSafeSvg } from './helpers.ts';

test('esc', () => assert.equal(esc(`a&b<c>"d'`), 'a&amp;b&lt;c&gt;&quot;d&#39;'));

test('fmt', () => { assert.equal(fmt(7280), '7,280'); assert.equal(fmt(0), '0'); });

test('estimateWidth: 한글이 영문보다 넓다', () => {
  assert.equal(estimateWidth('', 12), 0);
  assert.ok(estimateWidth('가나', 12) > estimateWidth('ab', 12));
  assert.ok(estimateWidth('7,280', 54) < 190);
});

test('svgDoc', () => {
  const s = svgDoc({ width: 10, height: 5, title: 'A&B', body: '<g/>' });
  assert.match(s, /viewBox="0 0 10 5"/); assert.match(s, /<title>A&amp;B<\/title>/); assertSafeSvg(s);
});

test('assertSafeSvg: 위험하거나 깨진 SVG를 잡는다', () => {
  const wrap = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  assertSafeSvg(wrap('<g><rect/></g>'));
  assert.throws(() => assertSafeSvg(wrap('<g><rect></g>')));                                // 짝이 안 맞음
  assert.throws(() => assertSafeSvg(wrap('<script>1</script>')));
  assert.throws(() => assertSafeSvg(wrap('<style>@import url(x)</style>')));
  assert.throws(() => assertSafeSvg(wrap('<image href="https://example.com/a.png"/>')));     // 외부 주소
  assert.throws(() => assertSafeSvg(wrap('<text>a < b</text>')));                            // 이스케이프 안 된 글자
});
