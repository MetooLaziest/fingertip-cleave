import assert from 'node:assert/strict';
import test from 'node:test';
import { splitConvex } from '../scene.mjs';

// Use a simple outline so the intersections and expected areas are exact.
const block = [[0, 0], [10, 0], [10, 10], [0, 10]];
function area(polygon) {
  let twice = 0;
  for (const [i, [x, y]] of polygon.entries()) {
    const [nx, ny] = polygon[(i + 1) % polygon.length];
    twice += x * ny - y * nx;
  }
  return Math.abs(twice) / 2;
}

test('a stroke cuts along its two actual edge intersections in either direction', () => {
  const start = [-5, 0], end = [15, 10];
  for (const [a, b] of [[start, end], [end, start]]) {
    const parts = splitConvex(block, a, b);
    assert.deepEqual(parts.map(area), [50, 50]);
    for (const part of parts) {
      assert.ok(part.some(([x, y]) => x === 0 && Math.abs(y - 2.5) < 1e-8));
      assert.ok(part.some(([x, y]) => x === 10 && Math.abs(y - 7.5) < 1e-8));
    }
  }
});

test('a short stroke cannot cut a distant block or end inside it', () => {
  for (const [a, b] of [
    [[-8, 4], [-1, 4]], [[-1, 4], [6, 4]], [[4, 4], [11, 4]],
    [[2, 4], [8, 4]], [[4, 4], [4, 4]],
  ]) assert.equal(splitConvex(block, a, b), null);
});

test('touching an edge or grazing a vertex does not create fragments', () => {
  assert.equal(splitConvex(block, [-1, 0], [11, 0]), null);
  assert.equal(splitConvex(block, [-1, 1], [1, -1]), null);
});

test('a diagonal between opposite vertices produces two triangles', () => {
  const parts = splitConvex(block, [0, 0], [10, 10]);
  assert.deepEqual(parts.map(p => p.length), [3, 3]);
  assert.deepEqual(parts.map(area), [50, 50]);
});

test('each fragment retains its area and can be cut again', () => {
  const parts = splitConvex(block, [-1, 4], [11, 4]);
  const next = parts.flatMap(part => splitConvex(part, [6, -1], [6, 11]));
  assert.deepEqual(next.map(area).sort((a, b) => a - b), [16, 24, 24, 36]);
});
