import test from 'node:test';
import assert from 'node:assert/strict';
import { renderTyping, resolveTypingLines, typingTimeline, visibleAt } from '../src/svg/typing.ts';
import type { ContributionStats } from '../src/types.ts';
import { assertSafeSvg } from './helpers.ts';

test('타임라인 (ms)', () => {
  const tl = typingTimeline(['ab', 'c']);
  assert.deepEqual(tl.chars, [
    { line: 0, col: 0, ch: 'a', appear: 0, vanish: 1575 },
    { line: 0, col: 1, ch: 'b', appear: 70, vanish: 1540 },
    { line: 1, col: 0, ch: 'c', appear: 1910, vanish: 3380 },
  ]);
  assert.equal(tl.window, 1910); assert.equal(tl.cycle, 3820);
});

test('두 겹 창의 교집합이 정확히 [appear, vanish)', () => {
  const tl = typingTimeline(['Full-stack Developer', 'Building products with AI agents', '520-day contribution streak']);
  for (const c of tl.chars) for (let t = 0; t < tl.cycle; t += 35)
    assert.equal(visibleAt(tl, c, t), t >= c.appear && t < c.vanish);
});

test('치환', () => assert.deepEqual(
  resolveTypingLines(['{longestStreak}-day contribution streak'], { longest: { length: 520 } } as ContributionStats),
  ['520-day contribution streak']));

test('그리기', () => {
  const s = renderTyping(['a b', 'R&D'], { theme: 'dark' });
  assert.match(s, /viewBox="0 0 35 30"/);                 // 가장 긴 줄(3글자 × 10.8)에 맞춘 폭
  assert.match(renderTyping(['Building products with AI agents'], { theme: 'dark' }), /viewBox="0 0 348 30"/);
  assert.equal(s.match(/<text /g)?.length, 5);            // 공백은 그리지 않는다
  assert.match(s, />&amp;</); assert.match(s, /prefers-reduced-motion/); assertSafeSvg(s);
  assert.throws(() => renderTyping(['x'.repeat(52)], { theme: 'dark' }), /too long/);
});

test('한글처럼 넓은 글자는 두 칸을 차지한다', () => {
  const tl = typingTimeline(['한글a']);
  assert.deepEqual(tl.chars.map(c => [c.ch, c.col, c.appear]), [['한', 0, 0], ['글', 2, 70], ['a', 4, 140]]);   // 자리는 칸, 시간은 글자 단위
  const s = renderTyping(['한글a'], { theme: 'dark' });
  assert.match(s, /viewBox="0 0 56 30"/);                 // 5칸 × 10.8 + 2
  assert.match(s, /x="21.6"[^>]*>글</); assert.match(s, /x="43.2"[^>]*>a</);
  assert.doesNotThrow(() => renderTyping(['가'.repeat(25)], { theme: 'dark' }));         // 50칸
  assert.throws(() => renderTyping(['가'.repeat(26)], { theme: 'dark' }), /too long/);   // 52칸
});
