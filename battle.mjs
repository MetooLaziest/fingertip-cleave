// Coordinates are normalized to the playfield. Projectile radii use canvas
// height, so the same circular hit test works in landscape and portrait.
export const STEPS = 10;
export const PLAYER_HP = 5;
export const BOSS_HP = 5;

const FLIGHT = 2.6;
// A finished camera stroke arrives after the fingertip pauses. Keep the ember
// visible at the impact line just long enough to accept a last-moment parry.
const IMPACT_GRACE = 0.12;
const SWIPE_LOOKBACK = 0.20;
const BODY_MARGIN = 0.025;
const FIRST_SHOT = 0.45;
const SHOT_INTERVAL = 1.38;
const FATIGUE_PAUSE = 0.22;
const STEP_DURATION = 0.68;
const LANES = [0.30, 0.72, 0.43, 0.65, 0.24, 0.58, 0.78, 0.37];

function distanceSquaredToSegment(ax, ay, bx, by, x, y) {
  const dx = bx - ax, dy = by - ay;
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length)) : 0;
  return (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2;
}

// Test the recent flight segment, including its end caps, against the swipe.
function hitsProjectile(a, b, shot, aspect, now) {
  const p = Math.max(0, Math.min(1, (now - shot.born - SWIPE_LOOKBACK) / FLIGHT));
  const travel = p * (0.67 + 0.33 * p);
  const cx = (shot.fromX + (shot.toX - shot.fromX) * travel) * aspect;
  const cy = shot.fromY + (0.91 - shot.fromY) * travel;
  const ax = a.x * aspect, ay = a.y, bx = b.x * aspect, by = b.y;
  const dx = shot.x * aspect, dy = shot.y;
  const ux = bx - ax, uy = by - ay, vx = dx - cx, vy = dy - cy;
  const cross = ux * vy - uy * vx;
  if (Math.abs(cross) > 1e-9) {
    const t = ((cx - ax) * vy - (cy - ay) * vx) / cross;
    const u = ((cx - ax) * uy - (cy - ay) * ux) / cross;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return true;
  }
  const near = Math.min(distanceSquaredToSegment(ax, ay, bx, by, cx, cy),
    distanceSquaredToSegment(ax, ay, bx, by, dx, dy),
    distanceSquaredToSegment(cx, cy, dx, dy, ax, ay),
    distanceSquaredToSegment(cx, cy, dx, dy, bx, by));
  // The soft light around the solid core is part of the target too.
  const radius = shot.r + Math.max(0.025, 0.5 * shot.r);
  return near <= radius ** 2;
}

function validPoint(p) {
  return p && Number.isFinite(p.x) && Number.isFinite(p.y);
}

export function createBattle() {
  const state = { boss: {}, projectiles: [] };
  let aspect = 1;
  let shotsLeft = 0, nextShot = 0, serial = 0;
  let lastDamage = -Infinity;
  let tiredAt = 0;

  function positionBoss() {
    const approach = state.approach / STEPS;
    const ry = 0.09 + 0.115 * approach;
    const rx = Math.min(0.29, ry * 1.02 / aspect);
    Object.assign(state.boss, {
      x: 0.5, y: 0.35 + 0.14 * approach,
      rx, ry, hitRx: rx + BODY_MARGIN / aspect, hitRy: ry + BODY_MARGIN,
    });
  }

  function setAspect(value) {
    if (!Number.isFinite(value) || value <= 0) return;
    aspect = value;
    positionBoss();
  }

  function reset() {
    Object.assign(state, {phase: 'ready', steps: 0, approach: 0, playerHp: PLAYER_HP, bossHp: BOSS_HP,
      projectiles: [], time: 0, blocked: 0});
    tiredAt = nextShot = serial = shotsLeft = 0;
    lastDamage = -Infinity;
    positionBoss();
  }

  function beginVolley() {
    state.phase = 'ranged';
    shotsLeft = state.steps < 6 ? 2 : 3;
    nextShot = state.time + FIRST_SHOT;
  }

  function start() {
    if (state.phase !== 'ready') return false;
    beginVolley();
    return true;
  }

  function updateApproach() {
    // Both the camera and the target use this distance. Pausing the battle
    // freezes them together, and no shot can spawn during the footstep.
    const progress = Math.max(0, Math.min(1, (state.time - tiredAt - FATIGUE_PAUSE) / STEP_DURATION));
    state.approach = state.steps + progress * progress * (3 - 2 * progress);
    positionBoss();
    if (progress < 1) return;
    state.steps++;
    if (state.steps === STEPS) state.phase = 'melee';
    else beginVolley();
  }

  function checkVolleyEnd() {
    if (!shotsLeft && !state.projectiles.length) {
      state.phase = 'tired';
      tiredAt = state.time;
    }
  }

  function emit() {
    const id = serial++;
    const fromX = state.boss.x + (id % 2 ? 1 : -1) * state.boss.rx * 0.65;
    const fromY = state.boss.y + state.boss.ry * 0.3;
    state.projectiles.push({id, x: fromX, y: fromY, r: 0.027, progress: 0,
      fromX, fromY, toX: LANES[id % LANES.length], born: nextShot});
    shotsLeft--;
    nextShot += SHOT_INTERVAL;
  }

  function tick(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0 || ['ready','won','lost'].includes(state.phase)) return;
    state.time += seconds;
    if (state.phase === 'tired') {
      updateApproach();
      return;
    }
    if (state.phase !== 'ranged') return;
    while (shotsLeft && nextShot <= state.time) emit();
    state.projectiles = state.projectiles.filter(shot => {
      const age = state.time - shot.born;
      if (age >= FLIGHT + IMPACT_GRACE) {
        state.playerHp = Math.max(0, state.playerHp - 1);
        return false;
      }
      // Slight acceleration makes the expanding ember read as incoming.
      const p = Math.min(1, age / FLIGHT);
      const travel = p * (0.67 + 0.33 * p);
      shot.progress = p;
      shot.x = shot.fromX + (shot.toX - shot.fromX) * travel;
      shot.y = shot.fromY + (0.91 - shot.fromY) * travel;
      shot.r = 0.027 + 0.042 * p;
      return true;
    });
    if (state.playerHp === 0) {
      state.projectiles = [];
      state.phase = 'lost';
    } else checkVolleyEnd();
  }

  function slash(a, b) {
    const miss = {kind: 'miss', count: 0};
    if (!validPoint(a) || !validPoint(b)) return miss;
    const dx = (b.x - a.x) * aspect, dy = b.y - a.y;
    if (Math.hypot(dx, dy) < 0.04) return miss;
    if (state.phase === 'ranged') {
      const before = state.projectiles.length;
      state.projectiles = state.projectiles.filter(shot => !hitsProjectile(a, b, shot, aspect, state.time));
      const count = before - state.projectiles.length;
      if (!count) return miss;
      state.blocked += count;
      checkVolleyEnd();
      return {kind: 'block', count};
    }
    if (state.phase === 'melee' && state.time - lastDamage >= 0.20) {
      const {x, y, hitRx, hitRy} = state.boss;
      // Scale the ellipse to a unit circle for finite-segment intersection.
      const distance = distanceSquaredToSegment((a.x - x) / hitRx, (a.y - y) / hitRy,
        (b.x - x) / hitRx, (b.y - y) / hitRy, 0, 0);
      if (distance > 1) return miss;
      lastDamage = state.time;
      state.bossHp--;
      if (state.bossHp === 0) state.phase = 'won';
      return {kind: 'damage', count: 1};
    }
    return miss;
  }

  reset();
  return {state, start, reset, tick, slash, setAspect};
}
