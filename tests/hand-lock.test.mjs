import assert from 'node:assert/strict';
import test from 'node:test';
import {createHandLock, createSwipeDetector} from '../hand-input.mjs';

function hand(x, side, {extended = true, score = 0.98} = {}) {
  const landmarks = Array.from({length: 21}, () => ({x, y: 0.55}));
  landmarks[6].y = 0.48;
  landmarks[8].y = extended ? 0.38 : 0.55;
  return {landmarks, label: [{categoryName: side, score}]};
}

function frame(hands) {
  return {landmarks: hands.map(h => h.landmarks), handedness: hands.map(h => h.label)};
}

test('the pointing hand keeps the cursor through array reordering, crossing and curling', () => {
  const select = createHandLock();
  const active = hand(0.32, 'Left'), curled = hand(0.68, 'Right', {extended:false});
  assert.equal(select(frame([curled]), 1, 0), null);
  assert.equal(select(frame([curled, active]), 1, 30).landmarks, active.landmarks);
  for (const [time, x, extended] of [[65,.40,true], [100,.47,true], [135,.54,false], [170,.61,true]]) {
    const left = hand(x,'Left',{extended}), right = hand(1-x,'Right');
    const selected = select(frame(time % 2 ? [right,left] : [left,right]), 1, time);
    assert.equal(selected.landmarks, left.landmarks);
    assert.equal(selected.extended, extended);
    assert.equal(selected.acquired, false);
  }
});

test('brief occlusion and a bad handedness frame never pass control to a nearby opposite hand', () => {
  const select = createHandLock();
  select(frame([hand(.48,'Left')]), 1, 0);
  const right = hand(.48,'Right');
  assert.equal(select(frame([right]), 1, 30), null);
  assert.equal(select(frame([hand(.48,'Right',{score:.62})]), 1, 55), null);
  assert.equal(select(frame([hand(.49,'Right'), right]), 1, 75), null);
  const left = hand(.51,'Left',{score:.62});
  assert.equal(select(frame([right,left]), 1, 150).landmarks, left.landmarks);
  assert.equal(select(frame([right]), 1, 750), null);
  const returned = hand(.53,'Left');
  assert.equal(select(frame([right,returned]), 1, 770).acquired, false);
});

test('only an extended finger can take over after loss; no slash bridges the handover', () => {
  const select = createHandLock();
  const strokes = [];
  const detector = createSwipeDetector((a,b) => strokes.push([a,b]), null, 'battle');
  // Same selection/reset sequence used by the video loop.
  function sample(time, ...hands) {
    const choice = select(frame(hands), 1, time);
    if (!choice || choice.acquired) detector.clear();
    if (choice?.extended) detector.push(choice.landmarks[8], time);
    return choice;
  }
  sample(0, hand(.30,'Left'));
  sample(33, hand(.36,'Left'));
  sample(66, hand(.42,'Left'));
  assert.equal(sample(100, hand(.49,'Right')), null);
  assert.equal(sample(700, hand(.50,'Right')), null);
  assert.equal(sample(740, hand(.50,'Right',{extended:false})), null);
  assert.equal(sample(780, hand(.50,'Right')).acquired, true);
  sample(830, hand(.50,'Right'));
  sample(900, hand(.50,'Right'));
  assert.equal(strokes.length, 0);
  sample(933, hand(.56,'Right'));
  sample(966, hand(.62,'Right'));
  detector.release(985);
  assert.equal(strokes.length, 1);
});

test('a crossing with ambiguous labels hides the cursor instead of guessing', () => {
  const select = createHandLock();
  select(frame([hand(.50,'Left',{score:.58})]), 1, 0);
  assert.equal(select(frame([hand(.52,'Right'),hand(.49,'Left',{score:.60})]), 1, 40), null);
  const owner = hand(.51,'Left');
  assert.equal(select(frame([owner]), 1, 80).landmarks, owner.landmarks);
  assert.equal(select(frame([hand(.50,'Left'),hand(.52,'Left')]), 1, 110), null);
});
