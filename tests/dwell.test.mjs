import assert from 'node:assert/strict';
import test from 'node:test';
import {createDwellControl} from '../input-controls.mjs';

const box = {left: 80, top: 70, right: 230, bottom: 150};
function button(action) {
  return {dataset: {action}, getBoundingClientRect: () => box};
}
const centre = {x: 150, y: 110};

test('a stable hold activates once despite jitter, loss and a different menu appearing underneath', () => {
  const actions = [], progress = [];
  const dwell = createDwellControl((key, amount) => progress.push([key, amount]), key => {
    actions.push(key);
    dwell.cancel(); // Opening a different screen cancels the previous stroke.
  });
  const battle = button('battle'), resume = button('resume');
  for (let t = 0; t <= 650; t += 50) {
    assert.equal(dwell.sample({x: centre.x + 4 * Math.cos(t), y: centre.y}, battle, t), false);
    if (t < 650) assert.equal(actions.length, 0);
  }
  assert.ok(progress.some(([key, v]) => key === 'battle' && v >= .5 && v < 1));
  assert.deepEqual(actions, ['battle']);
  dwell.sample(null, null, 690);
  for (let t = 750; t <= 1550; t += 50) assert.equal(dwell.sample(centre, resume, t), false);
  assert.deepEqual(actions, ['battle']);
  assert.equal(dwell.sample({x: 270,y: 110}, null, 1600), false);
  for (let t = 1650; t <= 2300; t += 50) dwell.sample(centre, resume, t);
  assert.deepEqual(actions, ['battle', 'resume']);
});

test('changing targets, moving across a large button, interruptions and frame stalls restart the hold', () => {
  const actions = [];
  const dwell = createDwellControl(() => {}, action => actions.push(action));
  const a = button('a'), b = button('b');
  for (let t = 0; t <= 550; t += 50) dwell.sample(centre, a, t);
  for (let t = 600; t <= 1100; t += 50) dwell.sample(centre, b, t);
  const edge = {x: 210, y: 110};
  for (let t = 1150; t <= 1650; t += 50) dwell.sample(edge, b, t);
  dwell.sample(null, null, 1670);
  for (let t = 1700; t <= 2150; t += 50) dwell.sample(edge, b, t);
  dwell.sample(edge, b, 2700);
  assert.deepEqual(actions, []);
  for (let t = 2750; t <= 3350; t += 50) dwell.sample(edge, b, t);
  assert.deepEqual(actions, ['b']);
});

test('aiming and travelling out of a menu never arm a gameplay stroke until the cursor settles', () => {
  const dwell = createDwellControl(() => {}, () => {});
  const pause = button('pause');
  assert.equal(dwell.sample(centre, pause, 0), false);
  assert.equal(dwell.sample({x: 240, y: 110}, null, 40), false);
  assert.equal(dwell.sample({x: 270, y: 110}, null, 90), false);
  assert.equal(dwell.sample({x: 305, y: 110}, null, 135), false);
  assert.equal(dwell.sample({x: 307, y: 110}, null, 215), false);
  assert.equal(dwell.sample({x: 308, y: 110}, null, 255), true);
  // Curling the finger between two ordinary cuts doesn't add another delay.
  dwell.sample(null, null, 300);
  assert.equal(dwell.sample(centre, null, 335), true);
  dwell.cancel();
  assert.equal(dwell.sample(centre, null, 350), false);
});
