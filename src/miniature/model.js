// World coordinates match the simulation. Instance small parts by finish instead of issuing a draw per object.
const labParts=new Map(), bMetal=mat('#c7cfd1',{roughness:.36,metalness:.48}),
 bGlass=mat('#20617a',{roughness:.17,metalness:.37,emissive:'#ffcb82'}),
 bBulb=mat('#fffdeb',{emissive:'#ffd692'}),bPaint=mat('#fff',{roughness:.67}),
 bContact=new THREE.MeshBasicMaterial({map:glowTex,color:0x0a1522,opacity:.56,transparent:true,depthWrite:false}),
 bMasts=[],bEnv=new Set();
function labPart(kind,m,color,x,y,z,w,h,d,angle=0,tilt=0){
 const key=m.uuid+kind+':'+Math.floor(x/340)+':'+Math.floor(z/340);
 if(!labParts.has(key))labParts.set(key,{m,kind,parts:[]});
 const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,angle,tilt,'YXZ'));
 labParts.get(key).parts.push([new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),q,new THREE.Vector3(w,h,d)),C(color)]);
}
function labBox(x,y,z,w,h,d,col,a=0,m=bPaint,tilt=0){labPart('box',m,col,x,y,z,w,h,d,a,tilt)}
function labPost(x,y,z,r,h,col,m=bPaint){labPart('pole',m,col,x,y,z,r,h,r)}
function labShade(x,z,w,d,y=.155,a=0){labPart('shadow',bContact,'white',x,y,z,w,1,d,a)}
function labBake(){
 for(const {m,kind,parts} of labParts.values()){
  const geo=kind==='tire'?new THREE.CylinderGeometry(1,1,1,14).rotateX(Math.PI/2):kind==='cone'?new THREE.ConeGeometry(1,1,12):kind==='pole'?new THREE.CylinderGeometry(1,1,1,12):kind==='box'?new THREE.BoxGeometry():new THREE.PlaneGeometry().rotateX(-Math.PI/2);
  const mesh=new THREE.InstancedMesh(geo,m,parts.length);
  parts.forEach(([t,c],i)=>{mesh.setMatrixAt(i,t);mesh.setColorAt(i,c)});
  mesh.castShadow=mesh.receiveShadow=kind!=='shadow'&&m!==bBulb;
  mesh.computeBoundingSphere();sceneryCells.push(mesh);scene.add(mesh)
 }
 labParts.clear()
}
function labFacade(lamp){
 // Interior panorama of the departure lounges. Recessed, uneven lighting and silhouettes behind the curtain wall.
 return canvasTex(1536,512,(ctx,w,h)=>{
  const rect=(x,y,a,b,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,a,b)};
  rect(0,0,w,h,lamp?'#050708':'#899091');
  for(let k=0;k<24;k++){
   const x=k*64,f=.5+.5*Math.sin(k*27.32);
   const glass=ctx.createLinearGradient(0,0,0,h);
   glass.addColorStop(0,lamp?'#101414':'#448da7');glass.addColorStop(.34,lamp?'#101315':'#15475b');
   glass.addColorStop(.37,lamp?'#201d1c':'#132f3d');glass.addColorStop(.68,lamp?'#875938':'#346072');
   glass.addColorStop(1,lamp?'#0a1014':'#172a32');
   rect(x,18,64,388,glass);
   if(k%6!==3){
    const glow=ctx.createRadialGradient(x+30,274,4,x+30,274,103);
    glow.addColorStop(0,lamp?'#ffe0a6':'#eca868');glow.addColorStop(1,'#da852000');
    ctx.globalAlpha=(lamp?.9:.47)*(.45+f*.55);rect(x,184,64,150,glow);ctx.globalAlpha=1;
    rect(x+9,206,43,3,lamp?'#ffedbb':'#e9e2cd');
   }
   const dark=lamp?'#090d10':'#122d38';
   if(k%5===0){rect(x+12,239,34,19,dark);rect(x+27,255,4,45,dark)}
   else for(let j=0;j<3;j++){
    rect(x+4+j*19,272,16,18,dark);rect(x+4+j*19,290,18,4,dark);rect(x+8+j*19,294,3,7,dark)
   }
   if(k%3===0){rect(x+17,251,11,36,dark);rect(x+19,241,8,10,dark);rect(x+17,284,4,17,dark);rect(x+24,284,4,17,dark)}
   rect(x,18,64,388,'rgba(6,27,39,'+(.27*f)+')');
   rect(x,409,64,103,lamp?'#050606':k%3?'#788488':'#647477');
   if(k%4===1)rect(x+10,424,45,88,dark)
  }
  for(let i=0;i<w;i+=64){rect(i,17,4,395,lamp?'#040608':'#a4b2b1');rect(i+4,18,3,394,'#071b264d')}
  for(const y of [19,96,175,300,401])rect(0,y,w,y===300?10:5,lamp?'#030508':'#8a999d')
 },{repeat:[1/48,1]})
}
function labRoof(){
 const day=labFacade(false),lit=labFacade(true);
 for(const [h,m] of Object.entries(wallMats)){
  for(const [key,t] of [['map',day],['emissiveMap',lit]]){
   m[key]=t.clone();m[key].repeat.set(1/48,1/Number(h));m[key].needsUpdate=true
  }
  m.roughness=.22;m.metalness=.17;m.needsUpdate=true;bEnv.add(m)
 }
 roofMat.map=canvasTex(512,512,(g,w,h)=>{
  speckle(g,w,h,'#e3e1d8',['#938d7f','#faf5e8'],13000,.018,.1,2);
  for(let k=0;k<512;k+=128){g.fillStyle='#8d898570';g.fillRect(k,0,2,h);g.fillRect(0,k,w,2);g.fillStyle='#ffffff';g.fillRect(k+2,0,2,h)}
 },{repeat:[1/22,1/22]});
 roofMat.roughness=.79;
 for(const t of TERM){
  const h=HEIGHTS(t.k);
  t.p.forEach(([x,v],i)=>{
   const [X,V]=t.p[(i+1)%t.p.length],d=Math.hypot(X-x,V-v);if(d<.5)return;
   const a=Math.atan2(V-v,X-x),cx=(X+x)/2,cz=-(v+V)/2;
   for(const [y,hh,depth,color] of [[h+.16,.5,.41,'#ebe8dc'],[h-.6,.24,.8,'#d5d6cd'],[h*.402,.43,.52,'#a7b4b8'],[3.02,.25,.35,'#ced3d1'],[.65,1.3,.42,'#6c7776']])
    labBox(cx,y,cz,d+.14,hh,depth,color,a);
   for(let j=0;j<d;j+=8)labBox(x+j*Math.cos(a),h/2,-v-j*Math.sin(a),.26,h,.34,'#cdd2d1',a);
   for(let j=0;j<d;j+=12)labShade(x+j*Math.cos(a),-v-j*Math.sin(a),33,15,.17,a)
  })
 }
 // Custom roof plant and skylights along the two arms of B.
 for(const [x,z,a] of [[49,-20,0],[76,-25,0],[106,-17,0],[138,-24,0],[134,-49,1.48],[139,-92,1.48],[144,-144,1.48],[148,-186,1.48]]){
  labShade(x,z,22,16,15.04,a);
  labBox(x,15.28,z,10,.55,5.4,'#525f60',a);
  for(const j of [-1,1]){
   const u=x+j*2.45*Math.cos(a),v=z-j*2.45*Math.sin(a);
   labBox(u,16.3,v,4.5,1.7,4.7,'#a6b0b1',a);
   labBox(u,17.18,v,4.65,.15,4.82,'#e3e5de',a);
   labPost(u,17.28,v,1.67,.1,'#444d50');labPost(u,17.36,v,.31,.12,'#c1c5ba');
   for(let k=-3;k<=3;k++)labBox(u,17.35,v+k*.38,3.2-Math.abs(k)*.25,.03,.046,'#b9c6c3');
   for(let k=0;k<5;k++)labBox(u,15.7+k*.265,v,4.6,.105,4.75,'#67797d',a)
  }
  labBox(x+7*Math.cos(a),15.53,z-7*Math.sin(a),4,1.05,1.4,'#adb5b4',a, bMetal)
 }
 for(const [x,z,a] of [[63,-14,0],[95,-26,0],[135,-71,1.48],[141,-116,1.48],[148,-166,1.48]]){
  labBox(x,15.32,z,12,.65,4,'#576771',a);labBox(x,15.77,z,11.8,.38,3.8,'#96d6eb',a,bGlass);
  for(let k=-6;k<=6;k+=2)labBox(x+k*Math.cos(a),16,z-k*Math.sin(a),.14,.18,4,'#eeeeea',a)
 }
}
function labBridges(){
 for(const f of DET.bridge){
  const P=dq(f);if(P.length<2)continue;
  for(let i=1;i<P.length;i++){
   const [x,v]=P[i-1],[X,V]=P[i],L=Math.hypot(X-x,V-v),a=Math.atan2(V-v,X-x);if(L<.6)continue;
   const span=(s,y,w,h,d,col,m)=>labBox(x+s*Math.cos(a),y,-v-s*Math.sin(a),w,h,d,col,a,m);
   span(L/2,6.2,L,.22,3.53,'#eef0ee');span(L/2,3.15,L,.44,3.46,'#536271');
   span(L/2,4.82,L,1.75,3.29,'#91b4c5',bGlass);
   for(let k=0;k<L;k+=1.7)span(k,4.74,.15,2.86,3.43,'#c9cfd3');
   for(const y of [3.84,5.73])span(L/2,y,L,.15,3.47,'#d6d8cc');
   labPost(X,4.73,-V,2.06,3.3,'#c9d4d7');labPost(X,6.45,-V,2.18,.2,'#ecece8');
   labShade((x+X)/2,-(v+V)/2,L+10,8,.158,a);
   if(i!==P.length-1)continue;
   for(let j=0;j<5;j++)span(L-.88+j*.25,4.72,.16,3.68,4.37,'#45505b');
   for(const sd of [-1,1]){
    const xx=X+sd*1.45*Math.sin(a),zz=-V+sd*1.45*Math.cos(a);
    labPost(xx,1.88,zz,.19,3,'#535c63');labBox(xx,.57,zz,1.5,.93,.63,'#1e2730',a);
    labBox(xx,1.1,zz,1.6,.23,.68,'#ffbb28',a)
   }
  }
 }
}
function labRamp(){
 for(const g of stands){
  const [x,v]=g.P,[u,b]=g.ns,a=Math.atan2(b,u);
  const coord=(t,s)=>[x+u*t-b*s,-v-b*t-u*s];
  const span=clamp(g.maxSpan*.28,6,14);
  for(const side of [-1,1]){
   const [xx,zz]=coord(8,side*span);
   labBox(xx,.175,zz,18,.02,.16,'#fff6e1',a);
   labBox(xx+b*.22,.175,zz+u*.22,18,.02,.21,'#ba3930',a);
   for(let j=0;j<3;j++){
    const [cx,cz]=coord(2+6*j,side*(span-.48));
    labBox(cx,.19,cz,.48,.1,.48,'#412d29');
    labPart('cone',bPaint,'#ff641a',cx,.55,cz,.22,.72,.22);
    labPost(cx,.55,cz,.135,.1,'#fff5df')
   }
  }
 }
}
function labBuild(){
 labRoof();labBridges();labRamp();labMastDetails();airportDetails();labBake();createServices()
}
