// python3 src/build.py && node tools/check-taxi.mjs
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {load} from './core-harness.mjs';
import {fileURLToPath} from 'node:url';

const page=process.argv[2]||fileURLToPath(new URL('../index.html',import.meta.url));
const airport=()=>load(page,{taxi:true});
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function arrival(t,ref){
 t.FLOW.arr=['9R'];t.FLOW.dep=['9L'];
 const p={gate:t.GATES.find(g=>g.ref===ref),type:'A320',limX:Infinity};
 return {p,legs:t.arrLegs(p)};
}
function blocked(t,ref,s){
 const p={gate:t.GATES.find(g=>g.ref===ref),type:'A320',li:1,s};
 p.legs=t.depLegs(p);
 const taxi=p.legs[p.li],original=taxi.pts;
 [p.u,p.v,p.h]=t.legPos(taxi,s);
 const [u,v]=t.legPos(taxi,s+65);
 const changed=t.replanTaxi(p,{u,v});
 if(!changed){
  assert.equal(p.s,s);assert.equal(taxi.pts,original);
 }else{
  assert.equal(p.s,0);
  for(let d=5;d<taxi.len;d+=5){
   const [x,y]=t.legPos(taxi,d);
   if(d<=30)assert.ok((x-p.u)*Math.cos(p.h)+(y-p.v)*Math.sin(p.h)>=-2,ref+' reversed');
   assert.ok(Math.hypot(x-u,y-v)>=40,ref+' still blocked');
  }
 }
 return changed;
}
test('Head-on conflict at A23 cannot reverse a departing aircraft',()=>blocked(airport(),'A23',100));
test('A forward detour remains usable at A25',()=>assert.ok(blocked(airport(),'A25',200)));
test('9R rollout to A26 stays forward until clear of the runway',()=>{
 const t=airport(),{legs:[,roll,off]}=arrival(t,'A26');
 let last=roll.pts.at(-1)[0];
 for(let d=0;d<off.len;d+=2){
  const [x,y]=t.legPos(off,d);
  if(y>roll.pts.at(-1)[1]+40)return;
  assert.ok(x>=last-2,'rolled back on 9R');last=Math.max(x,last);
 }
 assert.fail('never cleared 9R');
});
test('9L crossing continues toward A8 without doubling back',()=>{
 const t=airport(),{p,legs:[,,off,cross,inbound]}=arrival(t,'A8');
 assert.equal(cross.cross,t.R1);
 const a=t.legPos(cross,cross.len-16),b=t.legPos(inbound,16);
 assert.ok(distance(a,b)>20,'reversed after crossing');
 assert.ok(off.stop);assert.equal(cross.hold(),false);
 p.limX=100;assert.equal(cross.hold(),true);
});
test('All passenger gates retain a continuous route and one protected crossing from 9R',()=>{
 const t=airport(),r=t.R1,side=q=>q[1]-r.a[1]-(q[0]-r.a[0])*(r.b[1]-r.a[1])/(r.b[0]-r.a[0]);
 for(const gate of t.GATES.filter(g=>!g.cargo)){
  const {legs}=arrival(t,gate.ref),[,roll,off,cross,inbound,park]=legs;
  assert.equal(cross.cross,r,gate.ref);
  assert.ok(Number.isFinite(cross.cu)&&cross.cu>r.a[0]&&cross.cu<r.b[0],gate.ref);
  assert.ok(side(off.pts.at(-1))<=-69&&side(inbound.pts[0])>=69,gate.ref);
  assert.ok(off.pts.every(q=>side(q)<0)&&inbound.pts.every(q=>side(q)>0),gate.ref);
  let crossings=0;
  for(let i=1;i<cross.pts.length;i++)if((side(cross.pts[i])>=0)!==(side(cross.pts[i-1])>=0))crossings++;
  assert.equal(crossings,1,gate.ref);
  for(const [a,b] of [[roll,off],[off,cross],[cross,inbound],[inbound,park]]){
   assert.ok(distance(a.pts.at(-1),b.pts[0])<.01,gate.ref);
   assert.ok(distance(t.legPos(a,a.len-16),t.legPos(b,16))>16,gate.ref+' '+a.label);
  }
 }
});
test('9R departure bypasses the unnecessary north runway hold',()=>{
 const t=airport();t.FLOW.dep=['9R'];t.FLOW.arr=['9L'];
 const legs=t.depLegs({gate:t.GATES.find(g=>g.ref==='A26'),type:'A320'});
 const lineup=legs.findIndex(l=>l.label.startsWith('Lining up'));
 const taxi=legs[lineup-1];
 assert.ok(taxi.stop&&legs[lineup].hold);
 for(let i=1;i<=lineup;i++){
  const a=legs[i],b=legs[i+1];
  assert.ok(distance(t.legPos(a,a.len-16),t.legPos(b,16))>16,'reversed after '+a.label);
 }
});
test('C30 arrives without a short hairpin near the gate',()=>{
 const t=airport(),{legs}=arrival(t,'C30');
 const inbound=legs.at(-2);
 for(let s=32;s<=inbound.len;s+=2){
  assert.ok(distance(t.legPos(inbound,s-32),t.legPos(inbound,s))>=13);
 }
});
