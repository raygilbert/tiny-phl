const labEl=id=>document.getElementById(id);
const isCinematic=()=>document.body.classList.contains('cinematic');
const bGate=()=>GATES.find(g=>g.ref==='B11'&&g.occ?.kind==='gate')||
 GATES.find(g=>g.ref.startsWith('B')&&g.occ?.kind==='gate')||GATES.find(g=>g.ref==='B11');
let labView='pier',labReset=0;
const viewsB={
 pier:()=>[[225,-156,109],[102,55,4]],
 gate:()=>{const g=bGate();if(!g)return viewsB.pier();
 const [x,y]=g.P,[a,b]=g.ns;return [[x+a*22-b*43,y+b*22+a*43,14],[x+a*18,y+b*18,5]]},
 ramp:()=>[[218,-80,24],[99,2,6]],
 wide:()=>[[-280,-370,99],[170,52,8]],
 aw:()=>pierShot(0),ae:()=>pierShot(1),c:()=>pierShot(3),d:()=>pierShot(4),e:()=>pierShot(5),f:()=>pierShot(6),
 tower:()=>[[760,735,157],[TOWER.u,TOWER.v,81]],
 cargo:()=>{const [x,v]=(UPSG.find(g=>g.occ?.kind==='gate'&&g.P[0]>-950)||UPSG[0]).P;return [[x+135,v+140,91],[x,v+10,6]]},
 hangar:()=>[[-1580,47,127],[-1800,190,12]],
 river:()=>[[770,-2140,282],[120,-1250,25]],city:cityShot,
 field:()=>[[2490,-3100,2050],[0,-20,0]]
};
function labCamera(k,snap=false){
 labView=k;
 labEl('scenePick').value=k;
 if(tv.on)tvStop();
 setCam('free');follow=null;tween=null;
 const [a,b]=viewsB[k](),pos=P3(...a),target=P3(...b);
 const minAspect=k==='gate'?1.48:k==='city'?1.34:1.22;
 if(camera.aspect<minAspect)pos.sub(target).multiplyScalar(Math.min(3.75,minAspect/camera.aspect)).add(target);
 if(snap){camera.position.copy(pos);controls.target.copy(target);controls.update()}else {
  const distance=camera.position.distanceTo(pos);
  flyTo(pos,target,clamp(distance/1700,1.18,2.65));
  tween.lift=Math.min(1050,distance*.21)
 }

 labRestart();
}
function exploreAirport(){
 changeOrbit(false);
 document.body.classList.remove('cinematic','clean-shot');
 labEl('showViews').hidden=true;
 dismissWelcome();showSel()
}
function showCinema(snap=false){
 if(!snap)dismissWelcome();
 document.body.classList.add('cinematic');
 labCamera(labView,snap);
 if(QS.get('hud')==='0'&&snap)labEl('showViews').hidden=true
}
function toggleControls(){
 if(!isCinematic()||labEl('experiences').open)return;
 labEl('showViews').hidden=!document.body.classList.toggle('clean-shot')
}
const measureFrames=QS.get('stats')==='1';
let firstDraw=null,statsLast=0,statsRead=0,clockAt=-Infinity;
const intervals=[];
const clockFormat=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit'});
function labRestart(){
 labReset=performance.now()+2200;intervals.length=0;statsLast=0
}
function readStats(now){
 if(measureFrames&&firstDraw===null)firstDraw=performance.now();
 if(now-clockAt>1000){
  const source=mode==='live'?(REPLAY?'Recorded':feedState==='retry'?'Delayed':'Live'):'Sim';
  labEl('miniClock').textContent=clockFormat.format(simNow()+T_SHIFT)+' · '+source;clockAt=now
 }
 if(!measureFrames||document.hidden||now<labReset)return;
 if(statsLast&&now>statsLast){intervals.push(now-statsLast);if(intervals.length>180)intervals.shift()}
 statsLast=now;
 if(now-statsRead<500||intervals.length<2)return;
 statsRead=now;
 const t=intervals.slice().sort((a,b)=>a-b),mean=t.reduce((s,n)=>s+n,0)/t.length;
 const r=renderer.info.render;
 labEl('stats').textContent=[
  (1000/mean).toFixed(1)+' FPS · '+t[Math.ceil(.95*t.length)-1].toFixed(1)+' ms p95',
  'First draw '+(firstDraw/1000).toFixed(2)+' s',
  profiles[qualityLevel].name+' · '+canvas.width+' × '+canvas.height,
  r.calls+' draws · '+(r.triangles/1e6).toFixed(2)+' M triangles',
  planes.length+' aircraft · '+TRV.length+' trains'
 ].join('\n')
}
function initViews(){
 labBuild();labLights();
 renderer.info.autoReset=false;
 setQuality(qualityMode);
 labEl('stats').hidden=!measureFrames;
 const requested=QS.get('view');
 if(Object.hasOwn(viewsB,requested))labView=requested;
 // Existing camera links, TV, Santa and recorded traffic keep their normal controls.
 if(!QS.has('cam')&&!QS.has('tv')&&!QS.has('santa')&&!QS.has('game')&&
    !QS.has('explore')&&QS.get('rare')!=='1'&&QS.get('guide')!=='1'&&(SRCMODE==='sim'||Object.hasOwn(viewsB,requested)))showCinema(true);
 setAppearance(QS.get('sky'));
 labEl('skyChoice').onchange=e=>{setAppearance(e.target.value);labEl('experiences').close()};
 labEl('quality').onchange=e=>setQuality(e.target.value);
 labEl('cinemaMenu').onclick=()=>labEl('exploreBtn').click();
 labEl('exploreAll').onclick=exploreAirport;
 labEl('backViews').onclick=()=>showCinema();
 labEl('scenePick').onchange=e=>labCamera(e.target.value);
 for(const [id,delta] of [['prevView',-1],['nextView',1]]){
  labEl(id).onclick=()=>{
   const keys=Object.keys(viewsB);
   labCamera(keys[(keys.indexOf(labView)+delta+keys.length)%keys.length])
  }
 }
 labEl('orbit').onclick=()=>changeOrbit(!controls.autoRotate);
 if(isCinematic()&&QS.get('orbit')==='1')changeOrbit(true);
 const lensBtn=labEl('lens');
 lensBtn.hidden=!lensSupported();
 lensBtn.setAttribute('aria-pressed',String(wantLens));
 lensBtn.onclick=()=>{
  wantLens=!wantLens;lensBtn.setAttribute('aria-pressed',String(wantLens));
  if(!wantLens&&lens){
   lens.buffer.dispose();lens.pass.children[0].material.dispose();lens.pass.children[0].geometry.dispose();lens=null
  }
  labRestart()
 };
 labEl('hideViews').onclick=labEl('showViews').onclick=toggleControls;
 addEventListener('keydown',e=>{
  if(e.key.toLowerCase()==='h'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))toggleControls()
 });
 addEventListener('resize',()=>applyQuality(qualityLevel));
 document.addEventListener('visibilitychange',labRestart);
 controls.addEventListener('start',()=>{changeOrbit(false);if(camMode==='free')tween=null})
}
