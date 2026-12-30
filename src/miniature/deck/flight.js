// Flight instruments use the same aircraft, scene and clock as the outside view.
const still=matchMedia('(prefers-reduced-motion: reduce)').matches===true;
const skies=['day','gold','night','rain','snow','auto'];
let clock=0,expanded=false,lastDraw=-Infinity,lastSample=null,fan,vertical=0;
let height,impact=0,zoom=0;
function enter(){
 lastDraw=-Infinity;lastSample=null;fan=null;vertical=zoom=impact=0;height=follow.alt;
 map(false);hideHint();syncSky()
}
function motion(eye,p,dt){
 clock+=dt;
 if(still)return 0;
 if(height>0&&p.alt===0&&p.spd>30&&!p.live)impact=1;
 height=p.alt;
 impact*=Math.exp(-dt*3.6);
 const roll=p.alt<.1?clamp(p.spd/66,0,1):0;
 eye.y+=.006*Math.sin(clock*17)+.025*Math.sin(clock*46)*roll-.095*impact;
 return .00055*Math.sin(clock*5.4)-.006*impact
}
function readings(p){
 const u=planeObj.get(p).userData,leg=p.legs?.[p.li],rw=leg?.glide||leg?.takeoff||leg?.roll;
 const name=rw?.name||'',air=p.alt>1;
 const phase=leg?.glide?'FINAL '+name:leg?.roll?'ROLL '+name:leg?.takeoff?(air?'CLIMB':'T/O '+name):
  p.kind==='gate'?'PARKED':air?(p.vs>1?'CLIMB':p.vs<-1?'DESCENT':'FLIGHT'):p.spd>.2?(leg?.rev?'PUSHBACK':'TAXI'):'STOPPED';
 const gs=kt(p.spd),alt=Math.round(p.alt*3.28084),hdg=Math.round(ckSt.hdg)%360;
 const dt=lastSample?SIMT-lastSample.t:0;
 if(p.live)vertical=(p.vs||0)*196.85;
 else if(dt>0){
  const raw=(p.alt-lastSample.alt)/dt*196.85;
  vertical=p.alt===0?0:lerp(vertical,clamp(raw,-6000,6000),1-Math.exp(-dt*6))
 }
 lastSample={alt:p.alt,t:SIMT};
 // Ease simulated takeoff thrust back to climb power as the aircraft gains height.
 const climb=94-6*THREE.MathUtils.smoothstep(p.alt,5,140)-5*THREE.MathUtils.smoothstep(p.alt,140,800);
 const target=p.kind==='gate'?0:air?(p.kind==='dep'?climb:p.vs>1?88:leg?.glide||p.vs< -1?48:62):
  p.spd>35?(leg?.takeoff?94:68):p.spd>.5?27:21;
 fan=fan==null?target:lerp(fan,target,1-Math.exp(-dt*1.6));
 const type=p.live&&p.tknown===false?'----':p.type;
 let label='KPHL',range=(Math.hypot(p.u,p.v-VM)/1852).toFixed(1)+' NM';
 if(leg?.glide){label='TO TD';range=(Math.max(0,leg.len-p.s)/1852).toFixed(2)+' NM'}
 else if(rw){label='RWY LEFT';range=Math.round(Math.max(0,rw.d*((rw.d<0?rw.rw.a:rw.rw.b)[0]-p.u)))+' M'}
 else if(!air&&p.gate?.ref){label='STAND';range=p.gate.ref}
 const ports=u.g.ports?.length||1;
 return {p,phase,gs,alt,hdg,vs:Math.round(vertical/10)*10,pitch:ckSt.pitch,roll:ckSt.roll,
  name,label,range,gear:u.gear.visible,gearMoving:u.gear.visible&&u.gear.scale.y<1,
  fixed:u.g.gearFixed,flaps:u.bFlaps?.morphTargetInfluences[0],
  fan,engines:clamp(ports,1,4),jet:u.g.o.k==='jet',type,flight:p.num||p.reg||'PHL'}
}
function map(on){
 expanded=on;lastDraw=-Infinity;
 el('mapFD').setAttribute('aria-pressed',String(on))
}
function back(){if(expanded)map(false);else setCam('follow')}
function syncSky(){
 for(const k of skies)el(k+'FD').setAttribute('aria-pressed',String(appearance===k));
 el('skyFD').value=appearance
}
function choose(k){setAppearance(k);syncSky();lastDraw=-Infinity}
function bind(){
 for(const k of skies)el(k+'FD').onclick=()=>choose(k);
 el('skyFD').onchange=e=>choose(e.target.value);
 el('mapFD').onclick=()=>map(!expanded);
 el('exitFD').onclick=()=>setCam('follow');
 el('speedFD').onclick=()=>document.querySelector('[data-s="'+(speed===1?4:speed===4?12:1)+'"]').click();
 const wide=el('wideFD');
 wide.hidden=!document.fullscreenEnabled;
 wide.onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{wide.hidden=true}
 };
 document.addEventListener('fullscreenchange',()=>wide.setAttribute('aria-pressed',!!document.fullscreenElement));
 addEventListener('keydown',e=>{
  if(camMode!=='cockpit'||tv.on||e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.target?.tagName==='SELECT')return;
  if(e.key.toLowerCase()==='m')map(!expanded);
  if(/^[0-5]$/.test(e.key))choose(e.key==='0'?'auto':skies[+e.key-1])
 })
}
function arrival(){
 if(!tvArr(2,Infinity).length)el('exploreBtn').onclick();
 el('arrivalRide').onclick()
}
function write(id,value){if(el(id).textContent!==value)el(id).textContent=value}
function draw(now){
 const W=innerWidth,H=innerHeight;
 const D=Math.min(2,devicePixelRatio||1,Math.sqrt(4400000/(W*H)));
 const tone=rain.visible?'rain':NIGHT>.48?'night':lightState.gold>.4?'gold':'day';
 const key=[W,H,D,tone].join('/');
 if(key!==geometryKey){
  pal=palettes[tone];dark=tone==='night'||tone==='rain';
  L=geometry(W,H);L.dpr=D;
  el('deckUI').style.setProperty('--top',L.top+'px');el('deckUI').style.setProperty('--bottom',L.bottom+'px');
  ckC.width=Math.round(W*D);ckC.height=Math.round(H*D);
  frameArt=cacheArt();if(rain.visible)seedDrops();geometryKey=key
 }else if(now-lastDraw<1000/32)return;
 lastDraw=now;
 g=ckX;g.setTransform(D,0,0,D,0,0);g.clearRect(0,0,W,H);
 glass();g.drawImage(frameArt,0,0,W,H);
 const data=readings(follow);
 strip(data);screen(L.rects[0],data,primary);screen(L.rects[1],data,chart);
 if(!L.small)screen(L.rects[2],data,systems);
 if(expanded){
  box(0,L.top,W,H-L.top-L.bottom,'#030914ae');
  const h=Math.min(H-L.top-L.bottom-32,W*1.16,760),w=Math.min(W-28,h*1.32);
  const x=(W-w)/2,y=(H+L.top-L.bottom-h)/2;
  box(x-7,y-7,w+14,h+14,pal.low,9,pal.rim);screen({x,y,w,h},data,chart,true)
 }
 write('phaseFD',status(follow)||data.phase);write('flightFD',data.flight);write('typeFD',data.type);
 write('speedFD',speed+'×');el('speedFD').hidden=mode!=='sim';
 write('sourceFD',mode==='sim'?'SIM':REPLAY?'REPLAY':feedState==='retry'?'DELAY':'LIVE')
}
return {enter,motion,draw,back,bind,arrival};
