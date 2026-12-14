/* =========================================================
   NLP in Healthcare — Interactive Topic Globe
   Content is fetched from data/topics.json and data/lab.json,
   so learners' material can be edited without touching code.
   ========================================================= */
(function(){
'use strict';

const STACKED_QUERY='(orientation: portrait) and (max-width: 1100px), (max-width: 599px)'; // keep in sync with css/style.css
const stackedMQ=window.matchMedia(STACKED_QUERY);
const $=id=>document.getElementById(id);

let CLUSTERS={}, TOPICS=[], T={};

/* ---------------- 3D math ---------------- */
const D2R=Math.PI/180;
const fromLatLon=(lat,lon)=>{const a=lat*D2R,b=lon*D2R;return [Math.cos(a)*Math.sin(b),Math.sin(a),Math.cos(a)*Math.cos(b)];};
function mul(A,B){const C=[[0,0,0],[0,0,0],[0,0,0]];for(let i=0;i<3;i++)for(let j=0;j<3;j++)C[i][j]=A[i][0]*B[0][j]+A[i][1]*B[1][j]+A[i][2]*B[2][j];return C;}
const apply=(M,v)=>[M[0][0]*v[0]+M[0][1]*v[1]+M[0][2]*v[2],M[1][0]*v[0]+M[1][1]*v[1]+M[1][2]*v[2],M[2][0]*v[0]+M[2][1]*v[1]+M[2][2]*v[2]];
function axisAngle([x,y,z],ang){const c=Math.cos(ang),s=Math.sin(ang),t=1-c;
  return [[t*x*x+c,t*x*y-s*z,t*x*z+s*y],[t*x*y+s*z,t*y*y+c,t*y*z-s*x],[t*x*z-s*y,t*y*z+s*x,t*z*z+c]];}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);};
function orthonormalize(M){const x=norm(M[0]);let y=M[1];const d=x[0]*y[0]+x[1]*y[1]+x[2]*y[2];y=norm([y[0]-d*x[0],y[1]-d*x[1],y[2]-d*x[2]]);return [x,y,cross(x,y)];}
function slerp(a,b,t){const d=Math.min(1,Math.max(-1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2]));const w=Math.acos(d);if(w<1e-5)return a;const s=Math.sin(w);
  const k1=Math.sin((1-t)*w)/s,k2=Math.sin(t*w)/s;return [a[0]*k1+b[0]*k2,a[1]*k1+b[1]*k2,a[2]*k1+b[2]*k2];}

/* ---------------- state ---------------- */
const initialR=mul(axisAngle([1,0,0],-12*D2R),axisAngle([0,1,0],10*D2R));
let R=initialR.map(r=>r.slice());
let zoom=0.9, zoomTarget=0.9, vel={x:0,y:0}, spin=false, flyTo=null, queued=[];
let focusId=null, level=-1, projected=[];
const canvas=$('globe'), ctx=canvas.getContext('2d');
let W=0,H=0,DPR=1;
const levelOf=z=>z<1.12?0:(z<1.65?1:2);
const LEVEL_NAMES=['One-liner view','Brief view','In-depth view'];

function resize(){DPR=Math.min(2,window.devicePixelRatio||1);const r=canvas.getBoundingClientRect();W=r.width;H=r.height;canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR);ctx.setTransform(DPR,0,0,DPR,0,0);}
new ResizeObserver(resize).observe($('stage'));

/* ---------------- drawing ---------------- */
const CAM=4.2;
function proj(v,r,cx,cy){const s=apply(R,v);const k=CAM/(CAM-s[2]);return {x:cx+s[0]*r*k,y:cy-s[1]*r*k,z:s[2],k};}
const hexA=(hex,a)=>{const n=parseInt(hex.slice(1),16);return `rgba(${n>>16},${(n>>8)&255},${n&255},${a})`;};
function roundRect(x,y,w,h,rr){ctx.beginPath();ctx.moveTo(x+rr,y);ctx.arcTo(x+w,y,x+w,y+h,rr);ctx.arcTo(x+w,y+h,x,y+h,rr);ctx.arcTo(x,y+h,x,y,rr);ctx.arcTo(x,y,x+w,y,rr);ctx.closePath();}
function wrap(text,maxW){const out=[];let cur='';text.split(' ').forEach(w=>{const t=cur?cur+' '+w:w;if(ctx.measureText(t).width>maxW&&cur){out.push(cur);cur=w;}else cur=t;});if(cur)out.push(cur);
  if(out.length>3){out.length=3;out[2]=out[2].replace(/\W*\w*$/,'')+'…';}return out;}

function draw(){
  if(!W||!H)return;
  const small=Math.min(W,H)<520, ui=Math.max(0.78,Math.min(1,Math.min(W,H)/620));
  const cx=W/2, cy=H/2+(small?0:4);
  const base=Math.min(W,H)*(small?0.36:0.33);
  const r=base*(0.55+0.45*zoom);
  ctx.clearRect(0,0,W,H);
  const bg=ctx.createRadialGradient(cx,cy,r*0.2,cx,cy,Math.max(W,H)*0.8);bg.addColorStop(0,'#13213f');bg.addColorStop(1,'#0b1324');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  const g=ctx.createRadialGradient(cx-r*0.35,cy-r*0.4,r*0.1,cx,cy,r*1.05);
  g.addColorStop(0,'rgba(64,110,170,0.55)');g.addColorStop(0.6,'rgba(25,45,85,0.55)');g.addColorStop(1,'rgba(10,18,36,0.9)');
  ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fillStyle=g;ctx.fill();ctx.strokeStyle='rgba(140,180,230,0.35)';ctx.lineWidth=1.2;ctx.stroke();

  // latitude / longitude grid
  const back=new Path2D(),front=new Path2D(),eqF=new Path2D(),eqB=new Path2D();
  const line=(pts,isEq)=>{for(let i=0;i<pts.length-1;i++){const a=proj(pts[i],r,cx,cy),b=proj(pts[i+1],r,cx,cy);const P=(a.z+b.z)/2>0?(isEq?eqF:front):(isEq?eqB:back);P.moveTo(a.x,a.y);P.lineTo(b.x,b.y);}};
  for(let lat=-60;lat<=60;lat+=30){const pts=[];for(let lon=0;lon<=360;lon+=6)pts.push(fromLatLon(lat,lon));line(pts,lat===0);}
  for(let lon=0;lon<360;lon+=30){const pts=[];for(let lat=-90;lat<=90;lat+=6)pts.push(fromLatLon(lat,lon));line(pts,false);}
  ctx.lineWidth=1;ctx.strokeStyle='rgba(150,180,230,0.07)';ctx.stroke(back);ctx.strokeStyle='rgba(255,210,120,0.12)';ctx.stroke(eqB);
  ctx.strokeStyle='rgba(170,200,245,0.28)';ctx.stroke(front);ctx.lineWidth=1.6;ctx.strokeStyle='rgba(255,210,120,0.45)';ctx.stroke(eqF);

  // poles
  [['N',[0,1,0]],['S',[0,-1,0]]].forEach(([lab,v])=>{const p=proj(v,r*1.07,cx,cy);if(p.z>-0.15){ctx.fillStyle=`rgba(255,255,255,${0.35+0.5*Math.max(0,p.z)})`;ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(lab,p.x,p.y);}});

  // arcs from the hub to each topic
  const hub=TOPICS.find(t=>t.cluster==='core')||TOPICS[0];
  TOPICS.forEach(t=>{if(t===hub)return;const col=(CLUSTERS[t.cluster]||{}).color||'#ffffff';
    for(let i=0;i<24;i++){const a=slerp(hub.v,t.v,i/24),b=slerp(hub.v,t.v,(i+1)/24);const lift=1+0.06*Math.sin(Math.PI*(i+0.5)/24);
      const pa=proj(a,r*lift,cx,cy),pb=proj(b,r*lift,cx,cy),z=(pa.z+pb.z)/2;
      ctx.strokeStyle=hexA(col,z>0?0.25+0.35*z:0.06);ctx.lineWidth=z>0?1.6:1;ctx.beginPath();ctx.moveTo(pa.x,pa.y);ctx.lineTo(pb.x,pb.y);ctx.stroke();}});

  // topic nodes + labels (labels stay upright even when the globe is upside down)
  projected=TOPICS.map(t=>({t,p:proj(t.v,r,cx,cy)})).sort((a,b)=>a.p.z-b.p.z);
  const lv=levelOf(zoom);
  projected.forEach(({t,p})=>{
    const col=(CLUSTERS[t.cluster]||{}).color||'#ffffff', isFront=p.z>0, isF=t.id===focusId;
    const rad=(t.cluster==='core'?9:7)*(0.75+0.35*zoom)*(0.65+0.35*Math.max(0,p.z))*p.k*ui;
    if(isF){ctx.beginPath();ctx.arc(p.x,p.y,rad+8,0,Math.PI*2);ctx.strokeStyle='rgba(255,255,255,0.85)';ctx.lineWidth=2;ctx.stroke();
      ctx.beginPath();ctx.arc(p.x,p.y,rad+14,0,Math.PI*2);ctx.strokeStyle=hexA(col,0.4);ctx.lineWidth=4;ctx.stroke();}
    ctx.beginPath();ctx.arc(p.x,p.y,rad,0,Math.PI*2);ctx.fillStyle=hexA(col,isFront?0.95:0.22);ctx.fill();
    if(isFront){ctx.lineWidth=1.5;ctx.strokeStyle='rgba(255,255,255,0.7)';ctx.stroke();}
    const labelCut=small?0.15:-0.05;
    if(p.z>labelCut||isF){
      const alpha=Math.min(1,0.25+Math.max(0,p.z)*1.1);
      const fs=Math.round((isF?15:12.5)*(0.85+0.18*zoom)*ui);
      ctx.font=`${isF?'700':'600'} ${fs}px system-ui,-apple-system,"Segoe UI",sans-serif`;
      const tw=ctx.measureText(t.title).width, ly=p.y-rad-12;
      const lx=Math.max(tw/2+8,Math.min(W-tw/2-8,p.x)); // keep labels on-screen on narrow phones
      ctx.fillStyle=`rgba(10,18,36,${0.72*alpha})`;roundRect(lx-tw/2-7,ly-fs/2-5,tw+14,fs+10,7);ctx.fill();
      ctx.fillStyle=`rgba(255,255,255,${alpha})`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(t.title,lx,ly);
      if(lv===0&&(small?isF:p.z>0.55)){
        ctx.font=`${Math.round(12*ui)}px system-ui,sans-serif`;
        const maxW=Math.min(230,W*0.6);
        wrap(t.one,maxW).forEach((ln,i)=>{const cxl=Math.max(maxW/2+6,Math.min(W-maxW/2-6,p.x));ctx.fillStyle=`rgba(210,222,240,${0.85*alpha})`;ctx.fillText(ln,cxl,p.y+rad+14+i*15);});
      }
    }
  });
  ctx.strokeStyle='rgba(255,255,255,0.18)';ctx.lineWidth=1;ctx.setLineDash([4,5]);ctx.beginPath();ctx.arc(cx,cy,30*ui,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
}

/* ---------------- animation loop ---------------- */
const rotateScreen=(axis,ang)=>{R=orthonormalize(mul(axisAngle(axis,ang),R));};
function tick(){
  if(queued.length){const q=queued[0];const st=Math.sign(q.remaining)*Math.min(Math.abs(q.remaining),0.07);rotateScreen(q.axis,st);q.remaining-=st;if(Math.abs(q.remaining)<1e-4)queued.shift();}
  if(flyTo){const s=apply(R,T[flyTo].v);const ax=cross(s,[0,0,1]);const sn=Math.hypot(...ax);const ang=Math.atan2(sn,s[2]);
    if(ang<0.003)flyTo=null;else rotateScreen(sn<1e-6?[0,1,0]:norm(ax),Math.min(ang,Math.max(0.01,ang*0.12)));}
  if(!dragging&&(Math.abs(vel.x)>1e-4||Math.abs(vel.y)>1e-4)){rotateScreen([0,1,0],vel.x);rotateScreen([1,0,0],vel.y);vel.x*=0.93;vel.y*=0.93;}
  if(spin&&!dragging)rotateScreen([0,1,0],0.004);
  zoom+=(zoomTarget-zoom)*0.15;
  let best=null,bz=-2;TOPICS.forEach(t=>{const z=apply(R,t.v)[2];if(z>bz){bz=z;best=t.id;}});
  const lv=levelOf(zoomTarget);
  if(best!==focusId||lv!==level){const lvChanged=lv!==level;focusId=best;level=lv;renderPanel();if(lvChanged)onLevelChange(lv);}
  const up=apply(R,[0,1,0])[1];$('orientTxt').textContent=up<-0.35?'Upside down':(up<0.35?'Sideways':'Upright');
  draw();
  requestAnimationFrame(tick);
}

/* ---------------- globe interaction (mouse, touch, pen) ---------------- */
let dragging=false,last=null,downPos=null,pointers=new Map(),pinchStart=null;
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2){const [a,b]=[...pointers.values()];pinchStart={d:Math.hypot(a.x-b.x,a.y-b.y)||1,z:zoomTarget};dragging=false;return;}
  $('hint').classList.add('gone');
  dragging=true;flyTo=null;last={x:e.clientX,y:e.clientY};downPos={...last};vel={x:0,y:0};canvas.classList.add('dragging');});
canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2&&pinchStart){const [a,b]=[...pointers.values()];setZoom(pinchStart.z*Math.hypot(a.x-b.x,a.y-b.y)/pinchStart.d);return;}
  if(!dragging)return;const dx=e.clientX-last.x,dy=e.clientY-last.y;last={x:e.clientX,y:e.clientY};
  const k=0.006/zoom;rotateScreen([0,1,0],dx*k);rotateScreen([1,0,0],dy*k);vel={x:dx*k,y:dy*k};});
function endPtr(e){const tol=e.pointerType==='touch'?10:6;const wasTap=dragging&&downPos&&Math.hypot(e.clientX-downPos.x,e.clientY-downPos.y)<tol;
  pointers.delete(e.pointerId);if(pointers.size<2)pinchStart=null;
  if(pointers.size===1){const p=[...pointers.values()][0];last={...p};downPos=null;dragging=true;return;} // finished pinching with one finger still down
  dragging=false;canvas.classList.remove('dragging');
  if(wasTap){vel={x:0,y:0};const rect=canvas.getBoundingClientRect();const mx=e.clientX-rect.left,my=e.clientY-rect.top;
    let hit=null,hd=e.pointerType==='touch'?36:26;projected.forEach(({t,p})=>{if(p.z<0)return;const d=Math.hypot(p.x-mx,p.y-my);if(d<hd){hd=d;hit=t.id;}});if(hit)goTo(hit);}}
canvas.addEventListener('pointerup',endPtr);canvas.addEventListener('pointercancel',endPtr);
canvas.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoomTarget*Math.exp(-e.deltaY*0.0012));},{passive:false});
// stop iOS Safari's own page pinch-zoom over the globe
['gesturestart','gesturechange'].forEach(ev=>document.addEventListener(ev,e=>e.preventDefault(),{passive:false}));

function setZoom(z){zoomTarget=Math.max(0.7,Math.min(2.3,z));$('zSlider').value=zoomTarget;const lv=levelOf(zoomTarget);
  document.querySelectorAll('.levels button').forEach((b,i)=>{b.classList.toggle('active',i===lv);b.setAttribute('aria-selected',i===lv);});}
$('zSlider').addEventListener('input',e=>setZoom(+e.target.value));
$('zIn').onclick=()=>setZoom(zoomTarget+0.25);
$('zOut').onclick=()=>setZoom(zoomTarget-0.25);
document.querySelectorAll('.levels button').forEach(b=>b.onclick=()=>setZoom(+b.dataset.z));

const STEP=30*D2R;
function doRot(kind){flyTo=null;vel={x:0,y:0};
  const m={up:[[1,0,0],-STEP],down:[[1,0,0],STEP],left:[[0,1,0],-STEP],right:[[0,1,0],STEP],flip:[[0,0,1],Math.PI]}[kind];
  if(m)queued.push({axis:m[0],remaining:m[1]});}
document.querySelectorAll('[data-rot]').forEach(b=>b.onclick=()=>doRot(b.dataset.rot));
$('spinBtn').onclick=()=>{spin=!spin;$('spinBtn').classList.toggle('on',spin);$('spinBtn').setAttribute('aria-pressed',spin);};
$('resetBtn').onclick=()=>{queued=[];flyTo=null;vel={x:0,y:0};R=initialR.map(r=>r.slice());setZoom(0.9);};
function goTo(id){queued=[];flyTo=id;vel={x:0,y:0};}

window.addEventListener('keydown',e=>{
  if($('lab').classList.contains('open')){if(e.key==='Escape')closeLab();return;}
  if(/INPUT|TEXTAREA/.test(document.activeElement.tagName))return;
  const map={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',f:'flip',F:'flip'};
  if(map[e.key]){e.preventDefault();doRot(map[e.key]);}
  else if(e.key==='+'||e.key==='=')setZoom(zoomTarget+0.25);
  else if(e.key==='-'||e.key==='_')setZoom(zoomTarget-0.25);
  else if(e.key==='r'||e.key==='R')$('resetBtn').click();
  else if(e.key==='s'||e.key==='S')$('spinBtn').click();});

/* ---------------- bottom sheet (phones / tablet portrait) ---------------- */
const SNAPS=[0.30,0.50,0.88]; let snap=1;
const panel=$('panel'), mainEl=$('main');
function setSheet(px,animate=true){document.body.classList.toggle('sheet-dragging',!animate);document.documentElement.style.setProperty('--sheet-h',px+'px');}
function applySnap(i){snap=Math.max(0,Math.min(SNAPS.length-1,i));setSheet(Math.round(mainEl.clientHeight*SNAPS[snap]));}
function onLayout(){if(stackedMQ.matches)applySnap(snap);else document.documentElement.style.removeProperty('--sheet-h');}
stackedMQ.addEventListener?stackedMQ.addEventListener('change',onLayout):stackedMQ.addListener(onLayout);
window.addEventListener('resize',()=>{if(stackedMQ.matches)applySnap(snap);});
(function(){
  const handle=$('sheetHandle');let startY=null,startH=0,moved=false;
  const down=e=>{if(!stackedMQ.matches)return;startY=e.clientY;startH=panel.getBoundingClientRect().height;moved=false;e.currentTarget.setPointerCapture(e.pointerId);};
  const move=e=>{if(startY===null)return;const dy=startY-e.clientY;if(Math.abs(dy)>4)moved=true;if(!moved)return;
    const h=Math.max(mainEl.clientHeight*0.18,Math.min(mainEl.clientHeight*0.92,startH+dy));setSheet(h,false);};
  const up=e=>{if(startY===null)return;const total=mainEl.clientHeight;
    if(!moved){applySnap(snap===SNAPS.length-1?0:snap+1);} // tap cycles: peek → half → full → peek
    else{const frac=panel.getBoundingClientRect().height/total;let bi=0,bd=9;SNAPS.forEach((s,i)=>{const d=Math.abs(s-frac);if(d<bd){bd=d;bi=i;}});applySnap(bi);}
    startY=null;};
  [handle,$('panelHead')].forEach(el=>{el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);});
  $('panelHead').style.touchAction='none';
})();
function onLevelChange(lv){ if(!stackedMQ.matches)return; if(lv===2&&snap<1)applySnap(1); if(lv===0&&snap>1)applySnap(1); }

/* ---------------- explanation panel ---------------- */
const shade=hex=>{const n=parseInt(hex.slice(1),16),f=0.62;return `rgb(${Math.round((n>>16)*f)},${Math.round(((n>>8)&255)*f)},${Math.round((n&255)*f)})`;};
function relatedChips(t){return `<h4>Related topics</h4><div class="chips">${(t.related||[]).filter(id=>T[id]).map(id=>`<button class="chip" data-go="${id}" style="border-color:${CLUSTERS[T[id].cluster].color}">${T[id].title}</button>`).join('')}</div>`;}
function renderPanel(){
  const t=T[focusId]; if(!t)return; const c=CLUSTERS[t.cluster]||{name:'',color:'#888888'};
  $('panelHead').innerHTML=`<div class="crumb" style="color:${shade(c.color)}">${c.name}</div><h2>${t.title}</h2><span class="lvl">${LEVEL_NAMES[level]} · ${level<2?'zoom in for more':'zoom out for less'}</span>`;
  let html='';
  if(level===0){
    html+=`<p class="one">${t.one}</p><div class="glance">`;
    Object.entries(CLUSTERS).forEach(([k,cl])=>{html+=`<h5 style="color:${shade(cl.color)}">${cl.name}</h5>`;
      TOPICS.filter(x=>x.cluster===k).forEach(x=>{html+=`<div class="row ${x.id===focusId?'cur':''}" data-go="${x.id}" role="button" tabindex="0"><b>${x.title}</b>${x.one}</div>`;});});
    html+=`</div><div class="zoomnote">Zoom in (pinch, scroll, “+”, or the depth buttons) for a brief explanation, and further for in-depth academic notes.</div>`;
  } else if(level===1){
    html+=`<p class="one" style="font-size:16px"><b>${t.one}</b></p>${t.brief}${relatedChips(t)}<div class="zoomnote">Zoom in further for definitions, tables, clinical examples and key points.</div>`;
  } else {
    html+=`<p class="one" style="font-size:16px"><b>${t.one}</b></p>${t.deep}`;
    if(t.lab)html+=`<p><button class="btn lab" data-openlab>Try it in the Pipeline Lab →</button></p>`;
    html+=`${relatedChips(t)}<div class="zoomnote">Zoom out for a brief summary or a one-line overview of every topic.</div>`;
  }
  const body=$('panelBody');body.innerHTML=html;body.scrollTop=0;
  body.querySelectorAll('table').forEach(tb=>{if(tb.parentElement.classList.contains('tw'))return;const w=document.createElement('div');w.className='tw';tb.replaceWith(w);w.appendChild(tb);});
  body.querySelectorAll('[data-go]').forEach(el=>{el.onclick=()=>goTo(el.dataset.go);el.onkeydown=e=>{if(e.key==='Enter')goTo(el.dataset.go);};});
  body.querySelectorAll('[data-openlab]').forEach(el=>el.onclick=openLab);
}

/* ---------------- lab modal ---------------- */
function openLab(){$('lab').classList.add('open');window.Lab.run();}
function closeLab(){$('lab').classList.remove('open');}
$('openLab').onclick=openLab;$('closeLab').onclick=closeLab;
$('lab').addEventListener('click',e=>{if(e.target.id==='lab')closeLab();});

/* ---------------- load data and start ---------------- */
async function getJSON(url){const r=await fetch(url,{cache:'no-cache'});if(!r.ok)throw new Error(url+' → HTTP '+r.status);return r.json();}
async function start(){
  try{
    const [content,lab]=await Promise.all([getJSON('data/topics.json'),getJSON('data/lab.json')]);
    CLUSTERS=content.clusters;TOPICS=content.topics;TOPICS.forEach(t=>{t.v=fromLatLon(t.lat,t.lon);T[t.id]=t;});
    if(content.subtitle)$('subtitle').textContent=content.subtitle;
    Object.entries(CLUSTERS).forEach(([k,c])=>{const d=document.createElement('div');d.innerHTML=`<i style="background:${c.color}"></i>${c.name}`;
      d.onclick=()=>{const first=TOPICS.find(t=>t.cluster===k);if(first)goTo(first.id);};$('legend').appendChild(d);});
    window.Lab.init(lab);
    resize();onLayout();setZoom(0.9);
    $('loading').classList.add('hide');
    requestAnimationFrame(tick);
  }catch(err){
    console.error(err);
    const local=location.protocol==='file:';
    $('loadMsg').innerHTML=local
      ? 'Browsers block loading the topic data when the page is opened directly from a file.<br><br>Open it from GitHub Pages, or preview it locally by running <code>python -m http.server 8000</code> in this folder and visiting <code>http://localhost:8000</code>.'
      : 'Could not load the topic data (<code>'+String(err.message).replace(/</g,'&lt;')+'</code>). Check that the <code>data</code> folder was uploaded with the site.';
    document.querySelector('#loading .spinner').style.display='none';
  }
}
start();
setTimeout(()=>$('hint').classList.add('gone'),7000);
})();
