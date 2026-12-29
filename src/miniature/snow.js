// Three overlapping volumes of world-space snow. The camera can move from
// a taxiway to the whole field without dragging the particles along with it.
const precip=new THREE.Group();
precip.visible=false;
scene.add(precip);
function buildSnow(){
 let seed=1728;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 for(const [radius,count,size,opacity] of [[155,4400,.81,.49],[63,3550,.47,.69],[24,2350,.255,.8]]){
  // Keep the edge fully transparent, including the mip levels used at distance.
  const map=canvasTex(64,64,c=>{
   c.translate(32,32);c.rotate(radius*.39);c.scale(.84,1);
   const soft=c.createRadialGradient(-2,0,1,0,0,30);
   soft.addColorStop(0,'#ffffff');
   soft.addColorStop(.26,'rgba(255,255,255,.97)');
   soft.addColorStop(.52,'rgba(245,250,255,.70)');
   soft.addColorStop(.83,'rgba(224,239,255,.14)');
   soft.addColorStop(1,'rgba(224,239,255,0)');
   c.fillStyle=soft;c.fillRect(-34,-34,68,68)
  });
  const pos=new Float32Array(count*3),rgba=new Float32Array(count*4);
  const motion=new Float32Array(count*3);
  for(let i=0;i<count;i++){
   const j=3*i;
   for(let k=0;k<3;k++)pos[j+k]=(random()*2-1)*radius;
   motion[j]=1.04+random()*1.55; // metres per second
   motion[j+1]=random()*Math.PI*2;
   motion[j+2]=.54+random()*.46;
   rgba[4*i]=rgba[4*i+1]=rgba[4*i+2]=1
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color',new THREE.BufferAttribute(rgba,4).setUsage(THREE.DynamicDrawUsage));
  const mat=new THREE.PointsMaterial({map,vertexColors:true,color:0xffffff,transparent:true,
   opacity,size,depthWrite:false,depthTest:true,sizeAttenuation:true,toneMapped:false});
  const layer=new THREE.Points(geo,mat);
  layer.userData={radius,motion,size,opacity};layer.frustumCulled=false;
  precip.add(layer)
 }
}
function snowWrap(x,r){return (x>=-r&&x<r)?x:x-Math.floor((x+r)/(2*r))*2*r}
function updateSnow(dt,du,dv){
 if(!precip.visible)return;
 if(!precip.children.length){buildSnow();precip.position.copy(camera.position)}
 const {min,sin,cos}=Math;
 const eye=camera.position,old=precip.position;
 const dx=old.x-eye.x,dy=old.y-eye.y,dz=old.z-eye.z;
 const wind=clamp((wspd??5)*.5144*.52,.4,4.5);
 const gust=wind*(.92+.23*Math.sin(SIMT*.74)+.11*Math.sin(SIMT*1.31));
 const cross=.42*Math.sin(SIMT*.82);
 const wx=du*gust+dv*cross,wz=-dv*gust+du*cross;
 for(const layer of precip.children){
  const {radius:r,motion,size,opacity}=layer.userData;
  const {position,color}=layer.geometry.attributes,p=position.array,c=color.array;
  const count=Math.round(position.count*[.68,.86,1][qualityLevel]);
  layer.geometry.setDrawRange(0,count);
  layer.material.size=size*clamp(780/innerHeight,.58,1.8);
  layer.material.opacity=opacity*(WX.heavy?1.15:1)*(1-.28*NIGHT);
  for(let i=0,j=0;i<count;i++,j+=3){
   const fall=motion[j],phase=motion[j+1],alpha=motion[j+2];
   const sway=sin(phase+SIMT*(.76+alpha));
   const x=p[j]=snowWrap(p[j]+dx+(wx*alpha+.44*sway)*dt,r);
   const y=p[j+1]=snowWrap(p[j+1]+dy-fall*dt,r);
   const z=p[j+2]=snowWrap(p[j+2]+dz+(wz*alpha+.32*cos(phase+SIMT))*dt,r);
   // Fade before recycling, near the lens, and where flakes meet the ground.
   const d2=(x*x+y*y+z*z)/(r*r);
   c[4*i+3]=d2>=1||d2<=.065||eye.y+y<=0?0:alpha*min((d2-.065)*9,(1-d2)*3,(eye.y+y)*2,1)
  }
  position.needsUpdate=color.needsUpdate=true
 }
 precip.position.copy(eye)
}
