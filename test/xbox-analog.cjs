// Exercise the normalized, dead-zone-corrected inputs at the simulation boundary.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),dispatch=require('./dispatch.cjs');
const scope={window:{}};
for(const filename of ['ride.js','crossing.js','mainline.js']){
  vm.runInNewContext(fs.readFileSync(filename,'utf8'),scope,{filename});
}
const {createRideCourse,createCrossing,createMainline}=scope.window;
const none=()=>{},zero=()=>({value:0}),axis=v=>Math.min(1,Math.max(-1,v));
const fly=(kind,options)=>createRideCourse(kind,zero(),zero(),none,none,419,options);
const sample=(x=0,y=0,keys=[])=>({keys:new Set(keys),sticks:{x,y,rx:0,ry:0}});
const travel=(sim,pad,steps)=>{
  for(let i=0;i<steps;i++)sim.update(1/60,pad);
  return sim.state();
};
for(const kind of ['ice','flight']){
  const coast=travel(fly(kind,{card:true}),sample(),30);
  const half=travel(fly(kind,{card:true}),sample(.5,-.5),30);
  const full=travel(fly(kind,{card:true}),sample(1,-1),30);
  const keyboard=travel(fly(kind,{card:true}),sample(0,0,['ArrowRight','ArrowUp']),30);
  assert(half.playerX>coast.playerX&&half.playerX<full.playerX);
  assert.equal(full.playerX,keyboard.playerX);
  if(kind==='flight'){
    assert(half.playerY<coast.playerY&&half.playerY>full.playerY);
    assert.equal(full.playerY,keyboard.playerY);
    assert(!half.braking);
  }
}
const assisted=fly('flight',{});
assert(travel(assisted,sample(.6,.02),20).altitudeAssist);
assert(!travel(assisted,sample(0,.4),20).altitudeAssist);
assert(!travel(assisted,sample(),20).altitudeAssist);
for(const options of [{card:true},{card:true,josh:true},{}]){
  const sim=fly('flight',options);
  let s=sim.state();
  for(let i=0;i<500&&!s.finished&&!s.failed;i++){
    s=travel(sim,sample(axis((s.targetX-s.playerX)*2.1),axis((s.targetY-s.playerY)*2.1)),6);
  }
  assert(s.finished&&!s.failed&&s.gold===s.needed);
}
const lake=createCrossing(zero(),zero(),none,none,{card:true});
let s=lake.state();
for(let i=0;i<600&&!s.finished;i++){
  const steer=s.rail?0:axis(.57*(s.offset-.24*s.lateral));
  s=travel(lake,sample(steer,0,s.chase?['KeyW']:[]),6);
}
assert(s.finished&&s.escaped&&s.rescues===0&&s.gold===10);
const train=createMainline(zero(),zero(),none);
s=train.state();
for(let i=0;i<6000&&s.stage!=='transfer'&&!s.failed;i++){
  const keys=dispatch(s);
  const steer=keys.includes('KeyD')?.7:keys.includes('KeyA')?-.7:0;
  s=travel(train,sample(steer,0,keys.filter(k=>k!=='KeyD'&&k!=='KeyA')),6);
}
assert.equal(s.stage,'transfer');
assert.equal(s.repairs,3);
assert.equal(s.errors,0);
console.log('Analog sticks passed for ice racing, sleigh altitude and steering, lake steering and all three repairs.');
