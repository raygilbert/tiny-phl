// The closest masts illuminate the models. More distant fixtures keep the original inexpensive pools.
let bWet={value:0},bPoints=[],bHalo;
function labMastDetails(){
 const fixtures=MASTS.map(([x,v])=>[x,30,-v]);
 for(const [x,z] of [[124,11],[168,-12],[82,-42]]){
  labPost(x,11.2,z,.24,22.4,'#c3c5bd',bMetal);
  labPost(x,1.2,z,.72,2.4,'#b5b2a9');
  labPost(x,1.8,z,.74,.28,'#e7b91a');
  labBox(x,22.3,z,5,.35,1.13,'#414952');fixtures.push([x,22.45,z]);
  labShade(x,z,5,5)
 }
 for(const [x,y,z] of fixtures){
  for(const d of [-1.77,-.59,.59,1.77]){
   labBox(x+d,y+.52,z,1.06,1.04,1.27,'#424e59');
   labBox(x+d,y+.39,z,.86,.72,1.39,'#fff9db',0,bBulb);
   labBox(x+d,y-.05,z,.88,.12,1.52,'#fff9db',0,bBulb)
  }
  bMasts.push([x,y,z])
 }
}
function labPavement(m){
 // Keep upstream world-coordinate colour variation, then vary wetness and specular highlights at two scales.
 const orig=m.onBeforeCompile;
 m.onBeforeCompile=shader=>{
  orig(shader);
  shader.uniforms.bWet=bWet;
  shader.fragmentShader='uniform float bWet;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   float poolingB=smoothstep(.21,.74,gvn(vGW*.21)+.2*gvn(vGW*1.4));
   float wetB=bWet*(.52+.48*poolingB);
   roughnessFactor=mix(roughnessFactor,.19,wetB);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.32,.39,.49),wetB);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   if(bWet>.0){
    vec2 rippleB=vec2(gvn(vGW*1.8),gvn(vGW*3.2+5.))-.5;
    normal=normalize(normal+vec3(rippleB*.095,0.)*wetB);
   }
  `)
 };
 m.customProgramCacheKey=()=>'terminal-pavement';
}
function labLights(){
 bEnv.add(wingMat);bEnv.add(paintMat);bEnv.add(bMetal);bEnv.add(bGlass);bEnv.add(waterMat);
 for(const m of bEnv)m.envMap=hqEnv();
 for(let i=0;i<4;i++){
  const lamp=new THREE.PointLight('#ffddad',0,91,2);
  scene.add(lamp);bPoints.push(lamp)
 }
 const glow=new THREE.BufferGeometry();
 glow.setAttribute('position',new THREE.Float32BufferAttribute(bMasts.flat(),3));
 bHalo=new THREE.Points(glow,new THREE.PointsMaterial({color:'#ffe1b4',map:glowTex,size:15,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
 scene.add(bHalo);
 const concrete=canvasTex(1024,1024,(g,w,h)=>{
  speckle(g,w,h,'#bebdb8',['#55483d','#fffcf0','#807e77'],90000,.04,.23,1.4);
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
   const x=i*128,y=j*128;
   g.fillStyle=trnd()<.52?'#fff4dc14':'#56575b0f';g.fillRect(x,y,128,128);
   g.fillStyle='#44484c95';g.fillRect(x,y,1.6,128);g.fillRect(x,y,128,1.6);
   g.fillStyle='#ffffff50';g.fillRect(x+2,y,1,128);g.fillRect(x,y+2,128,1);
   if(trnd()<.3){
    g.strokeStyle='#34383a22';g.lineWidth=1.6;g.beginPath();g.arc(x+65,y+33,36,0,6.29);g.stroke()
   }
  }
  for(let i=0;i<160;i++){
   const x=trnd()*w,y=trnd()*h;g.fillStyle='#45362912';g.beginPath();g.ellipse(x,y,trnd()*23,trnd()*9,trnd()*3,0,6.29);g.fill()
  }
 },{repeat:[1/48,1/48]});
 concreteMat.map=concrete;
 labPavement(concreteMat);labPavement(asphaltMat);
 for(const m of airportRoads)labPavement(m);
 for(const m of [roofMat,grassMat]){
  const base=m.onBeforeCompile;
  m.onBeforeCompile=shader=>{
   base(shader);
   shader.uniforms.bFrost=bFrost;
   shader.fragmentShader='uniform float bFrost;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.71,.795,.87)+diffuseColor.rgb*.14,bFrost);
   `)
  };
  m.customProgramCacheKey=()=>m===grassMat?'snow-grass':'snow-roof'
 }
 renderer.shadowMap.autoUpdate=true;
 // A layered sky dome. Sky shader outputs display colours directly, like the upstream dome.
 Object.assign(sky.material.uniforms,{bLinear:{value:0},driftB:{value:0},bStorm:{value:0}});
 sky.material.uniforms.bDusk={value:0};sky.material.uniforms.bDark={value:0};
 sky.material.fragmentShader=`
 varying vec3 vP;
 uniform float bDusk,bDark,bStorm,driftB,bLinear;
 uniform vec3 sunDir;
 float hashB(vec2 p){return fract(sin(dot(mod(p,512.),vec2(27.43,63.12)))*17543.91);}
 float noiseB(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(hashB(i),hashB(i+vec2(1.,0.)),f.x),mix(hashB(i+vec2(0.,1.)),hashB(i+1.),f.x),f.y);
 }
 void main(){
  vec3 v=normalize(vP);
  float u=max(0.,v.y),a=clamp(dot(v,normalize(sunDir)),0.,1.);
  vec3 hor=mix(vec3(.89,.925,.955),vec3(1.,.65,.37),bDusk);
  vec3 top=mix(vec3(.20,.49,.81),vec3(.33,.36,.63),bDusk);
  vec3 c=mix(hor,top,pow(min(1.,u*1.82),.5));
  c=mix(c,mix(vec3(.135,.198,.307),vec3(.018,.038,.099),sqrt(min(1.,u*2.2))),bDark);
  if(u>.009){
   vec2 uv=v.xz/(u+.08)*.92+vec2(.006,.002)*driftB;
   float n=.49*noiseB(uv)+.27*noiseB(uv*2.14)+.14*noiseB(uv*4.4)+.075*noiseB(uv*9.)+.04*noiseB(uv*18.);
   float cloud=smoothstep(.54-.105*bDusk-.43*bStorm,.69-.25*bStorm,n)*smoothstep(.01,.095,u);
   vec3 col=mix(vec3(.96,.98,1.),vec3(1.,.71,.53),bDusk);
   col=mix(col,vec3(.18,.22,.32),bDark);
   c=mix(c,col*(.78+.31*n),cloud*.78);
  }
  c=mix(c,mix(vec3(.62,.69,.76),vec3(.12,.165,.23),bDark)+.32*(c-.5),bStorm*.75);
  c+=(1.-bStorm)*vec3(1.,.77,.47)*(pow(a,34.)*.22+pow(a,470.)*.58+smoothstep(.9998,.99994,a)*1.3)*(1.-bDark);
  gl_FragColor=vec4(mix(c,pow(max(c,vec3(0.)),vec3(2.2)),bLinear),1.);
 }`;
 sky.material.needsUpdate=true;
}
const bFrost={value:0};
const mastOrder=[];
function updateMasts(power){
 if(!mastOrder.length)for(const p of bMasts)mastOrder.push({p,d:0});
 if(power){
  for(const m of mastOrder){
   const [x,y,z]=m.p,t=controls.target;
   m.d=Math.hypot(x-t.x,z-t.z)
  }
  mastOrder.sort((a,b)=>a.d-b.d)
 }
 for(const [i,l] of bPoints.entries()){
  const m=mastOrder[i];
  if(!power||!m||i>=profiles[qualityLevel].lights){l.intensity=0;continue}
  const [x,y,z]=m.p;l.position.set(x,y-.9,z);
  l.intensity=power*(y/24)**2*(1-THREE.MathUtils.smoothstep(m.d,90,230))
 }
}

// Update materials on the airport sky clock, without overriding the feed's visibility and fog.
const lightState={gold:0,night:0,cloud:0,power:0};
function updateDaylight(alt,day){
 const night=1-day,snow=WX.precip==='snow',wet=WX.precip==='rain';
 const cloud=wet||snow?1:clamp(WX.cover,0,1);
 const gold=clamp(1-Math.abs(alt-7)/12,0,1)*(1-night)*(1-Math.max(0,cloud-.4));
 Object.assign(lightState,{gold,night,cloud,power:night*1550+gold*360});
 bFrost.value=snow?.93:0;bWet.value=wet?1:0;
 bHalo.material.opacity=.47*night+.12*gold;
 bBulb.emissiveIntensity=.1+4.9*night+1.7*gold;
 bGlass.emissiveIntensity=.02+.19*night+.10*gold;
 hemi.color.set('#c5e1ff').lerp(C('#b7cafa'),gold).lerp(C('#809dc8'),night);
 hemi.groundColor.set('#b6a696').lerp(C('#c9a183'),gold).lerp(C('#625148'),night);
 hemi.intensity=lerp(1.48-.35*gold,.39,night);
 sun.intensity=(3.35+gold*.4)*clamp((alt+1)/8,0,1)*(1-.70*cloud*cloud);
 sun.castShadow=sun.intensity>.25&&cloud<.9;
 sun.color.set('#fff0d6').lerp(C('#ffac60'),gold);
 const uniforms=sky.material.uniforms;
 uniforms.bStorm.value=cloud;
 uniforms.bDusk.value=gold;
 uniforms.bDark.value=night;
 scene.fog.color.set('#c3d9e9').lerp(C('#f3ac82'),gold).lerp(C('#aabeca'),cloud*.6).lerp(C('#243452'),night);
 scene.fog.density=Math.max(scene.fog.density,.000067+night*.000043+gold*.000016,snow?.00039:wet?.00024:0);
 renderer.toneMappingExposure=1.01+night*.1+gold*.08;
 for(const m of Object.values(SKYLINE.materials)){
  if(m.emissiveMap)m.emissiveIntensity=Math.max(m.emissiveIntensity,.38*gold)
 }
 for(const m of bEnv)m.envMapIntensity=(m===bGlass||m.metalness>.35?.73:.29)*(1-.884*night-.15*gold);
 riverHorizon.value.set('#8bbddd').lerp(C('#ef9b56'),gold).lerp(C('#9aafbf'),cloud*.85).lerp(C('#233855'),night);
 riverGlow.value.set('#ffffef').lerp(C('#ffb35a'),gold).multiplyScalar((1-night)*(1-cloud)*(1.15+gold*1.25));
 for(const m of Object.values(wallMats))m.emissiveIntensity=.29+2.11*night+gold*1.11
}
function updateMiniature(){
 const {power}=lightState;
 sky.material.uniforms.driftB.value=SIMT;
 updateMasts(power);labAirFrame();worldFrame();serviceFrame()
}
