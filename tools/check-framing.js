// Run in the scene context from check-miniature.cjs with --framing.
// Measure base meshes in clip space. Exclude lighting sprites, ground shadows
// and extra shell layers displaced by shaders. This is a framing diagnostic.
let t0=performance.now();last=t0;
function run(n){for(let i=0;i<n;i++)frame(t0+=95)}
run(3);exploreAirport();
function bounds(o){
 const mat=new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
 const v=new THREE.Vector3(),m=new THREE.Matrix4(),box=new THREE.Box3();
 o.traverseVisible(obj=>{if(!obj.isMesh||!obj.geometry.attributes.position||obj.isInstancedMesh)return;
  const pos=obj.geometry.attributes.position;
  m.multiplyMatrices(mat,obj.matrixWorld);
  const count=obj.userData.shells?pos.count/(obj.userData.shells+1):pos.count;
  for(let i=0;i<count;i++)box.expandByPoint(v.fromBufferAttribute(pos,i).applyMatrix4(m))
 });
 const crop=box.min.x< -1||box.max.x>1||box.min.y< -1||box.max.y>1;
 const wh=box.getSize(v);
 return [crop?1:0,Math.round(wh.x*innerWidth*.5),Math.round(wh.y*innerHeight*.5)]
}
function check(name,root){
 run(24);
 const result=[];
 for(const sky of ['day','gold','night','rain']){
  setAppearance(sky);
  for(let j=0;j<3;j++){
   run(6);camera.updateMatrixWorld();scene.updateMatrixWorld();
   result.push(bounds(root));
   if(name==='PHAN')result.at(-1).push(bounds(tugObj)[0])
  }
 }
 assert(result.every(r=>r[1]>0&&r[2]>0));
 console.log(name,innerWidth,'clipped',result.reduce((a,r)=>a+r[0],0),'of 12',
 'horizontal',Math.min(...result.map(r=>r[1])),Math.max(...result.map(r=>r[1])),
 'vertical',Math.min(...result.map(r=>r[2])),Math.max(...result.map(r=>r[2])),
 'vehicle clipped',name==='PHAN'?result.reduce((a,r)=>a+r[3],0):'-')
}
sel=phanGo();phanUpdate(0,0);setCam('follow');check('PHAN',phanObj.userData.bob);
sel=eagleGo();eagleUpdate(0,0);setCam('follow');check('LINCOLN',eagleObj.userData.body);
santaGo();check('Santa',sleigh);
