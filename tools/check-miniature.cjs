// Offline scene regression check. Loads the actual game module with a canvas and no GPU.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createCanvas,Path2D,Image,DOMMatrix}=require('@napi-rs/canvas');
const warn=console.warn;
console.warn=(msg,...args)=>{if(!String(msg).includes('already non-indexed'))warn(msg,...args)};
const THREE=require('../src/vendor/phl-three.mjs');
const html=fs.readFileSync('index.html','utf8');
const maps=JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
const decode=name=>Buffer.from(maps[name].split(',')[1],'base64').toString();
const moduleSrc=html.split('<script type="module">').pop().split('</script>')[0];
new vm.Script(moduleSrc.replace(/^import .*$/gm,''));
if(vm.SourceTextModule){
 const modules=Object.fromEntries(Object.keys(maps).map(k=>[k,new vm.SourceTextModule(decode(k),{identifier:k})]));
 new vm.SourceTextModule(moduleSrc).link(k=>modules[k]).then(()=>console.log('Linked offline modules'))
}
const {ctx,stub,doc}=require('./core-harness.mjs').pageContext('index.html');
const configs=[[390,844,3],[820,1180,2],[1920,1080,2],[1366,768,1],[844,390,2],[320,568,2],[942,700,2],[360,800,3],[568,320,2]];
const level=Number(process.argv[3]||1),[width,height,dpr]=configs[level];
const el={},cv=createCanvas(width,height);cv.style={};cv.addEventListener=()=>{};cv.getRootNode=()=>doc;
el.dataSummary={textContent:''};el.mode={textContent:'Simulated aircraft'};
const get=doc.getElementById;
doc.getElementById=id=>el[id]??=(id==='data'?get(id):id==='gl'?cv:id==='ckc'?createCanvas(width,height):stub());
doc.createElement=name=>name==='canvas'?createCanvas(4,4):stub();
doc.hidden=false;
const OrbitControls=new Function('THREE',decode('three/addons/controls/OrbitControls.js')
 .replace("from 'three';","=THREE;").replace("import {","const {").replace("export { OrbitControls };","return OrbitControls;"))(THREE);
const rendererStub=stub();
let density=1;
rendererStub.setPixelRatio=v=>density=v;
rendererStub.setSize=(w,h)=>{cv.width=Math.floor(w*density);cv.height=Math.floor(h*density)};
Object.assign(ctx,{console,Math:Object.create(Math),Path2D,Image,DOMMatrix,performance,Float32Array,Float64Array,Uint8Array,Uint16Array,Uint32Array,THREE,
 ...require('../src/vendor/phl-util.mjs'),...require('../src/vendor/round.mjs'),innerWidth:width,innerHeight:height,devicePixelRatio:dpr,level,OrbitControls,rendererStub,assert,URL});
for(const m of moduleSrc.matchAll(/labEl\('([a-zA-Z]+)'\)/g)){
 assert.equal(html.split('id="'+m[1]+'"').length,2,m[1]+' must exist exactly once')
}
const scenario=process.argv[2]||'sim';
const variants={missing:'?replay',phan:'?ride=phan&sky=gold',sim:'?stats=1',replay:'?replay',file:'?replay',outage:'?live',live:'?live',link:'?cam=wide&t=21:30&hud=0',preset:'?view=gate&sky=rain&orbit=1',santa:'?santa&holiday=1&t=19:00'};
assert(Object.hasOwn(variants,scenario));
for(const m of html.matchAll(/id="(\w+FD)"/g)){
 el[m[1]]={setAttribute(){},style:{},hidden:false,textContent:''}
}
const params=variants[scenario]+'&quality='+Math.min(level,2);
Object.assign(ctx.location,{protocol:scenario==='file'?'file:':'https:',pathname:'/tiny-phl/index.html',search:params});
const flags=new Set(params.includes('hud=0')?['clean-shot']:[]);
doc.body.classList={contains:k=>flags.has(k),add:(...xs)=>xs.forEach(k=>flags.add(k)),remove:(...xs)=>xs.forEach(k=>flags.delete(k)),
 toggle:(k,yes=!flags.has(k))=>{if(yes)flags.add(k);else flags.delete(k);return yes}};
const sample=JSON.parse(fs.readFileSync('replay/phl-traffic.json','utf8'));
el.bundledReplay={textContent:html.split('<script id="bundledReplay" type="application/json">')[1].split('</script>')[0]};
assert.deepEqual(JSON.parse(el.bundledReplay.textContent),sample);
el.experiences={open:false,querySelector:()=>stub(),showModal(){this.open=true},close(){this.open=false}};
el.skyChoice={selectedOptions:[{textContent:'Preset'}]};
el.exploreBtn={click(){this.onclick()}};
const traffic=sample.frames[0].ac.map(row=>Object.fromEntries(sample.fields.map((k,i)=>[k,row[i]])));
const requests=[];
ctx.fetch=async url=>{
 requests.push(url);
 if(scenario==='outage'||scenario==='missing')throw new Error('offline');
 const data=url.includes('phl-traffic.json')?sample:url.includes('atis')?sample.atis:url.includes('weather.gov')?
 {features:[{properties:{rawMessage:'KPHL 121410Z 27005KT 4SM -RA BKN020 09/06 A2999'}}]}:{aircraft:traffic};
 return {ok:true,json:async()=>data}
};
let seed=119;
ctx.Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const simulatedDate=scenario==='santa'?Date.UTC(2026,11,24,15,10):Date.UTC(2026,4,12,14,10);
ctx.Date=class extends Date{constructor(...args){super(...(args.length?args:[simulatedDate]))}static now(){return simulatedDate}};
Object.assign(ctx,{scenario,requests,sample});
const src=moduleSrc.slice(moduleSrc.indexOf('const D=JSON.parse('),moduleSrc.indexOf('/* get every shader ready'))
 .replace('return {enter,motion,draw,back,bind,arrival}', 'return {enter,motion,draw,back,bind,arrival,geometry,readings}')
 .replace(/renderer=new THREE.WebGLRenderer\(.*?\)\}/,'renderer=rendererStub}')
 .replace('function hqEnv(){','function hqEnv(){return new THREE.Texture();');
vm.runInContext(src,ctx,{filename:'airport.js'});
setImmediate(async()=>{
 if(scenario==='missing'||scenario==='outage'||scenario==='live'){
  await vm.runInContext(fs.readFileSync(__dirname+'/check-feeds.js','utf8'),ctx,{filename:'check-feeds.js'});
  if(scenario==='missing')return
 }
 if(process.argv.includes('--tv')){
  vm.runInContext(fs.readFileSync(__dirname+'/check-tv.js','utf8'),ctx,{filename:'check-tv.js'});
  return
 }
 if(scenario==='phan'){
  vm.runInContext(fs.readFileSync(__dirname+'/check-details.js','utf8'),ctx,{filename:'check-details.js'});
  return
 }
 if(process.argv.includes('--framing')){
  vm.runInContext(fs.readFileSync(__dirname+'/check-framing.js','utf8'),ctx,{filename:'check-framing.js'});
  return
 }
 await vm.runInContext(`(async()=>{

let tRun=performance.now();last=tRun;
function advance(n,dt=45){for(let i=0;i<n;i++)frame(tRun+=dt)}
advance(4);
assert.equal(qualityLevel,Math.min(level,2));
assert(planes.length>0);
assert.equal(serviceRecords.length,GATES.length+UPSG.length);
assert.equal(isCinematic(),scenario==='sim'||scenario==='preset');
if(REPLAY){
 assert.equal(requests.length,scenario==='file'?0:1);
 assert(mode==='live'&&wxRec&&FLOW.rec);
 assert.equal(curMetar,sample.metar);
 assert(planes.every(p=>p.live));assert.equal(fleet.get('vest').count,0);
 assert.equal(rec.frames.length,sample.frames.length);
 recT0-=1000*(rec.frames.at(-1).t+rec.interval+1);await tryLive();assert(recLoop>=1);assert(planes.length>0&&planes.every(p=>p.live));advance(2)
}else if(scenario==='outage'){
 assert.equal(mode,'sim');assert(!wxLive);assert.equal(curMetar,D.metar)
}else{
 assert(wxLive&&FLOW.atis);assert.equal(mode,scenario==='live'?'live':'sim');
 if(scenario==='live')assert(planes.every(p=>p.live));
 if(scenario==='link'){assert(document.body.classList.contains('clean-shot'));assert(NIGHT>.9);assert(tween)}
 if(scenario==='santa'){santaGo();advance(3);assert(santa&&HOLIDAY&&NIGHT>.9)}
 if(scenario==='preset'){assert.equal(appearance,'rain');assert.equal(labView,'gate');assert(controls.autoRotate)}
}
console.log('PASS startup',scenario,level,planes.length,'planes',TRV.length,'trains');
if(scenario==='sim'){
 assert.equal(labView,'pier');assert.equal(appearance,'auto');
 assert(rain.visible&&bWet.value===1&&NIGHT<.1);
 assert(airportRoads.length>0);
 const initialState=JSON.stringify([lastM,FLOW,deiceOn,T_SHIFT]);
 for(const k of Object.keys(appearances))setAppearance(k);
 assert.equal(JSON.stringify([lastM,FLOW,deiceOn,T_SHIFT]),initialState);
 window.__onWx('KPHL 121410Z 26005KT 10SM CLR 12/06 A3000');
 assert(precip.visible);setAppearance('auto');assert(!precip.visible&&!rain.visible);
 setWx('KPHL 121410Z 26005KT 2SM -SN OVC008 M01/M04 A3000');advance(1);
 assert(precip.visible&&deiceOn&&bFrost.value>0);
 setWx('KPHL 121410Z 26005KT 10SM FEW030 12/06 A3000');advance(1);
 assert(!deiceOn&&!precip.visible);
 labEl('cinemaMenu').onclick();assert(labEl('experiences').open);labEl('experiences').close();
 toggleControls();assert(document.body.classList.contains('clean-shot'));toggleControls();
 labEl('nextView').onclick();assert.equal(labView,'gate');labEl('prevView').onclick();assert.equal(labView,'pier');
 labEl('orbit').onclick();assert(controls.autoRotate);controls.dispatchEvent({type:'start'});assert(!controls.autoRotate);
 const shader=()=>({uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader});
 for(const m of [roofMat,grassMat,concreteMat,asphaltMat,...airportRoads,waterMat]){
  const s=shader();m.onBeforeCompile(s);
  assert(s.uniforms.bFrost||s.uniforms.bWet||s.uniforms.riverSun);
  if(s.uniforms.bWet)assert(s.vertexShader.includes('vGW=')&&s.fragmentShader.includes('float poolingB='))
 }
 renderer.capabilities.isWebGL2=true;renderer.extensions.has=()=>true;
 labEl('lens').onclick();advance(1);assert(lens.buffer.depthTexture.isDepthTexture);
 labEl('lens').onclick();assert.equal(lens,null);renderer.capabilities.isWebGL2=false;
 for(const k of Object.keys(SH)){
  const g=planeGeos(k);if(['veh','heli'].includes(g.o.k))continue;
  const kit=labFittings(g);
  for(const key of ['silver','wheels','panel','blade'])assert(kit[key].attributes.position.array.every(Number.isFinite),k+' '+key);
  if(kit.flaps)assert(kit.flaps.morphAttributes.position[0].array.every(Number.isFinite));
  assert(kit.fanPos.flat().every(Number.isFinite))
 }
 const cpu=[];let checked=0;
 for(const skyName of Object.keys(appearances)){
  setAppearance(skyName);
  for(const key of Object.keys(viewsB)){
   labCamera(key,true);
   advance(1);
   for(let i=0;i<3;i++){
    const start=performance.now();advance(1,20);
    scene.updateMatrixWorld();camera.updateMatrixWorld();cpu.push(performance.now()-start)
   }
   assert(camera.position.toArray().every(Number.isFinite));assert(!tween);
   assert.equal(rain.visible,skyName==='rain');assert.equal(precip.visible,skyName==='snow');
   assert.equal(bWet.value,Number(skyName==='rain'));
   assert.equal(bFrost.value>0,skyName==='snow');
   assert.equal(sun.castShadow,['auto','gold','day'].includes(skyName));
   for(const m of fleet.values()){
    assert(m.count<=m.instanceMatrix.count);
    assert(m.instanceMatrix.array.subarray(0,16*m.count).every(Number.isFinite))
   }
   checked++
  }
 }
 assert.equal(checked,96);
 cpu.sort((a,b)=>a-b);
 console.log('PASS views',checked,innerWidth,innerHeight,'CPU ms',cpu[144].toFixed(2),cpu[273].toFixed(2));
 labCamera('gate');advance(35,90);assert(!tween);
 const recGate=serviceRecords.find(r=>r.parked&&r.g.ref.startsWith('B'));assert(recGate);
 const g0=recGate.g,p0=g0.occ,wait=p0.dwell;
 p0.dwell=14;serviceFrame();assert.equal(recGate.phase,'clear');
 g0.occ=null;serviceFrame();assert.equal(recGate.phase,'idle');
 g0.occ=p0;p0.dwell=100;serviceFrame();assert.equal(recGate.phase,'dock');
 recGate.started-=35;serviceFrame();assert.equal(recGate.phase,'load');
 // Inspect one stand's actual instance transforms from docking through two cart visits and clearance.
 const stands=serviceRecords.splice(0),eye=camera.position.clone(),start=SIMT;
 serviceRecords.push(recGate);camera.position.copy(recGate.centre);
 const part=key=>{
  const m=new THREE.Matrix4();fleet.get(key).getMatrixAt(0,m);
  return m.premultiply(recGate.basis.clone().invert())
 };
 const pos=key=>new THREE.Vector3().setFromMatrixPosition(part(key));
 const gestures=new Set();
 let worker,previous,loads=0,busy=false;
 for(let sec=0;sec<=120;sec+=.25){
  SIMT=start+sec;recGate.started=start;p0.dwell=125-sec;serviceFrame();
  assert.equal(fleet.get('cart').count,3);assert.equal(fleet.get('vest').count,2);
  const cart=pos('cart'),belt=pos('loader'),crew=pos('vest');
  const cases=['case0','case1','case2'].filter(key=>fleet.get(key).count);
  if(sec>=17&&p0.dwell>=17){
   worker??=crew;assert(crew.distanceTo(worker)<.01,'loader attendant pacing')
  }
  if(cases.length){
   assert(recGate.phase==='load'&&previous&&cart.distanceTo(previous)<.001,'bags on moving cart');
   assert(Math.abs(cart.x-belt.x)<.01&&Math.abs(belt.z-cart.z-4.7)<.1,'cart away from belt');
   for(const key of cases){
    assert.equal(fleet.get(key).count,1);
    assert(Math.abs(pos(key).x-belt.x)<.01);
    if(!busy)assert(pos(key).z<belt.z-2.6,'bag appeared mid-belt')
   }
   gestures.add(part('arm').elements[5].toFixed(2));
   if(!busy)loads++
  }
  busy=cases.length>0;previous=cart
 }
 assert.equal(loads,2);assert(gestures.size>3);assert(!busy);
 serviceRecords.splice(0,1,...stands);SIMT=start;camera.position.copy(eye);p0.dwell=wait;recGate.started=start-35;serviceFrame();
 exploreAirport();assert(!isCinematic());
 sel=p0;setCam('follow');advance(2);assert.equal(camMode,'follow');
 setCam('cockpit');advance(2);assert.equal(camMode,'cockpit');
 setCam('tower');advance(2);assert.equal(camMode,'tower');
 tvStart(false);advance(3);assert(tv.on);tvStop();showCinema(true);assert.equal(camMode,'free');
 setQuality('auto');applyQuality(1);labReset=0;
 for(let i=0;i<78;i++)updateQuality(500+i*45);
 assert.equal(qualityLevel,0);labReset=0;
 for(let i=0;i<1300;i++)updateQuality(6000+i*16);
 assert.equal(qualityLevel,1);
 console.log('PASS',Object.keys(SH).length,'aircraft definitions, cameras, services and adaptive graphics')
}
// Use the real module and 2D instrument canvas. Only the WebGL draw is stubbed.
if(['sim','replay','file','live','outage'].includes(scenario)){
 exploreAirport();
 const subject=planes.find(p=>p.alt>1&&planeObj.has(p))||planes[0];
 const initialMode=mode,original=appearance;
 const colors=new Set(),button=id=>document.getElementById(id+'FD');
 sel=subject;setCam('cockpit');advance(2);
 assert.equal(camMode,'cockpit');assert.equal(follow,subject);
 const state=JSON.stringify([lastM,FLOW,deiceOn,T_SHIFT]);
 for(const k of ['day','gold','night','rain','snow','auto']){
  button(k).onclick();advance(2);
  assert.equal(appearance,k);assert.equal(mode,initialMode);
  assert.equal(JSON.stringify([lastM,FLOW,deiceOn,T_SHIFT]),state);
  assert(planeObj.get(subject).visible);
  assert.equal(button('flight').textContent,subject.num||subject.reg||'PHL');
  assert.equal(button('speed').hidden,mode!=='sim');
  assert.equal(button('source').textContent,mode==='sim'?'SIM':REPLAY?'REPLAY':'LIVE');
  const G=deck.geometry(innerWidth,innerHeight);
  assert.equal(G.rects.length,innerWidth<620?2:3);
  for(const r of G.rects)assert(r.x>=0&&r.x+r.w<=innerWidth&&r.y+r.h<innerHeight-G.bottom);
  const x=Math.floor(ckC.width*.5),y=Math.floor((G.sill+G.rail*.3)*ckC.height/innerHeight);
  if(!['snow','auto'].includes(k))colors.add(String(ckX.getImageData(x,y,1,1).data));
  const d=deck.readings(subject);
  assert.equal(d.gs,kt(subject.spd));assert.equal(d.alt,Math.round(subject.alt*3.28084));
  assert.equal(d.gear,planeObj.get(subject).userData.gear.visible);
  assert.equal(d.name,subject.legs?.[subject.li]?.glide?.name||'');
  assert(Number.isFinite(d.hdg)&&Number.isFinite(d.pitch)&&Number.isFinite(d.vs));
  if(k==='rain')assert(rain.visible);
  button('map').onclick();advance(1);deck.back();advance(1);assert.equal(camMode,'cockpit')
 }
 assert.equal(colors.size,4);
 button('exit').onclick();advance(1);assert.equal(camMode,'follow');assert(!document.body.classList.contains('ckmode'));
 if(scenario==='sim'){
  deck.arrival();advance(2);assert.equal(camMode,'cockpit');
  const tracked=follow,leg=tracked.legs[tracked.li];assert(leg.glide);
  speed=12;
  for(let i=0;i<145&&tracked.li===0;i++)advance(1,100);
  assert.equal(tracked.alt,0);assert.equal(follow,tracked);
  assert(deck.readings(tracked).gear&&!deck.readings(tracked).gearMoving);
  assert.equal(deck.readings(tracked).vs,0);assert(tracked.legs[tracked.li].roll);
  speed=1;deck.back();assert.equal(camMode,'follow');
  {
   // Fly the reported CRJ9 on an actual takeoff leg. Sample both the deck and the exterior.
   const route=planes.find(p=>p.kind==='dep'&&p.legs.some(l=>l.takeoff));
   const outbound={...route,id:nextId++,type:'CRJ9',num:'AA 5410',gate:null,li:route.legs.findIndex(l=>l.takeoff),
    s:900,spd:68,alt:0,vs:0,begun:true,pause:0,waiting:null};
   planes.push(outbound);advance(1);sel=outbound;setCam('cockpit');speed=6;
   const sampleAt=height=>{
    for(let i=0;i<100&&outbound.alt<height;i++)advance(1,100);
    assert(outbound.alt>=height);assert.equal(follow,outbound);
    const d=deck.readings(outbound),u=planeObj.get(outbound).userData;
    assert.equal(d.gear,u.gear.visible);assert.equal(d.flaps,u.bFlaps.morphTargetInfluences[0]);
    assert.equal(d.gearMoving,u.gear.visible&&u.gear.scale.y<1);
    return d
   };
   advance(1,100);
   const roll=sampleAt(0),lift=sampleAt(25),climb=sampleAt(100),clean=sampleAt(360),high=sampleAt(600);
   assert(roll.gear&&!roll.gearMoving&&roll.flaps===.46&&roll.fan>93);
   assert(lift.gearMoving&&!climb.gear&&!clean.gear);
   assert(climb.flaps>0&&climb.flaps<roll.flaps&&clean.flaps===0);
   assert(roll.fan>climb.fan&&climb.fan>clean.fan&&clean.fan>high.fan);
   speed=1;deck.back()
  }
  const gate=planes.find(p=>p.kind==='gate');
  const shot=shotCockpit(gate);shot.start();advance(2);assert(shot.cam());
  camTV();assert(!document.body.classList.contains('ckmode'));setCam('overview')
 }
 setAppearance(original);
 console.log('PASS cockpit',scenario,innerWidth,innerHeight)
}
})()
`,ctx,{filename:'checks.js'})
})
