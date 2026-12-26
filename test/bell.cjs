// Every pull strong enough to show the release cue should ring, including
// a slow touch drag where the clapper initially lags behind the shell.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const createBellSwing=require('node:vm').runInNewContext(fs.readFileSync('workshop-physics.js','utf8')+';createBellSwing');
let count=0;
for(const rate of [60,72,90,120]){
  for(const sign of [1,-1]){
    for(const length of [.23,.31,.45,.87]){
      for(const ramp of [0,.07,.22,.54]){
        for(const hold of [.02,.12,.2,.27,.34,.42,.55,.8,1,1.66]){
          const bell=createBellSwing(),pad={active:true,keys:new Set(),x:0};
          for(let i=1;i<=Math.ceil((ramp+hold)*rate);i++){
            pad.x=sign*length*Math.min(1,i/(rate*ramp));
            assert.equal(bell.step(1/rate,pad),undefined);
          }
          if(bell.state.pull<=.7)continue;
          count++;
          pad.active=false;
          let heard=false;
          for(let i=0;i<rate*.48;i++){
            if(bell.step(1/rate,pad)==='ring'){heard=true;break}
          }
          assert(heard,JSON.stringify({rate,sign,length,ramp,hold}));
        }
      }
    }
  }
}
assert(count>600);
const still=createBellSwing(),pad={active:true,x:0,keys:new Set()};
for(let i=0;i<150;i++){
  pad.active=i<60;
  assert.equal(still.step(1/60,pad),undefined);
}
console.log('Bell passed '+count+' full pulls across both directions and four simulation rates. A stationary tap stays silent.');
