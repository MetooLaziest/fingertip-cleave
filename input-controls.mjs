// Pointer, touch and camera all submit the same finite stroke in scene coordinates.
import {handAssets} from './config.mjs';

export function bindInput(canvas, scene, callbacks) {
  const camera = document.querySelector('#camera');
  const toggle = document.querySelector('#toggle');
  let cameraAbort = null;
  let stopCamera = null;
  let pointerId = null;
  let start = null;
  let fingerVisible = false;

  function position(event) {
    const rect = canvas.getBoundingClientRect();
    const clamp = value => Math.max(0, Math.min(1, value));
    return {x: clamp((event.clientX - rect.left) / rect.width),
            y: clamp((event.clientY - rect.top) / rect.height)};
  }

  function cancelStroke() {
    const previous = pointerId;
    pointerId = null;
    start = null;
    if (previous !== null && canvas.hasPointerCapture(previous)) canvas.releasePointerCapture(previous);
    scene.previewStroke(null, null);
    scene.setPointer(null);
  }

  canvas.addEventListener('pointerdown', event => {
    if (pointerId !== null || event.button !== 0) return;
    pointerId = event.pointerId;
    canvas.setPointerCapture(pointerId);
    start = position(event);
    scene.setPointer(start);
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== pointerId) return;
    const current = position(event);
    scene.setPointer(current);
    scene.previewStroke(start, current);
  });
  canvas.addEventListener('pointerup', event => {
    if (event.pointerId !== pointerId) return;
    const a = start;
    const b = position(event);
    cancelStroke();
    callbacks.onStroke(a, b);
  });
  canvas.addEventListener('lostpointercapture', event => {
    if (event.pointerId === pointerId) cancelStroke();
  });

  function releaseCamera(message = '可用鼠标或触屏直接划动。') {
    const pending = cameraAbort;
    cameraAbort = null;
    pending?.abort();
    stopCamera?.();
    stopCamera = null;
    fingerVisible = false;
    camera.hidden = true;
    cancelStroke();
    toggle.textContent = '开启摄像头';
    callbacks.onStatus(message);
  }

  toggle.addEventListener('click', async () => {
    if (cameraAbort) { releaseCamera(); return; }
    const attempt = new AbortController();
    cameraAbort = attempt;
    callbacks.onCameraPreparing?.();
    callbacks.onStatus('正在准备手势识别…');
    toggle.textContent = '取消启动';
    try {
      const {startHandInput} = await import('./hand-input.mjs');
      if (attempt !== cameraAbort) return;
      const cleanup = await startHandInput(camera, {
        ...handAssets,
        signal: attempt.signal,
        gestureMode: callbacks.gestureMode,
        onTracking: visible => {
          if (attempt !== cameraAbort) return;
          fingerVisible = visible;
          callbacks.onStatus(visible ? '圆圈已跟住这只手。划过目标，再稍停或收指。' : '伸出操控手的食指。想换手时，先将原来的手移出镜头片刻。');
        },
        onPreview: (a, b) => { if (pointerId === null) scene.previewStroke(a, b); },
        onEnded: msg => {
          if (attempt !== cameraAbort) return;
          callbacks.onCameraEnded?.();
          releaseCamera(msg + '，可以重新开启。');
        },
        onPoint: p => { if (pointerId === null) scene.setPointer(p); },
        onStroke: (a, b) => { if (pointerId === null) callbacks.onStroke(a, b); },
        onStatus: s => { if (attempt === cameraAbort) callbacks.onStatus(s); }
      });
      if (attempt !== cameraAbort) { cleanup(); return; }
      stopCamera = cleanup;
      camera.hidden = false;
      toggle.textContent = '关闭摄像头';
    } catch (error) {
      if (attempt !== cameraAbort) return;
      const detail = (error.message || '摄像头未启动').replace(/[。.!]+$/, '');
      const reason = /fetch|import|network|wasm/i.test(detail) ? '手部识别组件加载失败，请检查网络并重试' : detail;
      releaseCamera(reason + '。仍可用鼠标或触屏划动。');
    }
  });
  window.addEventListener('pagehide', () => releaseCamera());
  return {cancelStroke, get fingerVisible() { return fingerVisible; }};
}
