// All drawing coordinates are CSS pixels. Static milling, trim and labels are cached per lighting pass.
const el=id=>document.getElementById(id),tau=Math.PI*2,rad=Math.PI/180;
const palettes={
 day:{high:'#8c9cab',mid:'#526474',low:'#273541',rim:'#bdcbd3',edge:'#e4ecf0',type:'#edf0e8',warm:'#ffb15d',shade:'#101a25',glow:'#caeaff'},
 gold:{high:'#c1a086',mid:'#645b58',low:'#37343b',rim:'#ffc583',edge:'#ffdfb4',type:'#fff1d6',warm:'#ffb252',shade:'#201a23',glow:'#ff9a3c'},
 night:{high:'#3b4957',mid:'#232e3d',low:'#111923',rim:'#7b8890',edge:'#bba48b',type:'#ffbd7b',warm:'#ffac50',shade:'#050914',glow:'#ffa34b'},
 rain:{high:'#344553',mid:'#243241',low:'#0f1822',rim:'#6b8296',edge:'#8fb8d7',type:'#ffbf80',warm:'#ffb556',shade:'#040a12',glow:'#7cc3ff'}
};
let g,pal,L,frameArt,geometryKey='',dark=false;
const ink='#040a10',chalk='#edf6f8',lime='#69f99a',cyan='#63dffa',amber='#ffbd52',pink='#ff69eb';
const grad=(a,b,c,d,...cols)=>{const f=g.createLinearGradient(a,b,c,d);cols.forEach((v,i)=>f.addColorStop(i/(cols.length-1),v));return f};
function halo(x,y,r,col){
 const f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,col);f.addColorStop(1,col.slice(0,7)+'00');
 box(x-r,y-r,r*2,r*2,f)
}
function box(x,y,w,h,c,r=0,stroke,lw=1){
 if(!r&&!stroke){g.fillStyle=c;g.fillRect(x,y,w,h);return}
 g.beginPath();g.roundRect(x,y,w,h,r);paint(c,stroke,lw)
}
function paint(c,s,w=1){if(c){g.fillStyle=c;g.fill()}if(s){g.strokeStyle=s;g.lineWidth=w;g.stroke()}}
function arc(x,y,r,a,b,s,w=1){g.beginPath();g.arc(x,y,r,a,b);paint(null,s,w)}
function dot(x,y,r,c,s,w=1){g.beginPath();g.arc(x,y,r,0,tau);paint(c,s,w)}
function trace(P,close=false){g.beginPath();for(let i=0;i<P.length;i+=2)if(!i)g.moveTo(P[i],P[i+1]);else g.lineTo(P[i],P[i+1]);if(close)g.closePath()}
function polygon(P,c,s,w=1){trace(P,true);paint(c,s,w)}
function line(P,c,w=1){trace(P);paint(null,c,w)}
function text(t,x,y,size,c=chalk,align='center',weight=600,mono=false){
 g.fillStyle=c;g.textAlign=align;g.textBaseline='middle';
 g.font=weight+' '+size+'px '+(mono?'Menlo,Consolas,monospace':'"Helvetica Neue",Arial,sans-serif');
 g.fillText(String(t),x,y)
}
function machine(x,y,r){
 dot(x,y+.7,r+1,pal.high);dot(x,y,r+1,'#050a0f');
 dot(x,y,r,grad(x-r,y-r,x+r,y+r,pal.rim,pal.mid,pal.low));
 g.save();g.translate(x,y);g.rotate(Math.sin(x*123+y)*2);
 for(let i=0;i<2;i++){line([-.62*r,0,r*.62,0],pal.shade,r*.45);g.rotate(Math.PI*.5)}
 g.restore()
}
function knurl(x,y,r,rot,label){
 // A ribbed skirt, narrow aluminium edge and a raised rubber centre.
 g.save();g.translate(x,y);
 for(let j=5;j>=1;j--)dot(1,j*r*.17,r*1.08,'#00000037');
 dot(0,0,r*1.18,'#101419',pal.high);dot(0,-1,r*1.07,grad(-r,-r,r,r,pal.edge,pal.high,pal.low,'#0c1116'));
 for(let i=0;i<34;i++){
  const a=i*tau/34,c=Math.cos(a),s=Math.sin(a);
  line([c*r*.73,s*r*.73,c*r*1.05,s*r*1.05],'#00000097',r*.072)
 }
 dot(0,-1,r*.83,grad(0,-r,0,r,pal.rim,pal.mid,pal.low),pal.shade);
 dot(0,-1,r*.67,grad(-r,-r,r,r,pal.low,pal.high),'#0c1118a0');
 g.save();g.rotate(rot);line([0,-r*.29,0,-r*.88],pal.type,Math.max(1.8,r*.16));g.restore();
 if(label){
  for(let i=-5;i<=5;i++){
   const a=i*.43;
   line([Math.sin(a)*r*1.33,-Math.cos(a)*r*1.33,Math.sin(a)*r*(i%5===0?1.63:1.45),-Math.cos(a)*r*(i%5===0?1.63:1.45)],pal.type,1.2)
  }
  text(label,0,r*1.85,clamp(r*.5,8,12),pal.type)
 }
 g.restore()
}
function annunciator(x,y,w,h,label,on){
 box(x,y+2,w,h,'#02060b',3,pal.high);box(x+1,y,w-2,h-2,grad(x,y,x,y+h,pal.mid,pal.shade),3,'#000000cb');
 box(x+w*.29,y+h*.15,w*.42,h*.09,on?'#88ffaf':'#0e151c',1);
 text(label,x+w/2,y+h*.59,clamp(h*.31,7,11),pal.type);
 if(on)halo(x+w*.5,y+h*.18,h*.58,'#64ffac2d')
}
function vent(x,y,w,h){
 box(x,y,w,h,pal.low,6,pal.rim);box(x+2,y+1,w-4,h-4,'#060b10',5);
 for(let j=6;j<h-4;j+=6)box(x+4,y+j,w-8,3,grad(0,y+j,0,y+j+3,pal.mid,pal.low),1);
 box(x+w*.6,y+h*.39,8,12,pal.mid,2,pal.high)
}
function geometry(W=innerWidth,H=innerHeight){
 const short=H<555,small=W<620,top=short||small?46:58,bottom=short||small?35:42;
 const usable=Math.min(H-bottom-top-45,Math.max(short?103:175,Math.min(H*.397,366)));
 const sill=H-bottom-usable,rail=clamp(usable*.226,30,74),gap=clamp(usable*.06,7,18);
 const y=sill+rail+gap,h=H-bottom-y-gap;
 const side=clamp(W*.025,9,40),avail=W-side*2;
 const count=small?2:3;
 const widths=small?[.50,.50]:[.333,.364,.303];
 const group=Math.min(avail,Math.max(h*3.96,Math.min(642,avail)));
 const start=(W-group)*.5;
 let cursor=start;
 const rects=widths.map(f=>{const w=(group-gap*(count-1))*f,rect={x:cursor,y,w,h};cursor+=w+gap;return rect});
 const fcu=Math.min(W-12,Math.max(380,Math.min(group*.98,rail*12.2)));
 return {W,H,small,short,top,bottom,sill,rail,gap,h,rects,group,start,fcu,fx:(W-fcu)/2,
  arcH:clamp(W*.039,13,54),post:clamp(W*.023,11,36)}
}
function pillars(){
 const {W,H,post:r,top,sill}=L;
 for(const sign of [1,-1]){
  g.save();if(sign===-1){g.translate(W,0);g.scale(-1,1)}
  const u=W*.164,v=W*.081,y=sill+7;
  const lane=(a,b,color)=>polygon([u+a*r,top-7,u+b*r,top-7,v+b*r*1.26,y,v+a*r*1.26,y],color);
  lane(-.75,.75,'#05090e');lane(-.65,.65,pal.high);lane(-.6,.60,pal.shade);
  lane(-.48,.50,grad(u,top,v,y,pal.low,pal.mid,pal.low));
  lane(.35,.48,pal.high);lane(.41,.45,pal.rim);lane(-.45,-.39,pal.shade);
  for(const t of [.14,.18,.76,.92]){
   const x=lerp(u,v,t),z=lerp(top,y,t);
   machine(x,z,clamp(r*.09,1.2,3.1))
  }
  line([lerp(u,v,.32)-r*.51,lerp(top,y,.32),lerp(u,v,.32)+r*.55,lerp(top,y,.32)+3],pal.shade,2);
  g.restore()
 }
 const t=top+3;
 polygon([0,0,W,0,W,t+H*.065,W*.83,t+H*.03,W*.77,t+6,W*.23,t+6,W*.17,t+H*.03,0,t+H*.065],pal.shade);
 polygon([0,0,W,0,W,t+H*.045,W*.83,t+H*.016,W*.77,t,W*.23,t,W*.17,t+H*.016,0,t+H*.045],grad(0,0,0,t+10,pal.mid,pal.low,pal.shade));
 line([0,t+H*.044,W*.17,t+H*.016,W*.23,t,W*.77,t,W*.83,t+H*.016,W,t+H*.044],pal.high,1.6);
 box(0,0,W,top,grad(0,0,0,top,'#29343f','#111b25','#0a1016'));
 for(const x of [.19,.81])if(W>1010){
  machine(x*W,top*.3,3);machine(x*W,top*.72,3)
 }
}
function surround(rect){
 const {x,y,w,h}=rect,k=L.gap*.45;
 box(x-k-1,y-k+1,w+2*k+2,h+2*k+2,'#030507',6,pal.high);
 box(x-k,y-k,w+2*k,h+2*k,grad(x,y,x,y+h,pal.mid,pal.low,'#0c1015'),5,ink);
 box(x-2,y-2,w+4,h+4,'#020507',4,pal.shade);
 for(const xx of [x+5,x+w-5])for(const yy of [y-k*.57,y+h+k*.55])if(k>5)machine(xx,yy,1.65)
}
function flanks(){
 const {W,rects,start,gap,h,rail,sill}=L;
 if(start<44)return;
 for(const side of [0,1]){
  const x=(side?W-start*.5:start*.5),y=rects[0].y,r=Math.min(h*.12,start*.13,26);
  if(start>110){
   const w=Math.min(start*.79,235);
   box(x-w/2,y-3,w,h+6,pal.low,6,pal.high);
   box(x-w/2+3,y,w-6,h,grad(x,y,x,y+h,pal.mid,pal.low),5,pal.shade);
   for(const xx of [x-w/2+10,x+w/2-10])for(const yy of [y+9,y+h-9])machine(xx,yy,2.5);
   if(h>115)vent(x-w*.34,y+h*.09,w*.68,h*.25);
   const two=w>165;
   const cy=y+(h>115?h*.572:h*.44);
   knurl(x-(two?w*.225:0),cy,r,side?.55:-.7,side?'FLOOD':'BRIGHT');
   if(two)knurl(x+w*.225,cy,r,.24,side?'PANEL':'RANGE');
   if(h>148){
    box(x-w*.31,y+h*.866,w*.62,h*.094,pal.shade,2,pal.high);
    text(side?'KPHL':'TINY   PHL',x,y+h*.915,clamp(h*.049,8,13),pal.type,'center',600,true)
   }
  }else{
   knurl(x,y+h*.40,r*1.32,.5,side?'PANEL':'RANGE')
  }
  if(start>134)vent(x-start*.33,sill+rail*.29,start*.66,rail*.39)
 }
}
function consoleArt(){
 const {W,H,top,rail,sill:y,rects,start,gap,fx,fcu}=L;
 const contour=[0,y+rail*.22,W*.11,y+.12*rail,W*.18,y,W*.82,y,W*.89,y+.12*rail,W,y+.22*rail];
 polygon([...contour,W,H,0,H],grad(0,y,0,H,pal.high,pal.shade,pal.mid,pal.low));
 line(contour,'#0000009a',8);line(contour,pal.high,3);line(contour,pal.edge,.9);
 box(0,y+rail,W,H-y-rail,grad(0,y+rail,0,H,'#070c10',pal.mid,pal.low,pal.shade));
 line([0,y+rail+1,W,y+rail+1],pal.shade,2);
 // Recessed fasteners and stitching in the brow.
 g.setLineDash([3,3]);line(contour.map((v,i)=>i%2?v+5:v),'#f5e8cc4a',1);g.setLineDash([]);
 const a=y+rail*.105,b=rail*.81;
 box(fx,a,fcu,b,grad(0,a,0,a+b,pal.mid,pal.low),5,'#080d13',1.5);
 box(fx+1,a+1,fcu-2,b-2,null,5,pal.high,.8);
 const r=rail*.221;
 for(const u of [.052,.948])knurl(fx+u*fcu,y+rail*.505,r,u<.1?-.6:.54);
 for(const u of [.013,.987])for(const z of [.23,.78])machine(fx+fcu*u,y+rail*z,clamp(rail*.04,1,2.5));
 if(W>930&&fx>start+rail*.72)for(let i=0;i<2;i++){
  const q=(fx-start-6)/2;
  annunciator(start+i*q,y+rail*.275,q-4,rail*.49,['ELEC','AVION'][i],true);
  annunciator(W-fx+6+i*q,y+rail*.275,q-4,rail*.49,['INT','EXT'][i],true)
 }
 for(const rect of rects)surround(rect);
 flanks()
}
function cacheArt(){
 const {W,H}=L,D=L.dpr;
 const c=document.createElement('canvas');c.width=Math.round(W*D);c.height=Math.round(H*D);
 g=c.getContext('2d');g.setTransform(D,0,0,D,0,0);
 pillars();consoleArt();
 g.globalCompositeOperation='source-atop';
 let n=48;
 const rnd=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
 const grain=document.createElement('canvas');grain.width=grain.height=120;
 const ctx=grain.getContext('2d');
 for(let i=0;i<3800;i++){
  ctx.fillStyle=i%2?'#ffffff0e':'#08060118';ctx.fillRect(rnd()*120,rnd()*120,.95,.95)
 }
 box(0,0,W,H,g.createPattern(grain,'repeat'));
 if(pal===palettes.gold){
  box(0,0,W,H,grad(0,L.sill,W,H,'#fe8d3440','#ffbc650a','#1f102552','#f68b305b'));
  polygon([W*.15,L.sill,W*.33,L.sill,W*.21,H,0,H],'#29162943')
 }
 if(dark)for(const r of L.rects)halo(r.x+r.w/2,r.y+r.h/2,r.h,'#478ad039');
 g.globalCompositeOperation='source-over';
 return c
}
