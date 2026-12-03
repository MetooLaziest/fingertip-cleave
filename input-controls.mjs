import {handAssets} from './config.mjs';
import {createSwipeDetector, startHandInput} from './hand-input.mjs';

const HOLD_MS = 650;
const FRAME_GAP_MS = 200;
const AIM_RADIUS = 24; // CSS pixels; normal fingertip jitter stays inside this circle.

// Leave the outer 7% of the camera image as reach margin. Apply this to the
// displayed cursor and cuts alike, but measure gesture speed in camera space.
const toScreen = point => {
  if (!point) return null;
  const stretch = value => Math.max(0, Math.min(1, (value - 0.07) / 0.86));
  return {x: stretch(point.x), y: stretch(point.y)};
};

// Sampled only on fresh camera frames. A stalled camera can never finish a hold.
// A fired button keeps its screen bounds even if its action replaces the menu.
export function createDwellControl(onAim, onAction) {
  let aiming = null, anchor = null, started = 0, lastFrame = -Infinity;
  let firedBounds = null, resting = false, restPoint = null, restSince = 0;

  function clearAim() {
    if (aiming !== null) onAim(null, 0);
    aiming = null;
  }

  function cancel(resetSession = false) {
    clearAim();
    lastFrame = -Infinity;
    if (resetSession) firedBounds = null;
    // The next slash must start in the playfield after this transition.
    resting = true;
    restPoint = null;
  }

  function sample(point, button, now) {
    if (!point) {
      clearAim();
      lastFrame = -Infinity;
      restPoint = null;
      return false;
    }
    if (now - lastFrame > FRAME_GAP_MS) { clearAim(); restPoint = null; }
    lastFrame = now;
    if (firedBounds) {
      const {left, right, top, bottom} = firedBounds;
      if (point.x >= left - 5 && point.x <= right + 5 && point.y >= top - 5 && point.y <= bottom + 5) return false;
      firedBounds = null;
    }
    if (button) {
      resting = true;
      restPoint = null;
      if (aiming !== button || Math.hypot(point.x - anchor.x, point.y - anchor.y) > AIM_RADIUS) {
        clearAim();
        aiming = button;
        anchor = point;
        started = now;
      }
      const progress = Math.min(1, (now - started) / HOLD_MS);
      const action = button.dataset.action;
      onAim(action, progress);
      if (progress === 1) {
        firedBounds = button.getBoundingClientRect();
        clearAim();
        onAction(action);
      }
      return false;
    }
    clearAim();
    if (resting) {
      // Travelling from a menu into the playfield must not become the first cut.
      if (!restPoint || Math.hypot(point.x - restPoint.x, point.y - restPoint.y) > 12) {
        restPoint = point;
        restSince = now;
      }
      if (now - restSince < 100) return false;
      resting = false;
    }
    return true;
  }
  return {sample, cancel};
}

export function bindInput(canvas, callbacks) {
  const video = document.querySelector('#camera');
  const dwell = createDwellControl(callbacks.onAim, callbacks.onAction);
  const detector = createSwipeDetector(
    (a, b) => callbacks.onStroke(toScreen(a), toScreen(b)),
    (a, b) => callbacks.onPreview(toScreen(a), toScreen(b)), 'battle');
  let session = null, focused = true;

  function cancelStroke(resetSession = false) {
    dwell.cancel(resetSession);
    detector.clear();
    callbacks.onPoint(null);
  }

  function stop() {
    const current = session;
    session = null;
    current?.abort.abort();
    cancelStroke(true);
  }

  async function open(current) {
    try {
      await startHandInput(video, {
        ...handAssets,
        signal: current.abort.signal,
        detector,
        onTracking(visible) {
          if (session === current) callbacks.onStatus(visible ? '' : '伸出操控手的食指，让圆圈跟上来。');
        },
        onPoint(cameraPoint) {
          if (session !== current) return false;
          const point = focused && !document.hidden ? toScreen(cameraPoint) : null;
          const now = performance.now();
          // While a rotation prompt covers the game, discard input exactly
          // like a lost fingertip. startHandInput also clears the swipe on false.
          if (callbacks.onPoint(point) === false || !point) return dwell.sample(null, null, now);
          const rect = canvas.getBoundingClientRect();
          const x = rect.left + point.x * Math.max(0, rect.width - 1);
          const y = rect.top + point.y * Math.max(0, rect.height - 1);
          const button = document.elementFromPoint(x, y)?.closest('[data-action]');
          const active = button && !button.matches(':disabled, [aria-disabled="true"]') && !button.closest('[hidden], [inert]');
          return dwell.sample({x, y}, active ? button : null, now);
        },
        onStatus(message) { if (session === current) callbacks.onStatus(message); },
        onEnded(message) {
          if (session !== current) return;
          stop();
          callbacks.onCameraEnded(message);
        }
      });
      return session === current;
    } catch (error) {
      if (session !== current) return false;
      stop();
      const detail = error.message || '摄像头未启动';
      callbacks.onStatus(/fetch|import|network|wasm/i.test(detail) ? '手势模型加载失败，请检查网络后重试。' : detail);
      return false;
    }
  }

  function start() {
    if (session) return session.ready;
    const current = {abort: new AbortController()};
    session = current;
    current.ready = open(current);
    return current.ready;
  }

  window.addEventListener('blur', () => { focused = false; cancelStroke(); });
  window.addEventListener('focus', () => { focused = true; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelStroke(); });
  window.addEventListener('pagehide', stop);
  return {start, stop, cancelStroke};
}
