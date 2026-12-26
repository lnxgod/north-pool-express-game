// Free movement from the model railway through the front door and onto
// the coach. The bedroom, porch, station and stairs use one coordinate system.
function createHomeJourney(T,scene,camera,chapter,sound,notify){
  const $=id=>document.getElementById(id);
  const {min,max,abs,cos,sin,hypot,PI}=Math;
  const clamp=(n,a=0,b=1)=>max(a,min(b,n)),smooth=n=>clamp(n)**2*(3-2*clamp(n));
  const vec=(...a)=>new T.Vector3(...a),morning=chapter==='morning',direct=chapter==='train';
  const room=buildBedroom(T,scene,morning);
  const status={door:0,dark:+direct,boots:direct||morning,power:0,speed:0,lap:0,gift:0,green:false};
  const points={},add=(id,name,xyz,verb,reach=1.9)=>{
    points[id]={id,name,pos:vec(...xyz),verb,reach};
    return points[id];
  };
  add('rail','Model railway',room.points.rail,morning?'Play together':'Drive the little engine',2.15);
  add('bed','Bed',room.points.bed,'Turn off the lamp and sleep',2.22);
  add('boots','Winter boots',room.points.boots,'Put on boots',1.88);
  add('door','Front door',room.points.door,'Open the door',1.75);
  add('present','Ribboned present',room.points.present,'Untie the ribbon',1.95);
  add('porch','Front path',[0,.5,-6.15],'',0);
  add('steps','Carriage steps',[0,1.13,-21.52],'',0);
  add('inside','Carriage',[0,2.15,-24.2],'',0);
  const obstacles=[...room.obstacles,[-4.73,-4.14,-.79,-3.94],[.79,-4.14,4.73,-3.94],
    [-4.73,-4,-4.47,4.65],[4.47,-4,4.73,4.65],[-4.73,4.47,4.73,4.7]];
  const start=direct?[0,-2.57,0]:room.start;
  const bounds=[-14,-24.65,14,5];
  const parcels=[],printPool=[];
  let village,express,board,stage=morning?'present':direct?'door':'rail',age=0,trainTime=0,clock=0,open=0;
  let speed=0,lap=0,zoom=0,stopAt=.68,served=0,overshot=0,lastClick=0,cool=0,hold=false;
  let recovered=0,deadline=0,guard=false,foot=0,arrivedCue=false;
  let previousFloor=0,otherStatus='',otherUntil=0;
  const target=new T.Group();room.group.add(target);
  const mk=(root,geo,mat,x,y,z)=>{
    const o=new T.Mesh(geo,mat);o.position.set(x,y,z);root.add(o);return o;
  };
  const metal=(color,metalness=.45,roughness=.39)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const gold=metal(0xffcd57,.7),paper=metal(0xa42127,.21),letters=metal(0xf9ecbc,.05);
  const glow=new T.MeshBasicMaterial({color:new T.Color(1.8,.91,.17)});
  for(let i=0;i<18;i++)mk(target,new T.SphereGeometry(.021,9,7),glow,0,0,0);
  function setStop(){
    target.children.forEach((o,i)=>{
      const edge=i%2?1:-1;
      const q=stopAt+((i>>1)/8-.5)*2*windowWidth();
      o.position.copy(room.trackPoint(q));
      const along=room.trackPoint(q+.001).sub(o.position).normalize();
      o.position.addScaledVector(vec(along.z,0,-along.x),.165*edge);o.position.y+=.027;
    });
  }
  function windowWidth(){return (morning?.063:.082)+min(overshot,2)*.015}
  function setStage(id){
    stage=id;age=0;hold=false;
    $('throttle').hidden=id!=='drive';
    $('toyGauge').hidden=id!=='drive';
    $('walk').dataset.task=id;
    if(id==='drive'){
      stopAt=morning?.36:.68;
      setStop();sound('crank');
    }
    if(id==='wiring'){
      board??=createSignalBox(T,camera,sound);
      board.show(true);
    }else board?.show(false);
  }
  function note(str,seconds=2.65){otherStatus=str;otherUntil=clock+seconds}
  function makeParcel(id,x,z){
    const mesh=new T.Group();village.group.add(mesh);mesh.position.set(x,.335,z);mesh.rotation.y=x*.57;
    const box=(w,h,d,m,x=0,y=0,z=0)=>mk(mesh,new T.BoxGeometry(w,h,d),m,x,y,z);
    box(.58,.50,.5,paper).castShadow=true;box(.596,.093,.523,paper,0,.216);
    box(.077,.55,.529,gold);box(.608,.549,.071,gold);
    for(const side of [-1,1]){
      const loop=mk(mesh,new T.TorusGeometry(.10,.021,7,20),gold,.091*side,.319,0);
      loop.scale.y=.5;loop.rotation.z=side*.45;
    }
    box(.15,.076,.013,letters,.128,.117,.259);
    const ring=mk(mesh,new T.TorusGeometry(.574,.014,7,42),glow,0,-.289,0);ring.rotation.x=-PI/2;
    const star=mk(mesh,new T.OctahedronGeometry(.096),glow,0,.68,0);star.scale.y=1.82;
    const item=add(id,'Lost parcel',[x,.68,z],'Rescue parcel',1.95);
    parcels.push({item,mesh,star,found:false});
  }
  function outdoors(){
    if(village)return;
    village=buildSnowVillage(T,scene,false);
    obstacles.push(...village.obstacles);
    add('switch','Signal box',village.points.switch,'Repair the signal',2.14);
    makeParcel('east',5,-10);makeParcel('west',-7,-12);
    const snow=metal(0x8194ac,.02,.99),sole=new T.CircleGeometry(.097,12);
    for(let i=0;i<55;i++){
      const p=mk(village.group,sole,snow,0,0,0);
      p.scale.y=1.65;p.rotation.order='YXZ';p.rotation.x=-PI/2;p.visible=false;
      printPool.push(p);
    }
    express=buildBoardingTrain(T,scene,sound);
  }
  if(direct)outdoors();
  function allowed(a,b){
    if(b<-21.28)return open>.89&&abs(a)<.628;
    if(b< -20.92&&abs(a)>.63&&abs(a)<1.02)return false;
    if(status.door<.77&&b< -3.62)return false;
    return true;
  }
  function targets(){
    if(['parcels','steps'].includes(stage)){
      const pending=parcels.filter(p=>!p.found&&deadline>0).map(p=>p.item);
      return [points.steps,...pending];
    }
    if(stage==='drive'||stage==='end')return [points.rail];
    if(stage==='wiring')return [points.switch];
    if(stage==='sleeping')return [points.bed];
    if(stage==='aboard')return [points.inside];
    if(stage==='bell')return [points.present];
    return [points[stage]];
  }
  function choose(near,list){
    if(near)return near;
    if(stage==='parcels')return list.find(p=>p.id!=='steps')||points.steps;
    if(stage==='steps')return points.steps;
    return list[0];
  }
  function toggle(){
    if(deadline>0&&!guard&&(stage==='steps'||stage==='parcels'))setStage(stage==='steps'?'parcels':'steps');
  }
  function use(item){
    if(!item||!item.verb)return;
    switch(item.id){
      case 'rail':setStage('drive');return;
      case 'bed':setStage('sleeping');sound('lamp');return;
      case 'boots':status.boots=true;setStage('door');sound('step');break;
      case 'door':setStage('porch');sound('crank');return;
      case 'switch':setStage('wiring');return;
      case 'present':setStage('bell');status.gift=1;sound('page');return {openGift:true};
      case 'east':case 'west':{
        const parcel=parcels.find(p=>p.item===item);
        if(!parcel||parcel.found||!deadline)return;
        parcel.found=true;parcel.mesh.visible=false;recovered++;
        if(recovered===2){
          guard=true;deadline=0;setStage('steps');sound('shield');note('Both gifts saved! Extra ice shield earned.',4);
        }else{setStage('parcels');sound('chime');note('One parcel left. Follow the star!')}
        break;
      }
    }
    return {pickup:true};
  }
  function driving(dt,keys){
    const power=hold||keys.has('Space')||keys.has('KeyW')||keys.has('ArrowUp');
    const brake=keys.has('ArrowDown')||keys.has('KeyS');
    cool=max(0,cool-dt);
    const rate=morning?.296:.237;
    speed=clamp(speed+(power&&!cool?dt*.46:-dt*(brake?1.2:.72)),0,rate);
    lap+=dt*speed;status.speed=speed/rate;status.lap=lap%1;status.power=+power;
    if(Math.floor(lap*22)>lastClick){lastClick=Math.floor(lap*22);sound('railTick')}
    if(!cool&&lap>stopAt+windowWidth()){
      stopAt+=1;overshot++;sound('miss');setStop();note('You passed the platform. Try another lap.');
    }
    if(speed===0&&!cool&&abs(stopAt-lap)<=windowWidth()){
      served++;sound('gold');cool=.71;
      if(morning&&served===1){stopAt+=.48;setStop();note('First delivery made! One more stop.')}
      else{
        if(morning){setStage('end');notify({ending:true})}
        else{setStage('bed');note('Right on time. Now climb into bed.')}
      }
    }
  }
  function update(t,dt,player,keys){
    const {x,z}=player;
    clock+=dt;age+=dt;
    if(stage==='drive')driving(dt,keys);
    if(stage==='end'){status.speed=.72;status.lap=(status.lap+dt*.124)%1}
    if(stage==='sleeping'){
      status.dark=smooth(age/.94);
      if(age>1.52&&!village){outdoors();player.wake()}
      if(age>=3.7){setStage('boots');notify({woke:true});note('A whistle in the snow…',2.2)}
    }
    if(stage==='porch'){
      status.door=smooth(age/.8);
      if(z< -4.92){setStage('switch');notify({outside:true})}
    }
    if(stage==='bell')status.gift=1;
    if(stage==='wiring'&&board.update(dt)){
      status.green=true;deadline=36;setStage('steps');sound('chime');
      note('Signal restored! Find both parcels for an extra shield.',4.1);
    }
    if(deadline>0){
      deadline=max(0,deadline-dt);
      if(!deadline&&stage!=='inside'){setStage('steps');note('The train is waiting. Walk up the steps.')}
    }
    if((stage==='steps'||stage==='parcels')&&z< -21.27)setStage('inside');
    if(stage==='inside'){
      if(z>-21.22)setStage('steps');
      else if(z<=-24.0){setStage('aboard');sound('step');notify({aboard:true,guard,recovered})}
    }
    if(village){
      if(['switch','wiring','steps','parcels','inside','aboard'].includes(stage))trainTime+=dt;
      if(express.arrived&&status.green){
        if(!arrivedCue){arrivedCue=true;notify({opening:true});sound('crank')}
        open=clamp(open+dt*.7);
      }
      room.group.visible=z>-7.9;status.roomHidden=!room.group.visible;village.group.visible=z<-3.9||status.door>0;
      express.group.visible=village.group.visible;
      if(village.group.visible){
        village.update(t,dt,status);
        express.update(trainTime,dt,smooth(open));
        for(const p of parcels){
          p.mesh.visible=!p.found&&deadline>0;
          p.star.rotation.y=t*2;p.star.position.y=.72+.12*sin(t*2.9);
        }
      }
      if(z<-6.7&&z>-20.9&&player.distance>foot+.59){
        const p=printPool.shift(),side=(Math.round(foot/.59)%2===0?1:-1)*.126;
        p.visible=true;p.position.set(x+cos(player.yaw)*side,.036,z+sin(player.yaw)*side);
        p.rotation.y=-player.yaw+side;printPool.push(p);
        foot=player.distance;sound('snowStep');
      }
    }
    if(room.group.visible)room.update(t,dt,status);
    target.visible=stage==='drive';
    target.position.y=.007*sin(t*5.5);
    const floor=z<-21.35?express?.floor(x,z)||0:0;
    previousFloor+=(floor-previousFloor)*(1-Math.exp(-dt*21));
    return previousFloor;
  }
  function view(cam,t,dt){
    const nap=stage==='sleeping'?smooth(age/1.35)*(1-smooth((age-2.36)/1.34)):0;
    const blind=stage==='sleeping'?smooth((age-.62)/.85)*(1-smooth((age-2.26)/1.34)):0;
    $('blink').style.opacity=blind;
    if(nap){
      cam.position.lerp(vec(-1.95,.94,.21),nap);
      cam.rotateX(.95*nap);cam.rotateZ(-.33*nap);
    }
    const over=stage==='drive'||stage==='end';
    zoom=clamp(zoom+(over?1:-1)*dt*2.18);
    if(zoom>0){
      const f=smooth(zoom),narrow=clamp((1.16-cam.aspect)*1.45);
      const dest=vec(1.43,3.28,3.35).lerp(vec(-.42,3.25,1.49),narrow);
      const focus=vec(2.63,.91,1.49);
      if(stage==='end'){dest.x+=sin(age*.36)*.64;dest.y-=.75*smooth(age/2);dest.z+=.33}
      const q=cam.quaternion.clone(),p=cam.position.clone();
      cam.position.copy(dest);cam.lookAt(focus);cam.quaternion.slerp(q,1-f);
      cam.position.lerp(p,1-f);
      cam.fov+=(62+narrow*22-cam.fov)*f;
    }
    if(stage==='wiring')cam.fov=62;
  }
  function hud(near){
    const driving=stage==='drive',wiring=stage==='wiring',nap=stage==='sleeping',out=stage==='steps'||stage==='parcels';
    const coarse=matchMedia('(pointer:coarse)').matches;
    let mission={rail:morning?'Run the railway together':'Try Grandpa’s model railway',bed:'Climb into bed',boots:'Find your winter boots',door:'Open the front door',porch:'Walk outside',switch:trainTime<4?'The midnight train!':'Restore power to the train doors',present:'Find the present with the red ribbon',
      drive:morning?'Deliver the gifts  ·  '+served+'/2':'Stop at the golden platform',wiring:'Light the path from left to right',steps:open<.9?'Wait for the train doors':'Walk up the carriage steps',parcels:'Rescue the two lost parcels',inside:'Walk into the carriage',aboard:'All aboard!',sleeping:'Christmas Eve'}[stage]||'';
    let info='',hint=near?(coarse?'Tap to interact':'Press E to interact'):coarse?'Move with the left stick  ·  Drag to look':'WASD to walk  ·  Drag to look  ·  E to face the star';
    if(out||stage==='inside'){
      if(guard)info='◆  Extra ice shield earned';
      else if(deadline>0&&out)info=Math.ceil(deadline)+'s  ·  '+recovered+'/2 gifts  ·  '+(stage==='steps'?'Find gifts':'Show train');
      hint=coarse?'Walk with the left stick':'W to walk  ·  Shift to run  ·  E to face the steps';
      if(stage==='parcels')hint='Collect both gifts to protect the engine on the ice';
    }
    if(driving){
      const forecast=lap+speed**2/(2*.72),release=abs(forecast-stopAt)<=windowWidth();
      const distance=stopAt-lap;
      const span=windowWidth();
      const scale=n=>clamp(n-Math.floor(lap));
      const band=$('band');
      band.style.left=scale(stopAt-span)*100+'%';
      band.style.width=(scale(stopAt+span)-scale(stopAt-span))*100+'%';
      $('trainDot').style.left=scale(lap)*100+'%';
      $('stopDot').style.left=scale(forecast)*100+'%';
      $('throttle').classList.toggle('release',release);
      $('throttle').textContent=release?'Release!':'Hold to drive';
      info=release?'Let go now':distance<span?'Brake!':speed?'Release when the white mark reaches gold':'Hold to move  ·  Release to brake';
      hint=coarse?'Hold the throttle to drive':'Hold Space or W to drive  ·  Release to brake';
    }
    if(wiring){
      const puzzle=board.state();
      info=puzzle.solved?'Power restored!':puzzle.moves+' turns  ·  '+puzzle.powered.length+' lit';
      hint=coarse?'Tap a brass contact to turn it':'Click a contact to rotate it  ·  Or use arrows and E';
    }
    const blocked=wiring||driving||nap||stage==='aboard';
    $('mission').textContent=mission;
    $('walktip').textContent=nap?'':otherUntil>clock?otherStatus:hint;
    if($('reward').disabled===(out&&deadline>0))$('reward').disabled=!(out&&deadline>0);
    $('reward').textContent=info;
    $('guide').hidden=blocked;
    $('take').hidden=blocked||!near;
    if(near)$('take').textContent=near.verb;
    $('aim').hidden=blocked;
    $('stick').hidden=blocked;
  }
  function key(code){if(stage==='wiring'){board.key(code);return true}
    return (stage==='drive'||stage==='sleeping')&&['Enter','Space','KeyE'].includes(code)}
  function state(){
    return {stage,door:status.door,dark:status.dark,boots:status.boots,positionY:previousFloor,
      trainTime,arrived:!!express?.arrived,signal:status.green,carriageDoor:open,parcels:recovered,deadline,guard,
      lap,speed,stopAt,tolerance:windowWidth(),served,overshot,board:board?.state(),locked:locked()};
  }
  function locked(){return ['drive','wiring','end','sleeping','bell','aboard'].includes(stage)}
  function dispose(){
    board?.show(false);$('rotors').replaceChildren();
    $('toyGauge').hidden=$('throttle').hidden=true;$('blink').style.opacity='0';
    delete $('walk').dataset.task;
    room.dispose?.();express?.dispose?.();village?.dispose?.();
  }
  return {start,obstacles,bounds,targets,choose,use,update,key,view,state,hud,locked,allowed,dispose,toggle,
    throttle:v=>{hold=v},resume:()=>{setStage('rail')},stepSound:()=>!village||!village.group.visible};
}
