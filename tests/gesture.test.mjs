import test from 'node:test';
import assert from 'node:assert/strict';
import { createSwipeDetector } from '../hand-input.mjs';

function recorder() {
  const strokes = [], previews = [];
  const detector = createSwipeDetector(
    (start, end) => strokes.push([start, end]),
    (start, end) => previews.push([start, end])
  );
  const push = (x, t, y = 0.5) => detector.push({ x, y }, t);
  return { detector, strokes, previews, push };
}

function swipeRight(record, t = 0) {
  for (let i = 0; i <= 5; i++) record.push(0.25 + i * 0.10, t + i * 33);
}

test('a desktop-sized swipe previews the endpoints and commits once after pausing', () => {
  const r = recorder();
  swipeRight(r);
  assert.deepEqual(r.previews.at(-1), [{ x: 0.25, y: 0.5 }, { x: 0.75, y: 0.5 }]);
  r.push(0.75, 220);
  assert.equal(r.strokes.length, 0);
  r.push(0.75, 260);
  r.push(0.75, 300);
  assert.deepEqual(r.strokes, [[{ x: 0.25, y: 0.5 }, { x: 0.75, y: 0.5 }]]);
  assert.deepEqual(r.previews.at(-1), [null, null]);
});

test('release completes a diagonal cut and removes the old preview', () => {
  const r = recorder();
  r.push(0.7, 0, 0.25);
  r.push(0.6, 32, 0.30);
  r.push(0.5, 64, 0.35);
  r.push(0.4, 96, 0.40);
  r.detector.release(125);
  assert.deepEqual(r.strokes, [[{ x: 0.7, y: 0.25 }, { x: 0.4, y: 0.4 }]]);
  assert.deepEqual(r.previews.at(-1), [null, null]);
});

test('jitter and slow aiming movements cannot cut the tower', () => {
  const r = recorder();
  for (let i = 0; i < 32; i++) r.push(0.2 + 0.001 * (i % 2), i * 32);
  for (let i = 0; i < 32; i++) r.push(0.2 + i * 0.008, 1024 + i * 32);
  r.detector.release(2048);
  assert.equal(r.strokes.length, 0);
  assert.equal(r.previews.length, 0);
});

test('reversing direction discards the stroke', () => {
  const r = recorder();
  swipeRight(r);
  r.push(0.65, 198);
  r.push(0.55, 231);
  r.push(0.45, 264);
  r.detector.release(290);
  assert.equal(r.strokes.length, 0);
  assert.deepEqual(r.previews.at(-1), [null, null]);
});

test('tracking loss, frame stalls and positional jumps do not join unrelated points', () => {
  for (const interrupt of [
    r => r.detector.clear(),
    r => r.detector.push(null, 190),
    r => r.push(0.76, 500),
    r => r.push(0.10, 198),
    r => r.detector.release(550)
  ]) {
    const r = recorder();
    swipeRight(r);
    interrupt(r);
    assert.equal(r.strokes.length, 0);
    assert.deepEqual(r.previews.at(-1), [null, null]);
    swipeRight(r, 900);
    r.detector.release(1100);
    assert.equal(r.strokes.length, 1);
  }
});

test('cooldown prevents a double cut while allowing a new intentional swipe', () => {
  const r = recorder();
  swipeRight(r);
  r.detector.release(180);
  r.push(0.3, 195);
  r.push(0.4, 228);
  r.push(0.5, 261);
  r.detector.release(294);
  assert.equal(r.strokes.length, 1);
  swipeRight(r, 650);
  r.detector.release(850);
  assert.equal(r.strokes.length, 2);
});
