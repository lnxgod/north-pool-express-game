// Walkable passenger coaches and toy hall. The camera, locomotion and
// collision volume stay live while the player chooses a route.
window.createExplore=function(canvas,chapter,sound,notify){
  const home=['sleep','train','morning'].includes(chapter);
  const T=THREE, workshop=chapter==='workshop', santa=chapter==='gift', dining=chapter==='cocoa', train=!home&&!workshop&&!santa;
  const V=(...a)=>new T.Vector3(...a),{sin,cos,atan2,hypot,abs,exp,min,max,PI}=Math;
  const clamp=(x,a=0,b=1)=>max(a,min(x,b));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x)), wrap=a=>atan2(sin(a),cos(a));
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene();scene.environment=makeProbe();
  const camera=new T.PerspectiveCamera(70,1,.045,180);
  const effects=createCameraEffects(renderer,camera,'interior');
  scene.add(camera);
  const room=home?createHomeJourney(T,scene,camera,chapter,sound,notify):(train?buildTrainInterior:buildWorkshopInterior)(T,scene);
  const tools=workshop||santa?window.createWorkshopTools?.(T,scene,true):null;
  const items=[],actors=[],trinkets=[],pool=new Set();
  let height=0,inspect=false;
  let [x,z,yaw]=santa?[0,-1.1,0]:dining?[0,-11.5,0]:room.start;
  let t=0,pitch=-.065,walk=0,walkAmp=0,vx=0,vz=0,lastFoot=0,turnTo=null,previousTouch=0;
  let trackStar=false;
  let time=workshop?64:dining?27:0, stage=0,active=true,note='',fadeNote=0;
  let doors=0,show=santa,near=null,focus=null,elapsed=0,shield=false,stepClock=0;
  const guide=document.getElementById('guide'),aim=document.getElementById('aim'),goal=document.getElementById('mission'),use=document.getElementById('take'),tip=document.getElementById('walktip'),reward=document.getElementById('reward');
  const dot=document.getElementById('stickDot'),stick=document.getElementById('stick');
  const point=new T.PointLight(0xffdc94,.28,1.2);scene.add(point);
  const aura=document.createElement('canvas');aura.width=aura.height=128;
  const g=aura.getContext('2d'),grad=g.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'#fff9bc');grad.addColorStop(.2,'#ffc34e88');grad.addColorStop(.6,'#ff973226');grad.addColorStop(1,'#ffb11e00');
  g.fillStyle=grad;g.fillRect(0,0,128,128);
  const glow=new T.CanvasTexture(aura);
  const gold=new T.MeshStandardMaterial({color:0xf7bf4f,metalness:.73,roughness:.28});
  function sparkle(at,r=.39){
    const a=new T.Sprite(new T.SpriteMaterial({map:glow,depthWrite:false,blending:T.AdditiveBlending,color:0xffec92,transparent:true}));
    a.scale.setScalar(r);a.position.copy(at);scene.add(a);
    return a;
  }
  function add(id,name,pos,mesh,reach=1.93){
    const item={id,name,pos:V(...pos),mesh,reach,found:false};
    items.push(item);
    if(mesh){
      mesh.position.copy(item.pos);scene.add(mesh);
      item.halo=sparkle(item.pos,.98);
      mesh.traverse(o=>{if(o.isMesh&&!o.material.transparent)o.castShadow=true});
    }
    return item;
  }
  function actor(id,name,x,z){
    const obj=makeRailActor(id);
    const item=add(id,name,[x,obj.height*.83,z],null,2.28);
    item.actor=obj;scene.add(obj.group);obj.group.position.set(x,0,z);actors.push(item);
    return item;
  }
  function pantry(i){
    const group=new T.Group();
    const color=[0x804026,0xffecd8,0x9f2010][i];
    const enamel=new T.MeshStandardMaterial({color,roughness:.3,metalness:.21});
    const cyl=(r,b,h,y,m)=>{
      const a=new T.Mesh(new T.CylinderGeometry(r,b,h,44),m);a.position.y=y;group.add(a);return a;
    };
    cyl(.109,.109,.28,0,enamel);
    for(const h of [-.133,-.095,.1,.138])cyl(.114,.114,.011,h,gold);
    cyl(.095,.116,.035,.16,gold);cyl(.026,.026,.035,.19,gold);
    const label=document.createElement('canvas');label.width=640;label.height=206;
    const c=label.getContext('2d');c.fillStyle='#ffe5a1';c.fillRect(0,0,640,206);
    c.strokeStyle='#a9702e';c.lineWidth=6;c.strokeRect(4,4,632,198);
    c.fillStyle='#502315';c.textAlign='center';c.font='bold 42px serif';
    for(const x of [160,480]){c.fillText('✦',x,76);c.fillText(['COCOA','VANILLA','CINNAMON'][i],x,132)}
    const map=new T.CanvasTexture(label);map.colorSpace=T.SRGBColorSpace;
    cyl(.110,.110,.154,0,new T.MeshStandardMaterial({map})).rotation.y=-PI/2;
    return group;
  }
  function makeStar(){
    const shape=new T.Shape();
    for(let i=0;i<16;i++){
      const r=i%2?.092:i%4?.166:.241;
      shape[i?'lineTo':'moveTo'](sin(i*PI/8)*r,cos(i*PI/8)*r);
    }
    shape.closePath();
    const mesh=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.04,bevelSize:.012,bevelThickness:.012,bevelSegments:3}),gold);
    return mesh;
  }
  const noise=new T.BufferGeometry(),dust=new Float32Array(1024*3);
  for(let i=0;i<dust.length;i+=3){
    dust[i]=(Math.random()-.5)*(train?4:17);dust[i+1]=Math.random()*(train?3.1:7.5);
    dust[i+2]=train?2-Math.random()*32:20*Math.random()-10;
  }
  noise.setAttribute('position',new T.BufferAttribute(dust,3));
  const motes=new T.Points(noise,new T.PointsMaterial({size:.042,color:0xffdf8d,map:glow,transparent:true,opacity:.40,depthWrite:false,blending:T.AdditiveBlending}));
  scene.add(motes);
  let june,chef,father,lantern,gate;
  if(home){motes.visible=false}else if(train){
    if(!dining)add('ticket','Golden ticket',[-1.27,.77,-4.5],worldKeepsake('ticket'));
    june=actor('june','Captain June',-.31,dining?-6:-3.35);
    chef=actor('chef','Cocoa chef',.21,-26.2);
    for(const [i,name] of ['Cocoa','Vanilla','Cinnamon'].entries()){
      const obj=add(['cocoa','vanilla','cinnamon'][i],name,[i===1?-1.26:1.26,1.067,-16.75-i*3.25],pantry(i));
      if(!dining){obj.halo.visible=false;obj.decor=true}
    }
  }else if(workshop){
    const toy=worldKeepsake('engine');
    const parts=toy.children.slice();
    for(const [i,[a,b]] of [[-5,5.2],[5,-4.4],[-5,-4.4]].entries()){
      const part=parts[i],obj=new T.Group();obj.add(part);
      part.scale.setScalar([.202,.225,.27][i]);
      const box=new T.Box3().setFromObject(part);
      part.position.sub(box.getCenter(V()));
      add(['wheels','boiler','cab'][i],['Wheels','Boiler','Cab'][i],[a,1.28,b],obj,2.18);
    }
    add('star','Shield star',[5,1.29,5.2],makeStar(),2.19);
    add('bench','Workbench',[0,1.24,1],null,2.5);
  }else{
    father=actor('santa','Santa',0,-12.25);
    gate=new T.PointLight(0xffb248,0,9);gate.position.set(0,2.0,-9.5);scene.add(gate);
    lantern=worldKeepsake('bell');lantern.scale.setScalar(.081);scene.add(lantern);
    const shine=sparkle(V(),.72);trinkets.push(shine);
    const gifts=worldKeepsake('engine');gifts.position.set(0,1.25,1);gifts.scale.setScalar(.295);scene.add(gifts);
  }
  const passengers=train?createPassengers(T,scene,camera,sound,stop,glow):null;
  // A small, warm bounce fills the faces independently of the room fixtures.
  const faceLamp=new T.PointLight(0xffe3c7,1.15,3.8);
  if(!workshop&&!home)scene.add(faceLamp);
  function resize(){
    camera.aspect=innerWidth/innerHeight;
    renderer.setPixelRatio(min(2,devicePixelRatio||1,Math.sqrt(3250000/(innerWidth*innerHeight))));
    renderer.setSize(innerWidth,innerHeight,false);
    effects?.resize();
  }
  function direction(item){return wrap(atan2(item.pos.x-x,z-item.pos.z)-yaw)}
  function distance(item){return hypot(item.pos.x-x,item.pos.z-z)}
  function targets(){
    if(home)return room.targets();
    if(santa)return [father];
    if(workshop)return stage>=3?[items[4],...(!shield&&time>0?[items[3]]:[])]:items.slice(0,4).filter(a=>!a.found&&(a.id!=='star'||time>0));
    if(dining)return stage===3?[chef]:items.slice(2).filter(a=>!a.found);
    return [stage?june:items[0]];
  }
  const tasks=['Find the part that rolls on rails','Find the part that makes steam','Find a seat for the engineer','Bring the pieces to the workbench'];
  function refresh(){
    const list=targets().sort((a,b)=>distance(a)-distance(b));
    const seekStar=trackStar&&time>0&&!shield;
    near=list.find(a=>(!seekStar||a.id==='star')&&distance(a)<=a.reach && (Math.abs(direction(a))<1.98||distance(a)<1.45));
    focus=home?room.choose(near,list):near||(workshop?items[seekStar?3:stage<3?stage:4]:list[0]);
    point.visible=!!focus?.mesh;
    if(point.visible)point.position.copy(focus.mesh.position).y+=.22;
  }
  function noteText(str){note=str;fadeNote=t+2.35}
  function useObject(){
    if(show||!active||home&&room.locked()||passengers?.busy())return;
    refresh();
    if(!near){turnTo=focus;noteText(matchMedia('(pointer:coarse)').matches?'Use the left stick to get closer':'Walk closer with W or ↑');return}
    if(home){
      const event=room.use(near);turnTo=null;
      if(room.locked())stop();refresh();return event;
    }
    if(near.actor||near.id==='bench'){
      active=false;sound('page');return {end:near.id,shield,elapsed};
    }
    if(near.id==='star'){
      shield=true;sound('shield');noteText(stage===3?'Flight shield won!':'Collect all three parts before time runs out!');
    }else{
      if(workshop&&near!==items[stage]){
        sound('miss');time=max(0,time-6);
        if(!time)shield=false;
        noteText(time?'Wrong piece!  −6 seconds':'Wrong piece. Follow the clue above.');return;
      }
      sound('chime');stage++;
      if(dining&&stage===3&&time>0){shield=true;noteText('Quick service!  Ice shield won')}
      else if(workshop&&stage===3&&shield){sound('shield');noteText('Flight shield won!')}
      else noteText(near.name+' collected');
    }
    near.found=true;near.mesh.visible=false;near.halo.visible=false;turnTo=null;
    refresh();return {pickup:true,item:stage};
  }
  const radius=.242;
  function allowed(a,b){
    if(home&&!room.allowed(a,b))return false;
    const [l,n,r,s]=room.bounds;
    if(a<l+radius||a>r-radius||b<n+radius||b>s-radius)return false;
    for(const [x0,z0,x1,z1] of room.obstacles){
      if((a-clamp(a,x0,x1))**2+(b-clamp(b,z0,z1))**2<radius*radius)return false;
    }
    return actors.every(o=>(a-o.pos.x)**2+(b-o.pos.z)**2>(santa?.615:.438)**2);
  }
  let joystick=null,look=null,strafe=0,forward=0;
  function stop(){
    if(home)room.throttle(false);
    joystick=look=null;strafe=forward=vx=vz=0;
    dot.style.transform='';stick.classList.remove('used');
  }
  function touch(e){
    const id=e.pointerId,px=e.clientX,py=e.clientY;
    if(show||!active||home&&room.locked()||passengers?.busy())return;
    const rect=stick.getBoundingClientRect();
    const joy=(e.pointerType==='touch'&&px<innerWidth*.39&&py>innerHeight*.33)||hypot(px-rect.x-rect.width/2,py-rect.y-rect.height/2)<rect.width*.7;
    if(joy&&!joystick){
      const origin=e.pointerType==='touch'?[px,py]:[rect.x+rect.width/2,rect.y+rect.height/2];
      joystick={id,x:origin[0],y:origin[1]};stick.classList.add('used');
      move(e);
    }else if(!look)look={id,x:px,y:py,moved:0};
    canvas.parentElement.setPointerCapture(id);
  }
  function move(e){
    if(e.pointerId===joystick?.id){
      const dx=e.clientX-joystick.x,dy=e.clientY-joystick.y,len=max(36,hypot(dx,dy));
      strafe=dx/len;forward=-dy/len;
      dot.style.transform='translate('+strafe*30+'px,'+(-forward*30)+'px)';
    }
    if(e.pointerId===look?.id){
      const dx=e.clientX-look.x,dy=e.clientY-look.y;look.x=e.clientX;look.y=e.clientY;look.moved+=abs(dx)+abs(dy);
      turnTo=null;
      const scale=3/min(820,innerWidth);
      yaw=wrap(yaw+dx*scale);pitch=clamp(pitch-dy*scale,-1.22,1.18);previousTouch=t;
    }
  }
  function lift(e){
    if(passengers&&joystick?.id===e.pointerId&&e.type==='pointerup'&&hypot(e.clientX-joystick.x,e.clientY-joystick.y)<6){
      const tap=passengers.tap(e.clientX,e.clientY);
      if(tap)return false;
    }
    if(e.pointerId===joystick?.id){joystick=null;forward=strafe=0;dot.style.transform='';stick.classList.remove('used')}
    if(e.pointerId===look?.id){
      const tap=look.moved<7&&e.type==='pointerup';
      look=null;
      if(tap&&passengers?.tap(e.clientX,e.clientY))return false;
      if(tap&&near)return true;
    }
    return false;
  }
  function march(dt,{keys,sticks}){
    const has=k=>Number(keys.has(k));
    const turn=has('ArrowRight')-has('ArrowLeft')||sticks?.rx;
    if(sticks?.rx||sticks?.ry){turnTo=null;previousTouch=t}
    if(turn){yaw=wrap(yaw+turn*dt*1.98);turnTo=null}
    const tilt=has('KeyI')-has('KeyK')||-(sticks?.ry||0);
    pitch=clamp(pitch+dt*tilt*1.45,-1.22,1.18);
    if(turnTo){
      const angle=direction(turnTo);
      yaw=wrap(yaw+angle*(1-exp(-dt*9)));
      pitch+=(atan2(turnTo.pos.y-1.45,distance(turnTo))-pitch)*(1-exp(-dt*7));
      if(abs(angle)<.014)turnTo=null;
    }
    const f=forward+has('KeyW')+has('ArrowUp')-has('KeyS')-has('ArrowDown')-(sticks?.y||0);
    const side=strafe+has('KeyD')-has('KeyA')+(sticks?.x||0);
    const speed=(keys.has('ShiftLeft')||keys.has('ShiftRight')?4.85:train?2.86:3.48)/max(1,hypot(side,f));
    const amp=1-exp(-dt*16);
    vx+=((f*sin(yaw)+side*cos(yaw))*speed-vx)*amp;
    vz+=((-f*cos(yaw)+side*sin(yaw))*speed-vz)*amp;
    const ox=x,oz=z;
    if(allowed(x+vx*dt,z))x+=vx*dt;
    if(allowed(x,z+vz*dt))z+=vz*dt;
    const d=hypot(x-ox,z-oz);
    walk+=d*4.12;walkAmp+=(min(1,d/(dt*2.8+.00001))-walkAmp)*amp;
    if(walk-lastFoot>PI){if(!home||room.stepSound())sound('step');lastFoot=walk}
    if(d>.007&&t-previousTouch>2&&abs(pitch)>.42&&!turnTo)pitch*=exp(-dt*1.7);
  }
  // Short-card visitors move freely along the dining aisle. Keep the
  // original full journey navigation and its ingredient hunt separate.
  let aisle=false;
  function openAisle(){
    if(aisle)return;
    aisle=true;x=0;z=-14.99;yaw=0;pitch=-.062;
    for(const item of items)if(item.halo)item.halo.visible=false;
  }
  function stepAisle(dt,pad){
    const has=k=>Number(pad.keys.has(k));
    const turn=has('ArrowRight')+has('KeyD')-has('ArrowLeft')-has('KeyA');
    const advance=has('ArrowUp')+has('KeyW')-has('ArrowDown')-has('KeyS');
    const f=clamp(advance+(pad.walk||0),-1,1),side=clamp(turn+(pad.look||0),-1,1);
    vz+=(-2.85*f-vz)*(1-exp(-dt*14));
    const old=z;
    z=clamp(z+dt*vz,-22.46,-14.99);
    yaw=clamp(yaw+side*dt*1.94,-1.31,1.31);
    if(f&&!side)yaw*=exp(-dt*3.4);
    walk+=abs(z-old)*4.12;
    walkAmp+=(clamp(abs(z-old)/max(dt*2.85,.0001))-walkAmp)*(1-exp(-dt*12));
    if(walk-lastFoot>PI){sound('step');lastFoot=walk}
  }
  function aisleTargets(){
    if(!aisle||passengers.busy())return [];
    camera.updateMatrixWorld();
    return passengers.seats().map(({name,x:seat,z:row,y:eye},index)=>{
      const a=V(seat,eye,row).project(camera),b=V(seat,eye+.38,row).project(camera);
      return {index,name,x:(a.x+1)*innerWidth*.5,y:(1-a.y)*innerHeight*.5,
        top:(1-b.y)*innerHeight*.5,depth:z-row,
        visible:a.z<1&&a.z>-1&&abs(a.x)<1.07&&abs(a.y)<1};
    });
  }
  let speaker=null,shot=0,voice=0;
  function portrait(id){
    active=false;
    stop();
    speaker=actors.find(a=>a.id===id);
    speaker.actor.group.rotation.y=0;
    update(0,{keys:new Set()});
  }
  function update(dt,pad){
    if(speaker){
      shot+=dt;
      voice+=(score.articulation()-voice)*(1-exp(-dt*17));
    }
    t+=dt;if(!home)room.update(t,dt);tools?.update(t);
    if(!show&&active&&(!home||!room.locked())&&!inspect&&!passengers?.busy()){
      if(aisle)stepAisle(dt,pad);else march(dt,pad);
      if(walk>.35){
        elapsed+=dt;
        if(time>0&&(!shield||workshop&&stage<3)){
          time=max(0,time-dt);
          if(!time){shield=false;noteText('Bonus expired. Keep going!')}
        }
      }
    }
    if(home)height=room.update(t,dt,{x,z,yaw,distance:walk/4.12,wake(){x=-.49;z=.82;yaw=0;pitch=-.065;stop();turnTo=null}},pad.keys);
    if(santa){
      if(stepClock===0&&t>.18){stepClock=1;sound('crank')}
      if(stepClock===1&&t>1.04){stepClock=2;sound('finish')}
      doors=smooth((t-.45)/2.28);room.openDoors(doors);
      gate.intensity=doors*(5+34*exp(-((t-2)**2)*.78));
      if(show&&t>6.62)show=false;
    }
    for(const a of actors){
      const obj=a.actor,oldZ=a.pos.z;
      if(a===june&&!dining&&!speaker)a.pos.z=-3.35-6.92*smooth((t-.71)/8.4);
      if(a===father)a.pos.z=-12.25+4.98*smooth((t-1.36)/5.12);
      const speed=(a.pos.z-oldZ)/max(.001,dt),body=obj.group;
      const diff=wrap(atan2(x-a.pos.x,z-a.pos.z)-body.rotation.y);
      const theta=speed<-.13?PI:atan2(x-a.pos.x,z-a.pos.z);
      if(a===speaker||a===june&&t<.84)body.rotation.y=0;
      else body.rotation.y+=wrap(theta-body.rotation.y)*(1-exp(-dt*4));
      body.position.set(a.pos.x,0,a.pos.z);
      const greeting=a===speaker?(a===father?1.41:.58)+sin(shot*2.7)*.17
        :(1-smooth((distance(a)-1.25)/2.25))*.66+(a===father?smooth((t-5)/1.8)*.43:0);
      obj.update(t,dt,speed,a===speaker?.04:diff,a===speaker?voice:0,greeting);
      if(a===father){
        obj.grip(lantern.position).y-=.068;
        lantern.rotation.set(.045*sin(4*t),body.rotation.y+.4,.12*sin(4.45*t));trinkets[0].position.copy(lantern.position);
      }
    }
    for(const [i,item] of items.entries()){
      if(!item.mesh||item.found)continue;
      item.mesh.rotation.y=item.id==='ticket'?.77+sin(t)*.14:workshop?t*.65+i:.14*sin(1.7*t+i);
      item.mesh.position.y=item.pos.y+.03*sin(t*2.86+i);
      item.halo.material.opacity=.61+.23*sin(t*3+i);
    }

    motes.position.y=.16*sin(t*.55);motes.position.x=.12*cos(t*.31);
    camera.position.set(x+.015*sin(walk)*walkAmp,1.454+height+.023*walkAmp*sin(2*walk)+.004*cos(t*2.4),z);
    camera.rotation.set(pitch,-yaw,-.009*walkAmp*sin(walk),'YXZ');
    let fov=70;
    if(show){
      const p=smooth((t-1.1)/3.3),back=smooth((t-4.55)/2.07);
      camera.position.set(-.84*p*(1-back),1.45-.52*p*(1-back),z-3.66*p*(1-back));
      camera.lookAt(0,1.52-.19*p,-10+2.72*p);
      fov-=23*p*(1-back);
    }
    if(speaker){
      const who=speaker.pos,push=smooth(shot/6),h=speaker.actor.height;
      const phone=santa?clamp((.87-camera.aspect)*2.5):0;
      const y0=santa?1.36:dining?1.31:1.22;
      camera.position.set(who.x+(santa?-.21:.082)+.085*push-.24*phone,y0+.06,who.z+(santa?2.13:1.62)-.16*push+.86*phone);
      camera.lookAt(who.x-(santa?.084+.205*phone:0),h*.73-.12*phone,who.z);
      fov=santa?43:46;
      faceLamp.intensity=santa?1.66:2.45;
    }
    camera.fov=aisle?clamp(2*atan2(.68,camera.aspect)*180/PI,63,111):fov+max(0,1-camera.aspect)*22;
    if(home)room.view(camera,t,dt);
    if(inspect){
      const towards=workshop?V(0,.96,1):santa?V(1.6,1.5,-9):V(0,1.4,dining?-23:-14);
      if(!home){
        camera.position.copy(workshop?V(.18,1.63,2.68):santa?V(0,1.3,-5.48):V(0,1.29,dining?-25:-8.36));
        camera.lookAt(towards);
      }
    }
    camera.updateProjectionMatrix();
    passengers?.update(t,dt,active&&!speaker&&!inspect);
    if(passengers?.busy())camera.updateProjectionMatrix();
    faceLamp.position.set(camera.position.x+.27,1.98,camera.position.z-.15);
    if(aisle)point.visible=false;else refresh();
  }
  function draw(){
    if(effects)effects.render(scene,t);else renderer.render(scene,camera);
    if(aisle||!focus||speaker||inspect||passengers?.busy())return;
    guide.hidden=show||!!near?.actor;stick.hidden=show;aim.hidden=show||!!near?.actor;
    use.hidden=show||!near;
    if(!home){
    if(!use.hidden)use.textContent=(near.actor?'Meet ':near.id==='bench'?'Use ':'Take ')+near.name;
    const label=show?'The clock strikes midnight':santa?'Meet Santa':workshop?tasks[stage]:dining?stage===3?'Bring the tins to the chef':'Gather the cocoa tins  ·  '+stage+'/3':stage?'Show June your ticket':'Find your golden ticket';
    goal.textContent=label;
    const seek=workshop&&time>0&&!shield;
    reward.disabled=!seek;
    reward.textContent=show?'':shield&&stage===3?'◆  Shield secured':time>0?Math.ceil(time)+'s  ·  '+(workshop?shield?'◆  Finish to keep the shield':trackStar?'Return to the toy hunt':'Find the shield star':'Ice shield bonus'):'';
    tip.textContent=show?'':t<fadeNote?note:near?'Tap the prompt or press E':t<9||walk<1?'WASD to walk  ·  Drag to look  ·  E to use':workshop?'Follow the star  ·  E to face the next clue':dining?'Search the tables and follow the star':'Look for the star  ·  E to face it';
    if(matchMedia('(pointer:coarse)').matches&&!(t<fadeNote)&&!show)tip.textContent=near?'Tap to interact':'Use the left stick to move  ·  Drag to look';
    }else room.hud(near);
    const q=focus.pos.clone();q.y+=focus.actor?.7:.35;q.project(camera);
    const angle=direction(focus);
    let left=q.x*.5+.5,top=-q.y*.5+.5;
    if(q.z>1||q.z< -1||abs(angle)>1.52){left=angle<0?.09:.91;top=.48}
    const off=left<.095||left>.905;
    guide.style.left=clamp(left,.095,.905)*100+'%';
    guide.style.top=clamp(top,.23,.68)*100+'%';
    guide.firstElementChild.textContent=off?(left<.5?'‹':'›'):'✦';
    guide.setAttribute('aria-label',(near?'Interact with ':'Face ')+focus.name);
    guide.lastElementChild.textContent=near?'':focus.name+' · '+Math.ceil(distance(focus))+' m';
    guide.classList.toggle('edge',off);
  }
  function state(){
    return {position:[x,z],yaw,pitch,stage,time,shield,intro:show,doors,near:near?.id,objective:focus?.id,actors:actors.map(a=>({name:a.id,x:a.pos.x,z:a.pos.z})),points:targets().map(a=>({id:a.id,x:a.pos.x,z:a.pos.z,range:a.reach})),bounds:room.bounds,obstacles:room.obstacles,...(home?room.state():{}),...(passengers?.state()||{})};
  }
  function dispose(){
    stop();
    scene.traverse(o=>{
      if(o.geometry)pool.add(o.geometry);
      if(o.skeleton)pool.add(o.skeleton);
      if(o.isInstancedMesh)pool.add(o);
      if(o.shadow)pool.add(o.shadow);
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        if(!m)continue;
        pool.add(m);
        for(const val of Object.values(m))if(val?.isTexture)pool.add(val);
      }
    });
    tools?.dispose();passengers?.dispose();room.dispose?.();pool.add(scene.environment);
    for(const r of pool)r?.dispose();
    effects?.dispose();renderer.resetState();
    // The next scene reuses this canvas and allocates a volume texture.
    const gl=renderer.getContext();
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    renderer.dispose();
  }
  resize();update(0,{keys:new Set()});
  function faceStar(){
    if(home){room.toggle();refresh();turnTo=focus;return}
    if(!workshop||!time||shield)return;
    trackStar=!trackStar;refresh();turnTo=focus;
    if(!trackStar){noteText('Follow the toy part clue');return}
    noteText('Pick up the star and all three parts to earn a flight shield');
  }
  function closeup(value){
    inspect=value;
    if(!value&&home)room.resume();
    if(!value)active=true;
    stop();
  }
  return {update,draw,state,openAisle,aisleTargets,faceStar,closeup,key:passengers?.key||room.key,guestView:passengers?.guestView,speakGuest:passengers?.speakGuest,voiceKey:passengers?.voiceKey,throttle:room.throttle,portrait,useObject,touch,move,lift,stop,resize,dispose,face:()=>{turnTo=focus}};
};
