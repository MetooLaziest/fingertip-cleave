import {createBattle, PLAYER_HP, BOSS_HP} from './battle.mjs';
import {createBattleView} from './battle-view.mjs';
import {createScene} from './scene.mjs';
import {bindInput} from './input-controls.mjs';
import {createBladeTrail} from './blade-trail.mjs';

const el = id => document.getElementById(id);
const arena = el('arena'), panel = el('panel'), actions = el('actions');
const cursor = el('cursor'), enableCamera = el('enable-camera');
const portrait = window.matchMedia('(orientation: portrait)');
const battle = createBattle();
const blade = createBladeTrail(el('blade'));
const fromPractice = new URLSearchParams(location.search).get('mode') === 'training';
let screen = 'boot', mode, view, cuts = 0;
let cameraReady = false, opening = false, recovery = null;
let firstVisit = true, chosenButton = null, missingSince = null;

const choices = {
  training: ['切塔训练', '练习横划与斜切'],
  battle: ['守塔巨兽', '拦截飞弹，逼近巨兽'],
  resume: ['继续游戏'], restart: ['重新开始'],
  menu: ['返回主菜单'], 'camera-off': ['关闭摄像头'],
};
const orders = {
  ranged: '在空中划过飞弹的光晕，拦下攻击',
  tired: '巨兽喘息，自动向前迈步',
  melee: '已进入近战，直接划过巨兽',
};

function inPlay() {
  return screen === 'playing' && !portrait.matches;
}

function showHealth(stat, value, max) {
  const gems = el(stat).querySelector('.gems');
  if (!gems.childElementCount) {
    for (let i = 0; i < max; i++) gems.append(document.createElement('i'));
  }
  Array.from(gems.children).forEach((gem, i) => gem.classList.toggle('spent', i >= value));
}

function updateBattle() {
  const {phase, steps, playerHp, bossHp} = battle.state;
  arena.dataset.phase = phase;
  el('steps').textContent = steps;
  el('player-hp').textContent = playerHp;
  el('boss-hp').textContent = bossHp;
  showHealth('hp-stat', playerHp, PLAYER_HP);
  showHealth('boss-stat', bossHp, BOSS_HP);
  if (orders[phase]) el('instruction').textContent = orders[phase];
  if (screen === 'playing' && (phase === 'won' || phase === 'lost')) openScreen('end');
}

function mountScene(nextMode) {
  if (nextMode === mode) return;
  view?.destroy();
  mode = nextMode;
  arena.dataset.mode = mode;
  el('scene').hidden = mode !== 'battle';
  el('training').hidden = mode !== 'training';
  if (mode === 'training') {
    view = createScene(el('training'), {isPlaying: inPlay});
  } else {
    view = createBattleView(el('scene'), battle, {onFrame(dt) {
      if (!inPlay()) return;
      const {phase, playerHp} = battle.state;
      battle.tick(dt);
      if (phase !== battle.state.phase || playerHp !== battle.state.playerHp) updateBattle();
    }});
  }
}

function showPanel(title, description, options) {
  el('panel-title').textContent = title;
  el('panel-text').textContent = description;
  actions.replaceChildren(...options.map(action => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.action = action;
    // Navigation is driven by the camera dwell callback. A native click never
    // starts a second action after the menu underneath the cursor changes.
    button.tabIndex = -1;
    const [title, caption] = choices[action];
    const name = document.createElement('span');
    name.className = 'action-title';
    name.textContent = title;
    button.append(name);
    if (caption) {
      const detail = document.createElement('span');
      detail.className = 'action-caption';
      detail.textContent = caption;
      button.append(detail);
    }
    return button;
  }));
}

function openScreen(next, message) {
  screen = next;
  arena.dataset.screen = next;
  controls.cancelStroke();
  blade.clear();
  missingSince = null;
  const playing = next === 'playing';
  const training = mode === 'training';
  enableCamera.hidden = next !== 'boot';
  panel.hidden = playing;
  el('hud').hidden = el('pause').hidden = el('instruction').hidden = !playing;
  el('hud-mode').textContent = training ? '切塔训练' : '守塔巨兽';
  for (const id of ['hp-stat', 'step-stat', 'boss-stat']) el(id).hidden = training;
  el('cut-stat').hidden = !training;
  if (next === 'boot') {
    showPanel('指尖断塔', '伸出食指，停留选择模式。\n凌空挥划，切开石塔或拦截飞弹。', []);
  } else if (next === 'menu') {
    showPanel('选择挑战', '移动食指，让光圈停在想玩的模式上。', ['training', 'battle', 'camera-off']);
  } else if (next === 'paused') {
    showPanel('已暂停', message || '指向「继续游戏」返回现场。', ['resume', 'restart', 'menu']);
  } else if (next === 'end') {
    showPanel(battle.state.phase === 'won' ? '巨兽已被击败' : '挑战结束',
      '前进 ' + battle.state.steps + ' 步 · 拦截 ' + battle.state.blocked + ' 枚飞弹', ['restart', 'menu']);
  } else if (training) {
    el('pieces').textContent = cuts;
    el('instruction').textContent = '在空中从塔身一侧划到另一侧，切开石块';
  } else {
    updateBattle();
  }
}

function startGame(nextMode) {
  mountScene(nextMode);
  if (mode === 'training') { cuts = 0; view.reset(); }
  else { battle.reset(); view.effect('reset'); battle.start(); }
  openScreen(portrait.matches || document.hidden ? 'paused' : 'playing');
}

function showMenu() {
  view?.destroy();
  view = mode = null;
  openScreen('menu');
}

function cameraClosed(message) {
  if (screen === 'playing' || screen === 'paused') recovery = 'paused';
  if (screen === 'end') recovery = 'end';
  cameraReady = false;
  el('camera').hidden = cursor.hidden = true;
  enableCamera.disabled = false;
  enableCamera.textContent = '开启摄像头';
  openScreen('boot');
  el('status').textContent = message;
}

function act(action) {
  if (!cameraReady || document.hidden || portrait.matches) return;
  if (screen === 'menu') {
    if (action === 'battle' || action === 'training') startGame(action);
    if (action === 'camera-off') { controls.stop(); cameraClosed('摄像头已关闭。'); }
  } else if (screen === 'playing' && action === 'pause') {
    openScreen('paused');
  } else if (screen === 'paused' || screen === 'end') {
    if (action === 'resume' && screen === 'paused') openScreen('playing');
    if (action === 'restart') startGame(mode);
    if (action === 'menu') showMenu();
  }
}

const controls = bindInput(arena, {
  onAction: act,
  onAim(action, progress) {
    const next = action ? arena.querySelector('[data-action="' + action + '"]') : null;
    if (chosenButton !== next) {
      chosenButton?.classList.remove('aimed');
      next?.classList.add('aimed');
      chosenButton = next;
    }
    cursor.style.setProperty('--progress', progress);
  },
  onPoint(point) {
    if (portrait.matches) {
      cursor.hidden = true;
      return false;
    }
    cursor.hidden = !point || !cameraReady;
    if (point) {
      missingSince = null;
      cursor.style.left = point.x * 100 + '%';
      cursor.style.top = point.y * 100 + '%';
    } else if (screen === 'playing') {
      missingSince ??= performance.now();
      if (performance.now() - missingSince >= 1800) openScreen('paused', '暂时没有看到食指。伸出食指，停在「继续游戏」上即可回来。');
    }
  },
  onPreview(a, b) {
    if (inPlay()) blade.trace(a, b);
  },
  onStroke(a, b) {
    if (!cameraReady || !inPlay()) return;
    if (mode === 'battle') {
      const result = battle.slash(a, b);
      view.effect(result.kind, a, b);
      updateBattle();
    } else if (view.cut(a, b) > 0) {
      el('pieces').textContent = ++cuts;
    }
  },
  onStatus: message => { el('status').textContent = message; },
  onCameraEnded: cameraClosed,
});

async function enterLandscape() {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.();
    if (document.fullscreenElement) await window.screen.orientation?.lock?.('landscape');
  } catch { /* Without native orientation lock, the portrait guide takes over. */ }
}

enableCamera.addEventListener('click', async () => {
  if (opening || cameraReady || portrait.matches) return;
  opening = enableCamera.disabled = true;
  enableCamera.textContent = '正在开启…';
  // Native fullscreen needs user activation. The stage also fits the viewport
  // on mobile browsers that do not expose fullscreen for an HTML element.
  void enterLandscape();
  const ready = await controls.start();
  opening = enableCamera.disabled = false;
  if (!ready) { enableCamera.textContent = '重新开启摄像头'; return; }
  cameraReady = true;
  el('camera').hidden = false;
  if (recovery) {
    const target = recovery;
    recovery = null;
    openScreen(target);
  } else if (firstVisit && fromPractice && !document.hidden) {
    startGame('training');
  } else {
    showMenu();
  }
  firstVisit = false;
});

portrait.addEventListener('change', () => {
  // Button bounds and any unfinished strokes belong to the previous viewport.
  controls.cancelStroke(true);
  blade.clear();
  if (portrait.matches && screen === 'playing') openScreen('paused');
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  if (screen === 'playing') openScreen('paused');
  else controls.cancelStroke();
});
window.addEventListener('blur', () => {
  if (screen === 'playing') openScreen('paused');
});
window.addEventListener('pagehide', () => {
  controls.stop();
  cameraClosed('摄像头已关闭。');
});
openScreen('boot');
