// Loads the flat map's script (2d/index.html) in Node with a do-nothing page around it, so the shared core
// (traffic, the easter eggs, the stadium shapes) can be stepped without a browser. Used by tools/check-egg-flights.mjs.
import fs from 'node:fs'; import vm from 'node:vm';
export function pageContext(page){
 const html=fs.readFileSync(page,'utf8');
 const data=html.match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/)[1];
 const i=html.indexOf('<script>',html.indexOf('id="data"'));const js=html.slice(i+8,html.indexOf('</script>',i));
 const stub=()=>{const f=function(){return stub()};return new Proxy(f,{get(t,k){if(k===Symbol.toPrimitive)return()=>0;if(k==='length')return 0;if(k===Symbol.iterator)return function*(){};if(k==='then')return undefined;
  if(k==='textContent'||k==='innerHTML'||k==='value')return'';if(k==='width'||k==='height'||k==='clientWidth'||k==='clientHeight'||k==='innerWidth'||k==='innerHeight')return 800;if(k==='getContext')return()=>stub();
  if(k in t)return t[k];return t[k]=stub()},set(t,k,v){t[k]=v;return true},apply(){return stub()},construct(){return stub()}})};
 const doc=stub();doc.getElementById=id=>id==='data'?{textContent:data}:stub();doc.querySelector=sel=>stub();doc.querySelectorAll=()=>[];
 const store={};const ctx={console,Math,Date,JSON,URLSearchParams,Map,Set,WeakMap,Promise,Array,Object,Number,String,Boolean,Symbol,Error,isFinite,parseFloat,parseInt,Intl,
  document:doc,location:{search:'?sim',href:'http://x/2d/?sim',pathname:'/2d/',hash:''},navigator:{userAgent:'node',language:'en-US'},
  localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v,removeItem:k=>delete store[k]},
  setTimeout:()=>0,clearTimeout:()=>0,setInterval:()=>0,clearInterval:()=>0,requestAnimationFrame:()=>0,cancelAnimationFrame:()=>0,
  fetch:()=>new Promise(()=>{}),AbortController:class{constructor(){this.signal={}}abort(){}},matchMedia:()=>({matches:false,addEventListener(){},addListener(){}}),
  addEventListener(){},removeEventListener(){},devicePixelRatio:1,performance:{now:()=>Date.now()},Image:class{},ResizeObserver:class{observe(){}},IntersectionObserver:class{observe(){}},
  getComputedStyle:()=>stub(),PointerEvent:class{},Audio:class{},speechSynthesis:stub(),HTMLElement:class{},CustomEvent:class{},Event:class{},history:{replaceState(){}},
 };ctx.window=ctx;ctx.self=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
 return {html,js,ctx,stub,doc}
}
export function load(page,{taxi=false}={}){
 const {html,js,ctx,stub,doc}=pageContext(page);
 // Run the actual 3D model and taxiway graph without loading the WebGL renderer.
 if(taxi){
  const section=(from,to)=>{
   const start=html.indexOf(from),end=html.indexOf(to,start);
   if(start<0||end<0)throw Error('Missing model section '+from);
   return html.slice(start,end);
  };
  const model=section('const D=JSON.parse(', '/* ====================== 3D')+
    section('const DET=JSON.parse(', 'function flatMerged')+
    section('const TAXI=DET.taxi.map(', '{const tg=[],cl=[],pads=[];');
  vm.runInContext(model+'\nglobalThis.__T={GATES,depLegs,arrLegs,FLOW,planes,legPos,replanTaxi,R1,R2}',ctx,{filename:page});
  return ctx.__T;
 }
 const k=js.lastIndexOf('}');vm.runInContext(js.slice(0,k)+'\n;globalThis.__T={phanGo,phanStep,eagleGo:typeof eagleGo!=="undefined"?eagleGo:null,eagleStep:typeof eagleStep!=="undefined"?eagleStep:null,get PHAN(){return PHAN},set PHAN(x){PHAN=x},get EAGLE(){return EAGLE},set EAGLE(x){EAGLE=x},stadAt,STAD2:typeof STAD2!=="undefined"?STAD2:null,STAD_POLE,STAD_BANK}\n'+js.slice(k),ctx,{filename:page});
 return ctx.__T}
