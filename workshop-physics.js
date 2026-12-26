// Small mechanics share the same 60 Hz fixed substeps as the rides.
function createPendulum(kind,index=0){
  const punch=kind==='punch',strength=punch?8.8+index*1.47:5.3+index*.6;
  const length=punch?1.32:1.58;
  const m={kind,index,angle:(index%2?-1:1)*(punch?.54:.63),omega:0,x:0,vx:0,
    aligned:false,misses:0,pressed:0,cool:0,mode:'hanging',height:1.04,vy:0,time:0};
  function step(dt,pad){
    m.time+=dt;
    m.pressed=Math.max(0,m.pressed-dt*5.1);
    m.cool=Math.max(0,m.cool-dt);
    if(m.mode==='hanging'){
      // An impulse restarts the swing if the player has held the brake.
      const hold=pad.keys.has('ArrowDown')||pad.keys.has('KeyS');
      const friction=hold?4.7:.042;
      m.omega+=(-strength*Math.sin(m.angle)-m.omega*friction)*dt;
      m.angle+=m.omega*dt;
      m.x=Math.sin(m.angle)*length;
      m.vx=Math.cos(m.angle)*m.omega*length;
      m.height=(punch?0:.92)+(1-Math.cos(m.angle))*length;
      if(!punch){
        const fall=Math.sqrt(2*m.height/14);
        m.land=m.x+m.vx*.19*fall;
      }
      m.aligned=Math.abs(punch?m.x:m.land)<(punch?.31:.35)+Math.min(m.misses,4)*.063;
    }else if(m.mode==='falling'){
      m.x+=m.vx*dt;m.vy-=14*dt;m.height+=m.vy*dt;
      m.angle*=Math.exp(-dt*4);
      if(m.height<=0){
        m.height=0;
        if(Math.abs(m.x)<.35+Math.min(m.misses,4)*.063){
          m.mode='snapped';m.vx=0;m.x=0;return 'fit';
        }
        m.mode='bounce';m.vy=-m.vy*.47;m.vx*=.43;m.misses++;return 'miss';
      }
    }else if(m.mode==='bounce'){
      m.vy-=14*dt;m.height+=m.vy*dt;m.x+=m.vx*dt;m.angle+=dt*m.x*1.5;
      if(m.height<=0){
        m.mode='hanging';m.omega=0;m.angle=Math.sign(m.x)*.57;
      }
    }
  }
  function press(){
    if(m.cool>0||m.mode!=='hanging')return;
    if(!punch){m.mode='falling';m.vx*=.19;m.vy=0;return 'drop'}
    m.pressed=1;m.cool=.23;
    if(!m.aligned){m.omega*=-.54;m.misses++;return 'miss'}
    return 'hit';
  }
  step(0,{keys:new Set()});
  return {state:m,step,press};
}

// The hand moves the suspension point. A loose clapper lags behind the
// swinging shell. Only a fast enough contact with the rim will ring it.
function createBellSwing(){
  const m={kind:'bell',angle:0,omega:0,inner:0,velocity:0,pull:0,impact:0,holding:false,rings:0};
  const limit=(x,a)=>Math.max(-a,Math.min(x,a));
  function step(dt,pad){
    const keys=pad.keys,direction=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
    const held=keys.has('Space')||keys.has('Enter')||pad.active||direction!==0;
    const target=pad.active?limit((pad.x-m.origin)*2.65+m.base,.96):direction?.94*direction:.96;
    const torque=held?(target-m.angle)*87-12.1*m.omega:0;
    const drive=torque-17*Math.sin(m.angle)-m.omega*1.12;
    // Letting go after a full pull flicks the clapper toward the raised
    // rim. A slow drag can leave it out of phase with the shell, so use
    // the energy stored by the pull as a minimum launch speed.
    if(!held&&m.holding&&m.pull>.7){
      const side=Math.sign(m.angle);
      m.velocity=side*Math.max(m.velocity*side,3.4*m.pull+.8);
    }
    m.omega+=dt*drive;m.angle+=dt*m.omega;m.angle=limit(m.angle,1.06);
    const before=m.inner;
    m.velocity+=dt*(-41*Math.sin(m.inner)-m.velocity*2.7-(held?.59:1.11)*drive);
    m.inner+=dt*m.velocity;
    m.pull=held?Math.min(1,Math.abs(m.angle)/.68):0;
    m.holding=held;
    m.impact=Math.max(0,m.impact-dt*1.47);
    if(Math.abs(m.inner)>.285){
      const energy=Math.abs(m.velocity);
      m.inner=limit(m.inner,.285);m.velocity*=-.36;
      if(energy>1.14&&!held&&!m.impact&&Math.abs(before)<=.285){
        m.rings++;m.impact=1;return 'ring';
      }
    }
  }
  function grab(x){m.origin=x;m.base=m.angle}
  grab(0);return {state:m,grab,step};
}
