import { drawSlash } from './blade-trail.mjs';

// Convex tower fragments retain their original masonry texture under the cut.
// Gravity, angular motion and floor contacts are simulated; fragments do not
// collide with one another. All scene geometry is in a 600-unit-high world.
const HEIGHT = 600;
const GROUND = 498;
const EPS = 1e-7;
const tower = [[-57, GROUND], [-67, 215], [0, 103], [67, 215], [57, GROUND]];
const cross = (a, b, p) => (b[0]-a[0])*(p[1]-a[1]) - (b[1]-a[1])*(p[0]-a[0]);
const distance = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
function area(poly) {
  return Math.abs(poly.reduce((sum,p,i) => sum + cross([0,0],p,poly[(i+1)%poly.length]),0))/2;
}

// Both crossings must be inside the user's finite stroke. In particular, an
// infinitely extended ray from a short stroke beside the tower must do nothing.
export function splitConvex(poly, a, b) {
  const length = distance(a,b);
  if (length < EPS) return null;
  const side = p => cross(a,b,p)/length;
  const signs = poly.map(side);
  if (!signs.some(v=>v>EPS) || !signs.some(v=>v< -EPS)) return null;
  const hits = [], halves = [[],[]];
  function hit(p) {
    if (!hits.some(h=>distance(h,p)<1e-5)) hits.push(p);
  }
  for (let i=0;i<poly.length;i++) {
    const j=(i+1)%poly.length, p=poly[i], q=poly[j], s=signs[i], t=signs[j];
    if (s>=-EPS) halves[0].push(p);
    if (s<=EPS) halves[1].push(p);
    if (Math.abs(s)<=EPS) hit(p);
    if ((s>EPS && t< -EPS) || (s< -EPS && t>EPS)) {
      const k = s/(s-t);
      const m=[p[0]+(q[0]-p[0])*k, p[1]+(q[1]-p[1])*k];
      halves[0].push(m); halves[1].push(m); hit(m);
    }
  }
  const along=p=>((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/(length*length);
  if (hits.length!==2 || hits.some(h=>along(h)<-EPS || along(h)>1+EPS)) return null;
  return halves.every(part=>part.length>=3 && area(part)>2) ? halves : null;
}

function path(ctx,points) {
  ctx.beginPath();
  points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.closePath();
}
function fill(ctx,points,color) { path(ctx,points); ctx.fillStyle=color; ctx.fill(); }
function line(ctx,x1,y1,x2,y2,color,width=1) {
  ctx.strokeStyle=color; ctx.lineWidth=width; ctx.beginPath();
  ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
}
function arch(ctx,x,base,w,h,color) {
  ctx.fillStyle=color; ctx.beginPath(); ctx.moveTo(x-w/2,base);
  ctx.lineTo(x-w/2,base-h+w/2); ctx.arc(x,base-h+w/2,w/2,Math.PI,2*Math.PI);
  ctx.lineTo(x+w/2,base); ctx.closePath(); ctx.fill();
}
function glaze(ctx,x1,y1,x2,y2,colors) {
  const g=ctx.createLinearGradient(x1,y1,x2,y2);
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
  return g;
}

function masonry(ctx) {
  ctx.save(); path(ctx,tower); ctx.clip();
  ctx.fillStyle='#cfb596'; ctx.fillRect(-72,103,144,395);
  for (let row=0;row<15;row++) {
    const y=222+row*20;
    for(let col=-3;col<=3;col++) {
      const x=col*31 + (row%2)*15;
      const variation=(row*17+col*13+39)%7;
      ctx.fillStyle=['#d8c2a4','#c7ab93','#c6aa8f','#d3b99a','#d9c0a1','#ccb194','#d6bd9f'][variation];
      ctx.fillRect(x,y,30,19);
    }
  }
  fill(ctx,[[16,212],[70,210],[64,498],[18,498]],'#49505548');
  for(const y of [245,347,435,485]) {
    ctx.fillStyle='#8b7766'; ctx.fillRect(-70,y,140,4);
    ctx.fillStyle='#e4cbae'; ctx.fillRect(-70,y+4,140,3);
  }
  for(const [x,y,w,h] of [[-25,311,20,37],[17,311,17,37],[-6,396,13,26],[40,389,9,24],[-8,498,36,54]]) {
    arch(ctx,x,y,w+7,h+6,'#ecceb0'); arch(ctx,x,y,w+3,h+3,'#99806d');
    arch(ctx,x,y,w,h,'#3f494c'); arch(ctx,x+1,y-1,w*.64,h*.79,'#bc8f59');
    line(ctx,x,y-h*.68,x,y-1,'#5d5550',2);
    if(w>12) line(ctx,x-w*.37,y-h*.45,x+w*.37,y-h*.45,'#5d5550',2);
  }
  fill(ctx,[[-70,215],[0,102],[69,215]],'#46595c');
  fill(ctx,[[0,103],[70,215],[28,215]],'#33464e');
  fill(ctx,[[-67,215],[0,103],[-19,214]],'#62777a');
  for(let y=136;y<215;y+=9) line(ctx,-68,y,68,y,'#263f4543',1.7);
  ctx.fillStyle='#554e48'; ctx.fillRect(-68,214,136,8);
  ctx.fillStyle='#ad8b67'; ctx.fillRect(-68,222,136,9);
  for(let x=-62;x<65;x+=16) fill(ctx,[[x,231],[x+8,231],[x+5,239],[x+1,239]],'#766658');
  ctx.restore();
}

// Keep the masonry in tower space so each shard carries its share of the
// painting throughout secondary cuts, spins and landings.
function towerTexture(image) {
  const canvas=document.createElement('canvas');
  canvas.width=140*3;canvas.height=400*3;
  const ctx=canvas.getContext('2d');
  ctx.setTransform(3,0,0,3,210,-300);
  ctx.imageSmoothingQuality='high';
  if(image.naturalWidth){
    // The transparent side gutters are wider than the overhanging roof.
    ctx.drawImage(image,-91,103,182,GROUND-103);
  }else masonry(ctx);
  return canvas;
}

// Preserve the horizon through screen rotation, even on an ultrawide display.
export function drawValley(ctx,image,w,h) {
  const scale=Math.max(w/image.naturalWidth,h/image.naturalHeight);
  const width=image.naturalWidth*scale,height=image.naturalHeight*scale;
  ctx.drawImage(image,(w-width)*.5,(h-height)*.46,width,height);
}

export function sunlight(ctx,w,h,time) {
  ctx.save();
  for(let i=0;i<38;i++){
    const t=(time*(.035+.007*(i%5))+i*.371)%1;
    const x=w*((i*.618)%1)+h*.02*Math.cos(i+t*8);
    const y=h*(.94-.69*t);
    const r=h*(.0008+.0006*(i%3));
    ctx.globalAlpha=.75*Math.sin(t*Math.PI);
    ctx.fillStyle='#fff6ba';
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    if(i%6===0)line(ctx,x,y-r*3,x,y+r*3,'#ffedaf',r*.5);
  }
  ctx.restore();
}

function platform(ctx) {
  ctx.save();ctx.translate(0,GROUND);
  // A buttressed dais stands on the near ridge, at the actual collision plane.
  const base=glaze(ctx,-150,0,150,0,['#17313b','#305055','#26424a','#456970','#182c37']);
  fill(ctx,[[-151,10],[-141,27],[-131,28],[-121,110],[121,110],[131,28],[141,27],[151,10]],base);
  for(let i=-5;i<=5;i++){
    const x=i*24;
    const y=30-9*(x/120)**2;
    line(ctx,x,y,x*.95,110,'#122835',2.6);
    line(ctx,x+2,y,x*.95+2,110,'#5a787266',1.5);
    fill(ctx,[[x-9,y],[x+9,y],[x+6,y+10],[x,y+16],[x-6,y+10]],'#152e39');
    line(ctx,x-7,y+1,x,y+9,'#d1a769',1);
    line(ctx,x+7,y+1,x,y+9,'#d1a769',1);
  }
  for(const y of [25,62,94]){
    ctx.beginPath();ctx.ellipse(0,y,137,12,0,0,Math.PI);
    ctx.strokeStyle='#122a35';ctx.lineWidth=4;ctx.stroke();
    ctx.strokeStyle='#b38a52';ctx.lineWidth=1.2;ctx.stroke();
  }
  for(const [y,width,color] of [[11,152,'#162c35'],[8,153,'#254955'],[5,152,'#5b857d'],[2,143,'#e2ba72'],[0,143,'#183848']]){
    ctx.fillStyle=color;
    ctx.beginPath();ctx.ellipse(0,y,width,width*.155,0,0,Math.PI*2);ctx.fill();
  }
  ctx.fillStyle=glaze(ctx,-142,-5,142,9,['#70ada0','#b9c7a5','#507f7c','#205563']);
  ctx.beginPath();ctx.ellipse(0,-2,138,20,0,0,Math.PI*2);ctx.fill();
  for(const radius of [75,110,126]){
    ctx.strokeStyle='#ffe296';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.ellipse(0,-2,radius,radius*.145,0,0,Math.PI*2);ctx.stroke();
  }
  for(let i=0;i<24;i++){
    const angle=i*Math.PI/12;
    line(ctx,110*Math.cos(angle),-2+16*Math.sin(angle),126*Math.cos(angle),-2+18.3*Math.sin(angle),'#173849',1.3);
  }
  ctx.fillStyle='#132e3980';
  ctx.beginPath();ctx.ellipse(0,1,68,7,0,0,Math.PI*2);ctx.fill();
  ctx.restore();
}

function landscape(ctx,w) {
  const left=-w/2;
  const sky=ctx.createLinearGradient(0,0,0,HEIGHT);
  sky.addColorStop(0,'#abcad2'); sky.addColorStop(.50,'#f9d8b3'); sky.addColorStop(1,'#c7c5ad');
  ctx.fillStyle=sky; ctx.fillRect(left,0,w,HEIGHT);
  const sunX=Math.min(w*.31,280), sunY=115;
  const glow=ctx.createRadialGradient(sunX,sunY,10,sunX,sunY,96);
  glow.addColorStop(0,'#fff0bf'); glow.addColorStop(1,'#fff0c000');
  ctx.fillStyle=glow; ctx.fillRect(sunX-96,sunY-96,192,192);
  ctx.fillStyle='#fff0c9'; ctx.beginPath(); ctx.arc(sunX,sunY,30,0,2*Math.PI); ctx.fill();
  function ridge(base,amplitude,period,seed,color) {
    const ps=[[left,HEIGHT]];
    for(let x=left-16;x<w/2+20;x+=12) {
      const u=x/period+seed;
      ps.push([x,base+amplitude*(Math.sin(u)+.46*Math.sin(2.64*u+3)+.18*Math.sin(5*u))]);
    }
    ps.push([w/2+20,HEIGHT]); fill(ctx,ps,color);
  }
  ridge(252,42,120,2.3,'#b5babb');
  ridge(307,50,90,0.1,'#8faaa7');
  ridge(363,34,76,3.7,'#718f89');
  ridge(405,23,83,2.4,'#5e7e76');
  ctx.fillStyle='#a8b8a6'; ctx.fillRect(left,420,w,42);
  for(let i=0;i<24;i++) {
    const x=left+((i*139)%Math.ceil(w)),y=423+(i*7)%35;
    line(ctx,x,y,x+10+i%18,y,'#d2cfb286',1);
  }
  ridge(461,12,88,1,'#84947b');
  // Foreground rock shelf grounds the building at its actual collision height.
  fill(ctx,[[left,509],[-88,492],[84,492],[w*.30,504],[w/2,482],[w/2,600],[left,600]],'#536b5e');
  fill(ctx,[[left,538],[-78,505],[91,505],[w*.3,526],[w/2,503],[w/2,600],[left,600]],'#394f4a');
  fill(ctx,[[-76,490],[77,490],[91,498],[-88,498]],'#c7b59a');
  fill(ctx,[[-88,498],[91,498],[78,505],[-76,505]],'#8d8979');
  for(let i=0;i<10;i++){
    const x=(i%2?-1:1)*(110+((i*53)%Math.max(85,w*.45))), y=470+(i*13)%35;
    const h=16+(i*11)%35;
    fill(ctx,[[x,y-h],[x-h*.22,y-h*.46],[x-h*.12,y-h*.48],[x-h*.29,y],[x+h*.29,y],[x+h*.12,y-h*.48],[x+h*.22,y-h*.46]],'#526f60');
  }
}
function center(poly) {
  return poly.reduce((c,p)=>[c[0]+p[0]/poly.length,c[1]+p[1]/poly.length],[0,0]);
}
function fragment(poly) {
  const c=center(poly); return {poly,c,x:c[0],y:c[1],r:0,vx:0,vy:0,spin:0,anchor:true,sleep:false};
}
function rotate(x,y,a) {return [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];}
function worldPoint(body,p) {
  const [x,y]=rotate(p[0]-body.c[0],p[1]-body.c[1],body.r);
  return [body.x+x,body.y+y];
}
function localPoint(body,p) {
  const [x,y]=rotate(p[0]-body.x,p[1]-body.y,-body.r);
  return [x+body.c[0],y+body.c[1]];
}

export function createScene(canvas, {isPlaying = () => true} = {}) {
  const ctx=canvas.getContext('2d');
  const towerArt=new Image(), valley=new Image();
  let texture=towerTexture(towerArt);
  towerArt.onload=()=>{texture=towerTexture(towerArt);};
  towerArt.src=new URL('./assets/tower.webp',import.meta.url).href;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const chips=[];
  const backdrop=document.createElement('canvas'), bg=backdrop.getContext('2d');
  let width=0, height=0, w=1, scale=1, ratio=1;
  let pieces=[fragment(tower)], pointer=null, preview=null, flash=null, raf=0, last=0;
  function resize() {
    const box=canvas.getBoundingClientRect();
    if(!box.width||!box.height) return;
    width=box.width; height=box.height; ratio=Math.min(window.devicePixelRatio||1,2);
    canvas.width=backdrop.width=Math.round(width*ratio);
    canvas.height=backdrop.height=Math.round(height*ratio);
    scale=height/HEIGHT; w=width/scale;
    bg.setTransform(scale*ratio,0,0,scale*ratio,width*ratio/2,0);
    if(valley.naturalWidth){
      bg.save();bg.translate(-w/2,0);drawValley(bg,valley,w,HEIGHT);bg.restore();
    }else landscape(bg,w);
    platform(bg);
  }
  valley.onload=resize;
  valley.src=new URL('./assets/valley.webp',import.meta.url).href;
  const observer=new ResizeObserver(resize); observer.observe(canvas); resize();
  const world=p=>[(p.x-.5)*w,p.y*HEIGHT];
  function debris(x,y,amount) {
    if(reduced.matches)return;
    for(let i=0;i<amount && chips.length<90;i++){
      const velocity=(Math.random()-.5)*230;
      chips.push({x,y,vx:velocity,vy:-40-Math.random()*125,life:.35+Math.random()*.35,
        r:1+Math.random()*3,color:['#ffc756','#9bd4bf','#164f58','#ffefbd'][i%4]});
    }
  }
  function cut(a,b) {
    if(!a||!b) return 0;
    const start=world(a), end=world(b), next=[];
    let count=0;
    for(const old of pieces){
      const parts=pieces.length+count<50 ? splitConvex(old.poly,localPoint(old,start),localPoint(old,end)):null;
      if(!parts){next.push(old); continue;}
      count++;
      for(const p of parts[0]){
        if(parts[1].includes(p))debris(...worldPoint(old,p),9);
      }
      const pair=parts.map(poly=>{
        const body=fragment(poly), pos=worldPoint(old,body.c);
        body.x=pos[0];body.y=pos[1];body.r=old.r; return body;
      });
      // At most one side stays supported by the original foundation.
      let anchor=null, maxFoot=0;
      for(const body of pair) {
        const feet=body.poly.filter(p=>Math.abs(p[1]-GROUND)<1e-4).map(p=>p[0]);
        if(feet.length<2) continue;
        const foot=Math.max(...feet)-Math.min(...feet);
        if(foot>maxFoot) {maxFoot=foot;anchor=body;}
      }
      for(const body of pair) {
        body.anchor=old.anchor && body===anchor;
        if (!body.anchor) {
          const dir=Math.abs(body.x-old.x)>2 ? Math.sign(body.x-old.x) : Math.sign(end[0]-start[0])||1;
          body.vx=old.vx+dir*(old.anchor?148:38);
          body.vy=Math.min(old.vy,50)-82; body.spin=old.spin+dir*.8;
        }
        next.push(body);
      }
    }
    pieces=next; preview=null;
    flash={a,b,at:performance.now(),hit:count>0}; return count;
  }
  function frame(now) {
    const dt=Math.min((now-(last||now))/1000,.04); last=now;
    ctx.setTransform(1,0,0,1,0,0);
    if (width && height) ctx.drawImage(backdrop,0,0);
    ctx.setTransform(scale*ratio,0,0,scale*ratio,width*ratio/2,0);
    ctx.imageSmoothingQuality='medium';
    const playing=isPlaying();
    if(!reduced.matches){
      ctx.save();ctx.translate(-w/2,0);sunlight(ctx,w,HEIGHT,now*.001);ctx.restore();
    }
    for(const body of pieces) {
      if(playing&&!body.anchor&&!body.sleep) {
        body.vy+=570*dt;body.x+=body.vx*dt;body.y+=body.vy*dt;body.r+=body.spin*dt;
        const bottom=Math.max(...body.poly.map(p=>worldPoint(body,p)[1]));
        if(bottom>GROUND+4) {
          if(body.vy>125)debris(body.x,GROUND,7);
          body.y-=bottom-GROUND-4;body.vy=0;
          body.vx*=Math.exp(-6*dt);body.spin*=Math.exp(-5*dt);
          if(Math.abs(body.vx)<1 && Math.abs(body.spin)<.025) body.sleep=true;
        }
      }
      ctx.save();ctx.translate(body.x,body.y);ctx.rotate(body.r);ctx.translate(-body.c[0],-body.c[1]);
      path(ctx,body.poly);ctx.clip();ctx.drawImage(texture,-70,100,140,400);
      if(pieces.length>1){path(ctx,body.poly);ctx.strokeStyle='#f4d5a4';ctx.lineWidth=2.7;ctx.stroke();}
      ctx.restore();
    }
    ctx.save();
    for(let i=chips.length-1;i>=0;i--){
      const chip=chips[i];
      if(playing){
        chip.life-=dt;chip.x+=chip.vx*dt;chip.y+=chip.vy*dt;chip.vy+=620*dt;
        if(chip.life<=0||chip.y>GROUND+5){chips.splice(i,1);continue;}
      }
      ctx.globalAlpha=Math.min(1,chip.life*4);
      fill(ctx,[[chip.x,chip.y-chip.r],[chip.x+chip.r,chip.y+chip.r],[chip.x-chip.r,chip.y]],chip.color);
    }
    ctx.restore();
    const streak=preview||((flash && now-flash.at<340) ? flash:null);
    if(streak) {
      const a=world(streak.a), b=world(streak.b);
      drawSlash(ctx,a,b,streak.hit,preview?1:1-(now-flash.at)/340,HEIGHT);
    }
    if(pointer){
      const [x,y]=world(pointer);
      ctx.beginPath();ctx.arc(x,y,6,0,2*Math.PI);ctx.strokeStyle='#34443c';ctx.lineWidth=4;ctx.stroke();
      ctx.strokeStyle='#fff5cc';ctx.lineWidth=2;ctx.stroke();
    }
    raf=requestAnimationFrame(frame);
  }
  raf=requestAnimationFrame(frame);
  return {setPointer(p){pointer=p;},previewStroke(a,b){preview=a&&b?{a,b}:null;},cut,
    reset(){chips.length=0;pieces=[fragment(tower)];preview=flash=pointer=null;},
    destroy(){towerArt.onload=valley.onload=null;cancelAnimationFrame(raf);observer.disconnect();}};
}
