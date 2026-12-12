import { drawValley, sunlight } from './scene.mjs';
import { drawSlash } from './blade-trail.mjs';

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

function glow(ctx,x,y,r,color) {
  const light=ctx.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,color);light.addColorStop(1,'#ff8a2600');
  ctx.fillStyle=light;ctx.fillRect(x-r,y-r,r*2,r*2);
}

// Cache the stone grain at one resolution. The cuts between slabs and the
// lanterns are drawn separately, since they advance with each step.
function stoneTexture(){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=400;
  const ctx=canvas.getContext('2d');
  const light=ctx.createLinearGradient(0,0,0,400);
  light.addColorStop(0,'#f4d4a0');light.addColorStop(.15,'#c2ad88');
  light.addColorStop(.48,'#7e8b7f');light.addColorStop(1,'#233f4a');
  ctx.fillStyle=light;ctx.fillRect(0,0,1024,400);
  const reflection=ctx.createLinearGradient(0,0,1024,0);
  reflection.addColorStop(0,'#122e3dd4');reflection.addColorStop(.4,'#143c490a');
  reflection.addColorStop(.67,'#ffb0502e');reflection.addColorStop(1,'#112c42cb');
  ctx.fillStyle=reflection;ctx.fillRect(0,0,1024,400);
  let seed=43;
  function sample(){
    seed=seed*16807%2147483647;
    return seed/2147483647;
  }
  for(let i=0;i<6000;i++){
    const x=sample()*1024,y=sample()*400,r=(1+sample()**5*24)*(.25+y/400);
    const dark=sample()>.52;
    ctx.fillStyle=dark?'#0826331a':'#ffdc9a20';
    ctx.fillRect(x,y,r,1+.08*r);
    if(i%17===0){
      shape(ctx,[[x-r,y],[x+r*.4,y-r*.42],[x+r*3,y+r*.26],[x+r,y+r*.37]],dark?'#102f4224':'#fed59714');
    }
  }
  return canvas;
}

function drawPath(ctx,w,h,step,stone){
  const horizon=h*.423, depth=h-horizon, mid=w*.5;
  const half=t=>h*.049+Math.min(w*.40,h*.70)*t;
  const point=(p,x)=>[mid+x*half(p),horizon+depth*p];
  ellipse(ctx,mid,horizon,h*.087,h*.015,'#253f49');
  ellipse(ctx,mid,horizon-h*.004,h*.087,h*.015,'#c5ad81');
  ctx.save();
  ctx.beginPath();ctx.moveTo(...point(0,-1));ctx.lineTo(...point(0,1));
  ctx.lineTo(...point(1,1));ctx.lineTo(...point(1,-1));ctx.closePath();ctx.clip();
  ctx.drawImage(stone,mid-half(1),horizon,half(1)*2,depth);
  ctx.restore();
  // Pavement courses move together in perspective as the player advances.
  for(let i=0;i<12;i++){
    const t=((i+step*.77)%12)/12,p=t*t,next=Math.min(1,(t+1/12)**2);
    const at=point(p,-1),across=point(p,1);
    stroke(ctx,[at,point(p,-.61),point(p-.006*p,-.55),point(p,.15),point(p+.009*p,.19),point(p,.28),across],'#20373eca',.6+2.7*p);
    stroke(ctx,[[at[0],at[1]+p*2.5],[across[0],across[1]+p*2.5]],'#ffdf9f9c',.4+1.4*p);
    for(let col=0;col<3;col++){
      const x=(i%2?.18:-.15)+(col-1)*.51;
      const start=point(p,x),end=point(next,x);
      stroke(ctx,[start,end],'#254d559c',.5+p*2);
      if((i+col)%2===0){
        shape(ctx,[start,point(p,x+.35),point(next,x+.35),end],'#ffe3af12');
      }else if(p>.09){
        const crack=[start,point(p+.021*p,x-.05),point(p+.034*p,x-.042),point(p+.052*p,x-.13)];
        stroke(ctx,crack,'#1a343886',.65+1.5*p);
      }
    }
  }
  for(const side of [-1,1]){
    shape(ctx,[point(0,side*.83),point(0,side*1.05),point(1,side*1.05),point(1,side*.83)],'#174453bc');
    for(const x of [.84,.94,1.04]){
      shape(ctx,[point(0,side*x),point(1,side*(x-.009)),point(1,side*(x+.006))],x===.94?'#fff0ac':'#c59757');
    }
    for(let i=0;i<12;i++){
      const t=((i+step*.77)%12)/12,p=t*t;
      const offset=.085*p;
      const z=.047*p;
      const x=side*.94;
      shape(ctx,[point(p-z,x),point(p,x+offset),point(p+z,x),point(p,x-offset)],'#103d48','#dca75f',1.7*p);
      shape(ctx,[point(p-z*.6,x),point(p,x+offset*.5),point(p+z*.6,x),point(p,x-offset*.5)],'#62b8a9');
    }
    for(let i=0;i<6;i++){
      const t=((i+step*.385)%6)/6,p=t*t;
      const [x,y]=point(p,side*1.055);
      const size=h*(.003+.034*p);
      ctx.save();ctx.translate(x,y);ctx.scale(size,size);
      shape(ctx,[[-.75,-.3],[.6,0],[-2.52,1.8],[-3.84,1.75]],'#0e253849');
      ellipse(ctx,0,0,1.4,.28,'#0e364971');
      shape(ctx,[[-.83,0],[-.57,-2.47],[.53,-2.47],[.83,0]],'#113545');
      shape(ctx,[[-.77,-.3],[-.56,-2.4],[.05,-2.4],[.1,-.3]],'#4e8886');
      shape(ctx,[[-.77,-2.4],[-.6,-2.74],[.6,-2.74],[.77,-2.4],[.48,-2.24],[-.49,-2.24]],'#d3aa64');
      stroke(ctx,[[-.72,-.52],[.72,-.52]],'#d6b474',.13);
      shape(ctx,[[0,-1.95],[.23,-1.56],[0,-1.1],[-.23,-1.56]],'#c5fff2');
      shape(ctx,[[0,-3.7],[.32,-3.18],[0,-2.85],[-.32,-3.18]],'#fff0a3');
      glow(ctx,0,-3.2,1.2,'#ffce69cb');
      ctx.restore();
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

// Split the painted armour at its joints once. The arms can then swing around
// their pauldrons without stretching the sprite or moving the planted feet.
function guardianLayers(image) {
  const layer=()=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=Math.min(image.naturalWidth,960);
    const ctx=canvas.getContext('2d');
    ctx.imageSmoothingQuality='high';
    const unit=canvas.width/200;
    ctx.setTransform(unit,0,0,unit,unit*100,unit*100);
    ctx.drawImage(image,-100,-100,200,200);
    return ctx;
  };
  const body=layer(),arms=[];
  body.globalCompositeOperation='destination-out';
  for(const side of [-1,1]){
    const arm=layer();
    const seam=[[45,-60],[33,-54],[39,-45],[41,-34],[47,-22],[47,-2],
      [44,9],[47,15],[54,27],[52,37],[52,46],[55,52],[59,59],[62,67],[100,69],[100,-70]];
    const polygon=seam.map(([x,y])=>[x*side,y]);
    arm.globalCompositeOperation='destination-in';
    shape(arm,polygon,'#fff');
    shape(body,polygon,'#fff');
    arms.push(arm.canvas);
  }
  const legs=layer();
  legs.clearRect(-100,-100,200,200);
  legs.drawImage(body.canvas,-100,-100,200,200);
  legs.globalCompositeOperation='destination-in';
  shape(legs,[[-100,17],[-29,12],[-16,18],[0,34],[16,18],[29,12],[100,17],[100,100],[-100,100]],'#fff');
  shape(body,[[-100,23],[-29,18],[-16,24],[0,40],[16,24],[29,18],[100,23],[100,100],[-100,100]],'#fff');
  return {body:body.canvas,arms,legs:legs.canvas};
}

function drawGuardian(ctx,layers,state,w,h,time,damage,fall,reduced){
  const {boss,phase,projectiles}=state;
  const x=boss.x*w,y=boss.y*h,rx=boss.rx*w,ry=boss.ry*h;
  const tired=phase==='tired',dead=phase==='won';
  const breath=Math.sin(time*(tired?6:2.6));
  const recoil=reduced?0:Math.sin(Math.PI*damage/.27);
  const drop=tired?4+breath*2:breath;
  ctx.save();ctx.translate(x,y);ctx.scale(rx/100,ry/100);
  ctx.imageSmoothingQuality='medium';
  ellipse(ctx,0,93,86,11,'#102c3c60');
  ellipse(ctx,0,94,58,7,'#08172388');
  if(dead){ctx.translate(0,fall*37);ctx.rotate(fall*-.42);ctx.globalAlpha=1-fall*.4;}
  ctx.drawImage(layers.legs,-98,-101,196,196);
  ctx.translate(0,drop-recoil*3);
  for(const side of [-1,1]){
    const fired=projectiles.find(p=>(p.fromX>boss.x?1:-1)===side);
    const kick=fired?Math.max(0,1-(state.time-fired.born)/.36):0;
    ctx.save();
    ctx.translate(61*side,-43);
    if(!reduced)ctx.rotate(side*((tired?.045:-.012)+breath*.012-kick*.24-recoil*.06));
    ctx.translate(-61*side,43);
    ctx.drawImage(layers.arms[side===-1?0:1],-98,-101,196,196);
    if(kick>0)glow(ctx,side*76,36,36*kick,'#ffb01dcf');
    ctx.restore();
  }
  ctx.drawImage(layers.body,-98,-101,196,196);
  if(!dead){
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for(const side of [-1,1])glow(ctx,side*6,-54,6,tired?'#ff7f1924':'#ff961986');
    glow(ctx,0,-20,20+breath*4,tired?'#ff841430':'#ff9a1b8c');
    if(damage>0)glow(ctx,0,-20,90*damage/.27,'#fff0adde');
    ctx.restore();
    if(tired&&!reduced){
      for(let i=0;i<3;i++){
        const t=(time*1.6+i/3)%1;
        ctx.globalAlpha=.5*(1-t);
        ellipse(ctx,3+t*19,-41-t*13,2+t*5,1+t*3,'#fff5d9');
      }
    }
  }
  ctx.restore();
}

function drawShot(ctx,shot,w,h,t){
  const x=shot.x*w,y=shot.y*h,r=shot.r*h;
  const angle=Math.atan2(.91-shot.fromY,(shot.toX-shot.fromX)*w/h);
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  const radius=r+Math.max(.025*h,.5*r);
  const length=r*(2.8+shot.progress);
  const tail=ctx.createLinearGradient(-length,0,0,0);
  tail.addColorStop(0,'#ff6c2100');tail.addColorStop(.7,'#ff6827e6');tail.addColorStop(1,'#ffe09b');
  shape(ctx,[[-length,0],[-r*.42,-r*.76],[r*.64,0],[-r*.42,r*.76]],tail);
  for(let i=0;i<8;i++){
    const life=(i*.317+t*1.3)%1;
    const size=r*(1-life)*.12;
    ellipse(ctx,-length*life,Math.sin(i*4.2)*r*.7,size*2.1,size,'#ffed8f');
  }
  glow(ctx,0,0,1.25*radius,'#ff7010ed');
  const fire=ctx.createRadialGradient(-r*.22,-r*.27,r*.3,0,0,r*1.21);
  fire.addColorStop(0,'#fffcc7');fire.addColorStop(.35,'#ffac35');
  fire.addColorStop(.72,'#df5112');fire.addColorStop(.83,'#8f2b10');fire.addColorStop(1,'#f8400000');
  ellipse(ctx,0,0,r*1.21,r*1.21,fire);
  ctx.rotate(t*1.6);
  ctx.lineWidth=Math.max(1.2,h*.0023);
  for(let i=0;i<4;i++){
    ctx.beginPath();ctx.arc(0,0,radius,i*Math.PI/2,i*Math.PI/2+1.2);
    ctx.strokeStyle='#fff5c7';ctx.stroke();
  }
  ctx.scale(.8*r,.8*r);
  for(let i=0;i<6;i++){
    ctx.save();ctx.rotate(i*Math.PI/3);
    shape(ctx,[[.98,-.2],[1.25,0],[1.09,.58],[1.08,.1]],'#ffde7b');
    ctx.restore();
  }
  shape(ctx,[[1,0],[.55,.83],[-.34,.95],[-.94,.32],[-.87,-.42],[-.15,-.94],[.65,-.68]],'#d7481d','#7c321f',.09);
  shape(ctx,[[.96,0],[.47,.21],[.55,.83],[-.09,.45],[-.91,.32],[-.43,-.02],[-.15,-.94],[.32,-.36]],'#ffac38');
  shape(ctx,[[0,-.75],[.22,-.2],[.76,0],[.21,.2],[0,.75],[-.2,.23],[-.76,0],[-.22,-.23]],'#fff8cc');
  ctx.restore();
}

export function createBattleView(canvas,battle,{onFrame}) {
  const ctx=canvas.getContext('2d');
  const background=document.createElement('canvas'), valley=new Image();
  const stone=stoneTexture(), guardian=new Image();
  let layers;
  guardian.onload=()=>{layers=guardianLayers(guardian);};
  guardian.src=new URL('./assets/guardian.webp',import.meta.url).href;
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
    if(valley.naturalWidth)drawValley(bg,valley,width,height);
    else paintDistance(bg,width,height);
    battle.setAspect(width/height);
  }

  function sparks(x,y,amount,color) {
    if(reducedMotion.matches)return;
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
    if(!reducedMotion.matches)seconds+=dt;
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
      drawPath(ctx,width,height,state.approach,stone);
      if(layers)drawGuardian(ctx,layers,state,width,height,seconds,hit,fall,reducedMotion.matches);
      else drawBeast(ctx,state.boss,width,height,state.phase,seconds,hit,fall);
      if(!reducedMotion.matches)sunlight(ctx,width,height,seconds);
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
      for(const shot of state.projectiles)drawShot(ctx,shot,width,height,seconds);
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
        const start=[trail.a.x*width,trail.a.y*height],end=[trail.b.x*width,trail.b.y*height];
        drawSlash(ctx,start,end,trail.kind==='damage'||trail.kind==='block',preview?1:sweep.life/.25,height);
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

  valley.onload=resize;
  valley.src=new URL('./assets/valley.webp',import.meta.url).href;
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  frameId=requestAnimationFrame(frame);
  return {
    setPointer(point){pointer=point;},
    previewStroke(a,b){preview=a&&b?{a,b}:null;},
    effect,
    destroy(){guardian.onload=valley.onload=null;observer.disconnect();cancelAnimationFrame(frameId);}
  };
}
