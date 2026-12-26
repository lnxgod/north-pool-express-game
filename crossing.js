// A continuous, metre-based crossing. Local +X is right. The engine moves
// along -Z and travel increases. Visual ice and contacts share the same cuts.
(() => {
'use strict';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const rails=[
  {start:-60,end:108,x:0},{start:584,end:716,x:-4.8},
  {start:1325,end:1465,x:4.8},{start:2200,end:2540,x:0}
];
const stop=2390;
const leads=[
  [-5.1,4.9,-5.3,4.6,-4.9],
  [4.8,-4.8,-5.5,4.7,-4.3,5.5,4.4],
  [-5.4,4.9,-5.3,4.7,5.5,-4.9,5.0,-5.1,5.1]
];
// Each fracture eats into the lake from one bank. Leave a visibly wider
// shoulder on the other side to carry the wheels without hitting the edge.
const cuts=leads.map((xs,i)=>xs.map((x,j)=>{
  const start=rails[i].end+72, end=rails[i+1].start-100;
  return {d:start+j*(end-start)/(xs.length-1),x:-Math.sign(x)*4.6,
    rx:6.5+.33*i,rz:16+i*1.5+(j%2)*1.6,aim:x};
}));
const fullRoute={rails,stop,cuts};
// Each short leg has a straight approach and two opposite open-water cuts.
// The markers, open water, animated animals and station use these same metres.
const shortRails=[
  {start:-60,end:88,x:0},{start:300,end:376,x:-4.8},
  {start:600,end:676,x:4.8},{start:900,end:1125,x:0}
];
const shortRoute={rails:shortRails,stop:990,cuts:
  [[4.4,-4.8],[4.7,-4.5],[-4.8,4.7]].map((xs,i)=>xs.map((x,j)=>({
    d:j?shortRails[i+1].start-76:shortRails[i].end+66,
    x:-Math.sign(x)*4.6,rx:6.28+i*.15,rz:15+j*1.4,aim:x
  })))
};
window.createCrossing=function(distance,clock,finish,sound,resume){
  const card=resume?.card===true,route=card?shortRoute:fullRoute;
  const {rails,stop,cuts}=route;
  let leg=clamp(resume?.leg||0,0,3), x=rails[leg].x,v=card?70/3.6:resume?.enter?resume.entrySpeed:0,u=0;
  let rescues=resume?.rescues||0,rescue=null;
  // A travelling fracture catches the train on the last sheet. Its
  // position is independent of the engine, so time spent coasting matters.
  let chase=false,chaseGap=0,chaseHelp=false,escaped=false;
  const crackVelocity=21.8;
  let reg=resume?.throttle||0,brake=resume?.pressure||0;
  let rail=true,rise=.26,stress=0,slip=0,wind=0,shield=resume?.shield||0,charge=0;
  let steam=resume?.steamPSI||0;
  let mode='drive',lost='',elapsed=0,clockAt=0,score=resume?.score||0,stars=resume?.stars?.slice()||[];
  let capture=0,flash=-10,flashKind='',award=0,peak=0,weak=0,dangerAt=-10;
  let startAt=card||resume?.enter?1:0,lastTick=-1,crackAt=-10,lastBrake=false,braking=false,view=resume?.view||'chase';
  let lastCatch=-10, missed=false, saved=null,fallSpeed=0,lean=1,alerted=-1;
  distance.value=leg?rails[leg].start+28:0;
  const d=()=>distance.value, railEnd=()=>rails[leg].end, next=()=>rails[leg+1];
  function checkpoint(){
    saved={leg,score,stars:stars.slice(),shield,view,run:resume?.run||null};
    if(card){saved.card=true;saved.rescues=rescues}
  }
  checkpoint();
  function setShield(n){if(!resume||resume.enter){shield=clamp(n,0,2);checkpoint()}}
  function mark(gold){
    award=gold?500:200;stars.push(gold);score+=award;
    flash=clock.value;flashKind=gold?'gold':'silver';if(!card)sound(gold?'gold':'chime');
    peak=0;
  }
  function lose(reason){
    if(mode!=='drive')return;
    mode=reason==='platform'?'overrun':'plunge';lost=reason;
    clockAt=clock.value;lean=(Math.sign(x)||Math.sign(u)||1);
    fallSpeed=v;reg=0;braking=false;
    sound(mode==='plunge'?'shatter':'miss');
  }
  function target(){
    if(leg===3)return {x:rails[3].x,d:stop,kind:'station'};
    const c=cuts[leg].find(c=>c.d+(card?13:5)>=d());
    if(c)return {x:c.aim,d:c.d,kind:'floe'};
    return {x:next().x,d:next().start,kind:'ramp'};
  }
  const angleOK=()=>Math.abs(u)<2.95;
  const speedOK=()=>card||Math.round(v*3.6)<=48;
  const onLine=()=>leg<3&&Math.abs(next().x-x)<=1.30;
  const catchable=()=>onLine()&&angleOK()&&speedOK();
  const stopDistance=()=>card?v*v/(2*3.7):v*v/(2*4.65)+v*.20;
  // Grip and wind vary across the first two sheets. Keep the variation
  // gentle and taper it off at each ramp so steering can take priority.
  function guidedSpeed(dt,power){
    const remaining=stop-d(),ramp=leg<3&&next().start-d()<48;
    const parking=leg===3&&remaining<=stopDistance()+v*dt;
    const boost=chase&&chaseHelp;
    if(boost)braking=false;
    const drifting=leg<2&&!ramp&&!braking&&!power;
    const coast=drifting?70+7.4*Math.sin((d()-14)/45):70;
    const goal=(boost?84:braking?62:power&&chase?82:power&&!ramp?76:coast)/3.6;
    const a=parking?-v*v/(2*Math.max(.001,remaining)):clamp((goal-v)*(drifting?.55:1.33),-1.85,boost?4.5:2.7);
    if(parking)braking=true;
    const opening=parking?0:clamp((a+.31+.0015*v*v+(rail?0:.19))/(3.6-.081*v));
    reg+=(opening-reg)*(1-Math.exp(-dt*3));
    brake+=(Number(braking)-brake)*(1-Math.exp(-dt*3.4));
    steam+=((1-brake)*reg*(3.6-.081*v)*60-steam)*(1-Math.exp(-dt*4.8));
    const before=v;
    v=Math.max(0,v+dt*a);
    distance.value+=dt*(before+v)*.5;
    if(chase){
      chaseGap+=dt*((before+v)*.5-crackVelocity);
      if(chaseGap<3.4&&!chaseHelp){
        if(!rescue)rescues++;
        chaseHelp=true;
      }
    }
    if(parking&&(stop-d()<=.005||v<.04)){distance.value=stop;v=0;reg=steam=0}
  }
  function assist(xAim,until,landing){
    // Act on the axle velocity, never teleport the locomotive. Give back
    // steering as soon as the last wheels clear the damaged sheet.
    rescue={x:xAim,until,landing};
    if(!(chase&&chaseHelp))rescues++;
    if(landing)missed=true;
    else peak=Math.max(peak,.7);
  }
  function update(dt,input){
    if(mode==='failed'||mode==='finished')return;
    clock.value+=dt;
    const t=clock.value;
    if(mode!=='drive'){
      const age=t-clockAt;
      if(mode==='arrival'){
        if(age>1.35){mode='finished';finish()}
      }else{
        v*=Math.exp(-dt*(mode==='plunge'?2.45:1.7));
        distance.value+=v*dt;u*=Math.exp(-dt*3);x+=u*dt;
        if(age>(mode==='plunge'?4.15:1.4)){mode='failed';sound('fail')}
      }
      return;
    }
    const keys=input.keys;
    braking=!!(input.brake||keys.has('ArrowDown')||keys.has('KeyS'));
    const power=!braking&&(input.thrust||keys.has('KeyW')||keys.has('ArrowUp')||!card&&keys.has('Space'));
    if(!startAt&&power){startAt=t;if(!leg)sound('whistle')}
    if(startAt)elapsed+=dt;
    if(card)guidedSpeed(dt,power);
    else{
      if(braking&&!lastBrake&&v>5)sound('whoosh');
      lastBrake=braking;
      reg+=(Number(!!power)-reg)*(1-Math.exp(-dt*(power?3.7:7)));
      brake+=(Number(braking)-brake)*(1-Math.exp(-dt*(braking?8:10)));
      const resistance=.31+.0015*v*v+(rail?0:.19);
      const pull=reg*(1-brake)*(3.6-.081*v);
      // Cylinder pressure downstream of the regulator, vented on braking.
      steam+=(Math.max(0,pull)*60-steam)*(1-Math.exp(-dt*4.8));
      const accel=pull-resistance-brake*(rail?4.25:3.36);
      v=clamp(v+dt*accel,0,25.5);
      distance.value+=v*dt;
      if(rail&&v>1&&Math.floor(d()/12)!==lastTick){
        lastTick=Math.floor(d()/12);sound('railTick');
      }
    }
    if(leg===3){
      if(d()>stop+10){lose('platform');return}
      if(v<.18&&Math.abs(d()-stop)<=(card?.005:10)){
        v=0;mode='arrival';clockAt=t;mark(Math.abs(d()-stop)<=5);sound('whistle');
      }
      return;
    }
    if(rail){
      if(d()<=railEnd())return;
      rail=false;capture=0;missed=false;
      if(card&&leg===2){chase=true;chaseGap=10.5}
      sound('crack');crackAt=t;
    }
    if(charge>0)charge=Math.max(0,charge-dt);
    const onto=d()-next().start;
    const off=d()-railEnd();
    rise=.26*(1-ease(off/6));
    // Lateral impulses have to overcome inertia. Even after letting go,
    // loaded wheels drift. Braking checks the slide without teleporting.
    wind=(leg===0?0:leg===1?.65:1.03)*Math.sin(off*.053+leg*.4)*clamp((30-onto)/55);
    const keyDir=Number(!!input.right||keys.has('KeyD')||keys.has('ArrowRight'))-
      Number(!!input.left||keys.has('KeyA')||keys.has('ArrowLeft'));
    const desired=keyDir||(input.active?clamp((input.x*8-x-.22*u)*.55,-1,1):input.sticks?.x||0);
    if(card){
      wind*=.42;
      if(rescue&&d()>rescue.until)rescue=null;
      if(!rescue&&onto>=0&&!catchable())assist(next().x,Infinity,true);
      if(!rescue&&onto<0){
        // Catch a wheel headed over the lip just before it goes through.
        // A small lookahead includes the inertia left after steering stops.
        const cut=cuts[leg].find(c=>c.d-d()<=32&&c.d-d()>=-10);
        if(cut&&Math.abs(x+u*.23-cut.x)<cut.rx+.88)assist(cut.aim,cut.d+13,false);
      }
    }
    const grip=card?(rescue?7.6:4.25+brake*2):(desired?3.05:2.45)+brake*4.8-clamp((v-12)/12)*.85;
    const speedFactor=clamp(v/6,.12,1);
    const aim=rescue?clamp((rescue.x-x)*2.32,-7.4,7.4):
      card&&capture>0?0:speedFactor*(desired*(6.95-1.55*brake)+wind);
    u+=(aim-u)*(1-Math.exp(-dt*grip));
    x+=u*dt;
    const edgeX=card?7.1:8.1;
    if(Math.abs(x)>edgeX){x=clamp(x,-edgeX,edgeX);u*=.18}
    slip=clamp(Math.abs(u)/9+Math.abs(aim-u)/14);
    // Weight samples both axles on both sides. An unsupported front corner
    // can be rescued. Losing both bogies opens a hole under the engine.
    let wet=0,edge=0;
    for(const c of cuts[leg]){
      if(c.d-d()>72||d()-c.d>30)continue;
      if(!card&&c.d-d()<54&&alerted!==c.d){alerted=c.d;sound('crack');crackAt=t}
      for(const dx of [-.91,.91])for(const dz of [-4,4]){
        const rr=((x+dx-c.x)/c.rx)**2+((d()+dz-c.d)/c.rz)**2;
        wet+=.25*clamp((1.06-rr)*3.2);
        edge+=.25*clamp((1.43-rr)*2);
      }
    }
    weak=card?Math.min(wet,.21):wet;
    const low=clamp((8.9-v)/5.4), high=card?0:clamp((v-18.5)/4.5);
    const load=low*.49+high*.64+wet*1.32+(edge-wet)*.21+Math.max(0,Math.abs(x)-7)*.43+slip*.036;
    const unsupported=onto>=0&&!catchable();
    if(onto>=0){
      if(catchable()){
        if(!capture&&!card)sound('crank');
        capture+=dt;
        x+=(next().x-x)*(1-Math.exp(-dt*5));u*=Math.exp(-dt*10);
        rise=.26*clamp(onto/6);
        if(capture>.30&&onto>=3.5){
          mark(!missed&&stress<.55&&onto<11);
          if(chase){chase=false;escaped=!chaseHelp}
          leg++;rail=true;rise=.26;x=rails[leg].x;u=0;wind=slip=weak=stress=peak=charge=0;
          rescue=null;v*=.96;lastCatch=t;sound('repair');checkpoint();return;
        }
      }else{
        capture=0;missed=true;
      }
    }
    // The narrow strip beside the ramp collapses as the tail passes.
    const harm=unsupported?.27+Math.min(.75,onto/60):load;
    const recovery=harm<.06?.235:0;
    stress=clamp(stress+dt*(charge>0?-.72:harm-recovery));
    peak=Math.max(peak,stress);
    if(card){
      stress=clamp(stress,0,.64);
      if(!rescue&&stress>.54){
        const goal=target();
        assist(goal.x,goal.kind==='ramp'?Infinity:goal.d+13,goal.kind==='ramp');
      }
    }
    if(!card&&stress>.4&&t-crackAt>1.1){crackAt=t;sound('crack')}
    if(stress>=.97&&shield&&charge<=0&&onto<0){
      shield--;charge=1.75;stress=.40;dangerAt=t;sound('shield');
    }
    if(!card&&(stress>=1||onto>48)){
      lose(onto>=0?'missed':wet>.1?'water':v<8?'stalled':v>18?'fast':'edge');
      return;
    }
    const pct=off/(next().start-railEnd());
    const n=stars.length-leg*3;
    if(n<2&&pct>=(n===0?.45:.85))mark(peak<.44);
  }
  function state(){
    const a=target(),remaining=stop-d(),diff=a.x-x,delta=a.d-d();
    const sink=lost&&lost!=='platform'?clamp((clock.value-clockAt)/3.7):0;
    const recent=clock.value-flash<1.2;
    return {
      crossing:true,view,stage:mode,rail,leg,legCount:3,metres:d(),remaining,routeLength:stop,
      ...(card?{card:true,rescues,assisting:!!rescue||chase&&chaseHelp,chase,chaseGap,chaseHelp,escaped,
        targetMin:chase?79:66,targetMax:chase?84:74,targetSpeed:chase?82:70}:{}),
      speed:Math.round(v*3.6),steamPSI:Math.round(steam),velocity:v,lateral:u,throttle:reg,braking,pressure:brake,slip,wind,
      playerX:x/8,targetX:a.x/8,offset:diff,targetType:a.kind,metresToTarget:delta,
      distanceToBreak:leg===3?null:railEnd()-d(),distanceToRail:leg===3?null:next().start-d(),
      stoppingDistance:stopDistance(),aligned:Math.abs(diff)<(a.kind==='floe'?2.2:1.30),
      catchable:catchable(),tooFast:!speedOK(),sliding:!angleOK(),catchProgress:capture/.30,
      stress,submerged:weak,sink,shield,protected:charge>0||!!rescue,shieldUsed:clock.value-dangerAt<1.7,
      progress:clamp(d()/stop),gold:stars.filter(Boolean).length,stars:stars.slice(),hits:stars.length,
      needed:10,score,result:recent?flashKind:'',award:recent?award:0,elapsed,
      recovered:clock.value-lastCatch<2.1,reason:lost,danger:stress>.48||mode==='plunge'||mode==='overrun',
      failed:mode==='failed',finished:mode==='finished',checkpoint:saved
    };
  }
  function frame(){
    const age=clock.value-clockAt, plunge=lost&&lost!=='platform';
    const sink=plunge?clamp(age/3.7):0;
    const breaks=[];
    for(const row of cuts)for(const c of row){
      const z=c.d-d();
      if(z< -43||z>165)continue;
      breaks.push({...c,stress:.3+.7*ease((104-z)/65)});
    }
    // A loaded sheet sags before the supporting ice actually fails.
    if(!rail&&stress>.04&&!plunge)breaks.unshift({x,d:d()+2,rx:3.3,rz:7.6,stress:stress*.91});
    return {x:x/8,vx:u/7,speed:v,yaw:clamp(u/Math.max(v,10),-.43,.43),slip,wind,
      chase,chaseGap,chaseHelp,escaped,shore:d()-rails[3].start+3,
      fracture:card?(chase?ease((d()-rails[2].end)/17):leg===3?1-ease((clock.value-lastCatch)/1.15):0):0,
      pressure:brake,steamPSI:steam,braking,throttle:reg,boosting:reg>.5,impulse:reg,rail,rise,
      fragility:stress,breaks,sink,lean,catchable:catchable(),travel:d(),fallSpeed,
      crash:plunge?ease(age/2.5):0,impact:plunge?Math.exp(-1.9*age):.06*stress,protected:charge>0||!!rescue,
      age:clock.value-flash,aftermath:age,view,target:target(),leg,weak};
  }
  // Sample the engine's path every metre, not every rendered frame.
  // Each trailing axle follows the driver's actual line across the ice.
  const trailX=card?new Float32Array(32).fill(x):null;
  const trailY=card?new Float32Array(32).fill(rise):null;
  function advance(dt,input){
    const before=d(),ax=x,ay=rise;
    update(dt,input);
    for(let s=Math.floor(before)+1;s<=d();s++){
      const part=(s-before)/(d()-before);
      trailX[s&31]=ax+part*(x-ax);
      trailY[s&31]=ay+part*(rise-ay);
    }
  }
  function tail(z){
    const q=d()-z,i=Math.floor(q),j=q-i;
    const read=a=>a[i&31]*(1-j)+a[(i+1)&31]*j;
    return {x:read(trailX),y:read(trailY)};
  }
  return {update:card?advance:update,state,frame,setShield,route,tail:card?tail:null,
    toggleView(){view=view==='chase'?'cab':'chase'}};
};
})();
