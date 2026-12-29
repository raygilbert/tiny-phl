// Each bead has a fixed birth phase. Invert blade motion for its last wipe
// so each pass clears the glass even if the frame rate changes.
let beads=[];
const cycle=2.35,park=.055,swing=1.42;
function seedDrops(){
 let seed=131;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const {W,top,sill}=L,H=sill-top;
 beads=[];
 for(let i=0;i<Math.min(850,W*H/670);i++){
  const x=rand()*W,y=rand()*H;
  const u=(Math.min(x,W-x)/W-.135)/.35,v=(H-y)/(.86*H);
  const radius=Math.hypot(u,v),phase=(Math.atan2(v,u)-park)/swing;
  const pass=radius>.32&&radius<1&&phase>=0&&phase<=1?Math.acos(1-2*phase)/tau:-1;
  beads.push({x,y:y+top,r:.48+rand()**3*1.86,born:rand(),pass,rate:1+rand()*1.7})
 }
}
function drops(t){
 const frac=t/cycle%1;
 for(const {x,y,r,born,pass,rate} of beads){
  const age=(t/rate+born)%1,life=age*rate;
  if(pass>=0&&life>Math.min((frac-pass+1)%1,(frac+pass)%1)*cycle)continue;
  const h=y+life*life*r*1.4;
  g.globalAlpha=.79*Math.min(1,age*15,(1-age)*6);
  if(r>1.73)line([x,h-life*9,x,h],'#c1dff94a',r*.77);
  dot(x,h,r,'#2636498c','#d0e6ff89',.56);
  arc(x,h,r*.74,.35,2.46,'#e2f4ffea',.72);
  if(r>1.39)dot(x-r*.24,h-r*.52,r*.24,'#f6fcffbf')
 }
 g.globalAlpha=1
}
function blades(t,wet){
 const {W,top,sill}=L,H=sill-top;
 const angle=park+(wet?swing*(1-Math.cos(t*tau/cycle))*.5:0);
 const a=W*.35*Math.cos(angle),b=H*.86*Math.sin(angle),s=clamp(W/1340,.56,1.28);
 for(const dir of [1,-1]){
  g.save();if(dir<0){g.translate(W,0);g.scale(-1,1)}
  g.translate(W*.135,sill);
  g.lineCap='round';
  const blade=[a*.32,-b*.32-1,a,-b-1];
  const arm=[0,1,a*.21-b*.019,-b*.21-a*.019,a*.66,-b*.66-4];
  line(blade,'#060b10',5*s);
  line([a*.36,-b*.36-2,a*.65,-b*.65-6,a*.93,-b*.93-2],'#171f27',4*s);
  line(arm,'#0c1016',7*s);line(arm,pal.mid,3*s);
  dot(a*.66,-b*.66-4,4*s,pal.low,ink);dot(a*.66,-b*.66-5,1.4*s,pal.rim);
  dot(0,0,11*s,pal.shade,ink);dot(0,0,7*s,pal.mid,ink);
  g.restore()
 }
}
function glass(){
 const {W,H,top,sill}=L,wet=rain.visible,t=still?0:clock;
 g.save();
 box(0,top,W,sill-top,grad(0,top,0,sill,'#0c3a5090','#234a6409','#45829e00','#1736570d'));
 for(const sign of [1,-1]){
  g.save();if(sign<0){g.translate(W,0);g.scale(-1,1)}
  box(0,top,W*.23,sill-top,grad(0,0,W*.22,0,'#14345654','#0d253000'));
  polygon([.21*W,top,.31*W,top,.16*W,sill,.13*W,sill],'#d9f4ff0b');
  line([W*.315,top,W*.165,sill],'#ffffff1a',1);
  if(dark){
   for(let i=0;i<4;i++){
    const x=W*(.115+i*.067),y=sill-H*(.055+.006*i);
    box(x,y,W*.048,2.6,'#ffac4314',1)
   }
  }
  g.restore()
 }
 if(pal===palettes.gold)box(0,top,W,sill-top,grad(0,0,W,0,'#ea733904','#ffb25712','#ffbb7103'));
 if(wet)drops(t);
 blades(t,wet);
 g.restore()
}
