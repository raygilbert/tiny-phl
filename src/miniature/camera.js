// Limit drawing cost by pixel count, shadow resolution and distance to small details.
const profiles=[
 {name:'Light',range:580,service:185,lights:2,dpr:1,shadow:1024,pixels:1650000},
 {name:'Balanced',range:1040,service:330,lights:3,dpr:1.35,shadow:2048,pixels:2650000},
 {name:'High',range:1640,service:510,lights:4,dpr:1.75,shadow:2048,pixels:4400000}
];
const handset=Math.min(innerWidth,innerHeight)<540;
let qualityMode=QS.get('quality')||'auto',qualityLevel=1,slowTime=0,fastTime=0,qualityLast=0;
let lens=null,wantLens=QS.get('lens')==='1';
function applyQuality(level){
 qualityLevel=level;
 const q=profiles[level];
 pixelRatio=Math.max(.55,Math.min(window.devicePixelRatio||1,q.dpr,Math.sqrt(q.pixels/(innerWidth*innerHeight))));
 renderer.setPixelRatio(pixelRatio);resize();
 if(sun.shadow.mapSize.x!==q.shadow){
  sun.shadow.mapSize.set(q.shadow,q.shadow);
  sun.shadow.map?.dispose();sun.shadow.map=null
 }
 slowTime=fastTime=qualityLast=0;
 labRestart()
}
function setQuality(mode){
 qualityMode=['0','1','2'].includes(mode)?mode:'auto';
 labEl('quality').value=qualityMode;
 applyQuality(qualityMode==='auto'?(handset?0:(window.navigator?.hardwareConcurrency||4)>=8?2:1):Number(qualityMode))
}
function updateQuality(now){
 if(qualityMode!=='auto'||document.hidden||now<labReset){
  qualityLast=0;return
 }
 const ms=now-qualityLast;qualityLast=now;
 if(ms<=0||ms>250)return;
 slowTime=Math.max(0,slowTime+(ms>34?ms:-ms*.65));
 fastTime=Math.max(0,fastTime+(ms<21?ms:-ms*4));
 if(qualityLevel>0&&slowTime>3000)applyQuality(qualityLevel-1);
 else if(qualityLevel<(handset?1:2)&&fastTime>20000)applyQuality(qualityLevel+1)
}
function makeLens(){
 const buffer=new THREE.WebGLRenderTarget(canvas.width,canvas.height,{
  type:THREE.HalfFloatType,depthTexture:new THREE.DepthTexture(canvas.width,canvas.height,THREE.UnsignedIntType)
 });
 const pass=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
 const uniforms={photo:{value:buffer.texture},depthMap:{value:buffer.depthTexture},px:{value:new THREE.Vector2()},
   focus:{value:1},logFar:{value:1},logDepth:{value:+renderer.capabilities.logarithmicDepthBuffer},clipNear:{value:1},clipFar:{value:1}};
 const material=new THREE.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 st;
  void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 st;
  uniform sampler2D photo,depthMap;
  uniform vec2 px;
  uniform float focus,logFar,logDepth,clipNear,clipFar;
  void main(){
   float d=texture2D(depthMap,st).r;
   float z=logDepth>.5?exp2(d*logFar)-1.:clipNear*clipFar/(clipFar-d*(clipFar-clipNear));
   float dy=abs(st.y-.52);
   float defocus=smoothstep(.14,.82,abs(z-focus)/max(z,focus));
   float radius=(defocus*2.1+smoothstep(.18,.51,dy)*1.85)*min(1.5,.001/px.y);
   vec3 color=texture2D(photo,st).rgb*2.;
   for(int i=1;i<=12;i++){
    float k=float(i),a=k*2.399963;
    color+=texture2D(photo,st+px*radius*sqrt(k/12.)*vec2(cos(a),sin(a))).rgb;
   }
   color*=1.-.19*dot(st-.5,st-.5);
   gl_FragColor=vec4(color/14.,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
 const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);quad.frustumCulled=false;pass.add(quad);
 return {buffer,pass,cam,uniforms}
}
function lensSupported(){
 return renderer.capabilities.isWebGL2===true&&renderer.extensions.has('EXT_color_buffer_float')
}
function drawAirport(){
 // Taper the far neighborhoods into atmospheric perspective. Keep the
 // airport weather and visibility untouched on departure from the city.
 const [x,v]=SKYLINE.c,range=Math.hypot(camera.position.x-x,camera.position.z+v);
 const density=scene.fog.density;
 if(range<3400)scene.fog.density=Math.max(density,Math.min(.00046,.48/range)*(1-THREE.MathUtils.smoothstep(range,2500,3400)));
 try{drawScene()}finally{scene.fog.density=density}
}
function drawScene(){
 renderer.info.reset();
 const use=wantLens&&isCinematic()&&camMode==='free'&&lensSupported();
 sky.material.uniforms.bLinear.value=+use;
 if(!use){renderer.render(scene,camera);return}
 lens??=makeLens();
 const {buffer,pass,cam,uniforms:u}=lens;
 buffer.setSize(canvas.width,canvas.height);
 u.focus.value=camera.position.distanceTo(controls.target);
 u.px.value.set(1/canvas.width,1/canvas.height);
 u.logFar.value=Math.log2(camera.far+1);u.clipNear.value=camera.near;u.clipFar.value=camera.far;
 renderer.setRenderTarget(buffer);renderer.render(scene,camera);
 renderer.setRenderTarget(null);renderer.render(pass,cam)
}
function pierShot(i){
 const {t:[x,v],d:[u,b],L}=PIERS[i],r=clamp(L,130,225);
 return [[x+(u*.93-b*.66)*r,v+(b*.93+u*.66)*r,r*.66],[x-u*L*.33,v-b*L*.33,5]]
}
function cityShot(){
 const [x,v]=SKYLINE.c,k=965/Math.hypot(x,v);
 return [[x*(1-k),v*(1-k),397],[x,v,120]]
}
function changeOrbit(active){
 controls.autoRotate=active;controls.autoRotateSpeed=.46;
 labEl('orbit').setAttribute('aria-pressed',String(active))
}
