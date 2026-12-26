// In-cab instruments mirror the exact braking forecast and wheel contacts.
window.createInstruments=function(){
  const el=id=>document.getElementById(id);
  const write=(id,value)=>{const item=el(id);if(item.textContent!==value)item.textContent=value};
  const game=el('game'),hud=el('driving');
  const m=n=>Math.max(0,Math.round(n))+' m';
  const touch=matchMedia('(pointer:coarse)').matches;
  const gas=touch?'Steam':'W',brake=touch?'Brake':'S';
  const legs=['Lantern Bay','The Narrows','Driftwater','North Pool'];
  function instruction(r){
    if(r.stage==='plunge')return 'The ice gave way';
    if(r.stage==='overrun')return 'You missed the platform';
    if(r.stage==='arrival')return 'North Pool Station';
    if(r.recovered)return 'Back on the rails!  ·  Checkpoint saved';
    if(r.leg===3){
      const error=r.remaining-r.stoppingDistance;
      if(r.remaining<=10)return r.velocity>.5?'Hold '+brake+' to stop':'Hold the brake';
      if(error<4)return 'Brake now!  ·  Hold '+brake;
      if(error<16&&r.speed>15)return 'Brake in '+m(error);
      if(r.remaining<35)return r.speed<8?'Ease forward  ·  '+gas:'Coast to the gold platform';
      return r.speed<35?'Open the throttle  ·  '+gas:'Stop at the gold platform';
    }
    const way=r.offset<0?'← Left':'Right →';
    if(r.rail){
      if(r.speed<39)return 'Hold '+gas+' to build speed';
      if(r.speed>60)return 'Brake with '+brake+'  ·  Aim for 45–55 km/h';
      if(r.distanceToBreak<47)return 'At the break  ·  '+way;
      return 'Coast at 45–55 km/h';
    }
    if(r.distanceToRail<=0){
      if(r.catchProgress>0)return 'Hold steady  ·  Wheels catching';
      if(r.tooFast)return 'Brake hard!  ·  Below 48 km/h';
      if(r.sliding&&r.aligned)return 'Straighten up!  ·  Release steering';
      if(r.aligned)return 'Ease forward onto the rails';
      return 'Missed the ramp!  '+way;
    }
    if(r.submerged>.1)return 'Breaking through!  '+way;
    if(r.speed<32)return 'Too slow!  ·  Hold '+gas;
    if(r.targetType==='ramp'){
      if(r.tooFast)return 'Brake below 48 km/h  ·  '+brake;
      if(!r.aligned)return 'Line up with the rails  ·  '+way;
      return r.sliding?'Straighten the wheels':'On target  ·  Hold your line';
    }
    if(r.speed>64)return 'Ice cracking!  ·  Brake with '+brake;
    if(r.shieldUsed)return 'Shield caught you  ·  '+way;
    if(!r.aligned)return 'Follow the amber lights  ·  '+way;
    if(r.stress>.4)return 'Hold this line  ·  Ice recovering';
    if(Math.abs(r.wind)>.55)return (r.wind<0?'← Drifting left':'Drifting right →')+'  ·  Countersteer';
    return r.speed<40?'Add steam  ·  '+gas:'Hold your line';
  }
  const duties={
    fuse:['Restore signal power','Turn the lit dial to gold, then let go.','↶ Left','Right ↷','Signal restored'],
    water:['Refill the boiler','Let go just before gold. The water keeps flowing.','Drain','Fill','Boiler full'],
    points:['Free the frozen switch','Pull each spring pin into the gold slot and let go.','← Pull','Pull →','Switch unlocked']
  };
  function service(r){
    const a=r.repair,i=a.selected,job=duties[a.kind];
    const delta=a.targets[i]-a.values[i];
    const water=a.kind==='water',pin=a.kind==='points';
    write('taskNo',r.name+'   ·   '+(i+1)+' of 3');
    write('workName',a.done?job[4]:job[0]);
    write('workHow',a.done?'All three locks are secure.':job[1]);
    const good=water?Math.abs(delta-a.velocity*.21)<a.tolerance*.78:a.inBand;
    const advice=good?(Math.abs(a.motion)>.03?'Let go now':water?'Settling…':'Locking…'):
      water?(delta>0?'Hold Fill':'Drain a little'):
      (pin?'Pull ':'Turn ')+(delta>0?'right →':'← left');
    write('workNote',a.done?'Clear to depart':good?advice:a.message||advice);
    el('workControls').classList.toggle('ready',a.done||good);
    el('workControls').classList.toggle('locked',a.done);
    for(const [index,id] of ['fixLeft','fixRight'].entries()){
      const span=el(id).lastElementChild;
      if(span.textContent!==job[index+2])span.textContent=job[index+2];
    }
  }
  function dispatch(r){
    const z=r.zone,gap=r.remaining-r.stoppingDistance;
    if(r.stage==='emergency')return 'Emergency brake applied';
    if(r.stage==='platform')return 'Pine Hollow  ·  Boarding passengers';
    if(r.brakeLock)return 'Release '+gas+' before setting off';
    if(r.herd!=null)return 'Deer in '+m(r.herd)+'  ·  '+(touch?'Tap Whistle':'Press H to whistle');
    if(r.speed>r.limit+1)return 'Brake now  ·  Limit '+r.limit+' km/h';
    if(r.cleared<4&&r.remaining<175){
      if(r.remaining<=12||gap<=6)return 'Hold '+brake+' to stop';
      if(r.speed<8)return 'Ease forward with '+gas;
      if(gap<=24||r.braking)return r.braking&&gap>10?'Release '+brake+' and coast':'Brake in '+m(gap);
      return 'Stop at the gold markers  ·  Brake in '+m(gap);
    }
    if(r.pipe==='leaking')return r.throttle>.2?'Burst pipe!  ·  Release '+gas:'Burst pipe!  ·  Hold '+(touch?'Seal leak':'B to seal')+'  ·  '+Math.floor(r.seal*100)+'%';
    if(r.message)return r.message;
    if(r.slip>.13)return 'Wheels slipping  ·  Hold '+(touch?'Sand':'E for sand');
    if(r.speed<6)return 'Hold '+gas+' to build speed';
    if(z&&z.ahead>0)return z.name+' in '+m(z.ahead)+'  ·  '+(r.speed>z.speed?'Slow to ':'Limit ')+z.speed+' km/h';
    if(r.cleared===4&&r.remaining<225)return 'Ice ahead  ·  Aim for 45–55 km/h';
    if(z)return z.name+'  ·  '+m(z.left)+' to clear';
    if(r.grade>=3)return touch?'Climbing  ·  Hold Sand for grip':'Climbing  ·  Hold E to sand the rails';
    if(r.grade< -2)return 'Downhill  ·  Watch your speed';
    if(r.kind==='water'&&r.water<.4)return 'Low water  ·  Stop at the tower';
    return r.speed<51?'Build speed with '+gas:r.speed>77?'Ease off the throttle':'Coast toward '+r.name;
  }
  function updateLine(r){
    game.classList.toggle('servicing',!!r.repair);
    if(r.repair){game.classList.remove('danger','braking');service(r);return}
    const stop=r.cleared<4&&r.remaining<175,z=r.zone;
    write('chapter',r.stage==='platform'?'Pine Hollow':z?.ahead===0?z.name:'Midnight service');
    write('heading',r.stage==='platform'?'Platform 1':r.name+'   ·   '+m(r.remaining));
    write('hint',dispatch(r));
    write('velocity',String(r.speed));
    write('viewSwitch',r.view==='cab'?'Chase view':'Cab view');
    write('icePoints',r.score.toLocaleString('en-US')+' pts');
    write('engineMode',r.braking?'Braking':r.slip>.16?'Slipping':r.throttle>.15?'Steam':r.speed?'Coasting':'Stopped');
    write('pilotStatus',r.warning>.1?'Overspeed':stop?'Braking distance  ·  '+m(r.stoppingDistance):
      r.kind==='water'?(r.pipe==='leaking'?'Water left  ·  ':'Boiler  ·  ')+Math.round(r.water*100)+'%':(r.grade>0?'+':'')+r.grade+'% grade  ·  '+r.steamPSI+' psi');
    game.classList.toggle('danger',!!r.danger);
    game.classList.toggle('braking',!!r.braking);
    hud.classList.toggle('power',r.throttle>.3&&!r.braking);
    hud.classList.toggle('wreck',r.stage==='emergency');
    el('helm').hidden=true;
    el('whistleKey').hidden=r.pipe==='leaking';
    el('valveKey').hidden=r.pipe!=='leaking';
    el('whistleKey').classList.toggle('urgent',r.herd!=null);
    el('sandKey').classList.toggle('urgent',r.slip>.13);
    el('speedDial').style.setProperty('--turn',(-123+2.65*r.speed)+'deg');
    el('loadbar').style.width=100*(r.warning>.1?1-r.warning:r.water)+'%';
    el('traction').hidden=r.warning<=.1&&(stop||r.kind!=='water');
    write('limit','Limit '+r.limit+' km/h');
    el('limit').classList.toggle('unsafe',r.speed>r.limit);
  }
  function update(r){
    const run=r.checkpoint?.run,full=r.mainline||!!run;
    hud.classList.toggle('through',full);
    el('crossed').style.width=(run?(5400+r.metres)/7790:r.progress)*100+'%';
    write('milepost',full?((r.mainline?r.routeRemaining:2390-r.metres)/1000).toFixed(2)+' km to North Pool':'');
    if(r.mainline){updateLine(r);return}
    const ramp=r.targetType==='ramp',platform=r.leg===3;
    const warn=r.danger||r.submerged>.05||(!r.rail&&r.speed>65);
    const place=r.leg===3?'Station approach':legs[r.leg]+'   ·   '+(r.leg+1)+' / 3';
    write('chapter',place);
    write('heading',platform?'North Pool   ·   '+m(r.remaining):r.rail?'Track ends in '+m(r.distanceToBreak):
      ramp?'Ramp   ·   '+m(r.distanceToRail):'Rails   ·   '+m(r.distanceToRail));
    write('hint',instruction(r));
    write('velocity',String(r.speed));
    write('viewSwitch',r.view==='cab'?'Chase view':'Cab view');
    write('icePoints',(r.score+(run?.points||0)).toLocaleString('en-US')+' pts'+(r.shield?'   '+('◆'.repeat(r.shield)):''));
    write('engineMode',r.braking?'Braking':r.throttle>.15?'Steam':r.speed?'Coasting':'Stopped');
    write('pilotStatus',platform?'Braking distance  ·  '+m(r.stoppingDistance):r.rail?'On rails':r.protected?'Shield active':
      r.stress>.5?'Ice failing':r.stress>.18?'Cracking':'On ice');
    game.classList.toggle('danger',!!warn);
    game.classList.toggle('braking',!!r.braking);
    hud.classList.toggle('power',r.throttle>.3&&!r.braking);
    hud.classList.toggle('wreck',r.stage!=='drive');
    const helm=el('helm');
    helm.hidden=platform||r.rail||r.stage!=='drive';
    if(!helm.hidden){
      helm.style.setProperty('--target',50+45*r.targetX+'%');
      helm.style.setProperty('--needle',50+45*r.playerX+'%');
      helm.classList.toggle('lined',r.aligned&&(!ramp||r.catchable));
      helm.classList.toggle('ramp',ramp);
    }
    el('speedDial').style.setProperty('--turn',(-123+2.65*r.speed)+'deg');

    el('loadbar').style.width=(1-r.stress)*100+'%';
    el('traction').hidden=platform||r.rail;
    write('limit',platform?'Brake to stop':ramp?'32–48 km/h':'32–64 km/h');
    el('limit').classList.toggle('unsafe',!platform&&(r.speed<32||r.speed>(ramp?48:64)));
  }
  return {update};
};
