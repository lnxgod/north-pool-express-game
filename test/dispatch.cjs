// All inputs go through normal controls, including service and the whistle.
// Called in the simulator and serialized into the Playwright page.
function controlLine(r){
  if(r.stage==='service'){
    const a=r.repair,i=a.selected,error=a.targets[i]-a.values[i];
    if(a.done)return [];
    if(a.kind==='points')return a.inBand?[]:[error>0?'KeyD':'KeyA'];
    const lead=a.kind==='water'?a.velocity*.215:0;
    if(Math.abs(error-lead)<.036)return [];
    return [error>lead?'KeyD':'KeyA'];
  }
  if(r.stage!=='drive')return [];
  if(r.pipe==='leaking')return ['KeyB'];
  const target=r.zone?Math.min(65,r.zone.speed-4):r.cleared===4?50:65;
  const keys=[];
  if(r.herd!=null&&r.herd<90)keys.push('KeyH');
  if(r.grade>2)keys.push('KeyE');
  if(r.cleared<4&&r.stoppingDistance+1.5>=r.remaining||r.speed>target+2)keys.push('KeyS');
  else if(r.speed<target)keys.push('KeyW');
  return keys;
}
module.exports=controlLine;
