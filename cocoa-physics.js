// The spout takes time to open and drain. The cup and its free surface move
// independently in the accelerating reference frame of the dining car.
window.createCocoaPhysics=function createCocoaPhysics(){
  'use strict';
  const {abs,sin,exp,min,max}=Math;
  let t=0, flow=0, fill=0, sway=0, velocity=0, angle=0, angular=0;
  let blocked=false, spill=false, splash=0, splashSide=1, roll=0;
  function state(){
    return {fill,flow,flowing:flow>0,settled:!flow,spill,splash,splashSide,sway,angle,roll,angular};
  }
  function update(dt,held,pad){
    spill=false;
    if(!held)blocked=false;
    const keys=pad?.keys;
    const left=keys?.has('KeyA') || keys?.has('ArrowLeft');
    const right=keys?.has('KeyD') || keys?.has('ArrowRight');
    const brace=left||right;
    const steer=(right?1:0)-(left?1:0);
    const steps=max(1,Math.ceil(dt*120)),h=dt/steps;
    for(let i=0;i<steps;i++){
      t+=h;
      splash=max(0,splash-h/.93);
      const pouring=held&&!blocked;
      // Exact volume integral through an exponential valve. A full stream
      // adds about 4.5% of the cup after release, including liquid in flight.
      const target=pouring?1:0, k=pouring?14:6.8;
      const start=flow;
      flow=target+(start-target)*exp(-h*k);
      fill+=(target*h+(start-flow)/k)/3.2;
      if(!pouring&&flow<.025)flow=0;
      // Curves in the track, rocking suspension and the occasional rail joint.
      const curve=.105*sin(2.58*t)+.039*sin(4.41*t+.5)+.009*sin(11.2*t);
      const pull=curve*(brace ? .5 : 1)+steer*.052;
      const acceleration=94*(pull-sway)-(brace?15.3:9.1)*velocity;
      velocity+=h*acceleration;
      sway+=h*velocity;
      roll=-.21*sway-.038*velocity;
      // First sloshing mode of the bowl. A deeper cup oscillates faster.
      // The off-center incoming jet couples the cup motion back to the wave.
      const omega=7.7+2.1*fill;
      const slope=.72*pull-.027*acceleration-.15*flow*sway;
      angular+=h*(omega*omega*(slope-angle)-(brace?11.4:5.6)*angular);
      angle=max(-.152,min(.152,angle+h*angular));
      if(abs(angle)===.152 && angle*angular>0)angular=0;
      // A high crest can spill a little sooner, always above the gold band.
      if(fill+.22*abs(angle)>=1){
        spill=true;
        blocked=true;
        splashSide=angle>=0?1:-1;
        splash=1;
        angular=-1.37*splashSide;
        fill=.32;
        flow=0;
      }
    }
    return state();
  }
  return {update,state};
};
