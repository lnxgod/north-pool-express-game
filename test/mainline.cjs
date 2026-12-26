const assert=require('node:assert/strict'),control=require('./dispatch.cjs');
global.window={};
require('../mainline.js');
const {createMainline}=window;
const start=(resume)=>createMainline({value:0},{value:0},()=>{},resume);
function drive(sim,until,act=control,timeout=600){
  const p={keys:new Set()};
  for(let i=0;i<timeout*60;i++){
    const r=sim.state();
    if(until(r))return r;
    if(r.failed)throw Error(JSON.stringify(r));
    if(i%6===0)p.keys=new Set(act(r));
    sim.update(1/60,p);
  }
  throw Error(JSON.stringify(sim.state()));
}
const sim=start({story:true});
const stops=[];
for(let i=1;i<=2;i++)stops.push(drive(sim,r=>r.cleared===i));
const dining=drive(sim,r=>r.stage==='dining');
const mountain=start(dining.checkpoint);
for(let i=3;i<=4;i++)stops.push(drive(mountain,r=>r.cleared===i));
const lake=drive(mountain,r=>r.stage==='transfer');
console.log(lake.duration,lake.repairs,lake.errors,lake.score,lake.herds);
assert.equal(lake.repairs,3);assert.equal(lake.herds,2);
assert.equal(lake.score,2500);
assert.equal(lake.errors,0);
const direct=drive(start(),r=>r.stage==='transfer');
assert.equal(direct.repairs,3);
for(const [i,stop] of stops.entries()){
  assert(Math.abs(stop.metres-window.northLineRoute.stations[i].at)<=12);
  const retry=start(stop.checkpoint);
  assert.equal(retry.state().score,stop.score);
  assert.equal(retry.state().cleared,i+1);
}
const emergency=act=>drive(start(),r=>r.failed,act,175);
assert.equal(emergency(()=>['KeyW','KeyE']).reason,'speed');
assert.equal(emergency(r=>control({...r,remaining:Infinity})).reason,'signal');
const deer=emergency(r=>control(r).filter(key=>key!=='KeyH'));
assert.equal(deer.reason,'deer');
assert.equal(drive(start(deer.checkpoint),r=>r.stage==='transfer').repairs,3);
const burst=drive(start(),r=>r.pipe==='leaking');
const dry=drive(start(burst.checkpoint),r=>r.failed,r=>r.pipe==='leaking'?['KeyS']:control(r));
assert.equal(dry.reason,'dry');
assert.equal(dry.checkpoint.pipe,'intact');
const fixed=drive(start(dry.checkpoint),r=>r.pipe==='sealed');
assert(fixed.water>.4&&fixed.seal===1);
assert.equal(drive(start(fixed.checkpoint),r=>r.stage==='transfer').score,2500);
console.log('Mainline passed. Story and express drives, stops, repairs, whistle, speed, checkpoints and missed signals.');
