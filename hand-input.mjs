// The camera is mirrored once when mapping its index fingertip to the game surface.
// This recognizer also accepts synthetic normalized points, independent of MediaPipe.
const ASSETS = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21";
const MODEL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Distances are fractions of the full play surface; times are frame timestamps in ms.
// Keep the start speed higher than the continuation speed so aiming doesn't start a cut.
const PRACTICE_SWIPE = { startSpeed: 0.60, continueSpeed: 0.28, averageSpeed: 0.42, minSpan: 0.13, straightness: 0.80 };
// Small corrections are common when aiming at a moving projectile.
const BATTLE_SWIPE = { startSpeed: 0.48, continueSpeed: 0.25, averageSpeed: 0.35, minSpan: 0.10, straightness: 0.73 };
const PAUSE_MS = 75;
const MAX_FRAME_GAP_MS = 150;

export function createSwipeDetector(onStroke, onPreview, gestureMode) {
  const rules = gestureMode === 'battle' ? BATTLE_SWIPE : PRACTICE_SWIPE;
  let previous = null;
  let swipe = null;
  let cooldownUntil = 0;

  function clearSwipe() {
    if (swipe) onPreview?.(null, null);
    swipe = null;
  }

  function clear() {
    previous = null;
    clearSwipe();
  }

  function finish(now) {
    if (!swipe) return;
    const { start, end, path, movedAt } = swipe;
    clearSwipe();
    const span = distance(start, end);
    const duration = movedAt - start.t;
    // Reject jitter, slow drifts and gestures which turn back on themselves.
    if (duration < 35 || duration > 650 || span < rules.minSpan ||
        span < path * rules.straightness || span * 1000 < duration * rules.averageSpeed) return;
    cooldownUntil = now + 180;
    onStroke({ x: start.x, y: start.y }, { x: end.x, y: end.y });
  }

  return {
    clear,
    release(now) {
      // Curling the finger deliberately can complete an existing stroke.
      if (previous && now - previous.t <= MAX_FRAME_GAP_MS) finish(now);
      clear();
    },
    push(point, now) {
      if (!point) { clear(); return; }
      const next = { ...point, t: now };
      const last = previous;
      previous = next;
      if (!last) return;
      const dt = now - last.t;
      const step = distance(last, next);
      if (dt <= 0 || dt > MAX_FRAME_GAP_MS || step > 0.15 + dt * 0.004) {
        clearSwipe(); // Never draw across a dropped frame or a new hand.
        return;
      }
      if (now < cooldownUntil) return;
      const speed = step * 1000 / dt;
      if (!swipe && speed >= rules.startSpeed) swipe = { start: last, end: last, path: 0, movedAt: last.t };
      if (!swipe) return;
      if (speed > rules.continueSpeed) {
        swipe.end = next;
        swipe.path += step;
        swipe.movedAt = now;
        onPreview?.({ x: swipe.start.x, y: swipe.start.y }, { x: next.x, y: next.y });
      }
      if (now - swipe.movedAt >= PAUSE_MS || now - swipe.start.t >= 650) finish(now);
    }
  };
}

function indexIsExtended(hand, aspect) {
  // Check the angle of the index finger instead of assuming it points upward.
  const root = hand[5], mid = hand[6], tip = hand[8];
  const ax = (mid.x - root.x) * aspect, ay = mid.y - root.y;
  const bx = (tip.x - mid.x) * aspect, by = tip.y - mid.y;
  const scale = Math.hypot(ax, ay) * Math.hypot(bx, by);
  return scale > 0.00005 && (ax * bx + ay * by) > 0.30 * scale;
}

export async function startHandInput(video, {
  onPoint, onStroke, onStatus, onPreview, onTracking, onEnded, signal, gestureMode, assetRoot = ASSETS, modelUrl = MODEL
}) {
  if (!navigator.mediaDevices?.getUserMedia)
    throw new Error("浏览器无法使用摄像头。请通过 localhost 或 HTTPS 打开。");
  let model, stream, frame;
  let stopped = false;
  let tracking;
  const detector = createSwipeDetector(onStroke, onPreview, gestureMode);

  function updateTracking(active) {
    if (tracking === active) return;
    tracking = active;
    onTracking?.(active);
  }

  function close() {
    if (stopped) return;
    stopped = true;
    signal?.removeEventListener("abort", close);
    cancelAnimationFrame(frame);
    stream?.getTracks().forEach(track => track.stop());
    if (stream && video.srcObject === stream) video.srcObject = null;
    model?.close();
    detector.clear();
    if (tracking === true) updateTracking(false);
    onPoint(null);
  }

  // Manual stop/abort is intentional. Only a failed live stream requires UI recovery.
  function endWithError(message) {
    if (stopped) return;
    close();
    (onEnded ?? onStatus)(message);
  }

  function checkActive() {
    if (stopped || signal?.aborted) throw new DOMException("操作已取消", "AbortError");
  }

  // JS/WASM + the model can be loaded from same-origin mirrors using assetRoot/modelUrl.
  // Each frame stays in this page; only model assets are downloaded.
  try {
    checkActive();
    signal?.addEventListener("abort", close, { once: true });
    onStatus("正在加载手部模型…");
    const { FilesetResolver, HandLandmarker } = await import(assetRoot + "/vision_bundle.mjs");
    const files = await FilesetResolver.forVisionTasks(assetRoot + "/wasm");
    checkActive();
    const created = await HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: modelUrl },
      runningMode: "VIDEO",
      numHands: 1
    });
    if (stopped) { created.close(); checkActive(); }
    model = created;
    checkActive();
    onStatus("请允许使用前置摄像头");
    const acquired = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false
    });
    if (stopped) { acquired.getTracks().forEach(track => track.stop()); checkActive(); }
    stream = acquired;
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await video.play();
    checkActive();

    stream.getVideoTracks()[0].addEventListener("ended", () => {
      endWithError("摄像头已断开，可以重新开启。");
    }, { once: true });
    let lastVideoTime = -1;
    let lastRun = -Infinity;
    function tick(now) {
      if (stopped) return;
      try {
        // Infer only on fresh video frames, capped at 30 Hz to share time with rendering.
        if (video.readyState >= 2 && video.currentTime !== lastVideoTime && now - lastRun >= 30) {
          lastVideoTime = video.currentTime;
          lastRun = now;
          const hand = model.detectForVideo(video, now).landmarks[0];
          const extended = Boolean(hand && indexIsExtended(hand, video.videoWidth / video.videoHeight));
          updateTracking(extended);
          if (!hand) {
            detector.clear();
            onPoint(null);
          } else if (!extended) {
            detector.release(now);
            onPoint(null);
          } else {
            const tip = hand[8];
            const point = { x: Math.max(0, Math.min(1, 1 - tip.x)), y: Math.max(0, Math.min(1, tip.y)) };
            onPoint(point);
            detector.push(point, now);
          }
        }
        frame = requestAnimationFrame(tick);
      } catch {
        endWithError("摄像头追踪已中断，可以重新开启。");
      }
    }
    onStatus("伸出食指，划过目标后稍停");
    frame = requestAnimationFrame(tick);
    return close;
  } catch (error) {
    close();
    if (error.name === "NotAllowedError") throw new Error("摄像头权限被拒绝，可使用鼠标或触屏划动。");
    if (error.name === "NotFoundError") throw new Error("未找到摄像头，可使用鼠标或触屏划动。");
    throw error;
  }
}
