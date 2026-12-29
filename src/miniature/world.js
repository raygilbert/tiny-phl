// Airfield dimensions are in metres. Building outlines use the same survey data as the traffic model.
const sceneryCells=[],forestCells=[],airportRoads=[];
const serviceStands=[...GATES,...UPSG];
const stands=serviceStands.filter((s,i,a)=>!a.slice(0,i).some(t=>Math.hypot(s.P[0]-t.P[0],s.P[1]-t.P[1])<5));
function canopy(fir){
 // Keep the low triangle count of distant woods, but shade their crowns from cool undersides to sunlit tips.
 const g=fir?mergeGeometries([new THREE.ConeGeometry(.86,1.66,6,1,true).translate(0,.03,0).toNonIndexed(),
   new THREE.ConeGeometry(.63,1.72,6,1,true).translate(0,.96,0).toNonIndexed()]):
  mergeGeometries([new THREE.IcosahedronGeometry(1,0),new THREE.IcosahedronGeometry(.74,0).translate(.38,.42,-.29)]);
 const p=g.attributes.position,colors=[];
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  const k=.95+.079*Math.sin(12*x-3*z+7*y);
  p.setXYZ(i,k*x,y,k*z);
  const t=clamp((y+.94)/2.1,0,1);
  colors.push(.48+t*.84,.61+t*.59,.67+t*.28)
 }
 g.computeVertexNormals();g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 return g
}
function plantRooms(t){
 if(t.k==='B')return;
 const h=HEIGHTS(t.k),P=t.p,sites=[];
 // Walk the interior side of long edges. All four corners and the centre must clear the parapet.
 for(let i=0;i<P.length;i++){
  const [x,y]=P[i],[X,Y]=P[(i+1)%P.length],L=Math.hypot(X-x,Y-y);
  if(L<24)continue;
  const u=(X-x)/L,v=(Y-y)/L,a=Math.atan2(v,u);
  for(let j=15;j<L-8;j+=37)for(const s of [-9,9]){
   const cx=x+j*u-s*v,cy=y+j*v+s*u,z=-cy;
   if(![[0,0],[6,3],[-6,3],[6,-3],[-6,-3]].every(([l,w])=>inPoly(cx+l*u-w*v,cy+l*v+w*u,P)))continue;
   if(sites.some(p=>Math.hypot(cx-p[0],cy-p[1])<21))continue;
   sites.push([cx,cy]);
   labShade(cx,z,18,11,h+.048,a);
   labBox(cx,h+.24,z,10,.44,4.6,'#697784',a);
   if(sites.length%3===0){
    labBox(cx,h+.64,z,9.6,.46,4.3,'#92bfd1',a,bGlass);
    for(let k=-4;k<=4;k+=2)labBox(cx+k*u,h+.89,z-k*v,.11,.13,4.5,'#e2e3da',a)
   }else{
    labBox(cx,h+1.21,z,8.4,1.65,4.12,'#bcc5c5',a);
    for(const y0 of [.8,1.16,1.52])labBox(cx,h+y0,z,8.52,.13,4.24,'#6d818b',a);
    for(const k of [-2,2]){
     labPost(cx+k*u,h+2.07,z-k*v,1.54,.12,'#465463');
     labPost(cx+k*u,h+2.16,z-k*v,.36,.13,'#b9c2bf')
    }
   }
  }
 }
}
function serviceBuildings(){
 for(const [kind,hh,outline] of DET.bldg){
  if(kind!==2&&kind!==1)continue;
  const P=dq(outline),h=hh/2;
  if(!P.length||h<5)continue;
  const [x0,y0]=P[0];
  if(kind!==2&&(y0>-820||y0< -1450||x0< -1550||x0>800))continue;

  for(let i=0;i<P.length;i++){
   const [x,y]=P[i],[X,Y]=P[(i+1)%P.length],L=Math.hypot(X-x,Y-y);
   if(L<10)continue;
   const a=Math.atan2(Y-y,X-x),cx=(x+X)/2,cz=-(y+Y)/2;
   labBox(cx,h+.18,cz,L,.45,.66,'#e4e1d7',a);
   labBox(cx,h*.83,cz,L,.85,.48,kind===2?'#285276':'#ae762c',a);

   if(L<29)continue;
   const bays=Math.max(1,Math.round(L/(kind===2?36:11))),w=L/bays;
   for(let j=0;j<bays;j++){
    const u=x+(j+.5)*w*Math.cos(a),z=-y-(j+.5)*w*Math.sin(a),dh=h*(kind===2?.74:.41);
    labBox(u,dh/2,z,w*.84,dh,.42,'#8a989f',a);
    labBox(u,dh*.77,z,w*.84,1.37,.56,'#6995a9',a,bGlass);
    for(const f of [-.42,0,.42])labBox(u+f*w*Math.cos(a),dh*.5,z-f*w*Math.sin(a),.24,dh,.64,'#d9ddd9',a);
    labBox(u,dh+.5,z,2.5,.18,1.46,'#fff6d7',a,bBulb);
    labShade(u,z,w*1.3,8,.16,a)
   }
  }
 }
 for(const g of UPSG){
  const [u,v]=g.ns,a=Math.atan2(v,u);
  for(let j=0;j<4;j++){
   const x=g.P[0]+(j*3-2)*u+11*v,z=-g.P[1]-(j*3-2)*v+11*u;
   labBox(x,.42,z,2.65,.62,2.2,'#3e4246',a);
   labBox(x,1.56,z,2.42,1.76,2.14,'#c7c7be',a);
   labBox(x,1.7,z,2.45,.42,2.2,'#593926',a);
   labBox(x,2,z,2.46,.11,2.21,'#e3a22d',a)
  }
 }
}
function towerDetails(){
 const group=TOWER.group,parts=[];
 const ring=(r,y,h)=>parts.push(new THREE.CylinderGeometry(r,r,h,32).translate(0,y,0));
 for(const [r,y,h] of [[6.9,13,1.3],[5.25,96,.8],[6.2,107,1.6],[10.55,112.65,.66],[11.4,121.14,.4],[9.6,123,.5]])ring(r,y,h);
 for(let i=0;i<24;i++){
  const a=i*Math.PI/12;
  parts.push(new THREE.BoxGeometry(.17,8.45,.23).rotateX(.12).translate(0,117,9.18).rotateY(a));
  parts.push(new THREE.BoxGeometry(.1,1.34,.1).translate(0,113.63,10.31).rotateY(a));
  if(i%4===0)parts.push(new THREE.CylinderGeometry(.064,.12,6+i*.12,6).translate(0,126,7.6).rotateY(a))
 }
 for(const y of [113.65,114.2])parts.push(new THREE.TorusGeometry(10.3,.066,4,40).rotateX(Math.PI/2).translate(0,y,0));
 const rail=new THREE.Mesh(mergeGeometries(parts),bMetal);rail.castShadow=true;group.add(rail);
 bEnv.add(group.children[3].material);
 const beacon=new THREE.Mesh(new THREE.SphereGeometry(.52,10,8),new THREE.MeshBasicMaterial({color:'#ff3521'}));
 beacon.position.y=137;group.add(beacon);group.userData.signal=beacon;
 const red=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:'#ff3020',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
 red.scale.set(9,9,1);beacon.add(red)
}
function distantCanopy(){
 const g=new THREE.OctahedronGeometry(1.12,0).scale(1,.98,1),p=g.attributes.position,shade=[];
 for(let i=0;i<p.count;i++){
  const y=p.getY(i);
  shade.push(.93+y*.21,.98+y*.19,.85+y*.14)
 }
 g.setAttribute('color',new THREE.Float32BufferAttribute(shade,3));
 return g
}
function airportDetails(){
 const farTrees=distantCanopy();
 TERM.forEach(plantRooms);serviceBuildings();towerDetails();
 for(const m of Object.values(SKYLINE.materials))if(m.metalness>.1)bEnv.add(m);
 for(const mesh of scene.children){
  if(mesh.userData.forest){
   forestCells.push(mesh);
   if(mesh.geometry.attributes.position.count===120&&mesh.material.vertexColors){
    mesh.userData.nearGeo=mesh.geometry;
    mesh.userData.farGeo=farTrees
   }
  }
  if(mesh.userData.artery)airportRoads.push(mesh.material)
 }
 for(const m of [facMat.hangar,facMat.ind,glassMat,...Object.values(wallMats)])bEnv.add(m);
 // Break up the smooth asphalt with aggregate and patched seams.
 for(const tex of [roadTex,asphaltTex,grassTex]){
  const ctx=tex.image.getContext('2d'),w=tex.image.width,h=tex.image.height;
  for(let i=0;i<4500;i++){
   ctx.fillStyle=i%3?'#26312b20':'#fffadf24';
   ctx.fillRect(trnd()*w,trnd()*h,.65+trnd()*.85,tex===grassTex?3:.87)
  }
  tex.needsUpdate=true
 }
 // The water reflects a view-dependent sky and a directional sun glint over the moving normal map.
 waterMat.roughness=.31;waterMat.metalness=.22;
 waterMat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{riverHorizon,riverSun,riverGlow});
  shader.fragmentShader='uniform vec3 riverHorizon,riverSun,riverGlow;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 riverR = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
   float grazing=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),3.);
   float flash=pow(max(0.,dot(riverR,riverSun)),92.);
   outgoingLight=mix(outgoingLight,riverHorizon,.04+.63*grazing)+flash*riverGlow;
   #include <opaque_fragment>`)
 }
}
const riverHorizon={value:C('#8db6ce')},riverSun={value:new THREE.Vector3()},riverGlow={value:C('#ffe4b2')};
function worldFrame(){
 const [x,v]=SKYLINE.c;
 const nearCity=Math.hypot(camera.position.x-x,camera.position.z+v)<3400;
 SKYLINE.detail.visible=nearCity;
 for(const mesh of SKYLINE.shell.children)mesh.castShadow=nearCity&&sun.castShadow;
 riverSun.value.copy(skyU.sunDir.value);
 TOWER.group.userData.signal.visible=SIMT%1.65<.45;
 const range=profiles[qualityLevel].range;
 for(const mesh of sceneryCells){
  const b=mesh.boundingSphere;
  mesh.visible=camera.position.distanceTo(b.center)-b.radius<range;
  mesh.castShadow=mesh.visible&&sun.castShadow&&mesh.material!==bContact&&mesh.material!==bBulb&&camera.position.distanceTo(b.center)<b.radius+range*.58
 }
 for(const m of forestCells){
  const s=m.boundingSphere;
  const dist=camera.position.distanceTo(s.center);
  m.visible=dist-s.radius<range*3.3;
  if(m.userData.nearGeo)m.geometry=dist>s.radius*.6+range*.64?m.userData.farGeo:m.userData.nearGeo;
 }
}
