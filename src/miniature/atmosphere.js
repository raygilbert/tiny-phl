// Overrides are local to rendering. Preserve the most recent feed while a preset is active.
const appearances={
 auto:null,
 day:[12,'10SM FEW045'],
 gold:[18,'10SM SCT060'],
 night:[23,'10SM FEW060'],
 rain:[22,'5SM -RA BKN027'],
 snow:[11,'3SM -SN OVC008']
};
let appearance='auto',sceneOffset=0;
function sceneTime(){return simNow()+(appearance==='auto'?T_SHIFT:sceneOffset)}
function sceneSun(){
 const sun=sunAt(new Date(sceneTime()));
 if(appearance==='gold'){sun.alt=8*R;sun.az=273*R}
 return sun
}
function setAppearance(k){
 appearance=Object.hasOwn(appearances,k)?k:'auto';
 const preset=appearances[appearance];
 sceneOffset=preset?(preset[0]*60-nyParts(simNow()).min)*60000:0;
 applyWeather(preset?'KPHL 27005KT '+preset[1]:curMetar);
 labEl('skyChoice').value=appearance;
 const label=preset?labEl('skyChoice').selectedOptions[0].textContent:'';
 labEl('conditions').textContent=label;
 labEl('conditions').hidden=!preset;
 labEl('exploreBtn').textContent=preset?'Experiences · '+label:'Experiences';
 updateSky();labRestart()
}
