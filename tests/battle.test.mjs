import assert from 'node:assert/strict';
import test from 'node:test';
import {createBattle, STEPS, PLAYER_HP, BOSS_HP} from '../battle.mjs';

const point = (x, y) => ({x, y});
function strike(battle, x, y) {
  return battle.slash(point(x - 0.08, y), point(x + 0.08, y));
}
function clearVolley(battle) {
  const before = battle.state.blocked;
  for (let i = 0; i < 90 && battle.state.phase === 'ranged'; i++) {
    battle.tick(0.1);
    for (const shot of [...battle.state.projectiles]) {
      assert.equal(strike(battle, shot.x, shot.y).kind, 'block');
    }
  }
  assert.equal(battle.state.phase, 'tired');
  return battle.state.blocked - before;
}

test('each volley ends with a breath and one smooth automatic step before the next shot', () => {
  const game = createBattle(), {state} = game;
  game.tick(500);
  assert.equal(state.phase, 'ready');
  assert.equal(state.time, 0);
  assert.equal(game.start(), true);
  assert.equal(game.start(), false);
  assert.equal(strike(game, state.boss.x, state.boss.y).kind, 'miss');
  assert.equal(clearVolley(game), 2);
  const startRadius = state.boss.ry;
  game.tick(.15);
  assert.equal(state.phase, 'tired');
  assert.equal(state.approach, 0);
  assert.equal(state.boss.ry, startRadius);
  assert.equal(game.slash(point(.48,.65), point(.50,.31)).kind, 'miss');
  game.tick(.41);
  assert.equal(state.steps, 0);
  assert.ok(Math.abs(state.approach - .5) < .001);
  const middleRadius = state.boss.ry;
  assert.ok(middleRadius > startRadius);
  assert.equal(state.projectiles.length, 0);
  assert.equal(state.bossHp, BOSS_HP);
  game.tick(.35);
  assert.equal(state.steps, 1);
  assert.equal(state.approach, 1);
  assert.ok(state.boss.ry > middleRadius);
  assert.equal(state.phase, 'ranged');
  game.tick(.40);
  assert.equal(state.projectiles.length, 0);
  game.tick(.06);
  assert.equal(state.projectiles.length, 1);
  assert.equal(state.steps, 1);
});

test('the tenth automatic step unlocks melee on landing; taps and duplicate gestures cannot drain boss health', () => {
  const game = createBattle(), {state} = game;
  game.setAspect(1.78);
  game.start();
  for (let step = 0; step < STEPS; step++) {
    assert.equal(clearVolley(game), step < 6 ? 2 : 3);
    game.tick(.75);
    assert.equal(state.steps, step);
    assert.ok(state.approach > step && state.approach < step + 1);
    assert.equal(strike(game, state.boss.x, state.boss.y).kind, 'miss');
    assert.equal(state.bossHp, BOSS_HP);
    game.tick(.16);
    assert.equal(state.steps, step + 1);
    assert.equal(state.phase, step + 1 === STEPS ? 'melee' : 'ranged');
  }
  game.tick(100);
  assert.equal(state.projectiles.length, 0);
  assert.equal(state.playerHp, PLAYER_HP);
  const {x,y} = state.boss;
  assert.equal(game.slash(point(x,y),point(x+.001,y)).kind, 'miss');
  assert.equal(game.slash(point(0,y),point(.11,y)).kind, 'miss');
  for (let i = 0; i < BOSS_HP; i++) {
    assert.deepEqual(strike(game,x,y), {kind: 'damage',count:1});
    assert.equal(strike(game,x,y).kind, 'miss');
    game.tick(.22);
  }
  assert.equal(state.phase, 'won');
  const endTime = state.time;
  game.tick(60);
  assert.equal(state.time, endTime);
  assert.equal(state.bossHp, 0);
  assert.equal(state.approach, STEPS);
});

test('a missed shot costs exactly one life and never damages the boss; defeat and reset', () => {
  const game = createBattle(), {state} = game;
  game.start();
  game.tick(3.25);
  assert.equal(state.playerHp, PLAYER_HP-1);
  assert.equal(state.phase, 'ranged');
  assert.equal(state.projectiles.length,1);
  game.tick(.05);
  assert.equal(state.playerHp, PLAYER_HP-1);
  for (let i=0; i<8 && state.phase !== 'lost'; i++) {
    game.tick(20);
  }
  assert.equal(state.phase, 'lost');
  assert.equal(state.playerHp, 0);
  assert.equal(state.bossHp, BOSS_HP);
  assert.equal(state.projectiles.length, 0);
  assert.equal(strike(game,.5,.5).kind, 'miss');
  const lastApproach = state.approach;
  game.tick(30);
  assert.equal(state.approach, lastApproach);
  game.reset();
  assert.equal(state.phase, 'ready');
  assert.equal(state.steps, 0);
  assert.equal(state.playerHp, PLAYER_HP);
  assert.equal(state.time, 0);
  assert.equal(game.start(), true);
});

test('a stopped clock freezes the approach, and restarting mid-step clears its progress', () => {
  const game = createBattle(), {state} = game;
  game.start();
  clearVolley(game);
  game.tick(.5);
  const distance = state.approach;
  const radius = state.boss.ry;
  assert.ok(distance > 0 && distance < 1);
  game.tick(0);
  game.setAspect(1.8);
  assert.equal(state.approach, distance);
  assert.equal(state.boss.ry, radius);
  game.reset();
  game.tick(60);
  assert.equal(state.phase, 'ready');
  assert.equal(state.approach, 0);
  assert.equal(state.steps, 0);
  assert.equal(game.start(), true);
  game.tick(.46);
  assert.equal(state.phase, 'ranged');
  assert.equal(state.steps, 0);
  assert.equal(state.projectiles.length, 1);
});

test('projectile hit detection accounts for canvas aspect, finite segments and invalid input', () => {
  for (const aspect of [.62,2.1]) {
    const game = createBattle();
    game.setAspect(aspect); game.start(); game.tick(1.5);
    const shot = game.state.projectiles[0], {x,y,r} = shot;
    assert.equal(game.slash(null, point(x,y)).kind, 'miss');
    assert.equal(game.slash(point(NaN,y), point(x,y)).kind, 'miss');
    assert.equal(game.slash(point(0,y),point(.06/aspect,y)).kind, 'miss');
    // A vertical cut just inside the projected right edge should connect in either orientation.
    const right = x + r/aspect;
    assert.equal(game.slash(point(right,y-.06),point(right,y+.06)).kind, 'block');
    assert.equal(strike(game,x,y).kind,'miss');
    assert.equal(game.state.phase,'ranged'); // the next launch is still outstanding
  }
});

test('a recent projectile position can be intercepted, but its entire earlier flight leaves no target', () => {
  const game = createBattle();
  game.start();
  game.tick(1.05);
  const oldY = game.state.projectiles[0].y;
  game.tick(1.5);
  const earlier = {...game.state.projectiles[0]};
  game.tick(.11);
  // Graze the upper edge of its 110 ms-old position. The current circle
  // has already moved entirely below the swipe.
  const y = earlier.y - earlier.r;
  assert.ok(game.state.projectiles[0].y - game.state.projectiles[0].r - .012 > y);
  assert.equal(strike(game, earlier.x, oldY).kind, 'miss');
  assert.equal(strike(game, earlier.x, y).kind, 'block');
});

test('a short stroke clips the glow on narrow and wide screens, while taps and clear misses do nothing', () => {
  for (const aspect of [.72, 2.1]) {
    const game = createBattle();
    game.setAspect(aspect);
    game.start();
    game.tick(1.5);
    const {x,y,r} = game.state.projectiles[0];
    const cut = (offset, length) => game.slash(
      point(x - length / (2 * aspect), y + r + offset),
      point(x + length / (2 * aspect), y + r + offset));
    assert.equal(cut(.019, .003).kind, 'miss');
    assert.equal(cut(.05, .045).kind, 'miss');
    assert.equal(cut(.019, .045).kind, 'block');
  }
});

test('last-moment swipes can intercept a visible ember at the impact line before damage is applied', () => {
  for (const intercept of [true, false]) {
    const game = createBattle();
    game.start();
    game.tick(.45 + 2.6 + .08);
    const shot = game.state.projectiles[0];
    assert.equal(shot.progress, 1);
    assert.equal(game.state.playerHp, PLAYER_HP);
    if (intercept) assert.equal(strike(game, shot.x, shot.y).kind, 'block');
    game.tick(.05);
    assert.equal(game.state.playerHp, intercept ? PLAYER_HP : PLAYER_HP - 1);
    assert.equal(strike(game, shot.x, shot.y).kind, 'miss');
  }
});

test('a short slash grazing the outer melee reticle deals one hit, but empty space still misses', () => {
  for (const aspect of [.72, 2.1]) {
    const game = createBattle();
    game.setAspect(aspect);
    game.start();
    for (let step = 0; step < STEPS; step++) {
      clearVolley(game);
      game.tick(.91);
    }
    const {x,y,rx} = game.state.boss;
    const cut = margin => {
      const aimX = x + rx + margin / aspect;
      return game.slash(point(aimX, y - .023), point(aimX, y + .023));
    };
    assert.equal(cut(.045).kind, 'miss');
    assert.equal(cut(.017).kind, 'damage');
    assert.equal(cut(.017).kind, 'miss');
    assert.equal(game.state.bossHp, BOSS_HP - 1);
  }
});
