// Shared telemetry goes to the eyebrow readouts, primary display and moving map.
const heading=d=>String(d.hdg).padStart(3,'0')+'°';
function strip(d){
 const {rail:r,sill:y,fx,fcu:w}=L;
 const entries=[['GS · KT',d.gs],['HDG',heading(d)],['AGL · FT',d.alt],['V/S · FPM',d.vs]];
 for(let i=0;i<4;i++){
  const x=fx+w*(.2+i*.2),a=w*.176,b=r*.406;
  text(entries[i][0],x,y+r*.289,clamp(Math.min(r*.158,a*.157),7.5,12),pal.type);
  box(x-a/2,y+r*.405,a,b,'#070909',2,'#020305',2);
  line([x-a/2,y+r*.405+b+1,x+a/2,y+r*.405+b+1],pal.high);
  if(dark)halo(x,y+r*.61,b*1.55,'#ff8b2919');
  text(entries[i][1],x,y+r*.62,Math.min(a*.31,Math.max(11.4,r*.334)),pal.warm,'center',600,true)
 }
}
function screen({x,y,w,h},data,paintScreen,large=false){
 g.save();g.translate(x,y);box(0,0,w,h,ink,3);g.clip();
 paintScreen(w,h,data,large);
 box(0,0,w,h,grad(0,0,w*.45,h,'#bcdcff14','#bcdcff00','#ffffff06'));
 if(dark)box(0,0,w,h,'#0a162220');
 g.restore()
}
function primary(w,h,d){
 const x=w*.5,y=h*.495,m=w*.216,a=.135*h,b=.85*h;
 const u=Math.min(w,h*1.35),f=clamp(u*.05,9,15),scale=Math.min(w*.008,h*.0138);
 const compact=h<135;
 g.save();box(m,a,w-2*m,b-a,ink,1);g.clip();
 g.translate(x,y);g.rotate(-d.roll);g.translate(0,d.pitch/rad*scale);
 box(-w,-h,w*2,h,grad(0,-h*.45,0,0,'#063b9e','#1684dc','#5ec9fb'));
 box(-w,0,w*2,h,grad(0,0,0,h*.43,'#af7043','#804227','#462216'));
 line([-w,0,w,0],chalk,1.6);
 for(let i=-25;i<=25;i+=2.5){
  if(!i)continue;
  const p=-i*scale,span=u*(i%10===0?.112:i%5===0?.07:.035);
  line([-span,p,span,p],chalk,i%10===0?1.5:1);
  if(i%10===0){
   for(const sign of [-1,1])text(Math.abs(i),sign*(span+f*.85),p,f*.84)
  }
 }
 g.restore();
 const R=Math.min(w*.248,h*.32);
 for(const angle of [-45,-30,-20,-10,0,10,20,30,45]){
  g.save();g.translate(x,y);g.rotate(angle*rad);
  line([0,-R,0,-R+(angle%30===0?.13:.07)*R],chalk,1.6);
  g.restore()
 }
 polygon([x,y-R+4,x-4,y-R+10,x+4,y-R+10],amber,ink,.6);
 for(const sign of [-1,1]){
  const pts=[x+sign*u*.211,y,x+sign*u*.088,y,x+sign*u*.088,y+u*.039];
  line(pts,ink,5);line(pts,'#ffdf46',2)
 }
 box(x-3,y-3,6,6,'#ffdf46',1,ink);
 // The tapes move continuously under fixed digital windows.
 for(let i=0;i<2;i++){
  const v=i?d.p.alt*3.28084:d.p.spd*1.944,step=i?(d.alt>=1000?500:50):10,j=i?w-m:0;
  g.save();box(j,a,m,b-a,'#273441',1);g.clip();
  const delta=Math.max(f*1.66,h*.129);
  for(let n=Math.floor(v/step)-3;n<=Math.floor(v/step)+3;n++){
   if(n<0)continue;
   const yy=y+(v/step-n)*delta;
   for(let tick=0;tick<2;tick++){
    const len=m*(tick?.095:.18),ty=yy-tick*delta*.5;
    line(i?[j,ty,j+len,ty]:[m,ty,m-len,ty],chalk,1)
   }
   text(n*step,j+m*(i?.57:.42),yy,Math.min(f*.9,m*1.16/String(n*step).length),chalk,'center',500,true)
  }
  g.restore();
  const c=i?w-m*.53:m*.53;
  const bh=f*1.71;
  box(c-m*.49,y-bh/2,m*.98,bh,ink,2,'#ffe065',1.3);
  text(i?d.alt:d.gs,c,y,Math.min(f*1.22,m*1.47/String(i?d.alt:d.gs).length),lime,'center',700,true)
 }
 text('GS',m*.5,h*.069,f,cyan);text('AGL',w-m*.5,h*.069,f,cyan);
 text(d.phase,x,h*.067,f,lime);
 for(let i=-2;i<=2;i++)dot(x+i*u*.081,b-f*.64,1.6,i===0?chalk:null,chalk,.85);
 polygon([x,b-f*1.06,x+f*.36,b-f*.64,x,b-f*.22,x-f*.36,b-f*.64],pink);
 text(heading(d),x,h*.93,f*1.11,lime,'center',700,true);
 text('KT',m*.5,h*.93,f*.93,cyan);text('FT',w-m*.5,h*.93,f*.93,cyan);
 if(!compact){for(let i=-4;i<=4;i++)if(Math.abs(i)>1)line([x+i*w*.064,b+3,x+i*w*.064,b+(i%2?7:11)],chalk)}
}
function chart(w,h,d,large){
 const A=ckMapArt??=ckMapBase(),f=clamp(Math.min(w*.052,h*.083),9,large?18:14);
 const footer=Math.max(17,h*.139),pad=f*.68,p=d.p;
 const dist=Math.hypot(p.u,p.v-VM);
 const air=p.alt>1,goal=air?clamp(dist+1700,2600,45000):p.spd>25?1850:760;
 if(!large)zoom=zoom?lerp(zoom,goal,.08):goal;
 const base=h-footer,ox=w*.5,oy=base*(air?.84:.64);
 const range=large?Math.max(zoom,dist+2250):zoom;
 const k=Math.min(oy-f*2,w*.59)/range;
 // The map and route share one heading-up transform, including during pushback.
 const a=k*Math.sin(p.h),b=-k*Math.cos(p.h),c=b,v=-a;
 const tx=ox-a*p.u-c*p.v,ty=oy-b*p.u-v*p.v;
 const P=(u,n)=>[a*u+c*n+tx,b*u+v*n+ty];
 box(0,0,w,h,'#081624');
 g.save();g.transform(a,b,c,v,tx,ty);
 g.transform(1/A.r,0,0,-1/A.r,A.u0,A.v1);g.drawImage(A.c,0,0);g.restore();
 for(const rw of RW){
  const pts=[...P(...rw.a),...P(...rw.b)],n=Math.max(rw.w*k,2);
  line(pts,rw===p.legs?.[p.li]?.glide?.rw?'#c1f5ff':'#8b9aa6',n+1.5);
  line(pts,'#0c1520',n);
  g.setLineDash([4,4]);line(pts,'#dbe7ee',.9);g.setLineDash([])
 }
 const r=Math.min(h*.48,w*.56);
 for(const radius of [r,r*.5])arc(ox,oy,radius,Math.PI,tau,'#a1c8df70',1);
 for(let i=-6;i<=6;i++){
  const angle=i*Math.PI/12;
  const pt=l=>[ox+Math.sin(angle)*l,oy-Math.cos(angle)*l];
  line([...pt(r),...pt(r-(i%2?3:6))],chalk,1);
  if(i&&Math.abs(i)<6&&!(i%2)&&h>146)text((d.hdg+i*15+360)%360,...pt(r+f*.65),f*.78,cyan)
 }
 const route=[ox,oy];
 for(let i=p.li;i<p.legs?.length&&i<p.li+12;i++){
  const leg=p.legs[i];
  for(let j=0;j<leg.pts.length;j++){
   if(i===p.li&&leg.L[j]<p.s)continue;
   route.push(...P(...leg.pts[j]))
  }
 }
 if(route.length>2)line(route,pink,large?2.4:1.7);
 for(const o of planes){
  if(o===p||!Number.isFinite(o.u)||!Number.isFinite(o.v)||(!large&&range>2200&&o.kind==='gate'))continue;
  const [x,y]=P(o.u,o.v);
  if(x<0||x>w||y<0||y>base||Math.hypot(x-ox,y-oy)<10)continue;
  g.save();g.translate(x,y);g.rotate(p.h-o.h);
  const z=large?4:2.5;
  polygon([0,-z,z*.7,z,0,z*.6,-z*.7,z],o.alt>1?cyan:chalk,ink,.6);g.restore()
 }
 if(large){
  for(const rw of RW)for(const [q,n] of [[rw.a,rw.le],[rw.b,rw.he]]){
   const [x,y]=P(...q);
   box(x-1.14*f,y-f*.66,2.28*f,f*1.32,ink,2);
   text(n,x,y,f*.9,cyan)
  }
  if(p.gate?.P){
   const [x,y]=P(...p.gate.P);
   dot(x,y,4,lime,ink);box(x+6,y-f*.7,f*3.4,f*1.4,ink,2);
   text(p.gate.ref,x+f*1.7+6,y,f*.92,lime)
  }
  const nx=a*llN[0]+c*llN[1],ny=b*llN[0]+v*llN[1];
  g.save();g.translate(w-f*1.55,f*3.7);dot(0,0,f*1.22,'#051724dc');
  g.rotate(Math.atan2(nx,-ny));polygon([0,-f,f*.38,f*.25,0,0,-f*.38,f*.25],cyan);g.restore();
  text('N',w-f*1.55,f*5.4,f*.9,cyan)
 }

 g.save();g.translate(ox,oy);g.scale(f*.85,f*.85);
 polygon([0,-1.16,.17,-.79,.17,-.31,1,.18,1,.41,.17,.21,.14,.77,.46,1.01,.46,1.14,0,1.04,-.46,1.14,-.46,1.01,-.14,.77,-.17,.21,-1,.41,-1,.18,-.17,-.31,-.17,-.79],'#ffdd4f',ink,.09);
 g.restore();
 box(0,0,w,f*1.8,'#020a11ec');
 text('KPHL '+d.name,pad,f*.94,f,cyan,'left');text(large?'HDG UP':'HDG '+heading(d),w-pad,f*.94,f,lime,'right');
 const meters=range>6500?5000:range>1600?1000:200,q=meters*k,y=h-footer-7;
 if(q<w*.36){line([pad,y-4,pad,y,pad+q,y,pad+q,y-4],chalk,1.3);box(pad-1,y-f*1.68,2.12*f,f*1.23,'#081624');text(meters>=1000?meters/1000+' km':'200 m',pad,y-f,f*.85,chalk,'left')}
 box(0,h-footer,w,footer,'#050b12');
 const label=d.label;
 text(label,pad,h-footer*.5,f,cyan,'left');
 if(L.small&&!large)text(d.gearMoving?'GEAR ...':d.gear?'GEAR DN':'GEAR UP',w*.53,f*.94,f*.84,d.gearMoving?amber:lime);
 text(d.range,w-pad,h-footer*.5,f*1.1,chalk,'right',600,true)
}
function systems(w,h,d){
 const f=clamp(Math.min(w*.058,h*.09),9,15),r=Math.min(h*.169,w*.4/d.engines,w*.22);
 const cy=h*.334;
 text(d.jet?'N1  %  ·  SIM':'POWER  %  ·  SIM',w*.5,h*.093,f,cyan);
 for(let i=0;i<d.engines;i++){
  const x=w*(i+.5)/d.engines,n=d.fan+(d.fan?i*.2:0);
  const point=(a,w)=>[x+Math.cos(a)*w,cy+Math.sin(a)*w];
  const a=Math.PI*.89,b=Math.PI*2.11;
  arc(x,cy,r,a,b,'#516979',3);arc(x,cy,r,a,lerp(a,b,n/100),lime,3.5);
  for(let z=0;z<=10;z++){
   const angle=lerp(a,b,z/10);
   line([...point(angle,r*.83),...point(angle,r*1.07)],z===10?'#ff7950':chalk,z%5===0?1.8:.8)
  }
  const angle=lerp(a,b,n/100);
  line([x,cy,...point(angle,r*.92)],lime,2);
  box(x-r*.75,cy-2,r*1.5,f*1.44,ink,1,'#4d6873');
  text(n.toFixed(1),x,cy+f*.61-2,Math.min(f*1.14,r*.67),lime,'center',600,true)
 }
 const status=(n,label,value,color=lime)=>{
  const y=h*n;text(label,w*.066,y,f,cyan,'left');text(value,w*.928,y,f,color,'right')
 };
 const gearColor=d.gearMoving?amber:lime;
 status(.574,'GEAR',d.fixed?'FIXED':d.gearMoving?'TRANSIT':d.gear?'DOWN':'UP',gearColor);
 for(let i=-1;i<=1;i++)box(w*.5-f*.38+i*f*1.16,h*.574-f*.35,f*.76,f*.7,d.gear?gearColor:ink,1,gearColor);
 status(.744,'FLAPS',d.flaps==null?'--':d.flaps>.98?'FULL':Math.round(d.flaps*100)+'%');
 for(let i=0;i<5;i++)box(w*.414+i*w*.036,h*.744-f*.29,w*.024,f*.58,Math.round(d.flaps*100)>20*i?lime:'#516979',1);
 line([w*.06,h*.83,w*.94,h*.83],'#4c616e');
 status(.917,d.type,String(d.flight).slice(0,10))
}
