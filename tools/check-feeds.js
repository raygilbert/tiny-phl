// Run in the release script context with controlled network responses.
(async()=>{
 const header=()=>document.getElementById('dataSummary').textContent;
 const chip=()=>document.getElementById('mode').textContent;
 if(scenario==='missing'){
  assert.equal(mode,'sim');assert(!rec&&planes.length&&feedState==='retry');
  assert.match(header(),/^Simulated aircraft · recording unavailable/);
  assert.match(chip(),/^Simulated/);assert(!wxRec&&!FLOW.rec);
  for(const invalid of [{frames:[]},{...sample,frames:[null]}]){
   fetch=async()=>({ok:true,json:async()=>invalid});await tryLive();
   assert.equal(mode,'sim');assert(!rec);assert.match(header(),/^Simulated/)
  }
  fetch=async()=>({ok:true,json:async()=>sample});await tryLive();
  assert.equal(mode,'live');assert(wxRec&&FLOW.rec&&rec);
  assert.match(header(),/^Recorded aircraft · recorded weather · recorded runways/);
  assert.match(chip(),/^Recorded/);assert(planes.every(p=>p.live));
  console.log('PASS failed and malformed replay, successful retry with matching weather and runways')
 }else if(scenario==='outage'){
  assert.equal(mode,'sim');assert.match(chip(),/^Simulated/);
  assert.match(header(),/^Simulated aircraft · live feed unavailable, retrying · saved weather · estimated runways/);
  console.log('PASS accurate simulation and saved-weather labels during outage')
 }else{
  const original=fetch;
  assert.equal(mode,'live');assert.match(header(),/^Live aircraft/);
  fetch=async()=>{throw Error('disconnected')};await tryLive();
  assert.match(header(),/^Last known aircraft positions/);assert.equal(chip(),'Feed interrupted');
  const p=planes[0],before=[p.u,p.v,p.alt];liveMove(.1);assert.deepEqual([p.u,p.v,p.alt],before);
  fetch=original;await tryLive();assert.equal(feedState,'ready');assert.match(chip(),/^Live aircraft/);
  console.log('PASS live interruption, freeze and recovery')
 }
})()
