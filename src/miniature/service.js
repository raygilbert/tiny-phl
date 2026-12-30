// A shared pool keeps draw cost proportional to kinds of equipment, independent of the number of gates.
const fleet=new Map(),serviceRecords=[],serviceMatrix=new THREE.Matrix4(),servicePose=new THREE.Object3D();
const fleetMat=mat('#ffffff',{vertexColors:true,roughness:.62});
function vehiclePart(name,pieces,n=1){
 const all=pieces.map(([x,y,z,w,h,d,color,tilt=0,shape='box'])=>{
  const base=shape==='wheel'?new THREE.CylinderGeometry(.5,.5,1,10).rotateX(Math.PI/2):
   shape==='head'?new THREE.SphereGeometry(.5,8,6):new THREE.BoxGeometry();
  const geo=base.toNonIndexed().scale(w,h,d).rotateZ(tilt).translate(x,y,z);
  const c=C(color),attr=[];
  for(let j=0;j<geo.attributes.position.count;j++)attr.push(c.r,c.g,c.b);
  geo.setAttribute('color',new THREE.Float32BufferAttribute(attr,3));return geo
 });
 const obj=new THREE.InstancedMesh(mergeGeometries(all),fleetMat,n*serviceStands.length);
 obj.instanceMatrix.setUsage(THREE.DynamicDrawUsage);obj.frustumCulled=false;
 obj.receiveShadow=obj.castShadow=true;obj.count=0;scene.add(obj);fleet.set(name,obj)
}
function createServices(){
 const tire=(x,z,r)=>[x,r+.14,z,r*2,r*2,.25,'#1d2833',0,'wheel'];
 const car=[[0,.82,0,3.42,.76,1.77,'#f4f2e7'],[-.46,1.61,0,1.52,.89,1.55,'#285876'],
  [-.46,2.12,0,1.72,.15,1.72,'#fcfbef'],[-.46,2.3,0,.18,.23,.2,'#ffb220'],[0,.63,0,3.6,.18,1.85,'#df9618']];
 for(const sd of [-1,1]){
  car.push([1.71*sd,.48,0,.19,.22,1.82,'#38434b'],[-.46+sd*.69,1.64,0,.09,.94,1.61,'#edeee8'],
   [-1.72,.98,.64*sd,.07,.18,.23,'#ffedcc']);
  for(const end of [-1,1])car.push(tire(1.12*sd,.83*end,.42),[1.12*sd,.56,.98*end,.42,.42,.05,'#a7b2b9',0,'wheel'])
 }
 vehiclePart('tractor',car,2);
 const wagon=[[0,.68,0,2.96,.23,1.65,'#f2efe8'],[0,1.3,0,2.76,1.12,1.55,'#1c537d'],
  [0,1.92,0,2.94,.12,1.72,'#f5f0db'],[-2,.56,0,1.2,.1,.1,'#46555a']];
 for(const sd of [-1,1]){
  wagon.push([sd*1.34,1.28,0,.1,1.2,1.65,'#f6f1e9'],[0,1.44,.79*sd,2.8,.065,.055,'#9dbbd2']);
  for(const end of [-1,1])wagon.push(tire(.91*sd,.8*end,.31))
 }
 vehiclePart('cart',wagon,3);
 const belt=[[0,.85,0,5.3,.56,1.76,'#eaaa17'],[0,1.72,0,6.68,.14,1.22,'#24303b',-.21],[-2,1.48,0,.38,1.36,.78,'#94a3a8']];
 for(const sd of [-1,1])belt.push([0,1.75,.65*sd,6.78,.25,.1,'#fdb928',-.21],tire(-1.9,.84*sd,.39),tire(1.9,.84*sd,.39));
 vehiclePart('loader',belt);
 for(const [k,c] of ['#c64a31','#3385a2','#3c4449'].entries())
  vehiclePart('case'+k,[[0,.19,0,.77,.38,.53,c],[0,.39,0,.17,.05,.08,'#19282e']]);
 vehiclePart('vest',[[0,1.22,0,.36,.61,.48,'#d9ed34'],[0,1.14,0,.38,.089,.5,'#fffde2'],
  [0,1.7,0,.29,.39,.31,'#a96a4a',0,'head'],[0,1.85,0,.38,.16,.37,'#ffc727',0,'head'],[.12,1.84,0,.27,.045,.29,'#ffc328']],2);
 vehiclePart('leg',[[0,-.34,0,.16,.76,.17,'#182d45'],[.055,-.72,0,.28,.15,.18,'#222429']],4);
 vehiclePart('arm',[[0,-.26,0,.14,.51,.14,'#324865'],[0,-.56,0,.14,.15,.14,'#fd9c29']],4);
 const sleeve=[[.45,0,0,.9,2.8,3.05,'#b7c6c9'],[.49,1.42,0,.97,.12,3.23,'#eff3ec'],[.94,0,0,.12,2.96,3.17,'#232c39']];
 for(let j=0;j<7;j++)sleeve.push([.065+j*.12,0,0,.009,2.84,3.09,'#677583']);
 vehiclePart('sleeve',sleeve);
 const bridges=DET.bridge.map(f=>dq(f).at(-1)).filter(Boolean);
 for(const [i,g] of serviceStands.entries()){
  const [x,v]=g.P,[u,b]=g.ns;
  const basis=new THREE.Matrix4().makeRotationY(Math.atan2(b,u)).setPosition(x,0,-v);
  let near=null,cost=20;
  if(!g.cargo)for(const [bx,by] of bridges){
   const t=(bx-x)*u+(by-v)*b,s=-(bx-x)*b+(by-v)*u;
   if(s>-.85)continue;
   const dist=Math.hypot(t-6,s+4);
   if(dist<cost){cost=dist;near=[t,s]}
  }
  serviceRecords.push({g,basis,near,i,centre:P3(x,v,3),last:null,started:0,phase:'idle'})
 }
}
function emitPart(rec,key,x,y,s,yaw=0,roll=0,sx=1,sy=1,sz=1){
 const m=fleet.get(key);
 servicePose.position.set(x,y,-s);servicePose.rotation.set(0,yaw,roll,'YXZ');servicePose.scale.set(sx,sy,sz);
 servicePose.updateMatrix();serviceMatrix.multiplyMatrices(rec.basis,servicePose.matrix);
 m.setMatrixAt(m.count++,serviceMatrix)
}
function groundCrew(rec,t,s,heading,reach,wave){
 emitPart(rec,'vest',t,0,s,heading);
 for(const sd of [-1,1]){
  const side=(y,offset,k,rot)=>emitPart(rec,k,t+Math.sin(heading)*sd*offset,y,s-Math.cos(heading)*sd*offset,heading,rot);
  side(.93,.12,'leg',0);
  side(1.46,.29,'arm',wave&&sd>0?2.3+Math.sin(5*SIMT)*.44:.21+reach*1.12)
 }
}
function serviceFrame(){
 for(const m of fleet.values())m.count=0;
 for(const rec of serviceRecords){
  const {g,near,i}=rec,p=g.occ,atGate=mode==='sim'&&p?.kind==='gate'&&p.gate===g;
  if(rec.last!==p||rec.parked!==atGate){
   rec.started=rec.last===null&&SIMT<2?-45-i*3:SIMT;
   rec.last=p;rec.parked=atGate
  }
  const age=SIMT-rec.started,remaining=atGate?p.dwell:0;
  rec.phase=!atGate?'idle':remaining<24?'clear':age<12?'dock':'load';
  const distance=camera.position.distanceTo(rec.centre);
  if(distance>profiles[qualityLevel].range*.78||!atGate)continue;
  const ty=TYPES[p.type]||TYPES.A320,shape=acShape(p.type);
  const parked=parkK(g,p.type);
  if(parked===null)continue;
  const len=ty[1],radius=shape.D*.5,nose=parked-len/2;
  if(!Number.isFinite(nose)||len<17||shape.k==='heli')continue;
  const lead=nose+Math.min(shape.nose*shape.D,len*.32)+.45;
  const dock=THREE.MathUtils.smoothstep(Math.min(age,remaining),1,10);
  if(near&&dock>.02&&!p.cargo){
   const [u,s]=near,dx=lead-u,dz=-radius-s,L=Math.hypot(dx,dz);
   if(L>.5&&L<15)emitPart(rec,'sleeve',u,4.46,s,Math.atan2(dz,dx),0,L*dock)
  }
  if(remaining<4)continue;
  // The first wagon stops at the low end of the belt, with the tractor one drawbar ahead.
  const hold=nose+Math.min(8.6,len*.26),belt=radius+3.56,lane=belt+4.7;
  const cycle=Math.max(0,age-17)%54;
  const travel=Math.max(THREE.MathUtils.smoothstep(Math.abs(cycle-27),11,26),
   1-THREE.MathUtils.smoothstep(remaining,17,24));
  const tractor=hold-4+travel*Math.min(16,Math.max(10,g.reach-20));
  emitPart(rec,'tractor',tractor,0,lane);
  for(let j=1;j<=3;j++)emitPart(rec,'cart',tractor+j*4,0,lane);
  if(distance>profiles[qualityLevel].service)continue;
  const loader=belt+2*(1-THREE.MathUtils.smoothstep(Math.min(age,remaining),4,17));
  const lift=clamp((radius+shape.gh-.7)/2.42,.79,1.54);
  emitPart(rec,'loader',hold,0,loader,Math.PI/2,0,1,lift,1);
  // Each handoff starts at the bottom. Leave enough stopped time to empty the belt before moving.
  let reach=0;
  if(rec.phase==='load'&&travel===0){
   const interval=1.75,duration=3*interval;
   for(let j=0;j<9;j++){
    const elapsed=cycle-(18+j*interval);
    if(remaining+elapsed<24+duration)continue;
    if(Math.abs(elapsed)<.85)reach=1-THREE.MathUtils.smoothstep(Math.abs(elapsed),0,.85);
    if(elapsed<0||elapsed>=duration)continue;
    const t=(elapsed/duration-.5)*6.1;
    emitPart(rec,'case'+(j%3),hold,(1.82+t*.21)*lift,loader-t,Math.PI/2,-.21)
   }
  }
  groundCrew(rec,hold+1.08,belt+3.35,Math.PI-.48*reach,reach,false);
  groundCrew(rec,nose+2.45,Math.min(lane-1,5.4),0,0,cycle<7||remaining<24);
  if(!g.cargo&&remaining<=24)emitPart(rec,'tractor',nose-2,0,Math.max(0,remaining-10)*.36)
 }
 for(const m of fleet.values()){
  m.visible=m.count>0;
  if(m.visible){m.instanceMatrix.needsUpdate=true;m.castShadow=qualityLevel>0&&sun.castShadow}
 }
}
