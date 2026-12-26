// Centerline shared by driving physics, scenery, track and cameras.
(() => {
'use strict';
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const profile=rows=>s=>{
  for(let j=1;j<rows.length;j++){
    const [to,b]=rows[j],[from,a]=rows[j-1];
    if(s<=to)return a+(b-a)*smooth((s-from)/(to-from));
  }
  return rows.at(-1)[1];
};
const x=profile([[0,0],[95,0],[340,47],[720,-23],[890,-23],[1130,18],[1420,-22],
  [1680,26],[2015,26],[2140,13],[2280,13],[2610,-53],[2830,-8],[2985,-20],
  [3270,-20],[3510,16],[3680,16],[3960,79],[4270,18],[4500,56],[4740,5],
  [4910,5],[5115,-31],[5340,0],[5400,0]]);
const y=profile([[0,0],[150,0],[720,15],[890,15],[1640,49],[2020,49],[2140,47],[2280,47],
  [2960,77],[3260,77],[3510,64],[3680,64],[4240,28],[4750,18],[4910,18],[5340,0],[5400,0]]);
const route={x,y,at:s=>({x:x(s),y:y(s)}),turn:s=>Math.atan((x(s+1)-x(s-1))*.5),
  slope:s=>Math.atan((y(s+1)-y(s-1))*.5)};
const stations=[
  {at:805,name:'Signal box',kind:'fuse'},
  {at:2200,name:'Pine Hollow',kind:'station'},
  {at:3600,name:'Water tower',kind:'water'},
  {at:4820,name:'Frozen switch',kind:'points'},
  {at:5400,name:'Lantern Bay',kind:'lake'}
];
const zones=[
  [295,495,57,'Birch bend'],[1680,2010,47,'High trestle'],
  [2580,2760,53,'Granite curve'],[2990,3260,55,'Mountain tunnel'],
  [3890,4030,50,'Downhill bend'],[4380,4580,48,'Snow squall'],[5260,5400,57,'Lake approach']
];
const animals=[1300,4105];
Object.assign(route,{stations,zones,animals});
window.northLineRoute=route;
// Climb to a snowy saddle on the family trip. The added rise and fall
// meet the original track at matching slopes before the signal house.
const saddle=profile([[145,0],[320,18],[532,0]]);
const cardY=s=>y(s)+saddle(s);
const familyRoute={...route,y:cardY,at:s=>({x:x(s),y:cardY(s)}),
  slope:s=>Math.atan2(cardY(s+1)-cardY(s-1),Math.hypot(2,x(s+1)-x(s-1)))};
// Dials share gears, water keeps flowing after the valve closes and
// switch pins pull back against the hand.
function service(kind,sound){
  const fuse=kind==='fuse',water=kind==='water';
  const r={kind,values:fuse?[.16,.83,.21]:water?[.08,.18,.1]:[.03,.97,.04],
    targets:fuse?[.74,.33,.67]:water?[.61,.82,.5]:[.76,.32,.61],
    locked:[false,false,false],selected:0,done:false,motion:0,velocity:0,settle:0,
    tolerance:fuse?.061:water?.069:.084,errors:0,message:'',inBand:false};
  let lastDirection=0,notice=0,edge=false,travelled=0;
  function confirm(i){
    r.locked[i]=true;r.values[i]=r.targets[i];r.velocity=r.settle=r.motion=0;
    r.inBand=false;r.message='';notice=0;r.done=r.locked.every(Boolean);
    if(!r.done)r.selected=r.locked.indexOf(false);
    sound(r.done?'repair':'crank');
    lastDirection=0;travelled=0;
  }
  function miss(text){
    r.errors++;r.message=text;notice=1.45;sound('miss');
    r.tolerance=Math.min(.12,r.tolerance+.008);
  }
  function update(dt,input){
    if(r.done)return;
    const keys=input.keys,i=r.selected;
    notice-=dt;if(notice<=0)r.message='';
    const right=input.right||keys.has('KeyD')||keys.has('ArrowRight')||keys.has('ArrowUp');
    const left=input.left||keys.has('KeyA')||keys.has('ArrowLeft')||keys.has('ArrowDown');
    const confirmKey=!!(keys.has('KeyE')||keys.has('Enter')||keys.has('Space'));
    const pressed=confirmKey&&!edge;edge=confirmKey;
    const n=input.toolDrag==null?(Number(right)-Number(left)||input.sticks?.x||0):clamp((input.toolDrag-r.values[i])*9,-1,1);
    const released=lastDirection!==0&&n===0;
    const near=()=>Math.abs(r.values[i]-r.targets[i])<=r.tolerance;
    r.motion=n;
    if(fuse){
      const before=r.values[i];
      r.values[i]=clamp(before+dt*n*.45);
      if(i<2)r.values[i+1]=clamp(r.values[i+1]-(r.values[i]-before)*.23,.02,.98);
      r.settle=near()&&Math.abs(n)<.1?r.settle+dt:0;
      if(near()&&(r.settle>.34||pressed)){confirm(i);return}
    }else if(water){
      r.velocity+=(n*(n>0?.41:.32)-r.velocity)*(1-Math.exp(-dt*(n?7:4.6)));
      r.values[i]=clamp(r.values[i]+dt*r.velocity);
      if(r.values[i]>=1&&r.velocity>.1){
        r.values[i]=.22;r.velocity=0;miss('Overflow! Close the valve earlier.');
      }
      r.settle=near()&&Math.abs(r.velocity)<.07?r.settle+dt:0;
      if(r.settle>.38){confirm(i);return}
    }else{
      if(near()&&(pressed||released)){confirm(i);return}
      if((released||pressed)&&travelled>.15&&!near()){
        miss('The pin slipped. Release inside the gold slot.');travelled=0;
      }
      const force=n?n*.65:(i===1?1:-1)*.49;
      r.velocity+=(force-r.velocity)*(1-Math.exp(-dt*10));
      r.values[i]=clamp(r.values[i]+dt*r.velocity,.03,.97);travelled+=Math.abs(n)*dt;
    }
    r.inBand=near();lastDirection=n;
  }
  return {r,update};
}
window.createMainline=function(distance,clock,sound,resume){
  resume=resume||{};
  const story=!!resume.story,card=resume.card===true;
  // Give the short trip its own signal house and reuse those coordinates in the scenery.
  const itinerary=card?[{...stations[0],at:590},...stations.slice(1)]:stations;
  const path=card?{...familyRoute,stations:itinerary,deliveries:resume.deliveries}:route;
  let cleared=resume.cleared||0,points=resume.points||0,elapsed=resume.elapsed||0;
  let view=resume.view||'chase',mode='drive',reason='',saved=null;
  distance.value=resume.position||0;
  let v=0,reg=0,brake=0,steam=0,braking=false,slip=0,warning=0;
  let tick=-1,alert=0,message='',messageTime=0,stationAccuracy=0;
  let repair=null,repairTime=0,repairs=resume.repairs||0,errors=resume.errors||0;
  let flagged=-1,blast=-10,blastDown=false,started=false,time=0;
  let water=resume.water??1,brakeLock=false;
  let pipe=resume.pipe||'intact',seal=pipe==='sealed'?1:0;
  let deer=animals.map(s=>({s,safe:s<distance.value,age:s<distance.value?9:0}));
  let herds=resume.herds||0,clean=resume.clean||0;
  const d=()=>distance.value,here=()=>itinerary[cleared],remaining=()=>here().at-d();
  const zonesAhead=()=>zones.find(z=>z[1]>d()&&z[0]<d()+145);
  const hazard=()=>deer.find(a=>!a.safe&&a.s>=d()&&a.s<d()+145);
  function tell(text,duration=2.8){message=text;messageTime=duration}
  function checkpoint(position=d()){
    saved={cleared,story,position,points,elapsed,view,repairs,errors,water,herds,clean,pipe};
    if(card)saved.card=true;
  }
  checkpoint();
  const grade=()=>Math.sin(path.slope(d()));
  const comfortableBrake=4.5;
  const stoppingDistance=()=>card?v*v/(2*comfortableBrake):v*v/(2*Math.max(2.9,4.57+9.81*grade()))+v*.19;
  function incident(why){
    reason=why;mode='emergency';time=0;sound('miss');
    // Retry the approach, keeping completed work. Never move the train
    // past a hazard the player hasn't cleared.
    const last=cleared?stations[cleared-1].at:0;
    // A rupture retries with the supply intact. A repaired pipe stays
    // sealed even after a later emergency brake.
    if(pipe==='leaking')return;
    const retry=Math.max(last,d()-220,...deer.filter(a=>a.safe).map(a=>a.s+18));
    if(retry>saved.position&&retry<d()-35)checkpoint(retry);
  }
  function stop(){
    v=0;reg=steam=brake=0;braking=false;
    stationAccuracy=Math.abs(remaining());time=0;
    if(here().kind==='station'){
      cleared++;points+=stationAccuracy<5?500:250;checkpoint();
      sound('bell');mode='platform';return;
    }
    sound('crank');repair=service(here().kind,sound);
    repairTime=0;mode='service';
  }
  // The crew launches the train and parks at the signal. Between the two
  // bends an open valve keeps pulling on the flat, then the hill loads
  // the engine. Letting go of a pedal retains momentum for a few seconds.
  function guidedDrive(dt,power,pullBrake){
    elapsed+=dt;
    const toStop=remaining(),old=v;
    const parking=toStop<=stoppingDistance()+v*dt;
    const launch=d()<100;
    const coast=90+7.7*Math.sin((d()-72)/52)-grade()*35;
    const goal=(pullBrake?81:power?96:launch?90:coast)/3.6;
    const gain=launch?.98:pullBrake||power?1.27:.58;
    const acceleration=parking?-v*v/(2*Math.max(.001,toStop)):
      clamp((goal-v)*gain,-1.72,launch?5.05-.063*v:2.27);
    v=clamp(v+dt*acceleration,0,96/3.6);
    braking=parking||pullBrake&&acceleration<0;
    brake+=(Number(braking)-brake)*(1-Math.exp(-dt*3));
    const needed=acceleration+.31+.00155*v*v+9.81*grade();
    const opening=parking?0:clamp(needed/(3.65-.078*v));
    reg+=(opening-reg)*(1-Math.exp(-dt*3.7));
    steam+=((1-brake)*reg*(3.65-.078*v)*59-steam)*(1-Math.exp(-dt*4.5));
    distance.value+=dt*(old+v)*.5;
    water=Math.max(.1,water-dt*(old+v)*.0000685);
    if(remaining()<=.005||(parking&&v<.04)){
      distance.value=here().at;v=reg=steam=0;braking=true;brake=1;
      mode='puzzle';sound('bell');
    }
  }
  function update(dt,input){
    if(['failed','transfer','dining','puzzle'].includes(mode))return;
    clock.value+=dt;time+=dt;
    const keys=input.keys,t=clock.value;
    messageTime=Math.max(0,messageTime-dt);
    if(mode==='emergency'){
      v=Math.max(0,v-dt*15);reg=steam=0;slip*=.91;brake=1;
      if(time>1.6){mode='failed';sound('fail')}
      return;
    }
    if(mode==='platform'){
      if(time>1.35){
        if(story)mode='dining';
        else {mode='drive';tell('Passengers aboard  ·  Open the throttle');brakeLock=!!(input.thrust||keys.has('KeyW')||keys.has('ArrowUp')||keys.has('Space'))}
      }
      return;
    }
    if(mode==='service'){
      repairTime+=dt;
      if(repair.r.done){
        if(time>1.18){
          const job=repair.r;
          errors+=job.errors;repairs++;cleared++;
          points+=250+(stationAccuracy<5?150:0)+(!job.errors?100:0);
          if(!job.errors&&stationAccuracy<5)clean++;
          if(job.kind==='water')water=1;
          repair=null;mode='drive';brakeLock=!!(input.thrust||keys.has('KeyW')||keys.has('ArrowUp')||keys.has('Space'));checkpoint();
          tell(({fuse:'Signal live',water:'Boiler filled',points:'Switch unlocked'})[job.kind]+'  ·  Checkpoint saved');
        }
      }else if(repairTime>.3){
        repair.update(dt,input);
        if(repair.r.done){time=0;sound('gold')}
      }
      return;
    }
    const power=!!(input.thrust||keys.has('KeyW')||keys.has('ArrowUp')||!card&&keys.has('Space'));
    const whistle=!!(input.whistle||keys.has('KeyH'));
    const pullBrake=!!(input.brake||keys.has('KeyS')||keys.has('ArrowDown'));
    const sand=!!(input.sand||keys.has('KeyE'));
    if(card){guidedDrive(dt,power,pullBrake);return}
    if(brakeLock){if(!power)brakeLock=false;else return}
    if(!started&&power){started=true;sound('whistle')}
    if(started)elapsed+=dt;
    braking=pullBrake;
    brake+=(+braking-brake)*(1-Math.exp(-dt*(braking?8:10)));
    reg+=(Number(power&&!braking)-reg)*(1-Math.exp(-dt*(power?3.7:7)));
    const g=grade(), hill=g>.033;
    const spin=(hill&&reg>.81&&!sand)?clamp((reg-.8)*5)*clamp(g*22):0;
    slip+=(spin-slip)*(1-Math.exp(-dt*(spin?1.8:4)));
    const draw=reg*(1-brake)*(3.65-v*.078);
    steam+=(draw*59-steam)*(1-Math.exp(-dt*5));
    const push=draw*(1-.87*slip)-.31-.00155*v*v-9.81*g-brake*4.28;
    const before=v;
    v=clamp(v+dt*push,0,26);
    if(v<.1&&!power&&before<.1)v=0;
    const step=dt*(before+v)/2;
    distance.value+=step;
    if(v>.1&&Math.floor(d()/12)!==tick){tick=Math.floor(d()/12);sound('railTick')}
    water=Math.max(0,water-step*.000137);
    if(cleared===2&&pipe==='intact'&&d()>=2830){
      checkpoint(2775);
      pipe='leaking';sound('bell');
    }
    if(pipe==='leaking'){
      // Steam pressure pushes the handwheel back. Close the regulator
      // first, then wind it shut while coasting or standing still.
      const turning=input.valve||keys.has('KeyB');
      seal=clamp(seal+dt*(reg>.2?-.44:turning?.43:0));
      water=Math.max(0,water-dt*(.019+.019*reg)*(1-seal));
      if(water<=.08){incident('dry');return}
      if(seal>=1){
        pipe='sealed';sound('repair');tell('Leak sealed  ·  Refill at the tower');
        checkpoint();
      }
    }
    const zone=zonesAhead(),nearby=hazard();
    if(whistle&&!blastDown&&t-blast>.48){
      blast=t;sound('whistle');
      if(nearby){
        nearby.safe=true;nearby.age=0;herds++;points+=250;tell('Whistle heard  ·  Give them room');
      }
    }
    blastDown=whistle;
    for(const a of deer)if(a.safe)a.age+=dt;
    if(nearby&&!nearby.safe&&nearby.s-d()<15){incident('deer');return}
    if(nearby&&nearby.s!==flagged){flagged=nearby.s;sound('bell')}
    const active=zone&&zone[0]<=d(),limit=active?zone[2]:83;
    const over=v*3.6-limit;
    warning=clamp(warning+dt*(over>2?Math.min(1.1,.18+over/20):-.71));
    if(warning>=1){incident('speed');return}
    if(remaining()<175&&alert!==cleared+1){
      alert=cleared+1;sound(here().kind==='lake'?'crack':'bell');
    }
    if(cleared<4){
      if(remaining()< -12){incident('signal');return}
      if(Math.abs(remaining())<=12&&v<.15&&braking){stop();return}
    }else if(remaining()<=0)mode='transfer';
  }
  function state(){
    const zone=zonesAhead(),a=hazard(),control=here(),next=remaining();
    const total=card?itinerary[0].at:7790;
    return {mainline:true,story,brakeLock,stage:mode,view,cleared,name:control.name,kind:control.kind,
      ...(card?{card:true,rescues:0,routeLength:total,targetMin:86,targetMax:94,targetSpeed:90}:{}),
      metres:d(),remaining:next,routeRemaining:total-d(),progress:d()/total,
      duration:elapsed,score:points,hits:cleared,needed:card?1:4,stoppingDistance:stoppingDistance(),
      speed:Math.round(v*3.6),velocity:v,throttle:reg,steamPSI:Math.round(steam),braking,
      pressure:brake,slip,water,pipe,seal,rail:true,grade:Math.round(grade()*100),limit:card?94:zone&&zone[0]<=d()?zone[2]:83,
      zone:zone?{name:zone[3],speed:zone[2],ahead:Math.max(0,zone[0]-d()),left:zone[1]-d()}:null,
      herd:a?a.s-d():null,herds,warning,danger:!card&&mode==='drive'&&(warning>.38||next<stoppingDistance()+4&&cleared<4||!!a||pipe==='leaking'),
      message:messageTime?message:'',repairs,clean,errors,repair:repair?.r||null,serviceTime:repairTime,
      reason,failed:mode==='failed',checkpoint:saved};
  }
  function frame(){return {...state(),speed:v,deer,turn:path.turn(d()),slope:path.slope(d()),blast:clock.value-blast,
    shaking:mode==='emergency'?Math.exp(-time*2.3):pipe==='leaking'?.18*(1-seal):warning*.25,sink:0}}
  function toggleView(){view=view==='cab'?'chase':'cab';saved.view=view}
  return {state,frame,route:path,update,toggleView};
};
})();
