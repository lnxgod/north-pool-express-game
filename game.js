(() => {
'use strict';
const $ = id => document.getElementById(id);
const icon = id => '<svg class="icon" aria-hidden="true"><use href="#'+id+'"/></svg>';
const crest = '<svg class="crest" aria-hidden="true"><use href="#ornament"/></svg>';
const chapters = [
  ['sleep','Christmas Eve','bed'],
  ['train','The Midnight Train','arrival'],
  ['ticket','Tickets, Please','keeper'],
  ['cocoa','Hot, Hot Cocoa','cooks'],
  ['ice','Across the Ice','hero'],
  ['workshop','Santa’s Workshop','workshop'],
  ['gift','A Gift from Santa','santa'],
  ['flight','A Flight Home','pool'],
  ['morning','Christmas Morning','morning']
];
const clamp = x => Math.min(1,Math.max(0,x));
const amount = n => String(n).padStart(2,'0');
const storageKey = 'northpool.gamechangesr.v1';
let preferences = {stamps:{},checkpoint:null,muted:false,best:{},scores:{},shields:{},narration:true};
try { Object.assign(preferences,JSON.parse(localStorage.getItem(storageKey))) } catch{}
// The old gate race had a different scoring scale. Retain that record
// separately and preserve the player's existing story stars.
if(!preferences.lakeVersion){
  preferences.legacyIceScore=preferences.scores.ice;
  delete preferences.scores.ice;delete preferences.best.ice;preferences.lakeVersion=1;
}
function save(){
  try {localStorage.setItem(storageKey,JSON.stringify(preferences))} catch{}
}
// The ticket remembers the best finish per chapter. Replays can turn
// individual silver punches gold without losing the rest of the journey.
const goldGoals={
  sleep:'Stop the model train on its first lap.',
  train:'Bring both lost parcels onto the train.',
  ticket:'Punch all three stars without a miss.',
  cocoa:'Stop in gold without spilling.',
  ice:'Earn eight gold marks. Keep ice stress low, line up below 48 km/h and stop at the platform.',
  workshop:'Win the star and land every toy part on the first try.',
  gift:'Pull the bell until you see “Let go”, then release.',
  flight:'Reach home with at least eight gold rings.',
  morning:'Complete both deliveries without passing either stop.'
};
function stamp(gold){
  if(s.day||!goldGoals[s.id])return;
  const rank=gold?2:1;
  if((preferences.stamps[s.id]||0)>=rank)return;
  preferences.stamps[s.id]=rank;
  save();
}
function tally(){
  const marks=chapters.map(([id])=>preferences.stamps[id]||0);
  return {marks,score:marks.filter(n=>n===2).length,complete:marks.filter(Boolean).length};
}
function showTravelTicket(){
  const {marks,score}=tally();
  $('stamps').innerHTML=marks.map(v=>'<i class="mark'+v+'">'+icon('star')+'</i>').join('');
  $('stamps').setAttribute('aria-label',score+' of 9 gold stars');
  $('keepsake').textContent='Save my ticket  ·  '+score+'/9 gold';
}
const instruments=createInstruments();
const driving=()=>s.id==='line'||s.id==='ice'&&!s.day;
function savedRide(){
  if(preferences.checkpoint==='ice')return preferences.lake;
  if(preferences.checkpoint==='line')return preferences.line;
  if(preferences.checkpoint==='cocoa')return {returnToLine:preferences.returnToLine};
  return null;
}
const env = createAtmosphere($('world'));
// Held controls have separate owners so releasing one cannot cancel the other.
const controllerKeys=new Set();
class PlayerKeys extends Set{
  has(code){return super.has(code)||controllerKeys.has(code)}
  clear(){super.clear();controllerKeys.clear()}
}
const pad = {x:0,y:0,active:false,keys:new PlayerKeys(),buttons:controllerKeys,sticks:null};
const sound = name=>score.effect(name);
const hasGL = !!document.createElement('canvas').getContext('webgl2');
let card=null, creditsScreen=null;
let s, ride, walk, props, transition, modal='', timer, sim=0, lastTime=0, lastUpdate=0, downId=null;
let mechanism=null,liquid=null;
let audioReady=false;
function initAudio(){
  if(!audioReady){score.start();audioReady=true}
}
function mute(value){
  preferences.muted=value; score.mute(value); save();
  $('audio').innerHTML=icon(value?'silent':'sound');
  labelButton('audio',value?'Enable sound':'Mute sound','M');
}
function labelButton(id,label,key){
  $(id).title=label+' ('+key+')'; $(id).setAttribute('aria-label',label);
}
function updateScreen(){
  const full=!!(document.fullscreenElement||document.webkitFullscreenElement);
  $('screen').innerHTML=icon(full?'shrink':'expand');
  labelButton('screen',full?'Exit full screen':'Full screen','F');
}
async function fullscreen(){
  const root=document.documentElement;
  try{
    if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
    else await (root.requestFullscreen||root.webkitRequestFullscreen).call(root);
  }catch{$('screen').hidden=true}
  updateScreen();
}
$('screen').hidden=!(document.fullscreenEnabled||document.webkitFullscreenEnabled);
document.addEventListener('fullscreenchange', updateScreen);
document.addEventListener('webkitfullscreenchange',updateScreen);
$('audio').onclick=()=>{initAudio();mute(!preferences.muted);sound('click')};
$('screen').onclick=fullscreen;
mute(preferences.muted);
score.narration(preferences.narration);
function guestLine(){return card?.voiceKey?.()||walk?.voiceKey?.()}
function lineKey(){return guestLine()||(s.phase==='explore'?s.narration:s.phase)}
function tell(id,text,duration=4.3){
  s.narration=id;
  s.subtitleTime=s.time+duration;
  $('narrator').textContent=text;
  cueLine(.09);
}
function cueLine(delay=0){
  s.voiceTime=preferences.narration && window.storyClips?.[lineKey()] ? s.time+delay : null;
}
function setNarration(enabled){
  preferences.narration=enabled;
  score.narration(enabled);
  if(enabled&&guestLine())score.speak(guestLine());
  else if(!card)cueLine();
  save();
}

// A transition owns its callback, so a pause or chapter change cannot leave stale timers.
function fade(fn,seconds=.32,light=false,rolling=false){
  if(transition)return;
  if(!rolling)release();
  score.speak(null);
  s.voiceTime=null;
  timer=null;
  $('curtain').style.background=light?'#fff1db':'#020712';
  transition={fn,seconds,at:0,didSwitch:false,rolling};
}
function later(seconds,fn){timer={left:seconds,fn}}
function burst(x=innerWidth/2,y=innerHeight/2){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  for(let i=0;i<27;i++){
    const m=document.createElement('i'), a=i*2.4, r=45+Math.random()*130;
    m.style.cssText='left:'+x+'px;top:'+y+'px;--x:'+Math.cos(a)*r+'px;--y:'+Math.sin(a)*r+'px';
    m.onanimationend=()=>m.remove();
    $('sparkles').append(m);
  }
}
function clearRenderers(){
  if(card){card.dispose();card=null}
  score.engine(null);
  $('driving').hidden=true;
  $('game').classList.remove('crossing');

  if(ride){ride.dispose();ride=null}
  if(walk){walk.dispose();walk=null}
  $('walk').hidden=$('racing').hidden=$('results').hidden=true;
  props?.scene(null);
  $('models').hidden=$('ride').hidden=true;
  $('world').hidden=false;
  $('game').classList.remove('focus');
}
function showProp(id){
  walk?.closeup(true);
  if(!props)props=createProps($('models'));
  s.model=id;
  props.scene(id);
  $('models').hidden=false;
  $('game').classList.add('focus');
}
function phase(name,line='',action='',hint='',speaker=''){
  // Keep a held pedal through the live mountain-to-lake handoff.
  if(!transition?.rolling)release();
  score.speak(null);
  s.phase=name;s.time=0;
  $('game').classList.remove('aligned');
  mechanism=null;s.motion=null;
  if(name==='punch'||name==='build')suspendTool();
  if(name==='ring'||name==='ringHome'){
    mechanism=createBellSwing();s.motion=mechanism.state;
  }
  if(name==='pour'){liquid=createCocoaPhysics();s.fluid=liquid.state();s.draining=false}
  if(name!=='pour'&&name!=='sip'){liquid=null;s.fluid=null}
  s.narration=null;s.subtitleTime=null;$('narrator').textContent='';
  $('game').classList.remove('braking','servicing');
  $('driving').className='';
  cueLine(['ringAgain','againHome','ending'].includes(name)?.55:.12);
  $('line').textContent=line;
  $('action').hidden=!action;
  $('action').innerHTML=action+(action?icon('arrow'):'');
  $('hint').textContent=hint;
  $('speaker').textContent=speaker;
  $('spot').hidden=$('meter').hidden=$('parts').hidden=$('gates').hidden=true;
  $('game').dataset.phase=name;
  $('walk').hidden=name!=='explore';$('racing').hidden=name!=='steer'||driving();
  $('driving').hidden=name!=='steer'||!driving();
  $('game').classList.toggle('crossing',driving());
  if(name!=='steer')score.engine(null);
  $('results').hidden=!['failed','victory'].includes(name);
  $('game').classList.remove('danger','boosting');
  $('game').style.cursor=['punch','ring','ringHome','pour','frost','ringAgain'].includes(name)?'pointer':'default';
  $('captions').getAnimations().forEach(a=>a.cancel());
  $('captions').animate([{opacity:0},{opacity:1}],{duration:340,easing:'ease-out'});
}
function dailyKey(){return new Date().toISOString().slice(0,10)}
function dailyDate(day){
  return new Date(day+'T00:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'});
}
function startScene(id,daily=false,resume=null){
  clearRenderers();
  timer=null;
  if(!resume?.enter)pad.keys.clear();
  pad.active=false;pad.x=pad.y=0;
  const n=id==='line'?(resume?.cleared>=2?3:2):chapters.findIndex(ch=>ch[0]===id);
  if(id==='cocoa')preferences.returnToLine=!!resume?.returnToLine;
  s={id,art:n<0?(id==='end'?'family':'hero'):chapters[n][2],phase:'',count:0,faults:0,progress:0,active:false,time:0,model:null};
  $('game').dataset.scene=id;
  $('story').hidden=$('menu').hidden=n<0;
  $('ending').hidden=id!=='end';
  $('home').hidden=id!=='title';
  $('number').textContent='Chapter '+amount(n+1);
  $('chapter').textContent=chapters[n]?.[1]||'';
  if(id==='card'){
    if(!props)props=createProps($('models'));
    card=createChristmasCard({s,pad,env,props,fade,sound,release,
      saveHighScore(hard,points){
        const key=hard?'joshBest':'cardBest';
        preferences[key]=Math.max(preferences[key]||0,points);
        save();return preferences[key];
      },goHome:()=>go('title'),burst,instruments,autoplay:!!resume?.autoplay,josh:!!resume?.josh});
    return;
  }
  if(daily){
    // The date and the course are fixed at launch. Story saves stay separate.
    s.day=dailyKey();s.splits=[];
    const record=preferences.rush;
    s.rival=record?.day===s.day?record:{day:s.day,score:0,splits:[]};
    $('number').textContent=dailyDate(s.day);
    $('chapter').textContent='Ice Rush';
  }else if(n>=0||id==='end'){
    preferences.checkpoint=id==='end'?null:id; save();
  }
  score.scene(id==='line'?'ice':id);
  switch(id){
    case 'title':
      phase('menu');
      $('start').querySelector('span').textContent=preferences.checkpoint==='line'||chapters.some(ch=>ch[0]===preferences.checkpoint)?'Continue':'Full journey';
      break;
    case 'line':case 'ice':case 'flight':launch(id,resume);break;
    default:explore();break;
  }
}
function go(id,daily=false,resume=null){fade(()=>startScene(id,daily,resume),resume?.enter?.23:.41,id==='morning',!!resume?.enter)}
function showMeter(){
  $('meter').hidden=false;
  $('meter').firstElementChild.style.width=(s.progress*100)+'%';
}
function explore(){
  phase('explore');
  pad.keys.clear();
  $('ride').hidden=false;$('world').hidden=true;
  walk=createExplore($('ride'),s.id,sound,journeyEvent);
  walk.draw();
  if(s.id==='sleep')tell('bedtime','Grandpa built me a little train. This Christmas, I wanted to build one for my sister.',5.4);
  if(s.id==='morning')tell('wake','I woke to the smell of cinnamon. Something heavy rested on my quilt.');
  if(s.id==='workshop')tell('village','Beyond the ice, the whole North Pool shone like a Christmas tree.');
}
function journeyEvent(event){
  if(event.woke){
    stamp(!walk.state().overshot);
    s.id='train';s.art='arrival';$('game').dataset.scene='train';
    $('number').textContent='Chapter 02';$('chapter').textContent=chapters[1][1];
    score.scene('train');preferences.checkpoint='train';save();
  }
  if(event.outside)tell('frost','The station had been closed for years.');
  if(event.opening)tell('board','A door swung open. A warm light fell across the snow.');
  if(event.aboard){
    stamp(event.guard);
    preferences.mail=event.guard;preferences.shields.ice=false;save();go('ticket');
  }
  if(event.ending){
    stamp(!walk.state().overshot);showTravelTicket();
    phase('ending');s.id='end';$('game').dataset.scene='end';
    $('story').hidden=$('menu').hidden=true;$('ending').hidden=false;
    score.scene('end');sound('finish');burst();preferences.checkpoint=null;save();
  }
}
function interact(){
  if(!walk||modal||transition||s.phase!=='explore')return;
  const event=walk.useObject();
  if(!event)return;
  if(event.openGift){
    fade(()=>{showProp('morning');phase('ringHome','There it was. Even the ribbon was the same.','','Swing the bell or hold and release Space')},.34,true);
    return;
  }
  if(event.pickup){burst(innerWidth/2,innerHeight*.55);return}
  if(s.id==='cocoa'||s.id==='workshop'){
    preferences.shields[s.id==='cocoa'?'ice':'flight']=event.shield;save();
  }
  fade(()=>{
    pad.keys.clear();
    if(event.end==='bench')walk.closeup(true);
    else walk.portrait(event.end);
    if(event.end==='june')phase('welcome','“A toymaker! Just who we need. Let’s see your ticket.”','Show ticket','','Captain June');
    if(event.end==='chef')phase('parade','“Hot cocoa coming through! Who’s ready for a cup?”','Catch a cup','','The cocoa crew');
    if(event.end==='bench'){
      s.art='workshop';phase('bench','On the only empty workbench, someone had left three little pieces.','Build the train');
    }
    if(event.end==='santa')phase('offer','“Ho, ho, ho! You made something for your sister! Now I’ve made something for you.”','Take the bell','','Santa');
  },.26);
}
function launch(kind,resume){
  const finish=()=>showResult(true);
  const seed=s.day?Number(s.day.replaceAll('-','')):undefined;
  ride=createRide($('ride'),kind,finish,sound,seed,resume);
  const shield=s.day?0:Number(!!preferences.shields[kind])+Number(kind==='ice'&&!!preferences.mail);
  if(shield)ride.setShield?.(shield);
  $('ride').hidden=false;$('world').hidden=true;
  ride.draw();
  if(kind==='line'){
    const r=ride.state();
    preferences.line=r.checkpoint;save();
    $('chapter').textContent='North Pool Express';
    if(!r.story)$('number').textContent='North Pool';
    if(resume?.direct){phase('steer');rideStatus();return}
    phase('ready',r.metres?'Next stop, '+r.name+'. '+(r.routeRemaining/1000).toFixed(2)+' km to North Pool.':
      'Take the overnight run to North Pool. Four stops, then the frozen lake.',
      r.metres?'Back to the cab':'Take the throttle',
      matchMedia('(pointer:coarse)').matches?'Hold Steam to move. Brake to a full stop at each gold marker.':
      'Hold W for steam  ·  S to stop at gold markers  ·  C for cab view',
      r.metres?'Dispatch':'7.79 km  ·  Midnight service');
    return;
  }
  if(driving()){
    preferences.lake=ride.state().checkpoint;save();
    if(resume?.run&&!resume.run.story)$('number').textContent='North Pool';
    if(resume?.enter){phase('steer');rideStatus();return}
    const leg=ride.state().leg;
    phase('ready',leg===3?'Bring the engine to a stop at North Pool.':leg?'Back on the rails. The next stretch awaits.':'Follow the amber lights across three breaks in the rails.',
      leg===3?'Approach the station':'Drive the train',
      matchMedia('(pointer:coarse)').matches?'Hold Steam to move. Steer with the arrows. Hold Brake to slow down.':
      leg===3?'Hold W for steam. Hold S to stop inside the gold zone.':
      'W for steam  ·  S to brake  ·  A / D to steer on ice  ·  C for cab view');
    return;
  }
  if(s.day)phase('ready',s.rival.score?'Beat today’s best of '+s.rival.score.toLocaleString('en-US')+' points.':'Today’s course. Ten gates. Three hearts.', 'Start Ice Rush',
      'Steer with ← → or drag. Hold Space or Boost at the gates for ×2.');
  else phase('ready','Ride the crosswinds through ten rings.','Take flight',
    (shield?(shield>1?'Two shields':'Shield ready')+'  ·  ':'')+(matchMedia('(pointer:coarse)').matches?'Drag up, down and sideways. Hold Boost for ×2.':'↑ ↓ Climb and dive  ·  ← → Steer  ·  Space boosts  ·  Shift brakes'));
}
function showResult(won){
  if(s.recorded)return;
  s.recorded=true;
  const r=ride.state(),ice=s.id==='ice',prev=s.day?s.rival.score:preferences.scores[s.id]||0;
  if(r.mainline){
    preferences.line=r.checkpoint;save();
    phase('failed');
    $('resultName').textContent=r.name+'  ·  '+(r.metres/1000).toFixed(2)+' km';
    $('resultTitle').textContent=({speed:'Overspeed',dry:'Boiler shut down',deer:'Emergency stop',signal:'Missed the stop'})[r.reason];
    $('resultScore').textContent=r.repairs+' / 3 repairs saved';
    $('resultDetail').textContent={
      dry:'Water escaped through the split pipe. Release Steam and hold Seal leak until the valve closes.',
      signal:'Brake at the cue and hold until the wheels stop inside the gold markers.',
      deer:'A herd is blocking the line. Sound the whistle when you see the warning.',
      speed:'The safety brake tripped. Slow to the posted limit before entering the next section.'
    }[r.reason];
    $('onward').textContent='Retry approach';
    $('retry').hidden=$('souvenir').hidden=true;
    return;
  }
  const best=Math.max(prev,r.score);
  s.record=best;
  if(won)stamp(r.gold>=8);
  if(r.crossing&&won)preferences.lake=null;
  if(s.day){
    if(r.score>prev)preferences.rush={day:s.day,score:best,splits:s.splits};
  }else{
    if(!r.crossing||won)preferences.scores[s.id]=best;
    if(!r.crossing||won)preferences.best[s.id]=Math.max(preferences.best[s.id]||0,r.gold);
  }
  save();
  phase(won?'victory':'failed');
  $('resultName').textContent=s.day?'Ice Rush  ·  '+dailyDate(s.day):r.score>prev?'Personal best':ice?'Across the ice':'Flight home';
  $('resultTitle').textContent=s.day&&won&&r.score>prev?'New daily best!':won?(ice?'Safe across!':'Home at last!'):(ice?'The ice gave way':'Lost in the storm');
  $('resultScore').textContent=r.score.toLocaleString('en-US')+' pts';
  $('resultDetail').textContent=r.hits+'/10 gates  ·  '+r.gold+' gold  ·  Best '+best.toLocaleString('en-US')+(won?'':'  —  Three gold in a row repair one heart.');
  $('onward').textContent=s.day&&won?'Race again':won?(ice?'Visit the workshop':'Wake up'):'Try again';
  $('retry').hidden=!won||!!s.day;
  $('souvenir').hidden=!r.score;
  if(r.crossing){
    const reasons={
      water:'The wheels lost support. Follow the amber lights around open water.',
      stalled:'The ice cracked under the weight. Keep moving above 32 km/h.',
      fast:'The impact broke the ice. Cut steam and brake below 64 km/h.',
      missed:'Aim between the blue lamps. Straighten up and brake below 48 km/h.',
      edge:'The ice at the bank is thin. Stay closer to the amber lights.',
      platform:'Brake as the stopping distance reaches the distance to the platform.'
    };
    $('resultName').textContent=won?'North Pool Station':(r.metres/1000).toFixed(2)+' of 2.39 km';
    $('resultTitle').textContent=won?'North Pool at last!':r.reason==='platform'?'Past the platform':'The ice gave way';
    $('resultScore').textContent=won?r.score.toLocaleString('en-US')+' pts':r.leg+' / 3 rail recoveries';
    $('resultDetail').textContent=won?r.gold+' gold marks  ·  Best '+best.toLocaleString('en-US'):reasons[r.reason];
    $('onward').textContent=won?'Visit the workshop':r.leg?'Retry from last track':'Try again';
    const run=r.checkpoint.run;
    if(run&&won){
      const total=run.points+r.score;
      preferences.journeyBest=Math.max(preferences.journeyBest||0,total);save();
      $('resultScore').textContent=total.toLocaleString('en-US')+' pts';
      $('resultDetail').textContent='7.79 km  ·  '+run.repairs+' repairs  ·  '+r.gold+' gold marks on ice  ·  Best '+preferences.journeyBest.toLocaleString('en-US');
    }
    $('retry').textContent=run?'Drive full route again':'Drive again';
    $('souvenir').hidden=!won;
  }else $('retry').textContent='Race again';
  if(won){sound('finish');burst()}
}
function rideStatus(){
  const r=ride.state();
  if(r.failed){showResult(false);return}
  if(s.phase!=='steer')return;
  s.progress=r.checkpoint?.run?(5400+r.metres)/7790:r.progress;
  if(r.mainline){
    if(r.checkpoint!==preferences.line){preferences.line=r.checkpoint;save()}
    s.count=r.cleared;
    if(r.stage==='dining'){go('cocoa',false,{returnToLine:true});return}
    if(r.stage==='transfer'){
      go('ice',false,{enter:true,entrySpeed:r.velocity,throttle:r.throttle,pressure:r.pressure,steamPSI:r.steamPSI,view:r.view,run:{points:r.score,repairs:r.repairs,story:r.story}});
      return;
    }
    if(r.repair?.selected!==s.tool){pad.toolDrag=null;s.tool=r.repair?.selected}
    instruments.update(r);score.engine(r);
    return;
  }
  if(r.crossing){
    s.count=r.hits;
    if(!s.narratedBreak&&r.leg===0&&!r.rail){
      s.narratedBreak=true;
      if(preferences.narration)score.speak('trackEnds');
    }
    if(r.checkpoint.leg!==preferences.lake?.leg){preferences.lake=r.checkpoint;save()}
    instruments.update(r);score.engine(r);
    return;
  }
  const msg=!r.health?'':r.hits===r.needed?(s.id==='ice'?'Across the ice!':'Home at last!'):
    r.result==='miss'?'Impact!  −1 heart':r.result==='shield'?'Shield blocked the hit!':
    r.healed?'Heart restored!  +'+r.award:
    r.award?(r.result==='gold'?'Perfect!  +':'Clear!  +')+r.award:
    s.id==='flight'&&r.targetY!=null&&Math.abs(r.targetY-r.playerY)>r.yTolerance*.72?
      (r.targetY<r.playerY?'↑ Climb':'↓ Dive'):
    r.centered?(r.boosting?'Double points!':r.secondsToGate<.9?'Boost now!':'Hold steady'):
    r.aligned?(r.targetX>r.playerX?'A little right →':'← A little left'):
    r.targetX>r.playerX?'Steer right →':'← Steer left';
  function put(id,str){if($(id).textContent!==str)$(id).textContent=str}
  put('hint',r.braking?'Braking':msg==='Boost now!'&&!matchMedia('(pointer:coarse)').matches?'Space to boost!':msg);
  const lives=r.health+'-'+r.shield;
  if(lives!==s.lives){s.lives=lives;
    $('hearts').innerHTML=icon('heart').repeat(r.health)+'<i>'+icon('heart').repeat(r.maxHealth-r.health)+'</i>'+'<span>'+('◆'.repeat(r.shield))+'</span>';
    $('hearts').setAttribute('aria-label',r.health+' hearts, '+r.shield+' shield');
  }
  put('points',r.score.toLocaleString('en-US')+' pts');
  put('combo',r.combo>1?r.combo+' streak':'');
  $('game').classList.toggle('braking',!!r.braking);
  put('speed',r.speed+' km/h'+(Math.abs(r.wind)>.24?(r.wind>0?'   Wind →':'   ← Wind'):''));
  $('boost').style.setProperty('--power',Math.round(r.boost*100)+'%');
  $('boost').classList.toggle('drained',!r.boostReady);
  $('game').classList.toggle('danger',!!r.danger||r.recovering);
  $('game').classList.toggle('boosting',r.boosting);
  if(s.count!==r.hits){
    s.count=r.hits;
    if(s.day){
      s.splits.push(r.score);
      const target=s.rival.splits?.[s.count-1], gap=r.score-target;
      if(target)put('split',gap===0?'Level with best':(gap>0?'+':'')+gap.toLocaleString('en-US')+' vs best');
    }
    r.stars.forEach((gold,i)=>$('gates').children[i].classList.add(gold?'gold':'silver'));
  }
}
function suspendTool(){
  mechanism=createPendulum(s.phase,s.count);
  s.motion=mechanism.state;
  s.feedback=0;
}
function ticket(x,y){
  const p=props.targets()[s.count];
  if(!p||s.phase!=='punch')return;
  if(x!=null && Math.hypot(x-p.x,y-p.y)>Math.max(40,p.r*3)){
    $('hint').textContent='Tap the swinging punch over the mark or press Space';s.feedback=.75;return;
  }
  const result=mechanism.press();
  if(!result)return;
  if(result==='miss'){
    sound('miss');s.faults++;s.feedback=.47;
    $('hint').textContent='Off center! Time it as the ring turns green.';return;
  }
  sound('punch');s.count++;burst(p.x,p.y);
  if(s.count===3){
    stamp(!s.faults);
    phase('punched','Three little stars. The wheels began to turn.','Climb into the cab');
    later(.42,()=>sound('chime'));
  }else suspendTool();
}
function showBench(){
  showProp('workshop');
  phase('build');
  const parts=$('parts');
  parts.hidden=false;parts.replaceChildren();
  for(const [index,name] of ['Cab','Wheels','Boiler'].entries()){
    const btn=document.createElement('button');
    btn.textContent=name;btn.dataset.part=name;
    btn.onclick=()=>fit(btn,index);
    parts.append(btn);
  }
  clue();
}
function clue(){
  $('line').textContent=['First, fit the part that rolls along the rails.','Now add the part that makes the steam.','Last, add a place for the engineer.'][s.count];
}
function fit(btn,index){
  if(transition||s.phase!=='build'||btn.disabled||s.motion.mode!=='hanging')return;
  if(index!==[1,2,0][s.count]){
    sound('miss');btn.classList.remove('wrong');void btn.offsetWidth;btn.classList.add('wrong');
    $('hint').textContent='Try another piece.';s.feedback=.9;return;
  }
  if(mechanism.press())sound('click');
}
function attach(){
  $('hint').textContent='';
  $('parts').children[[1,2,0][s.count]].disabled=true;s.count++;sound('crank');
  burst(innerWidth*.5,innerHeight*.53);
  if(s.count<3)suspendTool();
  if(s.count===3){
    stamp(!s.faults&&preferences.shields.flight);
    phase('assembled','A train of her very own. Just like Grandpa’s.','Wrap it for her');
    later(.5,()=>{sound('whistle');burst()});
  }else clue();
}
function ring(){
  if(s.active)return;
  if(s.phase==='ring')stamp(!!s.fullSwing);
  s.active=true; sound('bell');burst();
  if(s.phase==='ring')phase('ringAgain','“It knows the way home. Hold tight!”','Board the sleigh','','Santa');
  else if(s.phase==='ringHome')phase('againHome','My sister ran in with her little engine. “Can we play together?”','Play together');
  s.active=true;
  later(.25,()=>s.active=false);
}
function action(){
  if(transition||modal)return;
  initAudio();
  if(card){card.action();return}
  switch(s.phase){
    case 'menu': begin('card');break;
    case 'explore':interact();break;
    case 'victory':if(s.day)go('ice',true);else go(s.id==='ice'?'workshop':'morning');break;
    case 'failed':go(s.id,!!s.day,driving()?ride.state().checkpoint:null);break;
    case 'welcome':
      sound('page');
      fade(()=>{
        s.art='coach';showProp('ticket');
        phase('punch','Line up the swinging punch.','','Tap or press Space when the ring turns green');
      });break;
    case 'punch':ticket();break;
    case 'punched':sound('chime');go('line',false,{story:true});break;
    case 'parade':
      sound('click');
      fade(()=>{
        s.art='coach';showProp('cocoa');
        phase('pour','Stop the pour in the gold band.','','Hold the cup or Space. Release just before gold. A and D steady the cup.');
        s.overflow=0;
        showMeter();
      });break;
    case 'pour':
      if(!s.active){s.draining=false;s.active=true;sound('pour')}
      break;
    case 'sip':sound('chime');
      if(preferences.returnToLine&&preferences.line)go('line',false,preferences.line);
      else go('ice');
      break;
    case 'ready':
      initAudio();sound('click');phase('steer');$('split').textContent='';
      $('gates').innerHTML=icon('star').repeat(ride.state().needed);
      $('gates').hidden=false;
      rideStatus();break;
    case 'bench':sound('click');showBench();break;
    case 'assembled':sound('page');go('gift');break;
    case 'offer':
      sound('chime');
      fade(()=>{
        s.art='workshop';showProp('gift');
        phase('ring','“Give it a ring and think of home.”','','Pull the bell sideways and release or hold and release Space','Santa');
      });break;
    case 'ring': case 'ringHome':break;
    case 'ringAgain':sound('whoosh');go('flight');break;
    case 'againHome':
      fade(()=>{
        props?.scene(null);s.model=null;$('models').hidden=true;
        $('game').classList.remove('focus');walk.closeup(false);phase('explore');
      });break;
    case 'ending':go('title');break;
  }
}

// The chapter list also doubles as a family-friendly scene selector for replay.
function begin(id,daily=false,resume=null){
  initAudio();
  if(!hasGL){showModal('compat');return}
  if(id!=='line'&&id!=='card'&&!chapters.some(c=>c[0]===id))id='sleep';
  closeModal();
  sound('page');go(id,daily,resume);
}
function showModal(view){
  if(transition)return;
  release();pad.keys.clear();modal=view;
  const playing=!['title','end'].includes(s.id);
  score.pause(playing);
  $('overlay').dataset.view=view;
  $('overlay').setAttribute('aria-labelledby',view==='credits'?'finalHeading':'panel-title');
  const title=({controller:'Xbox controls',pause:'Journey Paused',chapters:'Chapters',credits:'Credits',compat:'Graphics unavailable'})[view];
  let html=crest+'<h2 id="panel-title">'+title+'</h2>';
  if(view==='pause'){
    if(card)html+='<aside class="goal">'+(card.hard()?'Josh Mode · Hard':card.watching()?'Autoplay · The crew is driving':'You’re playing · Take your time')+'</aside>';
    else if(s.id==='line')html+='<aside class="goal">Stop within 5 m and repair without a miss for full points.</aside>';
    else if(!s.day)html+='<aside class="goal">'+icon('star')+' Gold star  ·  '+goldGoals[s.id]+'</aside>';
    html+='<button class="ticket" data-do="resume">'+icon('play')+'Resume</button><button class="option" data-do="restart">'+(card?'Restart Christmas card':'Restart chapter')+'</button><button class="option" data-do="chapters">Chapters</button><button class="option" data-do="home">Main menu</button>';
    if(card&&!card.hard()&&s.phase!=='thanks')html+='<button class="option" data-do="mode">'+(card.watching()?'Take control':'Switch to autoplay')+'</button>';
    html+='<div class="voice-settings"><button data-do="narration" aria-pressed="'+preferences.narration+'">Voices '+(preferences.narration?'on':'off')+'</button>';
    if((!card||guestLine())&&window.storyClips[lineKey()])html+='<button data-do="replay">Replay line</button>';
    html+='</div>';
    html+='<button class="option" data-do="controller">Xbox controls</button>';
  }else if(view==='controller'){
    html+=xboxGuide();
  }else if(view==='credits'){
    // The title and the final stop share the same cast and spinning snow globe.
  }else if(view==='compat'){
    html+='<p>This journey needs WebGL 2. Open the game in a browser with hardware acceleration enabled.</p>';
  }else{
    html+='<div id="route">'+chapters.map(([id,name,art],i)=>
      '<button data-chapter="'+id+'" class="'+(preferences.checkpoint===id?'current':'')+'" style="background-image:linear-gradient(transparent 20%,#020a19ee),url('+env.art[art].src+')">'+
      (Number.isInteger(preferences.scores[id])?'<span class="record">'+icon('star')+' Best '+preferences.scores[id]+'</span>':'')+
      '<span class="label">'+(preferences.stamps[id]?'<i class="mark'+preferences.stamps[id]+'">'+icon('star')+'</i> ':'')+amount(i+1)+'</span><span>'+name+'</span></button>').join('')+'</div>';
  }
  $('panel').innerHTML=view==='credits'?'':html;
  if(view==='credits') creditsScreen=createFinale($('panel'),{exit:closeModal,sound});
  if(!$('overlay').open)$('overlay').showModal();
  creditsScreen?.resize();
  $('overlay').scrollTop=0;
  ($('panel').querySelector('button')||$('dismiss')).focus({preventScroll:true});
}
function closeModal(){
  if(!modal)return;
  creditsScreen?.dispose();creditsScreen=null;
  modal='';$('overlay').close();score.pause(false);
}
function back(){
  if((modal==='chapters'||modal==='controller')&&$('story').hidden===false)showModal('pause');
  else closeModal();
}
$('overlay').oncancel=e=>{e.preventDefault();back()};
$('dismiss').onclick=back;
$('panel').onclick=e=>{
  if(!modal||modal==='credits')return;
  const btn=e.target.closest('button');if(!btn)return;
  if(btn.dataset.chapter)return begin(btn.dataset.chapter);
  const command=btn.dataset.do;
  if(command==='chapters'||command==='controller')return showModal(command);
  if(command==='guideBack')return back();
  if(command==='narration'){
    setNarration(!preferences.narration);
    btn.setAttribute('aria-pressed',preferences.narration);
    btn.textContent='Voices '+(preferences.narration?'on':'off');
    return;
  }
  closeModal();
  if(command==='replay'){mute(false);setNarration(true)}
  if(command==='mode'&&card)card.mode(!card.watching());
  if(command==='restart')go(s.id,!!s.day,card?{autoplay:card.watching(),josh:card.hard()}:s.id==='line'?{story:ride.state().story}:s.id==='cocoa'?savedRide():null);
  if(command==='home')go('title');
};
function onMenu(view){initAudio();sound('click');showModal(view)}
$('joshMode').onclick=()=>begin('card',false,{josh:true});
$('openCard').onclick=()=>begin('card');
$('watchCard').onclick=()=>begin('card',false,{autoplay:true});
$('takeOver').onclick=()=>card?.mode(false);
$('chapters').onclick=()=>onMenu('chapters');
$('driveNow').onclick=()=>begin('line',false,{direct:true});
$('rush').onclick=()=>begin('ice',true);
$('take').onclick=interact;
$('guide').onclick=interact;
function holdButton(id,set){
  const btn=$(id);
  btn.onpointerdown=e=>{if(!modal&&(!transition||transition.rolling)){btn.setPointerCapture(e.pointerId);set(true);e.preventDefault()}};
  btn.onpointerup=btn.onlostpointercapture=btn.onpointercancel=()=>set(false);
}
holdButton('throttle',v=>walk?.throttle?.(v));
holdButton('brake',v=>pad.brake=v);
holdButton('stopRail',v=>pad.brake=v);
holdButton('powerRail',v=>pad.thrust=v);
holdButton('leftRail',v=>pad.left=v);
holdButton('rightRail',v=>pad.right=v);
holdButton('whistleKey',v=>{if(v)pad.whistle=true});
holdButton('valveKey',v=>pad.valve=v);
holdButton('sandKey',v=>pad.sand=v);
holdButton('fixLeft',v=>pad.left=v);
holdButton('fixRight',v=>pad.right=v);
$('viewSwitch').onclick=()=>{if(!transition&&!modal){if(card)card.key('KeyC');else ride?.toggleView?.()}};
$('reward').onclick=()=>{if(!transition&&!modal)walk?.faceStar()};
$('onward').onclick=action;
$('retry').onclick=()=>go(ride.state().checkpoint?.run?'line':s.id);
$('leaveRun').onclick=()=>go('title');
$('keepsake').onclick=()=>saveSouvenir('journey',tally(),env.art.hero);
$('souvenir').onclick=()=>{
  const r=ride.state(),run=r.checkpoint?.run;
  saveSouvenir(s.id,{...r,score:r.score+(run?.points||0),best:run?preferences.journeyBest:s.record,
    day:s.day?dailyDate(s.day):null},env.art[s.id==='ice'?'hero':'pool']);
};
$('boost').onpointerdown=e=>{if(s.phase==='steer'&&!modal){$('boost').setPointerCapture(e.pointerId);pad.boost=true;e.preventDefault()}};
$('boost').onpointerup=$('boost').onlostpointercapture=$('boost').onpointercancel=()=>pad.boost=false;
$('credits').onclick=()=>onMenu('credits');
$('menu').onclick=()=>onMenu('pause');
$('start').onclick=()=>begin(preferences.checkpoint||'sleep',false,savedRide());
$('action').onclick=$('spot').onclick=$('return').onclick=()=>action();
function release(){
  if(s?.phase==='pour'&&s.active){sound('stopPour');s.active=false}
  walk?.stop();pad.whistle=pad.sand=pad.valve=false;pad.boost=pad.brake=pad.thrust=pad.left=pad.right=false;
  pad.active=false;pad.toolDrag=null;downId=null;
}
function finishPour(){
  if(!s.active||s.phase!=='pour')return;
  release();s.draining=true;
}
function gradePour(){
  s.draining=false;
  if(s.progress<.74){$('hint').textContent='Keep pouring until the gold band.';return}
  const perfect=s.progress<=.91;
  stamp(perfect&&!s.overflow);
  if(perfect){preferences.shields.ice=true;save();sound('gold');burst()}
  else sound('chime');
  s.progress=1;
  phase('sip','The last marshmallow bobbed to the top.',preferences.returnToLine?'Return to the cab':'Sip and look ahead',perfect?'Perfect pour!  Ice shield secured.':preferences.shields.ice?'Quick service shield ready.':'Just over the line. Watch the ice!');
}
function pointer(e){
  pad.x=e.clientX/innerWidth*2-1;pad.y=e.clientY/innerHeight*2-1;
  if(pad.active&&s.id==='line'&&s.phase==='steer')pad.toolDrag=ride.toolPoint(e.clientX,e.clientY);

}
$('game').onpointermove=e=>{
  if(modal||transition)return;
  if(walk&&s.phase==='explore'){walk.move(e);return}
  if(downId==null||e.pointerId===downId)pointer(e);
};
$('game').onpointerdown=e=>{
  if(modal||transition||e.button!==0||e.target.closest('button,a[href]'))return;
  if(walk&&s.phase==='explore'){walk.touch(e);return}
  if(!e.isPrimary&&s.phase!=='steer'){
    if(card&&['line','lake'].includes(s.phase))card.tap(e.clientX,e.clientY);
    return;
  }
  initAudio();downId=e.pointerId;
  $('game').setPointerCapture(e.pointerId);
  pad.active=true;pointer(e);
  const x=e.clientX,y=e.clientY;
  if(card){if(card.tap(x,y))pad.active=false;return}
  if(s.phase==='punch')return ticket(x,y);
  if(s.phase==='pour')action();
  else if(s.phase==='ring'||s.phase==='ringHome')mechanism.grab(pad.x);
  else if(s.phase==='ringAgain'||s.phase==='againHome')ring();

};
function pointerUp(e){
  if(walk&&s.phase==='explore'&&!modal&&!transition){if(walk.lift(e))interact();return}
  if(e.pointerId!==downId)return;
  if(!card&&s.phase==='pour'&&e.type==='pointerup'){finishPour();return}
  pad.active=false;pad.toolDrag=null;downId=null;
  if(!card&&s.phase==='pour')release();
}
window.addEventListener('pointerup',pointerUp);
window.addEventListener('pointercancel',pointerUp);
function pauseOnBlur(){
  release();pad.keys.clear();
  if(!modal&&!transition&&!$('story').hidden)showModal('pause');
}
window.addEventListener('blur',pauseOnBlur);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)pauseOnBlur();
  score.pause(document.hidden||!!(modal&&!$('story').hidden));
});
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('a[href]'))return;
  const key=e.code;
  if(modal)return;
  if(e.repeat&&(key==='Space'||key==='Enter')){e.preventDefault();return}
  if(transition?.rolling&&['KeyW','KeyS','Space','ArrowUp','ArrowDown'].includes(key)){
    e.preventDefault();pad.keys.add(key);return;
  }
  if(transition||e.repeat)return;
  if(s.id==='title'){
    const options=[$('openCard'),$('watchCard'),$('joshMode'),$('start'),$('driveNow')];
    if(key.startsWith('Arrow')){
      e.preventDefault();
      const current=Math.max(options.indexOf(document.activeElement),0);
      const target=key==='ArrowDown'?(current<2?2:current):key==='ArrowUp'?(current>1?0:current):
        (current+(key==='ArrowRight'?1:-1)+options.length)%options.length;
      options[target].focus();return;
    }
    if((key==='Space'||key==='Enter')&&!e.target.closest?.('button')){
      e.preventDefault();options[0].click();return;
    }
  }
  if(key==='Escape'&&card&&s.phase==='thanks'){card.action();return}
  if(key==='Escape'||key==='KeyP'){e.preventDefault();if(!$('story').hidden)showModal('pause');return}
  if(key==='KeyF'){fullscreen();return}
  if(key==='KeyM'){initAudio();mute(!preferences.muted);return}
  if(key==='KeyV'&&s.id!=='title'){setNarration(!preferences.narration);return}
  if(key==='KeyR'&&guestLine()){mute(false);setNarration(true);return}
  if(card){
    if((key==='Enter'||key==='Space')&&['takeOver','crewAssist','trialExit'].includes(e.target.id)&&e.target.matches?.(':focus-visible'))return;
    if((key==='Enter'||key==='Space')&&e.target.matches?.('button:focus-visible')&&['thanks','cocoa','workshop'].includes(s.phase))return;
    if(key==='Enter'&&e.target.matches?.('button:focus-visible'))return;
    if((key==='Enter'||key==='Space')&&e.target.closest?.('.winterFinale summary'))return;
    if(['Space','Enter','ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(key))e.preventDefault();
    pad.keys.add(key);card.key(key);return;
  }
  if(key==='KeyR'&&window.storyClips[lineKey()]){mute(false);setNarration(true);return}
  if(s.phase==='explore'&&walk?.key?.(key)){e.preventDefault();if(key==='Space')pad.keys.add(key);return}
  if(key==='KeyE'&&s.phase==='explore'){interact();return}
  if(key==='KeyQ'&&s.phase==='explore'){walk.faceStar();return}
  if(s.id==='line'&&s.phase==='steer'&&key==='KeyH')pad.whistle=true;
  if(driving()&&s.phase==='steer'&&key==='KeyC'){ride.toggleView();return}
  if(driving()&&s.phase==='ready'&&['KeyW','ArrowUp','Space'].includes(key)){
    e.preventDefault();initAudio();action();pad.keys.add(key);return;
  }
  if(key==='Enter'&&driving()&&s.phase==='steer'){e.preventDefault();return}
  if(key==='Space'&&s.phase==='steer'){e.preventDefault();pad.keys.add(key);return}
  if(key==='Space'||key==='Enter'){
    if(!['explore','ring','ringHome','pour','punch','build'].includes(s.phase)&&e.target.matches?.('button:focus-visible')&&e.target!==$('action')&&e.target!==$('spot'))return;
    e.preventDefault();pad.keys.add(key);
    if(s.phase==='build')$('parts').children[[1,2,0][s.count]].click();
    else action();
    return;
  }
  if(s.phase==='build'&&/^Digit[123]$/.test(key))$('parts').children[Number(key.slice(-1))-1].click();
  pad.keys.add(key);
});
window.addEventListener('keyup',e=>{
  pad.keys.delete(e.code);if(card){card.keyUp(e.code);return}
  if(e.code==='Space'||e.code==='Enter'){
    if(s.phase==='pour')finishPour();
    else if(!walk&&s.phase!=='steer')release();
  }
});

function tick(dt){
  if(modal)return;
  sim+=dt;
  if(transition){
    const f=transition;
    f.at+=dt;
    const a=f.at/f.seconds;
    if(a>=1&&!f.didSwitch){
      f.didSwitch=true;f.fn();
    }
    $('curtain').style.opacity=clamp(1-Math.abs(1-a));
    if(a>=2)transition=null;
    return;
  }
  if(card){card.update(dt);return}
  s.time+=dt;
  if(s.voiceTime!=null && s.time>=s.voiceTime){
    s.voiceTime=null;
    if(!guestLine())score.speak(lineKey());
  }
  if(timer){
    timer.left-=dt;
    if(timer.left<=0){const f=timer.fn;timer=null;f();return}
  }
  if(s.subtitleTime&&s.time>s.subtitleTime){$('narrator').textContent='';s.subtitleTime=null}
  if(walk)walk.update(dt,pad);
  if(s.phase==='steer'){
    ride.update(dt,pad);pad.whistle=false;
    if(s.phase==='steer')rideStatus();
  }else if(liquid){
    s.fluid=liquid.update(dt,s.phase==='pour'&&s.active,pad);
    if(s.phase==='pour'){
      s.progress=s.fluid.fill;showMeter();
      if(s.fluid.spill){
        release();sound('miss');s.overflow++;s.draining=false;
        $('hint').textContent='It spilled! Pour again and release just before gold.';
      }else if(s.draining&&s.fluid.settled)gradePour();
    }
  }else if(mechanism){
    const result=mechanism.step(dt,pad);
    const m=s.motion;
    if(m.kind==='bell'){
      if(m.holding)s.fullSwing=m.pull>.7;
      if(result==='ring'){ring();return}
      $('hint').textContent=m.pull>.7?'Let go to ring!':m.holding?'Pull a little farther':'Swing sideways and release or hold and release Space';
    }else{
      s.feedback=Math.max(0,s.feedback-dt);
      if(result==='fit'){attach();return}
      if(result==='miss'){
        sound('miss');s.faults++;$('hint').textContent='It bounced! Release when the bar turns green.';s.feedback=.85;
      }
      $('game').classList.toggle('aligned',!!m.aligned);
      if(s.feedback<=0){
        const hint=$('hint');
        const text=s.phase==='punch'?(m.aligned?'Punch now!':'Tap the ring or press Space on green')+'  ·  '+s.count+' of 3'
          :m.mode==='falling'?'Lowering…':m.aligned?'Drop now!':'Choose the part on green  ·  ↓ steadies the sling';
        if(hint.textContent!==text)hint.textContent=text;
      }
    }
  }
}
function draw(dt){
  if(card){card.draw(dt);return}
  if(walk)walk.draw();
  else if(ride)ride.draw();
  else env.draw(s,sim);
  if(s.model)props.update(dt,{...s,t:s.time,x:pad.x,y:pad.y});
}
function step(seconds,render=true){
  const n=Math.max(1,Math.ceil(seconds*60));
  for(let i=0;i<n;i++)tick(seconds/n);
  if(render){draw(seconds);controller.paint()}
}
const controller=createXboxController({
  context:()=>({s,ride,card,walk,transition,modal}),pad,action,interact,finishPour,back,
  pause:()=>onMenu('pause'),help:()=>onMenu('controller'),unlock:initAudio
});
$('padBadge').onclick=()=>onMenu('controller');
let gamepadTime=0;
function frame(now){
  controller.poll(Math.max(0,Math.min(.1,(now-gamepadTime)/1000)));gamepadTime=now;
  if(!modal&&now-lastUpdate>1000/65){
    step(Math.max(0,Math.min((now-lastTime)/1000,.12)));lastTime=lastUpdate=now;
  }else if(modal)lastTime=now;
  requestAnimationFrame(frame);
}
window.advanceTime=(ms,render=true)=>{controller.poll(ms/1000);step(Math.max(0,ms/1000),render);lastTime=performance.now()};
window.render_game_to_text=()=>JSON.stringify({
  title:'North Pool Express',creator:'Game Changers AI',scene:s.id,phase:s.phase,
  card:card?.state(),controller:controller.state(),voices:preferences.narration,speaking:score.speaking(),
  best:preferences.best,stamps:preferences.stamps,
  mode:modal||s.phase,transition:!!transition,muted:preferences.muted,checkpoint:preferences.checkpoint,
  coords:'Pixels from top left, right and down positive. Ride X ranges from -1 (left) to 1 (right).',
  line:$('line').textContent,hint:$('game').classList.contains('servicing')?$('workNote').textContent:$('hint').textContent,active:s.active,motion:s.motion,fluid:s.fluid,narration:lineKey(),
  controls:Array.from(document.querySelectorAll((modal?'dialog':'main')+' button')).filter(el=>el.offsetWidth&&!el.disabled).map(el=>el.getAttribute('aria-label')||el.textContent),
  objective:$('game').classList.contains('servicing')?$('workName').textContent:driving()?$('heading').textContent:$('mission').textContent,progress:+s.progress.toFixed(2),count:s.count,
  nextPunch:s.phase==='punch'?props.targets()[s.count]:undefined,ride:ride?.state(),explore:walk?.state(),scores:preferences.scores,shields:preferences.shields,challenge:s.day,dailyBest:preferences.rush,
  ...(card?{steering:card.watching()?'Autoplay, choose Take control to play':$('hint').textContent}:s.phase==='steer'?{steering:s.id==='flight'?'Arrows or drag to fly in both axes. Space boosts. Shift brakes.':s.id==='line'?'W steam, S brake. H whistle, E sand, release steam then hold B to seal a leak. Hold A/D or drag to repair. C camera.':driving()?'W steam, S brake. A/D steer after rail ends. Catch ramp within 1.30 m at <= 48 km/h. C changes camera.':'Hold A/D, Left/Right, or drag toward targetX'}:{})
});
window.addEventListener('resize',()=>{
  env.resize();props?.resize();card?.resize();ride?.resize();walk?.resize();draw(0);
});
if(location.hash==='#card'&&hasGL)startScene('card');
else if(location.hash==='#mainline'&&hasGL)startScene('line');
else if(location.hash==='#drive'&&hasGL)startScene('ice',false,preferences.checkpoint==='ice'?preferences.lake:null);
else startScene('title');
requestAnimationFrame(frame);
})();
