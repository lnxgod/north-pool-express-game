// The short family trip uses the same public controls and renderer state
// as the longer drive. Exercise both unattended and actively steered runs.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const scope={window:{}};
for(const filename of ['mainline.js','crossing.js','ride.js']){
  vm.runInNewContext(fs.readFileSync(filename,'utf8'),scope,{filename});
}
const {createMainline,createCrossing,createRideCourse}=scope.window;
function drive(section,controls,hz=60){
  const d={value:0},t={value:0},notes=[],options={card:true},play=name=>notes.push(name);
  let finished=0,press={keys:new Set()},catches=0,returns=0;
  const rail=section==='mountain';
  const engine=rail?createMainline(d,t,play,options):createCrossing(d,t,()=>finished++,play,options);
  const first=engine.state();
  assert(first.card&&first.rail&&first.stage==='drive');
  assert.equal(first.speed,rail?0:70);
  assert.equal(first.routeLength,rail?590:990);
  if(!rail){
    assert.equal(engine.route.stop,990);
    assert.equal(engine.route.rails[0].end,88);
    assert.equal(engine.route.cuts.length,3);
    assert(engine.route.cuts.every(c=>c.length===2));
  }
  engine.toggleView();
  let prev=first,chaseSeconds=0,minGap=Infinity,fractureSeen=false;
  let slow=0,fast=0,cruise=0,tailTurns=0;
  for(let i=0;i<95*hz;i++){
    if(i%Math.round(hz/8)===0)press=controls(prev);
    engine.update(1/hz,press);
    const r=engine.state();
    assert.equal(r.view,'cab');
    assert(!r.failed&&r.card&&!r.reason);
    assert(r.metres>=prev.metres&&r.metres<=r.routeLength+.001);
    assert.equal(r.metres,d.value);
    if(r.metres>110&&r.metres<(rail?510:676)){
      cruise++;
      if(r.speed<r.targetMin)slow++;
      if(r.speed>r.targetMax)fast++;
    }
    if(rail){
      assert.equal(r.slip,0);assert.equal(r.warning,0);
      assert(!r.repair&&!r.danger);
      assert(r.speed<=96);
      assert.deepEqual([r.targetMin,r.targetMax],[86,94]);
      if(r.stage==='puzzle')break;
    }else{
      const f=engine.frame();
      assert(f.sink===0&&r.sink===0);
      assert.equal(r.leg,f.leg);
      assert.equal(r.targetX*8,f.target.x);
      assert(r.rescues>=prev.rescues);
      assert(r.velocity>=0&&r.speed<=84);
      assert.deepEqual([r.targetMin,r.targetMax],r.chase?[79,84]:[66,74]);
      assert.equal(r.chase,r.leg===2&&!r.rail);
      assert.equal(f.chase,r.chase);
      assert.equal(f.chaseGap,r.chaseGap);
      const tail=engine.tail(19.4);
      assert(Number.isFinite(tail.x)&&tail.y>=0&&tail.y<.27);
      if(Math.abs(tail.x-f.x*8)>2)tailTurns++;
      if(r.chase){
        chaseSeconds+=1/hz;
        minGap=Math.min(minGap,r.chaseGap);
        if(r.chaseHelp)assert(r.assisting);
        if(f.fracture>.99)fractureSeen=true;
        if(prev.chase){
          const frontTravel=(r.metres-r.chaseGap)-(prev.metres-prev.chaseGap);
          assert(Math.abs(frontTravel*hz-21.8)<.001);
        }
      }
      assert.equal(r.escaped,r.leg===3&&!r.chaseHelp);
      if(r.rail&&!prev.rail)catches++;
      if(!r.assisting&&prev.assisting)returns++;
      if(!r.rail&&!prev.rail)assert(Math.abs(r.playerX-prev.playerX)<1/hz);
      if(r.finished)break;
    }
    prev=r;
  }
  const last=engine.state(),seconds=t.value;
  assert.equal(last.progress,1);
  assert.equal(last.speed,0);
  assert.equal(last.remaining,0);
  for(let i=0;i<120;i++)engine.update(1/60,{keys:new Set(['KeyW'])});
  assert.equal(t.value,seconds,'Parked train should stay parked');
  assert.equal(finished,rail?0:1);
  if(rail){
    assert.equal(last.stage,'puzzle');
    assert(seconds>=27&&seconds<=32);
    assert.deepEqual(notes,['bell']);
  }else{
    assert(last.finished);
    assert.equal(catches,3);
    assert.equal(last.hits,10);
    assert.equal(last.rescues,returns,'Every rescue must return control');
    assert(seconds>=50&&seconds<=59,'Crossing took '+seconds+' seconds');
    assert(chaseSeconds>=9&&chaseSeconds<13);
    assert(fractureSeen&&minGap>0);
    assert(tailTurns>0,'Rear carriage must trail the turn');
    assert.deepEqual(notes,['crack','repair','crack','repair','crack','repair','whistle']);
  }
  return {seconds,last,minGap,slow,fast,inRange:1-(slow+fast)/cruise};
}
const keys=(...values)=>()=>({keys:new Set(values)});
const idle=keys();
const steer=r=>{
  const error=r.offset-r.lateral*.24;
  const held=r.rail||Math.abs(error)<.5?[]:[error>0?'KeyD':'KeyA'];
  if(r.chase&&r.metres>=702)held.push('KeyW');
  return keys(...held)();
};
const mountain=drive('mountain',idle),ice=drive('ice',idle);
for(const [section,coast] of [['mountain',mountain],['ice',ice]]){
  assert(coast.slow>0&&coast.fast>0,'The train should drift out of both sides of the speed band');
  assert.equal(drive(section,keys('Space')).seconds,coast.seconds,'Whistling should not accelerate the train');
  const pedal=drive(section,r=>keys(...(r.speed<r.targetSpeed-2?['ArrowUp']:r.speed>r.targetSpeed+2?['ArrowDown']:[]))());
  assert(pedal.inRange>coast.inRange+.20,'Tapping speed controls should improve time on target');
  console.log(section+' speed in range during cruise, coasting '+Math.round(coast.inRange*100)+'%, using arrows '+Math.round(pedal.inRange*100)+'%');
}
assert(mountain.seconds>28&&mountain.seconds<30);
assert(ice.seconds>52&&ice.seconds<55);
assert(ice.last.rescues>0&&ice.last.chaseHelp&&!ice.last.escaped);
const guided=drive('ice',steer);
assert.equal(guided.last.rescues,0);
assert(guided.last.escaped&&!guided.last.chaseHelp);
assert(guided.minGap>ice.minGap&&guided.last.chaseGap>guided.minGap);
assert.equal(guided.last.gold,10);
assert(guided.last.score>ice.last.score);
for(const hz of [30,60,120]){
  for(const code of ['KeyW','KeyS']){
    const duration=drive('mountain',keys(code),hz).seconds + drive('ice',keys(code),hz).seconds;
    assert(duration>=77&&duration<=91,'Guided trip stays quick even with a pedal held');
  }
  for(const code of ['KeyW','KeyS','KeyA','KeyD'])drive('ice',keys(code),hz);
  const dragged=drive('ice',r=>({keys:new Set(),active:!r.rail,x:r.targetX,thrust:r.chase}),hz);
  assert.equal(dragged.last.rescues,0);
  assert(dragged.last.escaped);
}
function fly(hz,mode){
  const d={value:0},t={value:0},notes=[];
  let finished=0;
  const ride=createRideCourse('flight',d,t,()=>finished++,id=>notes.push(id),undefined,{card:true});
  let prev=ride.state(),input=idle(),rings=new Set(),levels=new Set();
  assert.equal(prev.playerY,0);assert(prev.targetY<0);
  for(let i=0;i<22*hz&&!finished;i++){
    if(i%Math.round(hz/8)===0){
      const error=prev.targetX-prev.playerX,vertical=prev.targetY-prev.playerY;
      if(mode==='arrows')input=keys(...(Math.abs(error)<.18?[]:[error>0?'ArrowRight':'ArrowLeft']),
        ...(Math.abs(vertical)<.18?[]:[vertical>0?'ArrowDown':'ArrowUp']))();
      if(mode==='miss')input={keys:new Set(),active:true,x:prev.targetX<0?1:-1};
      if(mode==='low')input={keys:new Set(),active:true,x:prev.targetX,y:prev.targetY<0?1:-1};
      if(mode==='drag')input={keys:new Set(),active:true,x:prev.targetX,y:prev.targetY,boost:true,brake:true};
    }
    ride.update(1/hz,input);
    const r=ride.state(),f=ride.frame();
    assert(r.card&&r.needed===5&&!r.failed&&!r.boosting&&!r.braking);
    assert.equal(r.attempts,r.hits+r.misses);
    assert(r.progress>=prev.progress);
    assert(Math.abs(r.playerY)<=1&&Math.abs(r.playerY-prev.playerY)<1.31/hz);
    for(const ring of f.forward){rings.add(ring.d);levels.add(ring.y)}
    if(f.forward.length){
      assert.equal(r.targetY,f.forward[0].y);
      assert.equal(r.nextTargetY,f.forward[1]?.y??null);
      assert.equal(r.aligned,Math.hypot((r.playerX-r.targetX)/r.tolerance,(r.playerY-r.targetY)/r.yTolerance)<=1);
    }
    if(r.attempts!==prev.attempts){
      assert.equal(r.attempts,prev.attempts+1);
      assert.equal(r.hits>prev.hits,['gold','silver'].includes(r.result));
    }
    if(r.attempts===5)assert(r.targetX===null&&r.targetY===null&&!f.forward.length);
    prev=r;
  }
  assert.equal(rings.size,5);
  assert.equal(levels.size,5);
  assert(prev.finished&&prev.progress===1&&prev.attempts===5);
  assert(t.value>=17&&t.value<21);
  assert(!notes.includes('crash')&&!notes.includes('fail'));
  if(mode==='miss'||mode==='low')assert.equal(prev.hits,0);
  if(mode==='drag')assert.equal(prev.gold,5);
  if(mode==='drag'||mode==='arrows')assert.equal(prev.hits,5);
  if(mode==='idle')assert(prev.hits>0&&prev.hits<5);
  ride.update(1,idle());
  assert.equal(finished,1);
}
for(const hz of [30,60,120])for(const mode of ['miss','low','idle','arrows','drag'])fly(hz,mode);
// Completing a Full journey with only horizontal input is still possible.
// Manually taking vertical control does not apply the old Down-key brake.
for(const assisted of [true,false]){
  const ride=createRideCourse('flight',{value:0},{value:0},()=>{},()=>{},1124,{});
  let s=ride.state();
  assert(s.altitudeAssist);
  for(let i=0;i<60*50&&!s.finished;i++){
    const pad={keys:new Set(),active:true,x:s.targetX,y:assisted?-.02:s.targetY};
    ride.update(1/60,pad);s=ride.state();
    assert.equal(s.altitudeAssist,assisted);
  }
  assert(s.finished&&!s.failed&&s.gold===10);
}
for(const code of ['KeyW','KeyS','ArrowUp','ArrowDown']){
  const ride=createRideCourse('flight',{value:0},{value:0},()=>{},()=>{},1124,{});
  for(let i=0;i<68;i++)ride.update(1/60,keys(code)());
  const s=ride.state();
  assert(!s.braking&&!s.altitudeAssist);
  assert.equal(s.playerY,['KeyW','ArrowUp'].includes(code)?-1:1);
  ride.update(1/60,keys('ShiftLeft')());
  assert(ride.state().braking);
}
console.log('Guided ride passed. No input took '+mountain.seconds.toFixed(1)+' s to the puzzle and '+
 ice.seconds.toFixed(1)+' s to cross the lake. Ten gold marks, player escape, crew rescue and five flight rings verified at 30, 60 and 120 Hz.');
