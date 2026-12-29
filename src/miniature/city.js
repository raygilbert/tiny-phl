// Build the neighborhood around the landmark footprints. Keep the silhouette
// in the shared facade meshes. Batch street furniture and roof details separately.
{
 const center=SKYLINE.c,hall=uv(-75.1636,39.9524);
 const detail=SKYLINE.detail=new THREE.Group();detail.visible=false;scene.add(detail);
 const paint=[],trees=[],lights=[];
 const pick=list=>list[Math.floor(rnd()*list.length)];
 const box=(p,x,z,base,w,h,d,color,list=paint)=>list.push([...offset(...p,x,z),base+h/2,w,h,d,color]);
 const tree=(p,x,z)=>{
  const r=3.6+rnd()*3.4;
  box(p,x,z,.4,1,5,1,0x634d3b);
  box(p,x,z,3,r,1.13*r,r,pick([0x577e47,0x76a14d,0x39705a,0x82a657,0x4d8058]),trees)
 };
 const occupied=(p,r)=>towers.some(([x,z])=>Math.abs(p[0]-x)<r+30&&Math.abs(p[1]-z)<r+28)||
  Math.hypot(p[0]-hall[0],p[1]-hall[1])<r+99;
 // Streets and sidewalks have matte surfaces, independent of lit window materials.
 for(const [k,color] of Object.entries({street:0x55575d,walk:0xb7ac97,lawn:0x75954e})){
  mats[k]=new THREE.MeshStandardMaterial({color,roughness:1});G[k]=[]
 }
 const garden=p=>{
  prism('lawn',...p,rect(97,84),.4,.66);
  box(p,0,0,.67,96,.15,5,0xe5cca2);box(p,0,0,.67,6,.15,83,0xe5cca2);
  box(p,0,0,.82,19,.25,18,0xeedebb);box(p,0,0,1.07,13,.35,12,0x70b9bd);
  for(const a of [-1,1])for(let i=-3;i<=3;i++){
   if(!i)continue;
   tree(p,i*13,a*(29+rnd()*7));tree(p,a*(35+rnd()*7),i*8);
   if(i%2)tree(p,i*10,a*(13+rnd()*6))
  }
 };
 for(let row=-14;row<=14;row++)for(let col=-18;col<=18;col++){
  const i=col*118,j=row*105,dist=Math.hypot(i*.74,j);
  if(dist>1410+rnd()*175)continue;
  const p=offset(...center,i,j),near=dist<860;
  prism('street',...p,rect(118,105),-.6,.08);
  prism('walk',...p,rect(104,91),.09,.4);
  if(near){
   box(p,0,-52.5,.1,101,.08,.48,0xe7bf73);
   box(p,-59,0,.1,.48,.08,89,0xffdda3);
   for(const sign of [-1,1]){
    for(const k of [-37,-12,12,37]){
     if(rnd()<.55&&!occupied(offset(...p,k,43*sign),4))tree(p,k,43*sign);
     if(rnd()<.36){
      const x=k+rnd()*7,z=-52.5+sign*3;
      box(p,x,z,.14,5.5,1.55,2.4,pick([0xafd1e1,0xb24129,0xffbd30,0xfaf4dd,0x39475c]));
      box(p,x,z,1.7,3,.58,2.3,0x587180);
      box(p,x+sign*2.78,z,.75,.26,.58,1.8,0xffda85,lights)
     }
    }
   }
  }
  // Reserve an open square southwest of the towers and smaller pocket parks.
  if((col===-3&&row===-5||rnd()<.058)&&!occupied(p,58)){
   if(near)garden(p);else prism('lawn',...p,rect(97,84),.4,.66);
   continue
  }
  // Vary lot widths and occasionally join lots into a longer city block.
  const split=(rnd()-.5)*14;
  for(const dz of [-21,21]){
   const lots=rnd()<.21?[[0,91]]:[[split/2-24,45+split],[split/2+24,45-split]];
   for(const [dx,width] of lots){
    const q=offset(...p,dx,dz);
    if(occupied(q,width/2))continue;
    let w=width-rnd()*7,d=30+8*rnd();
    const high=dist<730&&width<60&&rnd()<.24;
    const floors=high?13+Math.floor(rnd()*20*(1-dist/1100)):2+Math.floor(rnd()**1.6*(4+11*Math.max(0,1-dist/1080)));
    const h=floors*3.75;
    const m=high?pick(['green','fin','granite','lime','blue','dark']):pick(['brick','lime','granite','brick','lime','granite','dark']);
    const stepped=high||floors>6&&rnd()<.42;
    if(stepped){
     const y=Math.floor(floors*.68)*3.75;
     prism(m,...q,rect(w,d),.4,y);
     prism('roof',...q,rect(w+.6,d+.6),y,y+.8);
     w*=.78;d*=.78;
     prism(m,...q,cham(w,d,3),y+.8,h)
    }else prism(m,...q,rect(w,d),.4,h);
    prism('roof',...q,stepped?cham(w+1,d+1,3):rect(w+1,d+1),h,h+.85);
    if(!near)continue;
    const roof=pick([0xa49e91,0x87898b,0x888278,0xb3aea2,0x727c81,0xc3bbaa]);
    box(q,0,0,h+.85,w-3,.25,d-3,roof);
    box(q,-w*.19,d*.13,h+1.1,w*.34,2.3+rnd()*3,d*.37,0xcebc9f);
    if(rnd()<.8)for(const side of [-1,1]){
     box(q,w*.22,side*d*.18,h+1.1,5,1.65,4,0xe0decf);
     box(q,w*.22,side*d*.18,h+2.75,3,.24,2,0x59626a)
    }
    if(high&&rnd()<.45){
     box(q,0,0,h+1.1,w*.66,6,d*.6,0x677985);
     box(q,0,0,h+7.1,w*.7,.9,d*.64,0xe4d9c8)
    }
   }
  }
 }
 // Planted plazas and stone plinths tie the isolated landmark bases to the streets.
 for(const [i,p] of towers.entries()){
  const w=i===0?78:i===1?68:i<6?58:46;
  box(p,0,0,.43,w,.53,58,0xcfc3ad);
  for(const a of [-1,1])for(let x=-2;x<=2;x++){
   if(!x)continue;
   box(p,x*w*.18,a*26,.96,9,.58,5,0x637d49);
   tree(p,x*w*.18,a*26)
  }
 }
 // Masonry bands and clock hands on City Hall, and the plaza around its courtyard.
 box(hall,0,0,.44,177,.24,169,0xd7c5a7);
 for(const sign of [-1,1])for(let x=-4;x<=4;x++){
  if(!x)continue;
  tree(hall,x*18,sign*80);tree(hall,sign*86,x*17)
 }
 for(const y of [49,72,96,112,121])box(hall,0,-62,y,y>100?27:32,2,y>100?27:32,0xe6dbc5);
 for(const a of [-1,1]){
  box(hall,0,-62+a*13.9,105.5,.95,5,.7,0x292b33);
  box(hall,1.6,-62+a*13.9,105.5,4,1,.7,0x292b33);
  box(hall,a*13.9,-62,105.5,.7,5,.95,0x292b33);
  box(hall,a*13.9,-60.4,105.5,.7,1,4,0x292b33)
 }
 const matrix=new THREE.Matrix4(),rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),gridA);
 const point=new THREE.Vector3(),scale=new THREE.Vector3(),color=new THREE.Color();
 const batch=(items,geometry,material,shadow)=>{
  const mesh=new THREE.InstancedMesh(geometry,material,items.length);
  for(const [i,[u,v,y,w,h,d,tint]] of items.entries()){
   mesh.setMatrixAt(i,matrix.compose(point.set(u,y,-v),rotation,scale.set(w,h,d)));
   mesh.setColorAt(i,color.setHex(tint))
  }
  mesh.castShadow=shadow;mesh.receiveShadow=shadow;detail.add(mesh)
 };
 const cube=new THREE.BoxGeometry(),lamp=new THREE.MeshStandardMaterial({emissive:0xffc378,emissiveIntensity:0});
 NIGHTMATS.push([lamp,2.4]);
 batch(paint,cube,new THREE.MeshStandardMaterial({roughness:.78}),true);
 batch(trees,new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({flatShading:true}),true);
 batch(lights,cube,lamp,false)
}
