// Keep the last fraction of a second of the actual fingertip path. Only draw
// while a slash is visible so an idle camera menu costs no animation frames.
export function createBladeTrail(canvas) {
  const ctx = canvas.getContext('2d');
  const lifetime = 160;
  let points = [], frame = 0, origin = null;
  let width, height, ratio;

  function clear() {
    cancelAnimationFrame(frame);
    frame = 0;
    points = [];
    origin = null;
    ctx.clearRect(0, 0, width || 0, height || 0);
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    width = box.width; height = box.height;
    ratio = Math.min(1.5, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    clear();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  function draw(now) {
    ctx.clearRect(0, 0, width, height);
    points = points.filter(p => now - p.t < lifetime);
    if (points.length < 2) { frame = 0; return; }
    ctx.lineCap = 'round';
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const strength = Math.min(1, 1 - (now - a.t) / lifetime);
      ctx.beginPath();
      ctx.moveTo(a.x * width, a.y * height);
      ctx.lineTo(b.x * width, b.y * height);
      ctx.lineWidth = 2 + 8 * strength;
      ctx.strokeStyle = 'rgba(255,166,70,' + (.46 * strength) + ')';
      ctx.stroke();
      ctx.lineWidth = 1 + 3 * strength;
      ctx.strokeStyle = 'rgba(255,249,211,' + strength + ')';
      ctx.stroke();
    }
    frame = requestAnimationFrame(draw);
  }

  return {clear, trace(a, b) {
    if (!a || !b) { origin = null; return; }
    const t = performance.now();
    if (!origin || a.x !== origin.x || a.y !== origin.y || !points.length) {
      points = [{...a, t}];
      origin = a;
    }
    points.push({...b, t});
    if (!frame) frame = requestAnimationFrame(draw);
  }};
}
