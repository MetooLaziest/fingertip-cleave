// The battle owns collision geometry. Draw targets with those same centres and radii
// at every screen size; all other animation is cosmetic.
const TAU = Math.PI * 2;

function shape(ctx, points, color, outline, width = 1.5) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

function stroke(ctx, points, color, width) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function gateTower(ctx, x, y, height) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(height / 100, height / 100);
  shape(ctx, [[-13,0],[-10,-64],[10,-64],[14,0]], '#647777');
  shape(ctx, [[0,-64],[10,-64],[14,0],[0,0]], '#536b70');
  shape(ctx, [[-15,-66],[0,-99],[16,-66],[12,-62],[-12,-62]], '#445d64');
  ctx.fillStyle = '#324e55';
  ctx.fillRect(-2,-55,4,10);
  ctx.fillRect(-4,-16,8,16);
  ctx.restore();
}

// Cache the distant landscape. It scales more slowly than the moving road and pillars.
function paintDistance(ctx, w, h) {
  const sky = ctx.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#8faab0'); sky.addColorStop(.36,'#efce9e');
  sky.addColorStop(.60,'#f0d6ac'); sky.addColorStop(1,'#818f78');
  ctx.fillStyle = sky;
  ctx.fillRect(0,0,w,h);
  const sx = w * .70, sy = h * .23;
  const glow = ctx.createRadialGradient(sx,sy,2,sx,sy,h*.22);
  glow.addColorStop(0,'#fff2c9'); glow.addColorStop(.3,'#ffebc09c');
  glow.addColorStop(1,'#ffebc000');
  ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  ellipse(ctx,sx,sy,h*.052,h*.052,'#ffedca');
  const landscape = [
    [.36,.071,1.6,'#a6aba3'],[.39,.074,2.7,'#889c98'],[.46,.092,3.5,'#647e7d']
  ];
  for(const [line,height,seed,color] of landscape) {
    const ridge=[[0,h]];
    for(let x=0;x<w+w/50;x+=w/50) {
      const t=x/h*5+seed;
      ridge.push([x,h*(line+height*(.68*Math.sin(t)+.26*Math.sin(3*t+1)+.13*Math.sin(7*t)))]);
    }
    shape(ctx,[...ridge,[w,h]],color);
  }
  const cx=w*.5, base=h*.47;
  ctx.fillStyle='#748885';
  ctx.fillRect(cx-h*.22,base-h*.045,h*.44,h*.05);
  for(let i=0;i<13;i++)ctx.fillRect(cx-h*.22+i*h*.035,base-h*.056,h*.018,h*.016);
  gateTower(ctx,cx-h*.20,base,h*.115);gateTower(ctx,cx+h*.19,base,h*.14);
  gateTower(ctx,cx-h*.14,base,h*.088);
  const ground=ctx.createLinearGradient(0,h*.475,0,h);
  ground.addColorStop(0,'#a2a688');ground.addColorStop(.50,'#7d9076');ground.addColorStop(1,'#405e52');
  ctx.fillStyle=ground;
  ctx.beginPath();ctx.moveTo(0,h*.57);ctx.lineTo(w*.34,h*.49);ctx.lineTo(w*.5,h*.47);
  ctx.lineTo(w*.68,h*.49);ctx.lineTo(w,h*.57);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.fill();
  for(let side of [-1,1]) {
    for(let i=0;i<18;i++){
      const t=((i*37+17)%100)/100, depth=((i*47+3)%100)/100;
      const y=h*(.51+.24*depth), x=cx+side*(h*.17+t*w*.55+.09*h*depth);
      const s=h*(.018+.037*depth);
      shape(ctx,[[x,y-s*1.7],[x-s*.35,y-s*.6],[x-s*.15,y-s*.65],[x-s*.5,y],[x+s*.5,y],[x+s*.18,y-s*.7],[x+s*.34,y-s*.6]],'#526c60');
    }
  }
}

function drawPath(ctx,w,h,step){
  const horizon=h*.46, depth=h-horizon, mid=w*.5;
  const half = t => h*.023+Math.max(w*.41,h*.39)*t;
  const road = ctx.createLinearGradient(0,horizon,0,h);
  road.addColorStop(0,'#bdba97'); road.addColorStop(.65,'#a6a388');road.addColorStop(1,'#898b77');
  shape(ctx,[[mid-half(0),horizon],[mid+half(0),horizon],[mid+half(1),h],[mid-half(1),h]],road);
  for(let i=0;i<11;i++){
    const t=((i+step*.77)%11)/11;
    const p=t*t, y=horizon+depth*p, span=half(p);
    stroke(ctx,[[mid-span,y],[mid-span*.29,y+1.7*p],[mid+span,y]],'#65726765',.7+1.9*p);
    const key=(i%2?-.44:.35)*span;
    stroke(ctx,[[mid+key,y],[mid+key*(1+p*.22),y+depth*(.008+.12*t)]],'#6d786c60',.6+1.6*p);
  }
  for(let side of [-1,1]){
    for(let i=0;i<6;i++){
      const t=((i+step*.40)%6)/6, p=t*t;
      const base=horizon+depth*p, x=mid+side*half(p)*1.22;
      const size=h*(.004+.031*p);
      shape(ctx,[[x-size*.7,base],[x-size*.76,base-size*2.1],[x-size*.36,base-size*2.9],[x+size*.49,base-size*2.7],[x+size*.74,base]],'#5b7067');
      shape(ctx,[[x-size*.36,base-size*2.9],[x+size*.49,base-size*2.7],[x+size*.33,base-size*2.35],[x-size*.65,base-size*2.34]],'#c6bc94');
    }
  }
}

function armor(ctx,side,tired){
  ctx.save();ctx.scale(side,1);
  // Upper arm, articulated forearm, brass-edged shoulder pauldron.
  const drop=tired?9:0;ctx.translate(0,drop);
  shape(ctx,[[38,-28],[65,-33],[82,0],[71,29],[58,30],[49,7]],'#344b50','#253e43');
  shape(ctx,[[63,8],[84,5],[94,30],[86,46],[69,46],[60,26]],'#526763','#2f4445');
  shape(ctx,[[68,15],[83,11],[89,30],[79,27]],'#718278');
  shape(ctx,[[66,35],[83,31],[91,42],[84,54],[70,54],[63,46]],'#33474a');
  shape(ctx,[[32,-32],[54,-53],[76,-49],[90,-25],[76,-9],[48,-15]],'#3d5454','#2a4245');
  shape(ctx,[[32,-32],[54,-53],[76,-49],[64,-37],[45,-26]],'#8a9789');
  shape(ctx,[[45,-26],[64,-37],[76,-49],[88,-27],[71,-18]],'#657c71');
  stroke(ctx,[[47,-20],[72,-13],[88,-27]],'#cbb383',3);
  ctx.restore();
}

function drawBeast(ctx,boss,w,h,phase,seconds,damage,fall){
  const x=boss.x*w,y=boss.y*h,rx=boss.rx*w,ry=boss.ry*h;
  if(rx<=0||ry<=0)return;
  const tired=phase==='tired',dead=phase==='won';
  ellipse(ctx,x,y+ry*.91,rx*.86,ry*.13,'#233f404a');
  ctx.save();ctx.translate(x,y);
  ctx.scale(rx/100,ry/100);
  if(dead){ctx.translate(0,fall*37);ctx.rotate(fall*-.42);ctx.globalAlpha=1-fall*.35;}
  const breath=Math.sin(seconds*(tired?4.7:2.2));
  for(let side of [-1,1]) {
    ctx.save();ctx.scale(side,1);
    shape(ctx,[[14,23],[39,24],[48,42],[38,68],[48,79],[43,91],[12,91],[8,80],[18,61],[9,49]],'#3c5150','#273f43');
    shape(ctx,[[18,33],[37,29],[39,42],[22,54],[13,46]],'#79877a');
    shape(ctx,[[20,58],[36,52],[34,70],[20,78]],'#63776e');
    shape(ctx,[[13,80],[36,76],[48,80],[44,89],[10,89]],'#4c5f59');
    ctx.restore();
  }
  ctx.translate(0,tired?4+breath*3:breath*1.1);
  armor(ctx,-1,tired);armor(ctx,1,tired);
  shape(ctx,[[-45,-34],[-20,-44],[22,-43],[45,-33],[48,-10],[31,18],[17,39],[-14,39],[-32,18],[-47,-9]],damage>.08?'#a98c70':'#3c5352','#233a3d');
  shape(ctx,[[-40,-29],[-18,-39],[-6,-23],[-17,-5],[-35,-12]],'#77887a');
  shape(ctx,[[39,-29],[19,-38],[7,-23],[17,-5],[34,-12]],'#667d72');
  const core=phase==='melee'?'#ffae5c':tired?'#d9c392':'#ffc27b';
  shape(ctx,[[0,-19],[15,-1],[0,20],[-15,-1]],'#263e3c','#bfa374');
  shape(ctx,[[0,-12],[8,0],[0,12],[-8,0]],damage>.08?'#fff6d7':core);
  stroke(ctx,[[-24,10],[-15,17],[-10,31]],'#ad936d',2);
  stroke(ctx,[[24,10],[15,17],[10,31]],'#ad936d',2);
  // The horns and face sit lower during recovery so fatigue reads without text.
  ctx.translate(0,tired?11:0);
  for(let side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    shape(ctx,[[13,-53],[33,-62],[44,-74],[51,-96],[51,-73],[41,-53],[22,-42]],'#b79e72','#4e574c');
    shape(ctx,[[31,-59],[44,-74],[51,-96],[47,-70],[37,-57]],'#e6d0a0');
    ctx.restore();
  }
  shape(ctx,[[-27,-54],[-18,-70],[0,-79],[22,-68],[29,-51],[22,-32],[5,-20],[-9,-21],[-25,-34]],'#304749','#23393c');
  shape(ctx,[[-24,-55],[-15,-68],[0,-75],[0,-49],[-11,-42]],'#798a7c');
  shape(ctx,[[0,-75],[20,-65],[25,-54],[11,-44],[0,-49]],'#667c72');
  for(let side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    shape(ctx,[[6,-48],[24,-54],[20,-44],[8,-40]],'#142c31');
    stroke(ctx,[[8,-45],[20,tired?-46:-50]],dead?'#586760':tired?'#c4c397':'#ffd381',tired?2:4.5);
    ctx.restore();
  }
  shape(ctx,[[-6,-45],[0,-52],[6,-44],[3,-30],[-2,-27]],'#8b9885');
  if(tired){
    for(let i=0;i<3;i++){
      const pulse=(seconds*.85+i/3)%1;
      ctx.globalAlpha=.54*(1-pulse);
      ellipse(ctx,21+pulse*20,-30-pulse*21,3+pulse*4,2+pulse*2,'#fff2c9');
    }
  }
  ctx.restore();
}

function drawShot(ctx,shot,boss,w,h,t){
  const x=shot.x*w,y=shot.y*h,r=shot.r*h;
  const angle=Math.atan2(y-boss.y*h,x-boss.x*w);
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  shape(ctx,[[-r*(2.6+shot.progress),0],[-r*.38,-r*.56],[r*.5,0],[-r*.36,r*.55]],'#e67d438e');
  shape(ctx,[[-r*1.9,0],[-r*.25,-r*.32],[r*.4,0],[-r*.22,r*.33]],'#ffca697d');
  const halo=ctx.createRadialGradient(0,0,0,0,0,r*1.65);
  halo.addColorStop(0,'#ffcf74cc');halo.addColorStop(.55,'#ec7c4599');halo.addColorStop(1,'#ffa84b00');
  ctx.fillStyle=halo;ctx.fillRect(-r*1.65,-r*1.65,r*3.3,r*3.3);
  ctx.rotate(t*2.2);ctx.scale(r,r);
  shape(ctx,[[1,0],[.48,.78],[-.34,.95],[-.9,.32],[-.87,-.39],[-.15,-.94],[.65,-.65]],'#f5a03f','#a74928',.10);
  shape(ctx,[[-.79,-.10],[.04,-.72],[.53,-.27],[.02,.08],[.21,.65],[-.42,.4]],'#fff2a1');
  ctx.restore();
}

export function createBattleView(canvas,battle,{onFrame}) {
  const ctx=canvas.getContext('2d');
  const background=document.createElement('canvas');
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let width=0,height=0,ratio=1,frameId=0,lastFrame=0;
  let seconds=0,hurt=0,hit=0,fall=0,oldHp=battle.state.playerHp;
  let pointer=null,preview=null,sweep=null;
  let lastShots=[],particles=[];

  function resize(){
    const rect=canvas.getBoundingClientRect();
    if(rect.width<=0||rect.height<=0)return;
    width=rect.width;height=rect.height;ratio=Math.min(2,window.devicePixelRatio||1);
    canvas.width=background.width=Math.round(width*ratio);
    canvas.height=background.height=Math.round(height*ratio);
    const bg=background.getContext('2d');
    bg.setTransform(ratio,0,0,ratio,0,0);
    paintDistance(bg,width,height);
    battle.setAspect(width/height);
  }

  function sparks(x,y,amount,color) {
    for(let i=0;i<amount;i++){
      const a=TAU*i/amount+Math.random()*.35, speed=.09+Math.random()*.22;
      particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-.06,
        life:.28+Math.random()*.20,size:2+Math.random()*3,color});
    }
  }

  function effect(kind,a,b) {
    if(kind==='reset'){
      hit=hurt=fall=0;particles=[];sweep=preview=pointer=null;
      lastShots=[];oldHp=battle.state.playerHp;return;
    }
    preview=null;
    if(a&&b)sweep={a,b,life:.25,kind};
    if(kind==='damage'){
      hit=.27;
      const target=battle.state.boss;
      sparks(target.x,target.y,18,'#ffe098');
    }
    if(kind==='block'){
      const survivors=new Set(battle.state.projectiles.map(p=>p.id));
      for(const p of lastShots)if(!survivors.has(p.id))sparks(p.x,p.y,12,'#fff0ae');
    }
  }

  function frame(stamp) {
    // Do not replay minutes of physics when a suspended tab is restored.
    const dt=lastFrame?Math.max(0,Math.min((stamp-lastFrame)/1000,.08)):0;
    lastFrame=stamp;
    onFrame(dt);
    const state=battle.state;
    if(state.playerHp<oldHp)hurt=.43;
    oldHp=state.playerHp;
    seconds+=dt;
    hit=Math.max(0,hit-dt);hurt=Math.max(0,hurt-dt);
    fall=state.phase==='won'?Math.min(1,fall+dt*1.7):0;
    if(width&&height){
      ctx.setTransform(ratio,0,0,ratio,0,0);
      const growth=.005*state.approach;
      ctx.drawImage(background,-width*.5*growth,-height*.46*growth,width*(1+growth),height*(1+growth));
      // A single rise and fall per footstep. The battle clock controls the
      // stride, so pausing also freezes the path, camera and boss distance.
      const stride=state.approach-state.steps;
      const lift=state.phase==='tired' && !reducedMotion.matches ? Math.sin(Math.PI*stride) : 0;
      const side=state.steps%2===0 ? 1 : -1;
      ctx.save();
      ctx.translate(side*height*.007*lift,height*.011*lift);
      drawPath(ctx,width,height,state.approach);
      drawBeast(ctx,state.boss,width,height,state.phase,seconds,hit,fall);
      ctx.restore(); // Projectiles, reticle and fingertip use unshifted playfield coordinates.
      if(state.phase==='melee'){
        // Golden reticle brackets mark the actual vulnerable body bounds.
        const boss=state.boss,x=boss.x*width,y=boss.y*height;
        const rx=boss.hitRx*width,ry=boss.hitRy*height;
        ctx.strokeStyle='rgba(255,225,157,'+(.58+.25*Math.sin(seconds*4))+')';
        ctx.lineWidth=2;
        for(let i=0;i<4;i++){
          const a=(i+.5)*Math.PI/2;
          ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,a-.13,a+.13);ctx.stroke();
        }
      }
      for(const shot of state.projectiles)drawShot(ctx,shot,state.boss,width,height,seconds);
      lastShots=state.projectiles.map(({id,x,y})=>({id,x,y}));
      ctx.save();
      particles=particles.filter(p=>p.life>0);
      for(const p of particles){
        p.life-=dt;p.x+=p.vx*dt*height/width;p.y+=p.vy*dt;p.vy+=dt*.56;
        ctx.globalAlpha=Math.max(0,Math.min(1,p.life*4));
        ellipse(ctx,p.x*width,p.y*height,p.size,p.size*.65,p.color);
      }
      ctx.restore();
      if(hurt>0){
        const tint=ctx.createRadialGradient(width*.5,height*.55,height*.12,width*.5,height*.5,Math.max(width,height)*.68);
        tint.addColorStop(0,'#b4503900');tint.addColorStop(1,'rgba(154,40,25,'+(hurt*.95)+')');
        ctx.fillStyle=tint;ctx.fillRect(0,0,width,height);
      }
      if(sweep){
        sweep.life-=dt;
        if(sweep.life<=0)sweep=null;
      }
      const trail=preview||sweep;
      if(trail){
        ctx.save();ctx.globalAlpha=preview?.9:Math.max(0,sweep.life/.25);
        const path=[[trail.a.x*width,trail.a.y*height],[trail.b.x*width,trail.b.y*height]];
        ctx.lineCap='round';
        stroke(ctx,path,'#203d4488',6);
        stroke(ctx,path,trail.kind==='damage'||trail.kind==='block'?'#ffdb90':'#fff8d9',2.5);
        ctx.restore();
      }
      if(pointer){
        const x=pointer.x*width,y=pointer.y*height;
        ctx.beginPath();ctx.arc(x,y,6,0,TAU);
        ctx.lineWidth=3.5;ctx.strokeStyle='#2c464c';ctx.stroke();
        ctx.lineWidth=1.7;ctx.strokeStyle='#ffefb5';ctx.stroke();
      }
    }
    frameId=requestAnimationFrame(frame);
  }

  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  frameId=requestAnimationFrame(frame);
  return {
    setPointer(point){pointer=point;},
    previewStroke(a,b){preview=a&&b?{a,b}:null;},
    effect,
    destroy(){observer.disconnect();cancelAnimationFrame(frameId);}
  };
}
