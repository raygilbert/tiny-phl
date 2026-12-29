// Use the shipped startup script so failure before module evaluation is covered.
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const boot=html.split('<script>').find(x=>x.includes('function noGL()')).split('</script>')[0];
for(const search of ['','?replay','?live&quality=0','?view=city&sky=gold']){
 for(const event of ['error','timeout','success']){
  const link={},slot={innerHTML:'Loading',querySelector(){return link}},events={};
  const ctx=vm.createContext({document:{getElementById:id=>id==='loadmsg'?slot:null},location:{search},
   addEventListener:(k,f)=>events[k]=f,setTimeout:(f,ms)=>{assert.equal(ms,20000);events.timeout=f}});
  vm.runInContext(boot,ctx);
  if(event==='success'){
   vm.runInContext('firstFrameReady=true',ctx);events.error();events.timeout();
   assert.equal(slot.innerHTML,'Loading');continue
  }
  events[event]();
  assert.equal(link.href,'2d/index.html'+search);assert.match(slot.innerHTML,/Open the flat map/);
 }
}
assert(fs.existsSync('2d/index.html'));assert(html.includes('frame(t);firstFrameReady=true;'));
console.log('PASS 2D fallback on boot errors and timeouts, preserved query, no false error after first frame');
