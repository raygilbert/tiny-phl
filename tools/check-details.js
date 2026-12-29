// Run against the actual bundled Three.js scene. WebGL drawing is stubbed.
{
 let time=performance.now();last=time;
 const run=n=>{for(let i=0;i<n;i++)frame(time+=50)};
 function ready(){
  assert(startOnTug&&PHAN&&PHAN.sit&&tugObj.visible&&phanObj.visible);
  assert(camMode==='follow'&&follow===PHAN&&!tween&&!isCinematic());
  camera.updateMatrixWorld();
  const focus=phanObj.position.clone();focus.y+=4;focus.project(camera);
  assert(Math.abs(focus.x)<.6&&Math.abs(focus.y)<.15&&focus.z<1)
 }
 ready();run(1);ready();run(25);ready();
 console.log('PASS PHAN ready before the first frame and followed from launch');
 showCinema(true);labCamera('city',true);setAppearance('gold');run(2);camera.updateMatrixWorld();
 const {shell,detail,materials,beacons}=SKYLINE;
 assert(detail.visible&&detail.children.every(m=>m.isInstancedMesh&&m.count>0));
 assert(shell.children.every(m=>m.castShadow&&m.receiveShadow));
 const streets=shell.children.find(m=>m.material===materials.street);
 const normals=streets.geometry.attributes.normal;
 let ups=0;
 for(let i=0;i<normals.count;i++){
  assert(normals.getY(i)>-.01);
  if(normals.getY(i)>.99)ups++
 }
 assert(ups>1000&&materials.blue.emissiveIntensity>0);
 for(const i of [0,1,2,3,beacons.length-1]){
  const p=new THREE.Vector3(...beacons[i]).project(camera);
  assert(Math.abs(p.x)<1&&Math.abs(p.y)<1&&p.z<1,'landmark outside frame '+i)
 }
 labCamera('field',true);setAppearance('snow');run(2);camera.updateMatrixWorld();
 assert(!detail.visible&&shell.children.every(m=>!m.castShadow));
 console.log('PASS Center City framing, roof orientation, shadows and airport detail culling');
 assert(precip.visible&&precip.children.length===3);
 const snap=()=>precip.children.map(layer=>{
  const {color,position}=layer.geometry.attributes,points=new Map();
  const cv=layer.material.map.image,ctx=cv.getContext('2d');
  assert(ctx.getImageData(32,32,1,1).data[3]>220);
  assert.equal(ctx.getImageData(1,1,1,1).data[3],0);
  for(let i=0;i<layer.geometry.drawRange.count;i++){
   if(color.getW(i)<.24)continue;
   const point=new THREE.Vector3().fromBufferAttribute(position,i).add(precip.position);
   const y=point.y;point.project(camera);
   if(Math.abs(point.x)<1&&Math.abs(point.y)<1&&Math.abs(point.z)<1)points.set(i,[point.x*innerWidth/2,point.y*innerHeight/2,y])
  }
  return points
 });
 const before=snap();run(10);camera.updateMatrixWorld();const after=snap();
 const moved=before.map((points,k)=>{
  let n=0;
  for(const [i,[x,y,h]] of points){
   const b=after[k].get(i);
   if(b&&b[2]<h-.45&&Math.hypot(b[0]-x,b[1]-y)>2)n++
  }
  assert(n>2,'static snow layer '+k);return n
 });
 console.log('PASS soft snow, visible flakes moving >2 px in 0.5 s per layer',moved);
 const near=precip.children.at(-1).geometry.attributes.position;
 const i=Array.from(after.at(-1).keys())[0],p=new THREE.Vector3().fromBufferAttribute(near,i);
 camera.position.x+=.25;updateSnow(0,0,0);
 assert(Math.abs(near.getX(i)-p.x+.25)<.001);
 setAppearance('day');exploreAirport();
 const bird=eagleGo();assert(bird.B.linc);
 let contacts=0,approach=0;
 for(let i=0;i<24000&&contacts<200;i++){
  eagleStep(.05);
  if(bird.stage!=='land'&&bird.stage!=='landed')continue;
  eagleUpdate(.05,0);
  for(const ankle of eagleObj.userData.feet){
   const p=perchObj.worldToLocal(ankle.getWorldPosition(new THREE.Vector3()));
   const clearance=p.y-.011*EG_SCALE-bird.B.ph;
   assert(clearance>-.001,'foot below bar');
   if(bird.stage==='landed'){
    assert(Math.abs(clearance)<.001&&Math.abs(p.x)<.001&&Math.abs(Math.abs(p.z)-.22)<.001)
   }
  }
  if(bird.stage==='landed')contacts++;else approach++
 }
 assert(approach>0&&contacts===200&&bird.fold>.99);
 console.log('PASS LINCOLN approach and two feet on perch through wing fold for 10 s')
}
