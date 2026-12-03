import { createScene } from './scene.mjs';
import { handAssets } from './config.mjs';

const canvas = document.querySelector('#scene');
const scene = createScene(canvas);
const camera = document.querySelector('#camera');
const toggle = document.querySelector('#toggle');
const status = document.querySelector('#status');
const count = document.querySelector('#pieces');
let stopCamera = null;
let cameraAttempt = 0;
let cameraAbort = null;
let start = null;
let pointerId = null;
let cuts = 0;
let fingerVisible = false;

function applyStroke(a, b) {
  const hit = scene.cut(a, b) > 0;
  if (hit) count.textContent = '已切开 ' + (++cuts) + ' 次';
  status.textContent = hit ? '切中了！换个角度，再划一次。' : '划线已识别。再试一次，让起点和终点跨过石塔的两边。';
}

function position(event) {
  const rect = canvas.getBoundingClientRect();
  const clamp = v => Math.max(0, Math.min(1, v));
  return {x: clamp((event.clientX - rect.left) / rect.width),
          y: clamp((event.clientY - rect.top) / rect.height)};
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
  applyStroke(start, position(event));
  pointerId = null;
  start = null;
  scene.setPointer(null);
});
canvas.addEventListener('lostpointercapture', event => {
  if (event.pointerId !== pointerId) return;
  scene.previewStroke(null, null);
  pointerId = null;
  start = null;
  scene.setPointer(null);
});
document.querySelector('#reset').addEventListener('click', () => {
  scene.reset();
  status.textContent = cameraAbort ? (fingerVisible ? '石塔已重建，指尖对准塔的一侧再挥划。' : '石塔已重建，请在镜头前伸出食指。') : '石塔已重建，可开启摄像头或直接拖动试切。';
  cuts = 0;
  count.textContent = '已切开 0 次';
});

function releaseCamera(message = '鼠标或触屏可直接试切。') {
  cameraAttempt++;
  cameraAbort?.abort();
  cameraAbort = null;
  stopCamera?.();
  stopCamera = null;
  camera.hidden = true;
  fingerVisible = false;
  scene.previewStroke(null, null);
  scene.setPointer(null);
  toggle.textContent = '开启摄像头';
  toggle.disabled = false;
  status.textContent = message;
}

toggle.addEventListener('click', async () => {
  if (cameraAbort) { releaseCamera(); return; }
  cameraAbort = new AbortController();
  toggle.textContent = '取消启动';
  const attempt = ++cameraAttempt;
  status.textContent = '正在准备手势识别…';
  try {
    const {startHandInput} = await import('./hand-input.mjs');
    if (attempt !== cameraAttempt) return;
    const cleanup = await startHandInput(camera, {
      ...handAssets,
      signal: cameraAbort.signal,
      onTracking: visible => {
        if (attempt !== cameraAttempt) return;
        fingerVisible = visible;
        status.textContent = visible ? '找到食指了。从塔的一侧快速划到另一侧，再停一下。' : '请让一只手进入镜头，伸直食指，找到画面上的光点。';
      },
      onPreview: (a, b) => { if (pointerId === null) scene.previewStroke(a, b); },
      onEnded: message => {
        if (attempt === cameraAttempt) releaseCamera(message + '，可以重新开启。');
      },
      onPoint: p => { if (pointerId === null) scene.setPointer(p); },
      onStroke: (a, b) => { if (pointerId === null) applyStroke(a, b); },
      onStatus: s => { if (attempt === cameraAttempt) status.textContent = s; }
    });
    if (attempt !== cameraAttempt) { cleanup(); return; }
    stopCamera = cleanup;
    camera.hidden = false;
    toggle.textContent = '关闭摄像头';
  } catch (error) {
    if (attempt === cameraAttempt) {
      const detail = (error.message || '摄像头未启动').replace(/[。.!]+$/, '');
      const reason = /fetch|import|network|wasm/i.test(detail) ? '手部识别组件加载失败，请检查网络并重试' : detail;
      releaseCamera(reason + '。仍可用鼠标或触屏试切。');
    }
  }
});
window.addEventListener('pagehide', () => releaseCamera());
