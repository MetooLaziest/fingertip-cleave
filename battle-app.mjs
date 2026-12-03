import {createBattle} from './battle.mjs';
import {createBattleView} from './battle-view.mjs';
import {bindInput} from './input-controls.mjs';

const find = id => document.getElementById(id);
const arena = find('arena');
const canvas = find('scene');
const panel = find('panel');
const startButton = find('start');
const pauseButton = find('pause');
const resetButton = find('reset');
const advanceButton = find('advance');
const instruction = find('instruction');
const status = find('status');
const battle = createBattle();
const {state} = battle;
let paused = false;
let previous = '';
const phases = {
  ready: ['准备', '可先开启摄像头，或直接拖动鼠标、手指试玩。'],
  ranged: ['防守', '划过飞弹边缘的光晕，就能把它击碎。'],
  tired: ['巨兽疲劳', '现在安全。向上划，或点「前进一步」。'],
  melee: ['近战', '已经贴近巨兽！连续划过它的身体，每一划扣一格生命。'],
  won: ['挑战成功', '巨兽已被击败。'],
  lost: ['挑战结束', '生命耗尽。再试一次，在飞弹撞到你之前将它划破。']
};

function playing() {
  return state.phase === 'ranged' || state.phase === 'tired' || state.phase === 'melee';
}

function sync() {
  const {phase, steps, playerHp, bossHp} = state;
  const signature = [phase, paused, steps, playerHp, bossHp].join('/');
  if (signature === previous) return;
  previous = signature;
  arena.dataset.phase = phase;
  arena.dataset.paused = String(paused);
  find('steps').textContent = steps;
  find('player-hp').textContent = playerHp;
  find('boss-hp').textContent = bossHp;
  find('phase-name').textContent = paused ? '暂停' : phases[phase][0];
  instruction.textContent = paused ? '准备好后继续。' : phases[phase][1];
  advanceButton.hidden = paused || phase !== 'tired';
  pauseButton.disabled = !playing();
  pauseButton.textContent = paused ? '继续' : '暂停';
  resetButton.disabled = phase === 'ready';
  panel.hidden = playing() && !paused;
  if (!panel.hidden) {
    const terminal = phase === 'won' || phase === 'lost';
    find('panel-title').textContent = paused ? '战斗已暂停' : terminal ? phases[phase][0] : '迎战守塔巨兽';
    find('panel-text').textContent = paused ? '巨兽会等你回来。' : terminal
      ? '前进 ' + steps + ' 步，拦截 ' + state.blocked + ' 枚飞弹。'
      : '先划破飞弹，前进十步后划击巨兽。';
    startButton.textContent = paused ? '继续战斗' : terminal ? '再挑战一次' : '开始挑战';
  }
}

const view = createBattleView(canvas, battle, {onFrame(dt) {
  if (!paused && playing()) { battle.tick(dt); sync(); }
}});

function setPaused(value) {
  if (!playing() || paused === value) return;
  paused = value;
  input.cancelStroke();
  sync();
}

const input = bindInput(canvas, view, {
  gestureMode: 'battle',
  onStatus: message => { status.textContent = message; },
  onCameraPreparing: () => setPaused(true),
  onCameraEnded: () => setPaused(true),
  onStroke(a, b) {
    if (paused || !playing()) return;
    const result = battle.slash(a, b);
    view.effect(result.kind, a, b);
    sync();
  }
});

function startRound() {
  input.cancelStroke();
  paused = false;
  battle.reset();
  view.effect('reset');
  battle.start();
  sync();
}

startButton.addEventListener('click', () => { if (paused) setPaused(false); else startRound(); });
resetButton.addEventListener('click', startRound);
pauseButton.addEventListener('click', () => setPaused(!paused));
advanceButton.addEventListener('click', () => {
  if (!paused && battle.advance()) { view.effect('advance'); sync(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
window.addEventListener('pagehide', () => setPaused(true));
sync();
