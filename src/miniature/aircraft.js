// Add close-up fittings to the existing moving models. Cache meshes by aircraft type.
function labPaint(mats){
 for(const m of [mats.body,mats.eng,mats.fin,mats.wl]){
  if(!m)continue;
  m.envMap=hqEnv();m.envMapIntensity=.29*(1-.884*lightState.night-.15*lightState.gold);m.roughness=m===mats.body?.265:.35;bEnv.add(m)
 }
}
function labTail(f){
 f.fill('#f8faf9');
 const colors=['#b10e29','#faf9ee','#e83132','#fbebde','#c51631','#ffffff','#f72536','#edf5f3','#bc0b24','#ffffff','#d42031'];
 colors.forEach((col,k)=>{
  const t=k/colors.length,b=(k+1)/colors.length;
  f.poly([[0,t],[1,t],[1,b],[0,b]],col);
  const l=t<.46?0:f.le(t)+.14,r=b<.46?0:f.le(b)+.14;
  if(t>.46)f.poly([[0,t],[l,t],[r,b],[0,b]],k%2?'#004c86':'#1c80b3')
 })
}
function labLivery(P,br,o){
 if(o.k==="veh"||o.k==="heli")return;
 const {X,Y,L,g,nl,cl}=P;
 for(let j=nl;j<L-cl+2;j+=3.4)P.band(.055,.98,'rgba(39,57,69,.17)',j,j+.022);
 for(const x of [nl+.16,L-cl-.4]){
  P.band(.35,.38,'#b83337',x+.33,x+.64);
  P.band(.4,.44,'#45515c',x+.38,x+.68)
 }
 for(const t of [.62,.73])P.band(.58,.73,'#a3b2ba',t*nl,t*nl+.067);
 if(br!=='AA'&&br!=='AE')return;
 const a=nl+.55;
 P.poly([[a-.38,.9],[a+.37,.9],[a+.66,.8],[a+.2,.79]],'#2887bd');
 P.poly([[a+.18,.77],[a+.65,.78],[a+.25,.68],[a-.44,.68]],'#d31b36');
 for(let i=0;i<4;i++)P.band(.38+.122*i,.475+.122*i,i%2?'#bd1426':'#fff8e9',L-cl*.43+i*.42,L);
 g.fillStyle='#313e4c';g.font='bold 10px Helvetica';g.fillText(br,Math.min(X(L-cl-2),X(L-cl-1.1)),Y(.37))
}
const bAirCache=new Map(),bTurbine=mat('#333c48',{metalness:.55,roughness:.4});
const bPlaneShade=new THREE.PlaneGeometry().rotateX(-Math.PI/2);
function labFittings(g){
 if(bAirCache.has(g.type))return bAirCache.get(g.type);
 const {o,x0,L,S,h,rc,lift,r,nl,wy}=g,ed=o.pd||o.ed||1.5,wr=o.wr;
 const silver=[],blade=[],wheels=[],panel=[];
 const along=(from,to,radius,parts)=>{
  const a=new THREE.Vector3(...from),b=new THREE.Vector3(...to),d=b.clone().sub(a);
  const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());
  parts.push(new THREE.CylinderGeometry(radius,radius,d.length(),7).applyQuaternion(q).translate(...a.lerp(b,.5).toArray()))
 };
 const lx=z=>x0-z*Math.tan(o.sw*R);
 const hub=(x,z)=>wheels.push(new THREE.CylinderGeometry(wr*.56,wr*.56,.07,18).rotateX(Math.PI/2).translate(x,-lift+wr,z));
 // Follow the actual trailing edge, including each wing's inner kink and raked tip.
 const kink=o.kink?.34:0,tip=lx(h)-(o.wl==='raked'?h*.06:0)-o.tc*L*(o.wl==='raked'?.6:1);
 const aft=f=>lerp(x0-rc,tip,Math.max(0,(f-kink)/(1-kink)));
 const flaps=[],extended=[];
 const fanPos=[];
 for(const [x,y,z,d,len] of g.ports){
  fanPos.push([x-(len?.033:0),y,z,d/ed]);
  if(!len)continue;
  silver.push(new THREE.TorusGeometry(d*.454,d*.047,8,32).rotateY(Math.PI/2).translate(x,y,z));
  for(const [f,k] of [[.27,.49],[.8,.39]])panel.push(new THREE.TorusGeometry(d*k,.016,4,24).rotateY(Math.PI/2).translate(x-len*f,y,z))
 }
 for(const sign of [-1,1]){
  if(o.k==='jet'&&S>22)
  for(const f of [.48,.69,.84]){
   const u=h*f,p=lerp(lx(u),aft(f),.8);
   silver.push(new THREE.SphereGeometry(.18,10,6).scale(8,.96,1).translate(p,wy(u)-.23,u*sign))
  }
  if(o.k==='jet'&&S>18){
   for(const [a,b] of [[.17,.336],[.345,.53],[.538,.68]]){
    const part=new THREE.BoxGeometry(1,1,1).toNonIndexed(),v=part.attributes.position;
    for(let i=0;i<v.count;i++){
     const f=lerp(a,b,.5+v.getZ(i)*sign),z=sign*h*f,back=aft(f);
     const chord=(lx(f*h)-back)*.21,d=chord*(.5-v.getX(i)),y=wy(z)-rc*.022+v.getY(i)*.07;
     v.setXYZ(i,back+chord*.94-d,y,z);
     extended.push(back+.055-d*.91,y-d*.44-.042,z)
    }
    part.computeVertexNormals();flaps.push(part)
   }
  }
  const surface=(f,k)=>[lerp(lx(h*f),aft(f),k),wy(f*h)+Math.max(.07,rc*.055)*(1-.55*f)+.012,sign*h*f];
  for(const k of [.09,.64,.78])along(surface(.135,k),surface(.97,k),.025,panel);
  for(const f of [.35,.55,.76,.9])along(surface(f,.1),surface(f,.82),.021,panel);
  along(surface(.12,.01),surface(.99,.01),.067,silver);
  const high=o.wing==="high",mx=x0-rc*(high?.5:.62),gz=high?r*1.05:Math.max(r*1.1,S*(o.k==="jet"?.1:.11));
  for(const x of r>2.5?[mx-wr*1.1,mx+wr*1.1]:[mx])hub(x,(gz+wr*.84)*sign);hub(L/2-nl*(o.k==="pist"?.4:.75),sign*(.56*wr+.05));
  along([mx,-lift+wr,sign*gz],[mx+.65,wy(gz),sign*(gz-1.1)],.074,wheels)
 }
 if(o.pd){
  const n=o.blades|| (o.k==='tp'?4:2);
  for(let i=0;i<n;i++)blade.push(new THREE.BoxGeometry(.047,.46*ed,.043*ed).rotateY(.36).translate(0,.265*ed,0).rotateX(i*2*Math.PI/n))
 }else for(let j=0;j<20;j++){
  const angle=j*Math.PI/10;
  blade.push(new THREE.BoxGeometry(.038,ed*.31,ed*.042).rotateY(.42).translate(0,ed*.27,0).rotateX(angle))
 }
 if(!o.pd)blade.push(new THREE.ConeGeometry(ed*.115,.26,16).rotateZ(-Math.PI/2).translate(.13,0,0));
 silver.push(new THREE.BoxGeometry(.55,.37,.06).rotateZ(-.45).translate(L*.21,r+.1,0));
 if(L>25)silver.push(new THREE.SphereGeometry(.48,12,9).scale(2,.6,1).translate(-L*.08,r-.05,0));
 const pieces={silver:mergeGeometries(silver),wheels:mergeGeometries(wheels),panel:mergeGeometries(panel),blade:mergeGeometries(blade),fanPos};
 if(flaps.length){
  pieces.flaps=mergeGeometries(flaps);
  pieces.flaps.morphAttributes.position=[new THREE.Float32BufferAttribute(extended,3)]
 }
 bAirCache.set(g.type,pieces);return pieces
}
function labPlane(group,inner,gear,g,p){
 if(g.o.k==='veh')return;
 const shade=new THREE.Mesh(bPlaneShade,bContact);
 shade.scale.set(g.L*1.36,1,g.r*7);shade.position.y=.206;group.add(shade);
 group.userData.bShade=shade;
 for(const mesh of inner.children)if(mesh.material!==SHADE_MAT)mesh.receiveShadow=true;
 if(g.o.k==='heli'){
  const rotor=inner.children.find(c=>c.geometry===g.blades);
  if(rotor){
   const n=g.o.blades||3,tips=[];
   for(let i=0;i<n;i++)tips.push(new THREE.BoxGeometry(.38,.064,.33).translate(g.S/2-.2,0,0).rotateY(i*2*Math.PI/n));
   const cap=new THREE.Mesh(mergeGeometries(tips),new THREE.MeshStandardMaterial({color:'#ffbd2c'}));
   rotor.add(cap);group.userData.bTips=cap
  }
  return
 }
 const kit=labFittings(g),node=new THREE.Group();
 inner.add(node);group.userData.bDetail=node;
 node.add(new THREE.Mesh(kit.silver,bMetal),new THREE.Mesh(kit.panel,bTurbine));
 const hubs=new THREE.Mesh(kit.wheels,bMetal);gear.add(hubs);group.userData.bWheel=hubs;
 if(kit.flaps){
  const flaps=new THREE.Mesh(kit.flaps,wingMat);
  flaps.receiveShadow=true;node.add(flaps);group.userData.bFlaps=flaps
 }
 group.userData.bFans=node.children.length;
 for(const pos of kit.fanPos){
  const fan=new THREE.Mesh(kit.blade,bMetal);fan.position.set(...pos);fan.scale.setScalar(pos[3]);node.add(fan)
 }
}
// Use one retraction schedule for the model and the flight deck. Heights are metres above the field.
function updateGear(p,{gear,g,bDetail}){
 const travel=g.gearFixed?0:p.kind==='dep'?THREE.MathUtils.smoothstep(p.alt,5,65):
  THREE.MathUtils.smoothstep(p.alt,235,350);
 gear.visible=travel<1;
 if(bDetail&&g.o.k!=='pist')gear.scale.y=1-.98*travel
}
function labAirFrame(){
 for(const [p,m] of planeObj){
  const {bShade,bDetail,bWheel}=m.userData;if(!bShade)continue;
  const d=m.position.distanceTo(camera.position);
  bShade.visible=p.alt<.22&&Math.abs(m.rotation.z)<.008&&d<650;
  if(m.userData.bTips)m.userData.bTips.visible=d<250;
  if(!bDetail)continue;
  const {g}=m.userData;
  bWheel.visible=bDetail.visible=d<Math.max(172,g.S*5*(qualityLevel===0?.74:1));
  const flap=m.userData.bFlaps;
  if(flap){
   const extension=p.kind==='dep'?.46*(1-THREE.MathUtils.smoothstep(p.alt,40,320)):
    p.kind==='arr'?1-THREE.MathUtils.smoothstep(p.alt,155,670):0;
   const fraction=extension*THREE.MathUtils.smoothstep(p.spd||0,10,30);
   flap.morphTargetInfluences[0]=fraction;flap.visible=fraction>.01
  }
  if(bDetail.visible)for(let i=m.userData.bFans;i<bDetail.children.length;i++)bDetail.children[i].rotation.x=SIMT*(p.kind==='gate'?(g.o.pd?0:.28):13)
 }
}
