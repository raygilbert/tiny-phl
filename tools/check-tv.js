// Drive the real camera cuts and fades on a 30 Hz clock. No GPU or real timers.
{
 const fps=30,duration=900,frames=fps*duration;
 let clock=performance.now(),seq=0,lastShot=0,cuts=0,shot=null;
 const due=new Map(),kinds=new Set(),times=[],identities=new Map(),pairs=new Map();
 let groundIdle=0,maxIdle=0,ghostsSeen=0;
 const landed=new Set(),departed=new Set(),wasAir=new Set(),wasGround=new Set();
 const id=p=>{if(!identities.has(p))identities.set(p,identities.size);return identities.get(p)};
 // Oriented fuselage rectangles, excluding wings. Diagnostics for issue #2.
 function traffic(){
  let moving=false;
  for(const p of planes){
   if(p.kind==='arr'){
    if(p.alt>3)wasAir.add(p);
    if(wasAir.has(p)&&p.alt<.1)landed.add(p)
   }
   if(p.kind==='dep'){
    if(p.alt<.1)wasGround.add(p);
    if(wasGround.has(p)&&p.alt>3)departed.add(p)
   }
  }
  const list=planes.filter(p=>p.alt<.1&&planeObj.has(p)).map(p=>{
   id(p);
   const {L,r}=planeObj.get(p).userData.g,c=Math.cos(p.h),s=Math.sin(p.h);
   if(p.spd>.5)moving=true;
   if(p.ghost)ghostsSeen++;
   return {p,a:[c,s],b:[-s,c],l:L/2,w:r}
  });
  groundIdle=moving?0:groundIdle+1;maxIdle=Math.max(maxIdle,groundIdle);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
  const radius=(o,d)=>o.l*Math.abs(dot(o.a,d))+o.w*Math.abs(dot(o.b,d));
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
   const A=list[i],B=list[j],u=A.p.u-B.p.u,v=A.p.v-B.p.v;
   if(Math.max(A.p.spd,B.p.spd)<.5||u*u+v*v>10000)continue;
   if([A.a,A.b,B.a,B.b].some(d=>Math.abs(u*d[0]+v*d[1])>=radius(A,d)+radius(B,d)))continue;
   const key=[id(A.p),id(B.p)].sort().join('/');
   const pair=pairs.get(key)||{planes:[A.p.num,B.p.num],seconds:0,ghost:false};
   pair.seconds++;pair.ghost||=!!(A.p.ghost||B.p.ghost);pairs.set(key,pair)
  }
 }
 const real=performance;
 performance={now:()=>clock};
 setTimeout=(f,ms=0)=>{due.set(++seq,{f,t:clock+ms});return seq};
 clearTimeout=k=>due.delete(k);
 last=clock;frame(clock);tvStart(false);
 for(let i=1;i<=frames;i++){
  clock+=1000/fps;
  for(const [key,timer] of [...due])if(clock>=timer.t){due.delete(key);timer.f()}
  const begin=real.now();frame(clock);times.push(real.now()-begin);
  assert(tv.on&&camera.position.toArray().every(Number.isFinite)&&camera.quaternion.toArray().every(Number.isFinite));
  if(shot!==tv.shot){shot=tv.shot;cuts++;lastShot=i;kinds.add(shot.kind)}
  assert(i-lastShot<fps*65,'TV stopped cutting');
  if(i%fps===0)traffic()
 }
 times.sort((a,b)=>a-b);
 tvStop();assert(!tv.on&&camMode==='overview'&&!document.body.classList.contains('ckmode'));
 console.log(JSON.stringify({duration,frames,cuts,shots:[...kinds],maxIdle,ghostsSeen,bodyPairs:[...pairs.values()],aircraft:identities.size,arrivals:landed.size,departures:departed.size,
  cpuMedian:times[frames*.5],cpuP95:times[frames*.95]}));
 assert(cuts>=20&&kinds.size>=3&&maxIdle<120);
 console.log('PASS Airport TV, 15 simulated minutes, exit to overview')
}
