// The release follows the exact tested segment; taper both ends to separate it
// from the moving fingertip and the circular hit targets.
export function drawSlash(ctx, a, b, hit, alpha, height) {
  const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
  if(!length || alpha<=0)return;
  ctx.save();
  ctx.translate(...a);
  ctx.rotate(Math.atan2(dy,dx));
  ctx.globalAlpha=Math.min(1,alpha);
  const width=Math.max(1.5,height*.004)*(hit?2:1);
  const colors=hit?['#de572745','#ffbb45cb','#fffadc']:['#103f5855','#4cdad99a','#edffff'];
  for(let i=0;i<3;i++){
    const radius=width*[3.7,1.55,.58][i];
    ctx.fillStyle=colors[i];
    ctx.beginPath();ctx.moveTo(0,0);
    ctx.quadraticCurveTo(length*.64,-radius*1.7,length,0);
    ctx.quadraticCurveTo(length*.5,radius*1.4,0,0);ctx.fill();
  }
  ctx.restore();
}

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
    const size=Math.max(.65,Math.min(1.7,height/640));
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const strength = Math.min(1, 1 - (now - a.t) / lifetime);
      ctx.beginPath();
      ctx.moveTo(a.x * width, a.y * height);
      ctx.lineTo(b.x * width, b.y * height);
      ctx.lineWidth = size * (2 + 13 * strength);
      ctx.strokeStyle = 'rgba(4,77,93,' + (.32 * strength) + ')';
      ctx.stroke();
      ctx.lineWidth = size * (1 + 8 * strength);
      ctx.strokeStyle = 'rgba(69,231,222,' + (.8 * strength) + ')';
      ctx.stroke();
      ctx.lineWidth = size * (1 + 3 * strength);
      ctx.strokeStyle = 'rgba(250,255,238,' + strength + ')';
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
