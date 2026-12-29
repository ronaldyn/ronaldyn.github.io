'use strict';
/* ---------- data (see tools/extract.pl) ---------- */
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const surf = new Uint16Array(bytes(RUN.surf).buffer);        // [frame][x], 0.1 mm, 0 = dry
const field = { u: bytes(RUN.u), p: bytes(RUN.p) };          // [frame-250][x-900][y]
const times = RUN.times;
const NX = 1000, DX = 0.05, FX = 85, FY = 45, F0 = 250;
const STILL = 0.2105, WALL_TOP = 0.457, TOE = 47.731, G = 9.81;
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const C = { paper:'#eef2ef', band:'#dde6e3', ink:'#173640', soft:'#4a636b', line:'#b4c4c2',
            water:'#2b7f95', core:'#5d6d70', stone:'#d2bf98', edge:'#857452', signal:'#e2572b' };

/* ---------- geometry from model2.DAT, y measured up from the bed ---------- */
const PARTS = {
  armour: { name:'Armour stone', d:0.03, polys:[[[48.646,.417],[48.745,.417],[48.745,.358],[48.661,.358],[47.965,0],[47.95,0],[47.889,.03]]],
    text:'The part that takes the hit. Two stones thick, with 3 cm stone. Water forces its way into the gaps, and that friction drains energy from the wave.' },
  filter: { name:'Filter layer', d:0.015, polys:[[[48.661,.358],[48.745,.358],[48.745,.328],[48.668,.328],[48.031,0],[47.965,0]],
      [[49.295,.358],[50,0],[49.934,0],[49.293,.328],[48.904,.328],[48.904,.358]]],
    text:'Smaller 1.5 cm stone under the armour and down the sheltered side. It gives the armour a rough bed and slows the flow again before the core.' },
  toe: { name:'Toe', d:0.03, polys:[[[47.731,0],[47.79,.03],[47.889,.03],[47.95,0]]],
    text:'A low shelf of 3 cm stone at the foot of the slope. It is there to stop the armour above it from sliding out.' },
  core: { name:'Core', polys:[[[48.031,0],[48.668,.328],[49.293,.328],[49.934,0]]],
    text:'The bulk of the structure. I modelled it as solid, so no water passes through it. A real core of fine rubble would let a little through.' },
  wall: { name:'Crown wall', polys:[[[48.745,.328],[48.745,.457],[48.784,.457],[48.784,.368],[48.904,.368],[48.904,.328]]],
    text:'An L-shaped wall, the last line of defence. In this run it was never needed: the water stopped on the stone slope, below and in front of it.' }
};
function coreTop(x){
  if (x < 48.031 || x > 49.934) return 0;
  if (x < 48.668) return (x-48.031)/.637*.328;
  return x < 49.293 ? .328 : (49.934-x)/.641*.328;
}
const inside = (p,x,y) => { let r=false; for (let i=0,j=p.length-1;i<p.length;j=i++){
  const [a,b]=p[i],[c,d]=p[j]; if ((b>y)!==(d>y) && x<(c-a)*(y-b)/(d-b)+a) r=!r; } return r; };
let seed = 7; const rnd = () => (seed = seed*16807 % 2147483647) / 2147483647;
for (const k in PARTS){ const P = PARTS[k]; if (!P.d) continue; P.stones = [];
  for (const poly of P.polys){
    const xs=poly.map(q=>q[0]), ys=poly.map(q=>q[1]), x0=Math.min(...xs), x1=Math.max(...xs), y1=Math.max(...ys), mine=[];
    const tries = Math.ceil((x1-x0)*y1/(P.d*P.d)*40);
    for (let n=0;n<tries;n++){ const x=x0+rnd()*(x1-x0), y=rnd()*y1;
      if (inside(poly,x,y) && mine.every(s=>(s[0]-x)**2+(s[1]-y)**2 > (P.d*.86)**2)) mine.push([x,y,.8+rnd()*.25]); }
    P.stones.push(...mine);
  } }

/* ---------- lookups ---------- */
function level(k, i){                       // water surface in m; k may be fractional
  const a=Math.floor(k), b=Math.min(a+1,450), p=surf[a*NX+i], q=surf[b*NX+i];
  return (p && q ? p+(q-p)*(k-a) : p) / 1e4;
}
function frameAt(t){ return clamp((t-times[0])/(times[450]-times[0])*450, 0, 450); }
const highest = Array.from({length:451}, (_,k) => { let m=0; for (let i=960;i<975;i++) m=Math.max(m,surf[k*NX+i]); return m/1e4; });
const PEAK = highest.indexOf(Math.max(...highest)), RUNUP = highest[PEAK];
const crestX = t => 45.28 + 1.673*(t-27.01);

/* ---------- drawing ---------- */
function fit(cv){
  const d=Math.min(devicePixelRatio||1,2), w=cv.clientWidth, h=cv.clientHeight;
  if (cv.width!==Math.round(w*d) || cv.height!==Math.round(h*d)){ cv.width=Math.round(w*d); cv.height=Math.round(h*d); }
  const c=cv.getContext('2d'); c.setTransform(d,0,0,d,0,0); c.clearRect(0,0,w,h); return [c,w,h];
}
const FONT = (px,w=500) => `${w} ${px}px Barlow, system-ui, sans-serif`;
const mix = (a,b,t) => a.map((v,i)=>v+(b[i]-v)*t);
const hex = h => [1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const ramp = stops => { const s=stops.map(hex); return t => { t=clamp(t,0,1)*(s.length-1); const i=Math.min(Math.floor(t),s.length-2); return mix(s[i],s[i+1],t-i); }; };
const SCALE = {
  u:{ stops:['#b23c14','#ec9a78','#dfe3e2','#6fb0c0','#135a6e'], lo:-.8, hi:.8, val:b=>b/127.5-1, left:'0.8 m/s out to sea', right:'0.8 m/s towards the wall' },
  p:{ stops:['#dcecee','#8cc0cc','#1c6b80','#0b3442'], lo:0, hi:3, val:b=>b/63.75, left:'0', right:'3 kPa' }
};
for (const m in SCALE){ const S=SCALE[m], r=ramp(S.stops); S.lut=Array.from({length:256},(_,b)=>r((S.val(b)-S.lo)/(S.hi-S.lo))); }
const off = document.createElement('canvas'); off.width=FX; off.height=FY; const offc=off.getContext('2d');
function paintField(mode,k){
  const f=clamp(Math.round(k)-F0,0,130), img=offc.createImageData(FX,FY), D=field[mode], lut=SCALE[mode].lut;
  for (let c=0;c<FX;c++){
    const top=Math.max(0,Math.floor(level(f+F0,900+c)*100-.5));
    for (let r=0;r<FY;r++){ const rgb=lut[D[(f*FX+c)*FY+Math.min(r,top)]], o=((FY-1-r)*FX+c)*4;
      img.data[o]=rgb[0]; img.data[o+1]=rgb[1]; img.data[o+2]=rgb[2]; img.data[o+3]=255; }
  }
  offc.putImageData(img,0,0);
}
function polyPath(c,poly,sx,sy,s){ c.beginPath(); poly.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](sx(x),sy(y*s))); c.closePath(); }
function drawStructure(c,sx,sy,{s=1,focus=null}={}){
  const kx=sx(1)-sx(0), ky=(sy(0)-sy(1))*s;
  for (const k of ['toe','filter','armour','core','wall']){
    const P=PARTS[k], dim=focus && focus!==k;
    if (dim && !P.stones) for (const poly of P.polys){ polyPath(c,poly,sx,sy,s); c.fillStyle=C.band; c.fill(); }
    c.globalAlpha = dim ? .28 : 1;
    if (P.stones){
      for (const poly of P.polys){ polyPath(c,poly,sx,sy,s); c.fillStyle='rgba(210,191,152,.35)'; c.fill(); }
      c.fillStyle=C.stone; c.strokeStyle=C.edge; c.lineWidth=.8;
      for (const [x,y,z] of P.stones){ c.beginPath(); c.ellipse(sx(x),sy(y*s),P.d*.44*z*kx,P.d*.44*z*ky,0,0,7); c.fill(); c.stroke(); }
    } else for (const poly of P.polys){ polyPath(c,poly,sx,sy,s); c.fillStyle=k==='wall'?C.signal:C.core; c.fill(); }
    c.globalAlpha=1;
  }
}
/* view: {x0,x1,top,ground} -> draws bed, water and structure */
function scene(c,w,h,v,k,{mode='water',s=1,focus=null}={}){
  const gy=h-v.ground, sx=x=>(x-v.x0)/(v.x1-v.x0)*w, sy=y=>gy-y/v.top*gy;
  const i0=clamp(Math.floor(v.x0/DX)-1,0,NX-1), i1=clamp(Math.ceil(v.x1/DX)+1,0,NX-1);
  const line=()=>{ for (let i=i0;i<=i1;i++){ const x=(i+.5)*DX; let y=level(k,i); if (!y) y=coreTop(x)*s; c.lineTo(sx(i===NX-1?50:i===0?0:x),sy(y)); } };
  c.beginPath(); c.moveTo(sx(i0*DX),gy); line(); c.lineTo(sx(Math.min((i1+1)*DX,50)),gy); c.closePath();
  if (mode==='water'){ const g=c.createLinearGradient(0,sy(.36),0,gy); g.addColorStop(0,'#4a9fb3'); g.addColorStop(1,'#1f6377'); c.fillStyle=g; c.fill(); }
  else { paintField(mode,k); c.save(); c.clip(); c.imageSmoothingEnabled=true; c.drawImage(off,sx(45),sy(.45),sx(49.25)-sx(45),gy-sy(.45)); c.restore(); }
  drawStructure(c,sx,sy,{s,focus});
  c.fillStyle=C.ink; c.fillRect(0,gy,w,v.ground);
  return {sx,sy,gy};
}
function dash(c,x0,x1,y,col){ c.save(); c.setLineDash([7,5]); c.strokeStyle=col; c.lineWidth=2; c.beginPath(); c.moveTo(x0,y); c.lineTo(x1,y); c.stroke(); c.restore(); }
function gap(c,x,yTop,yBot,label,side=1){
  c.strokeStyle=C.ink; c.lineWidth=2; c.beginPath(); c.moveTo(x-6,yTop); c.lineTo(x+6,yTop); c.moveTo(x,yTop); c.lineTo(x,yBot); c.moveTo(x-6,yBot); c.lineTo(x+6,yBot); c.stroke();
  c.fillStyle=C.ink; c.font=FONT(17,600); c.textAlign=side>0?'left':'right'; c.textBaseline='middle'; c.fillText(label,x+12*side,(yTop+yBot)/2);
}

/* ---------- hero ---------- */
const hero = { t:27.3, playing:false, done:false, last:0 };
function drawHero(){
  const [c,w,h]=fit($('heroCanvas')), small=w<760;
  const cx=crestX(hero.t), z=clamp((cx-34)/12,0,1), e=z*z*(3-2*z);
  const idle=!hero.playing && !hero.done;
  const width=idle ? (small?4.6:7) : small ? 5.5+(2.9-5.5)*e : 11+(4.6-11)*e;
  const mid=idle ? 50-width/2 : Math.min(cx+width*.12, 50-width/2), x0=Math.max(0,mid-width/2);
  const v={x0,x1:x0+width,top:.62,ground:34}, k=frameAt(hero.t), {sx,sy,gy}=scene(c,w,h,v,k);
  c.fillStyle='#fff'; c.font=FONT(15); c.textAlign='center'; c.textBaseline='middle';
  if (!small) for (let m=Math.ceil(v.x0);m<=Math.min(50,v.x1);m++) { const X=sx(m); if (X>22 && X<w-22) c.fillText(m+' m',X,h-15); }
  if (hero.done){ const yW=sy(WALL_TOP), yR=sy(RUNUP), xs=sx(47.55); dash(c,xs,sx(48.74),yW,C.signal); dash(c,xs,sx(48.6),yR,C.ink); gap(c,xs,yW,yR,'10 cm',-1); }
  const ex=(gy/v.top)/(w/width);
  $('heroScale').textContent = ex>1.15 ? `Heights drawn ${ex.toFixed(1)}× taller than life` : '';
  const left=TOE-cx;
  $('heroStatus').textContent = hero.done ? 'It held, with about 10 cm to spare.' :
    !hero.playing ? '' : left>.4 ? `${Math.round(left)} m to the breakwater` : hero.t<28.9 ? 'Impact' : 'Still climbing…';
}
function heroTick(now){
  if (!hero.playing) return;
  const dt=Math.min(1.2,(now-hero.last)/1000); hero.last=now;
  hero.t += dt*(crestX(hero.t)>45.5 ? .9 : 3);        // fast crossing, near real-time impact
  if (hero.t>=times[PEAK]){ hero.t=times[PEAK]; hero.playing=false; hero.done=true; $('send').textContent='Send it again'; }
  drawHero(); if (hero.playing) requestAnimationFrame(heroTick);
}
$('send').onclick=()=>{ hero.t=4; hero.done=false; hero.playing=true; hero.last=performance.now(); $('send').textContent='Start over';
  const r=$('heroCanvas').getBoundingClientRect(); if (r.bottom>innerHeight+40) $('heroCanvas').scrollIntoView({block:'end'});
  requestAnimationFrame(heroTick); };

/* ---------- impact lab ---------- */
const lab={k:282,mode:'water',playing:false,last:0,map:null};
function drawLab(){
  const [c,w,h]=fit($('labCanvas')), v={x0:w<600?47.1:45.9,x1:49.15,top:.5,ground:4};
  lab.view=v; lab.map=scene(c,w,h,v,lab.k,{mode:lab.mode}); const {sx,sy}=lab.map;
  const yW=sy(WALL_TOP), H=highest[Math.round(lab.k)];
  dash(c,0,sx(48.74),yW,C.signal); c.fillStyle=C.ink; c.font=FONT(16,600); c.textAlign='left'; c.textBaseline='bottom';
  c.fillText('Wall top',4,yW-5 < 16 ? yW+22 : yW-5);
  $('rT').textContent=times[Math.round(lab.k)].toFixed(1)+' s'; $('rH').textContent=H.toFixed(2)+' m'; $('rM').textContent=Math.round((WALL_TOP-H)*100)+' cm';
  drawRun();
}
function labTick(now){
  if (!lab.playing) return; const dt=Math.min(1.2,(now-lab.last)/1000); lab.last=now; lab.k+=dt*10;
  if (lab.k>=375){ lab.k=375; labStop(); } $('labTime').value=lab.k; drawLab(); if (lab.playing) requestAnimationFrame(labTick);
}
function labStop(){ lab.playing=false; $('labPlay').textContent='Play'; }
$('labPlay').onclick=()=>{ if (lab.playing) return labStop(); if (lab.k>=374) lab.k=255; lab.playing=true; lab.last=performance.now(); $('labPlay').textContent='Pause'; requestAnimationFrame(labTick); };
$('labTime').oninput=e=>{ labStop(); lab.k=+e.target.value; drawLab(); };
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
  lab.mode=b.dataset.mode; document.querySelectorAll('[data-mode]').forEach(x=>x.setAttribute('aria-pressed',x===b));
  const S=SCALE[lab.mode]; $('legend').hidden=!S;
  if (S){ $('legLo').textContent=S.left; $('legHi').textContent=S.right; $('legBar').style.background=`linear-gradient(90deg,${S.stops})`; }
  drawLab();
});
function tipAt(el,box,x,y,text){ el.hidden=false; el.textContent=text; el.style.left=clamp(x+14,0,box.clientWidth-el.offsetWidth)+'px'; el.style.top=Math.max(0,y-42)+'px'; }
$('labCanvas').onpointermove=e=>{
  const cv=$('labCanvas'), r=cv.getBoundingClientRect(), px=e.clientX-r.left, py=e.clientY-r.top, v=lab.view, gy=cv.clientHeight-v.ground;
  const x=v.x0+px/cv.clientWidth*(v.x1-v.x0), y=(gy-py)/gy*v.top, i=Math.floor(x/DX), k=Math.round(lab.k), c=i-900, row=Math.floor(y*100);
  if (y<0 || c<0 || c>=FX || y>level(k,i) || y<coreTop(x)) { $('labTip').hidden=true; return; }
  const o=((k-F0)*FX+c)*FY+row, u=SCALE.u.val(field.u[o]), p=SCALE.p.val(field.p[o]);
  tipAt($('labTip'),cv.parentNode,px,py,`${Math.abs(u).toFixed(2)} m/s ${u<0?'seaward':'landward'}, ${p.toFixed(1)} kPa`);
};
$('labCanvas').onpointerleave=()=>$('labTip').hidden=true;

function drawRun(){
  const [c,w,h]=fit($('runChart')), L=44,R=8,T=26,B=30, X=k=>L+(k-255)/120*(w-L-R), Y=y=>h-B-(y-.2)/(.5-.2)*(h-T-B);
  c.font=FONT(15); c.textBaseline='middle'; c.textAlign='right'; c.lineWidth=1;
  for (const y of [.2,.3,.4,.5]){ c.strokeStyle=C.line; c.beginPath(); c.moveTo(L,Y(y)); c.lineTo(w-R,Y(y)); c.stroke(); c.fillStyle=C.soft; c.fillText(y.toFixed(1),L-8,Y(y)); }
  c.textAlign='center'; for (let t=26;t<=37;t+=w<600?3:1) c.fillText(t+' s',X(frameAt(t)),h-11);
  dash(c,L,w-R,Y(WALL_TOP),C.signal); c.fillStyle=C.ink; c.textAlign='right'; c.textBaseline='bottom'; c.font=FONT(15,600); c.fillText('Wall top, 0.457 m',w-R,Y(WALL_TOP)-5);
  c.strokeStyle=C.water; c.lineWidth=2.5; c.lineJoin='round'; c.beginPath(); for (let k=255;k<=375;k++) c.lineTo(X(k),Y(highest[k])); c.stroke();
  c.textAlign='left'; c.fillText('Peak, 0.36 m',X(PEAK)+12,Y(RUNUP)-2);
  const k=Math.round(lab.k); c.strokeStyle=C.ink; c.lineWidth=1; c.beginPath(); c.moveTo(X(k),T); c.lineTo(X(k),h-B); c.stroke();
  c.fillStyle=C.water; c.strokeStyle=C.paper; c.lineWidth=2; c.beginPath(); c.arc(X(k),Y(highest[k]),6,0,7); c.fill(); c.stroke();
}
$('runChart').onpointermove=e=>{ const r=e.currentTarget.getBoundingClientRect(); labStop(); lab.k=clamp(Math.round(255+(e.clientX-r.left-44)/(r.width-52)*120),255,375); $('labTime').value=lab.k; drawLab(); };

/* ---------- layers ---------- */
let part='armour';
for (const k in PARTS){ const b=document.createElement('button'); b.textContent=PARTS[k].name; b.dataset.k=k; b.onclick=()=>pick(k); $('parts').append(b); }
function pick(k){ part=k; for (const b of $('parts').children) b.setAttribute('aria-pressed',b.dataset.k===k); $('partText').textContent=PARTS[k].text; drawLayers(); }
function drawLayers(){ const [c,w,h]=fit($('layerCanvas')), v={x0:47.5,x1:50,top:.5,ground:4}; layerMap=v; scene(c,w,h,v,0,{focus:part}); }
let layerMap;
$('layerCanvas').onclick=e=>{ const cv=e.currentTarget, r=cv.getBoundingClientRect(), v=layerMap, gy=r.height-v.ground;
  const x=v.x0+(e.clientX-r.left)/r.width*(v.x1-v.x0), y=(gy-(e.clientY-r.top))/gy*v.top;
  for (const k in PARTS) if (PARTS[k].polys.some(p=>inside(p,x,y))) return pick(k); };

/* ---------- your turn ---------- */
const turn={shown:false};
function drawTurn(){
  const top=+$('crest').value/100; $('crestV').textContent=`${top.toFixed(3)} m`;
  const [c,w,h]=fit($('turnCanvas')), v={x0:47.3,x1:50,top:.56,ground:4}, {sx,sy}=scene(c,w,h,v,0,{s:top/WALL_TOP});
  if (turn.shown){ const y=sy(RUNUP); dash(c,0,w,y,C.ink); c.fillStyle=C.ink; c.font=FONT(17,600); c.textAlign='left'; c.textBaseline='bottom'; c.fillText('Water reached 0.36 m',4,y-6); }
}
$('crest').oninput=()=>{ turn.shown=false; $('verdict').textContent=''; drawTurn(); };
document.querySelectorAll('[data-guess]').forEach(b=>b.onclick=()=>{
  const d=Math.round((+$('crest').value/100-RUNUP)*100), holds=d>0, ok=holds===(b.dataset.guess==='1'); turn.shown=true;
  const what = d===0 ? 'Water and wall top are level, within the 1 cm the model can resolve. Too close to call.' :
    holds ? `The wall top sits ${d} cm above the highest water.${d<5?' That is a thin margin for a real sea.':''}` : `The water got ${-d} cm higher than your wall top.`;
  $('verdict').textContent=(d===0?'':ok?'Good call. ':'Not this time. ')+what; drawTurn();
});
function drawScale(){
  const n=+$('scale').value, f=v=>v>=10?v.toFixed(0):v.toFixed(v<1?2:1); $('scaleV').textContent=n===1?'as simulated':`1 : ${n}`;
  $('scaled').innerHTML=[['Water depth',f(STILL*n)+' m'],['Wave height',f(.078*n)+' m'],['Highest water above the bed',f(RUNUP*n)+' m'],['Room to spare',f((WALL_TOP-RUNUP)*n)+' m'],['Wave speed',(1.673*Math.sqrt(n)*3.6).toFixed(0)+' km/h']]
    .map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
}
$('scale').oninput=drawScale;

/* ---------- space-time picture ---------- */
const xtImg=document.createElement('canvas'); xtImg.width=955; xtImg.height=451;
{ const c=xtImg.getContext('2d'), im=c.createImageData(955,451), r=ramp(['#f7faf9','#8cc0cc','#1c6b80','#0b3442']), lut=Array.from({length:256},(_,i)=>r(i/255));
  for (let k=0;k<=450;k++) for (let i=0;i<955;i++){ const q=lut[clamp(Math.round((surf[k*NX+i]/1e4-STILL)/.08*255),0,255)], o=((450-k)*955+i)*4; im.data.set([q[0],q[1],q[2],255],o); }
  c.putImageData(im,0,0); }
const XT={L:48,R:4,T:6,B:32};
function drawXT(){
  const [c,w,h]=fit($('xtCanvas')), {L,R,T,B}=XT, X=x=>L+x/47.75*(w-L-R), Y=t=>h-B-t/45*(h-T-B);
  c.imageSmoothingEnabled=true; c.drawImage(xtImg,L,T,w-L-R,h-T-B);
  c.fillStyle=C.soft; c.font=FONT(15); c.textAlign='right'; c.textBaseline='middle'; for (let t=0;t<=40;t+=10) c.fillText(t+' s',L-7,Y(t)-(t?0:6));
  c.textAlign='center'; for (let x=0;x<=40;x+=10) c.fillText(x+' m',X(x)+(x?0:12),h-13);
  const v=Math.sqrt(G*(STILL+.078)), x1=11, t1=27.01-(45.28-x1)/1.673;
  c.save(); c.setLineDash([8,7]); c.strokeStyle=C.signal; c.lineWidth=2; c.beginPath(); c.moveTo(X(x1),Y(t1)-9); c.lineTo(X(46.5),Y(t1+(46.5-x1)/v)-9); c.stroke(); c.restore();
  c.fillStyle=C.ink; c.font=FONT(17,600); c.textAlign='left'; c.fillText('Incoming',X(27),Y(12)); c.fillText('Reflected',X(w<600?31:34),Y(41));
}
$('xtCanvas').onpointermove=e=>{ const cv=e.currentTarget, r=cv.getBoundingClientRect(), px=e.clientX-r.left, py=e.clientY-r.top;
  const x=(px-XT.L)/(r.width-XT.L-XT.R)*47.75, t=(r.height-XT.B-py)/(r.height-XT.T-XT.B)*45;
  if (x<0||x>=47.7||t<0||t>45) return $('xtTip').hidden=true;
  const a=(level(frameAt(t),Math.floor(x/DX))-STILL)*100; tipAt($('xtTip'),cv.parentNode,px,py,`${x.toFixed(1)} m, ${t.toFixed(1)} s: ${a<0?'−':'+'}${Math.abs(a).toFixed(1)} cm`); };
$('xtCanvas').onpointerleave=()=>$('xtTip').hidden=true;

/* ---------- start ---------- */
function all(){ drawHero(); drawLab(); drawLayers(); drawTurn(); drawXT(); }
pick('armour'); drawScale(); all();
let rz; addEventListener('resize',()=>{ clearTimeout(rz); rz=setTimeout(all,80); });
if (document.fonts) document.fonts.ready.then(all);
