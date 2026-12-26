// Exercise the standalone lake simulation through its normal controls.
// No editing the position, forcing a win or seeding a mid-run checkpoint.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const scope={window:{}};
vm.runInNewContext(fs.readFileSync('crossing.js','utf8'),scope,{filename:'crossing.js'});

function engine(resume){
  const time={value:0},distance={value:0},sounds=[];
  let finishes=0;
  const ride=scope.window.createCrossing(distance,time,()=>finishes++,id=>sounds.push(id),resume);
  const count=id=>sounds.filter(s=>s===id).length;
  function run(until,controls,seconds=250){
    // Re-evaluate keys ten times per second. Physics steps at 60 Hz.
    const input={keys:new Set()};
    for(let i=0;i<=seconds*60;i++){
      const r=ride.state();
      if(until(r))return r;
      assert(!r.failed&&!r.finished,'Unexpected end: '+JSON.stringify(r));
      if(i%6===0)input.keys=new Set(controls(r));
      ride.update(1/60,input);
    }
    assert.fail('Timed out: '+JSON.stringify(ride.state()));
  }
  return {...ride,run,count,finishes:()=>finishes};
}
const none=()=>[];
function steer(r,offset=r.offset){
  const error=offset-.39*r.lateral;
  return r.rail||Math.abs(error)<.49?[]:[error>0?'KeyD':'KeyA'];
}
const power=(r,speed=43)=>r.speed<speed?['KeyW']:[];
const drive=r=>[...power(r),...steer(r)];
const station=r=>r.leg===3;
const stopped=r=>r.finished;
const failed=r=>r.failed;
function fall(controls,reason,ride=engine()){
  const r=ride.run(r=>r.stage==='plunge',controls);
  assert.equal(r.reason,reason);
  assert(!r.failed&&!r.rail&&r.danger);
  assert.equal(ride.frame().sink,0);
  const half=ride.run(r=>r.sink>.5,drive,3);
  assert(!half.failed&&half.sink<1&&half.velocity<=r.velocity);
  assert.equal(ride.frame().sink,half.sink);
  assert(ride.frame().crash>0);
  const end=ride.run(failed,drive,4);
  assert.equal(end.sink,1);
  assert.equal(ride.finishes(),0);
  assert.equal(ride.count('fail'),1);
  return end;
}

const full=engine();
full.toggleView();assert.equal(full.state().view,'cab');
full.toggleView();assert.equal(full.state().view,'chase');
for(let i=0;i<600;i++)full.update(1/60,{keys:new Set(['KeyA'])});
const idle=full.state();
assert(idle.rail&&!idle.elapsed&&!idle.speed&&!idle.metres&&!idle.playerX&&!idle.stress);
assert.equal(full.count('whistle'),0);

// Each ramp requires alignment, low speed and a sustained wheel catch.
// Hang onto the actual serialized save for the station-overrun test.
for(let leg=1;leg<=3;leg++){
  const gap=full.run(r=>!r.rail,drive);
  assert.equal(gap.leg,leg-1);
  const ramp=full.run(r=>r.targetType==='ramp',drive);
  assert.equal(ramp.checkpoint.leg,leg-1);
  const landing=full.run(r=>r.catchProgress>0,drive);
  assert(landing.catchable&&!landing.tooFast&&!landing.sliding&&!landing.rail);
  const caught=full.run(r=>r.rail,drive);
  assert.equal(caught.leg,leg);
  assert.equal(caught.checkpoint.leg,leg);
  assert.equal(caught.hits,3*leg);
  assert.equal(caught.score,caught.checkpoint.score);
  assert(caught.recovered&&caught.lateral===0&&caught.stress===0);
}
assert.equal(full.count('repair'),3);
const saved=JSON.parse(JSON.stringify(full.state().checkpoint));
assert(station(full.state())&&saved.stars.length===9);
function stopAt(ride){
  const approach=ride.run(r=>r.remaining<=r.stoppingDistance+.5,drive);
  assert(approach.remaining>10);
  const parked=ride.run(stopped,()=>['KeyS'],10);
  assert(Math.abs(parked.remaining)<=5&&parked.speed===0);
  assert.equal(ride.finishes(),1);
  ride.update(1/60,{keys:new Set(['KeyW'])});
  assert.equal(ride.finishes(),1);
  return parked;
}
const win=stopAt(full);
assert.equal(win.score,5000);assert.equal(win.gold,10);
assert.equal(win.checkpoint.stars.length,9);

// Ignoring the platform can still lose a run. Restore just the last rail.
const late=engine(saved);
assert(late.state().rail&&station(late.state())&&late.state().speed===0);
const passed=late.run(failed,drive,30);
assert.equal(passed.reason,'platform');assert.equal(passed.sink,0);
assert.equal(late.finishes(),0);
assert.equal(stopAt(engine(passed.checkpoint)).score,win.score);

// Lose support under different parts of the engine, even with good steering.
fall(r=>['KeyW',...steer(r)],'fast');
fall(r=>r.rail?drive(r):['KeyS',...steer(r)],'stalled');
fall(r=>[...power(r),'KeyA'],'edge');
fall(r=>power(r),'water');
fall(r=>r.targetType==='ramp'?[...steer(r),...power(r,59)]:drive(r),'missed');
fall(r=>r.targetType==='ramp'?[...power(r),...steer(r,-r.playerX*8)]:drive(r),'missed');

// A late brake can still rescue a fast landing, but it costs a gold star.
const lateBrake=engine();
const slipping=lateBrake.run(r=>r.distanceToRail<0,r=>r.targetType==='ramp'?[...steer(r),...power(r,59)]:drive(r));
assert(slipping.aligned&&slipping.tooFast&&!slipping.catchable);
const rescue=lateBrake.run(r=>r.rail,r=>r.speed>43?['KeyS',...steer(r)]:drive(r),5);
assert.equal(rescue.leg,1);assert.equal(rescue.stars[2],false);

// One charge buys time to steer out of the first opening. The retry may
// not restore spent shields or erase the silver award.
const protectedRun=engine();protectedRun.setShield(2);
const leak=protectedRun.run(r=>r.submerged>.3,r=>power(r));
assert(leak.stress>0&&leak.shield===2);
const protectedState=protectedRun.run(r=>r.protected,r=>power(r),3);
assert.equal(protectedState.shield,1);assert.equal(protectedRun.count('shield'),1);
const next=protectedRun.run(r=>r.leg===1,drive);
assert(next.rail&&!next.protected&&next.shield===1);
assert.equal(next.stars[0],false);
const retry=engine(JSON.parse(JSON.stringify(next.checkpoint)));
retry.setShield(2);
assert.equal(retry.state().shield,1);
assert.equal(retry.state().score,next.score);
assert.deepEqual(retry.state().stars,next.stars);
assert.equal(retry.state().leg,1);
assert(retry.state().rail&&retry.state().metres>=next.metres);
retry.run(station,drive);stopAt(retry);
console.log('Lake crossing passed. Three rail catches, six plunge scenarios, late braking, shields, checkpoints and station stop in '+win.elapsed.toFixed(1)+' simulated seconds.');
