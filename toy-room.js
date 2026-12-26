// Four workstations share the open floor. The parts on the parquet are the same
// meshes that fly up to the bench and join the decorated train.
window.createToyRoom=function(canvas,container,parts,sound,onComplete,kit){
  'use strict';
  kit??={flight:0};
  kit.engine??={lights:1,logo:1};kit.cars??=[];
  const T=window.THREE,{PI,sin,cos,abs,atan2,hypot,min,max,exp}=Math,tau=PI*2;
  const vec=(...v)=>new T.Vector3(...v),wrap=r=>atan2(sin(r),cos(r));
  const clamp=(x,a=0,b=1)=>min(b,max(a,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(57,1,.036,58);
  scene.environment=window.makeProbe?.()||null;
  const effects=window.createCameraEffects?.(renderer,camera,'interior');
  const room=buildWorkshopInterior(T,scene),tools=createWorkshopTools(T,scene);
  const {toy,modules,shadow,animate,star,equip}=buildToyKit(T,scene,false);
  const names=window.toyPartNames,slots=['Base','Engine','Top','Charm'];
  const count=()=>parts.filter(x=>x>=0).length;
  // Plans light up the next correct part. The player still builds the toy and
  // can switch to free play at any time without losing the parts already fitted.
  const plans=[
    {name:'Free build'},
    {name:'Train',parts:[0,0,0,0],flight:0},
    {name:'Plane',parts:[1,2,2,2],flight:0},
    {name:'Race car',parts:[1,1,1,1],flight:0},
    {name:'Helicopter',parts:[2,1,0,2],flight:2}
  ];
  let plan=0,celebration=0;
  const wanted=()=>plans[plan].parts;
  const nextPiece=()=>partsOnFloor.find(p=>p.choice===wanted()?.[p.slot]&&parts[p.slot]!==p.choice);
  const icons=[
    '<circle cx="8" cy="16" r="4"/><circle cx="22" cy="16" r="4"/><path d="M8 16h14M3 9h24l-1-3H4z"/>',
    '<path d="M6 17h18v-5l-3-3H6zM9 9V5h4v4m5 0V3h5v2h-2v4M4 18h22M9 21h13M6 13H3m9-4v8m4-8v8"/>',
    '<path d="M2 9h10l3-6 3 6h10l-2 3h-8l-2 6 3 2H11l3-2-2-6H4z"/>',
    '<path d="m15 2 3.1 6.2 7 .9-5.2 4.8 1.5 7-6.4-3.2-6.4 3.2 1.5-7-5.2-4.8 7-.9z"/>'
  ];
  function icon(mark){
    return '<svg viewBox="0 0 30 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65" aria-hidden="true">'+mark+'</svg>';
  }
  const aircraft='<path d="M15 2v6m-11-5h22M18 16h5a4 4 0 0 0 4-4l-4-4H11L8 12 3 8v5l5 1 3 2h7ZM14 17v4m6-4v4M8 21h16M21 8l-1 5h6"/>';
  const planIcons=[
    '<path d="m4 20 1-5L18 2l4 4L9 19Zm11-4 5 5 6-6-5-5M10 9 5 4l-3 3 5 5"/>',
    icons[1]+'<circle cx="8" cy="20" r="2.6"/><circle cx="21" cy="20" r="2.6"/>',icons[2],
    '<path d="M3 16v-6l6-2 4-4h6l4 6 5 2v4h-3m-6 0h-8m-5 0H3M1 6h7m-4 0v3m12-5v5h6"/><circle cx="8" cy="16" r="3"/><circle cx="22" cy="16" r="3"/>',
    aircraft
  ];
  const hud=document.createElement('div');hud.className='toy-hunt';
  container.hidden=false;container.replaceChildren(hud);
  hud.innerHTML='<div class="th-look"></div>'+
    '<div class="th-goal" role="status" aria-live="polite"></div>'+
    '<div class="th-options th-plans" role="group" aria-label="Choose a building plan"></div>'+
    '<div class="th-options th-flight" role="group" aria-label="Optional flight parts"></div>'+
    '<button class="th-prev" aria-label="Look left">'+icon('<path d="m18 4-8 8 8 8"/>')+'</button>'+
    '<button class="th-next" aria-label="Look right">'+icon('<path d="m12 4 8 8-8 8"/>')+'</button>'+
    '<button class="th-stick" aria-label="Drag to walk"><i></i><span>Walk</span></button>'+
    '<div class="th-tools"><div class="th-help"></div><div class="th-tray"></div>'+
    '<div class="th-finish"><button class="th-edit">Change parts</button><button class="th-custom">Paint &amp; cars</button><button class="th-confirm">Wrap my toy</button></div></div>';
  const get=s=>hud.querySelector('.th-'+s);
  const goal=get('goal'),hint=get('help'),tray=get('tray'),look=get('look');
  // A pointer click followed by Space acts on the centred part, even if the
  // last click was a turn arrow. Tab navigation keeps its native focus.
  hud.addEventListener('click',e=>{if(e.detail>0)e.target.closest('button')?.blur()});
  function addChoices(group,labels,art,pick){
    return labels.map((name,i)=>{
      const b=document.createElement('button');
      b.innerHTML=icon(art[i])+'<span>'+name+'</span>';
      b.onclick=()=>{pick(i);b.blur()};
      group.append(b);return b;
    });
  }
  const planButtons=addChoices(get('plans'),plans.map(p=>p.name),planIcons,choosePlan);
  const flightButtons=addChoices(get('flight'),window.toyFlightNames,
    ['<circle cx="15" cy="12" r="9"/><path d="M9 12h12"/>',icons[2],aircraft],chooseFlight);
  const buttons=slots.map((name,i)=>{
    const b=document.createElement('button');
    b.innerHTML=icon(icons[i])+'<span></span>';
    b.onclick=()=>assist(i);tray.append(b);return b;
  });
  const guide=document.createElement('button');
  guide.innerHTML=icon('<circle cx="13" cy="10" r="7"/><path d="m18 15 7 7m-12-15v6m-3-3h6"/>')+'<span>Hint</span>';
  guide.className='th-guide';guide.onclick=()=>assist();tray.append(guide);
  const touch=matchMedia('(pointer:coarse)').matches;
  let t=0,mode='search',yaw=-PI/2,tilt=-.14,zoom=0,turn=null,aim=null,drag=null;
  let w=1,h=1,showTimer=0,notice='',demo=0,watching=false,disposal=false;
  let previewTurn=0,arrival=0,focus=null,targets=[],lastTap=-1;
  const foot=vec(-1.03,1.42,5.2),walking=foot.clone();
  const stations=[[-1,5.2],[-1,-4.4],[1,-4.4],[1,5.2]];
  const markers=stations.map(([side,z],slot)=>{
    const mark=document.createElement('button');mark.className='th-station';
    mark.innerHTML=icon(icons[slot])+'<span>'+slots[slot]+'</span>';
    mark.setAttribute('aria-label','Go to the '+slots[slot].toLowerCase()+' station');
    mark.onclick=()=>assist(slot);mark.hidden=true;hud.append(mark);
    return {mark,pos:vec(side*5,2.16,z)};
  });
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const trim=createTrimShop(T,scene,hud,kit,toy,shadow,sound,()=>celebration=1,()=>{
    mode='preview';previewTurn=0;refresh();sound?.('page');
  });
  const stick=get('stick');
  let approach=0,manualLook=false;
  let stride=0,joystick=null,stepX=0,stepY=0;
  function steer(e){
    if(e.pointerId!==joystick)return;
    const rect=stick.getBoundingClientRect(),dx=e.clientX-rect.x-rect.width/2,dy=e.clientY-rect.y-rect.height/2;
    const r=max(1,hypot(dx,dy),rect.width*.33);
    stepX=dx/r;stepY=-dy/r;
    stick.firstChild.style.transform='translate('+stepX*rect.width*.32+'px,'+-stepY*rect.width*.32+'px)';
  }
  function stopStick(){
    joystick=null;stepX=stepY=0;stick.firstChild.style.transform='';
  }
  stick.onpointerdown=e=>{
    if(joystick!=null||watching)return;
    joystick=e.pointerId;stick.setPointerCapture(joystick);steer(e);e.preventDefault();
  };
  stick.onpointermove=steer;
  stick.onlostpointercapture=stick.onpointerup=stick.onpointercancel=stopStick;
  const barriers=room.obstacles;
  function walk(dx,dz){
    const [x0,z0,x1,z1]=room.bounds,r=.28;
    const can=(x,z)=>!barriers.some(([l,t,u,b])=>x>l-r&&x<u+r&&z>t-r&&z<b+r);
    const x=clamp(walking.x+dx,x0+r,x1-r),z=clamp(walking.z+dz,z0+r,z1-r);
    if(can(x,walking.z))walking.x=x;
    if(can(walking.x,z))walking.z=z;
  }
  const partsOnFloor=[];
  const stand=new T.CylinderGeometry(1,1,1,48),ring=new T.TorusGeometry(1,.017,6,46);
  const brass=new T.MeshStandardMaterial({color:0xd99342,metalness:.72,roughness:.26});
  const wood=new T.MeshStandardMaterial({color:0x552324,roughness:.44});
  const felt=new T.MeshStandardMaterial({color:0x094438,roughness:.74});
  const beam=new T.MeshBasicMaterial({color:new T.Color(1.62,.723,.191)});
  function mold(root,shape,mat,y,r,depth){
    const o=new T.Mesh(shape,mat);o.position.y=y;o.scale.set(r,depth,r);root.add(o);
    return o;
  }
  function plate(root,r){
    mold(root,stand,wood,.035,r,.063);
    mold(root,stand,brass,.071,r*.986,.02);
    mold(root,stand,felt,.087,r*.936,.018);
    const rim=mold(root,ring,beam,.098,r*.854,r*.854);
    rim.rotation.x=PI/2;
  }
  const bench=new T.Group();scene.add(bench);bench.position.set(0,.924,1.064);plate(bench,.736);
  const jack=mold(bench,stand,brass,.182,.121,.191);
  toy.position.set(0,1.023,1.064);toy.scale.setScalar(.531);
  shadow.scale.set(1.133,1.606,1);shadow.position.copy(toy.position);shadow.position.y+=.006;
  const fill=new T.PointLight(0xfff1ce,5.7,5.25),keyLight=new T.PointLight(0xffdba0,1.82,2.53);
  fill.position.set(0,2.23,5.58);keyLight.position.set(-.45,2.16,2.012);scene.add(fill,keyLight);
  const glints=new T.InstancedMesh(star,beam,108);
  glints.frustumCulled=false;scene.add(glints);
  const spark=new T.Object3D();
  // Each tool stand has three low displays facing the central aisle.
  for(let i=0;i<12;i++){
    const slot=Math.floor(i/3),choice=[1,0,2][i%3];
    const model=modules[slot][choice],name=names[slot][choice];
    toy.remove(model);scene.add(model);
    const box=new T.Box3().setFromObject(model),size=box.getSize(vec()),center=box.getCenter(vec());
    const scale=min(.91,.91/max(size.x,size.z),.819/size.y);
    const [side,z]=stations[slot],angle=side*PI/2;
    const pad=new T.Group();pad.position.set(side*(i%3===1?3.93:3.80),.009,z+side*(i%3-1)*1.31);
    scene.add(pad);
    const pos=pad.position;
    barriers.push([pos.x-.45,pos.z-.45,pos.x+.45,pos.z+.45]);
    plate(pad,.503);
    const shadowPad=shadow.clone();shadowPad.scale.set(1.245,1.213,1);shadowPad.position.set(0,.101,0);pad.add(shadowPad);
    const label=document.createElement('button');label.className='th-tag';label.dataset.slot=slot;
    label.innerHTML=icon(icons[slot])+'<span>'+name+'</span>';hud.append(label);
    const piece={id:i,slot,choice,name,model,scale,center,angle,pad,label,shadowPad,
      height:.198+size.y*scale*.5,p:vec(),rest:vec(),blend:parts[slot]===choice?1:0};
    label.onclick=()=>pick(piece);partsOnFloor.push(piece);
  }
  function refresh(){
    hud.dataset.mode=mode;
    const full=count()===4;
    planButtons.forEach((b,i)=>b.setAttribute('aria-pressed',i===plan));
    flightButtons.forEach((b,i)=>b.setAttribute('aria-pressed',i===kit.flight));
    equip(mode==='search'?0:kit.flight);
    trim.fit();if(mode!=='search')stopStick();
    buttons.forEach((b,i)=>{
      const value=names[i][parts[i]];
      b.classList.toggle('installed',!!value);
      b.classList.toggle('needed',!!plan&&wanted()[i]!==parts[i]);
      b.querySelector('span').textContent=value||slots[i];
      b.setAttribute('aria-label',value?'Find an alternative to '+value:'Visit the '+slots[i].toLowerCase()+' station');
    });
    guide.querySelector('span').textContent=full?'View toy':'Hint';
    guide.classList.toggle('complete',full);
  }
  function notify(text){
    notice=text;showTimer=1.88;
  }
  function pointAt(p){
    if(!p)return;
    // Shortcuts bring the player to that station. Manual walking is unrestricted
    // except for the furniture, tools and floor displays.
    const [side,z]=stations[p.slot],dest=vec(side*1.03,1.42,p.pad.position.z);
    if(foot.distanceTo(dest)>3||reduced){
      foot.copy(dest);
      if(!reduced)foot.x-=side*.62;
      yaw=p.angle;
    }
    manualLook=false;walking.copy(dest);aim=p;turn=p.angle;tilt=-.14;showTimer=0;
  }
  function choosePlan(i){
    if(watching||mode!=='search')return;
    plan=i;sound?.('page');aim=turn=null;showTimer=0;
    if(plan){
      kit.flight=plans[plan].flight;
      const next=nextPiece();
      if(next)pointAt(next);else preview();
    }
    refresh();
  }
  function chooseFlight(i){
    if(watching||mode!=='preview'||kit.flight===i)return;
    kit.flight=i;celebration=1;
    if(plan&&plans[plan].flight!==i)plan=0;
    sound?.(i?'chime':'crank');refresh();
  }
  function assist(slot){
    if(mode==='finished')return;
    if(slot==null&&count()===4){preview();return}
    mode='search';refresh();
    if(plan){
      const next=slot==null?nextPiece():partsOnFloor.find(p=>p.slot===slot&&p.choice===wanted()[slot]&&p.choice!==parts[slot]);
      if(next){pointAt(next);return}
    }
    const eligible=partsOnFloor.filter(p=>parts[p.slot]!==p.choice&&(slot==null?parts[p.slot]<0:p.slot===slot));
    const sorted=eligible.sort((p,q)=>p.pad.position.distanceToSquared(foot)-q.pad.position.distanceToSquared(foot));
    const middle=sorted.find(p=>p.choice===0&&p.slot===(slot??sorted[0]?.slot));
    const target=middle||sorted[0];
    pointAt(target===aim&&sorted.length>1?sorted.find(p=>p!==aim):target);
  }
  function turnStep(sign){
    if(mode==='preview'){previewTurn+=sign*.52;return}
    let id=(aim||focus)?.id??(sign<0?0:-1);
    for(let i=0;i<12;i++){
      id=(id+12+sign)%12;
      const p=partsOnFloor[id];
      if(parts[p.slot]!==p.choice){pointAt(p);return}
    }
  }
  function preview(){
    if(count()!==4||mode==='finished')return;
    if(plan&&nextPiece())plan=0;
    mode='preview';turn=null;aim=null;arrival=.379;previewTurn=0;refresh();
  }
  function pick(piece,automatic=false){
    if(!piece||mode!=='search'||watching&&!automatic||t-lastTap<.092)return;
    const {slot,choice,name}=piece;
    if(parts[slot]===choice)return;
    lastTap=t;turn=null;aim=null;
    if(plan&&wanted()[slot]!==choice)plan=0;
    parts[slot]=choice;
    const next=plan&&nextPiece();
    sound?.(!next&&count()===4?'gold':'crank');
    notify(name+' fitted');refresh();
    if(next)pointAt(next);
    else if(count()===4)preview();
    else if(!automatic&&document.documentElement.classList.contains('xbox'))assist();
    // The controller brings the next empty station into view. Walkers can stay.
  }
  function finish(){
    if(mode!=='preview'||zoom<.87||count()<4)return;
    mode='finished';refresh();sound?.('chime');onComplete();
  }
  get('prev').onclick=()=>turnStep(-1);get('next').onclick=()=>turnStep(1);
  get('edit').onclick=()=>{mode='search';showTimer=0;plan=0;refresh()};
  get('confirm').onclick=finish;
  get('custom').onclick=()=>{
    if(mode!=='preview'||watching)return;
    mode='trim';previewTurn=0;trim.select(trim.selected());refresh();
  };
  function tap(x,y){
    if(disposal||watching||mode!=='search')return false;
    const hit=targets.map(p=>({p,d:hypot(x-p.x,y-p.y)}))
      .filter(o=>o.d<=o.p.radius).sort((a,b)=>a.d-b.d)[0];
    if(!hit)return false;
    pick(partsOnFloor[hit.p.id]);return true;
  }
  // Delay a pick until release so swiping over a part doesn't attach it.
  look.onpointerdown=e=>{
    if(e.button||drag||watching)return;
    e.stopPropagation();look.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,tilt,previewTurn};
  };
  look.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&hypot(dx,dy)<7)return;
    drag.moved=true;
    if(mode==='trim')trim.swivel(dx*2.4/w);
    else if(mode==='preview')previewTurn=drag.previewTurn+dx*6.4/w;
    else{
      turn=aim=null;
      yaw=wrap(drag.yaw-dx*(w<h?1.73:3.14)/w);
      if(abs(dy)>8)manualLook=true;
      tilt=clamp(drag.tilt+dy*1.39/h,-1.04,.77);
    }
  };
  look.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    if(!drag.moved)tap(e.clientX,e.clientY);
    drag=null;
  };
  look.onlostpointercapture=look.onpointercancel=()=>drag=null;
  function key(code){
    if(watching||mode==='finished')return false;
    if(mode==='trim'){trim.key(code);return true}
    if(code==='KeyC'&&mode==='preview')get('custom').click();
    else if(code==='KeyH')assist();
    else if(code==='ArrowUp'||code==='ArrowDown'){
      const step=code==='ArrowUp'?-1:1;
      if(mode==='preview')chooseFlight((kit.flight+step+3)%3);
      else choosePlan((plan+step+plans.length)%plans.length);
    }
    else if(code==='ArrowLeft'||code==='ArrowRight')turnStep(code==='ArrowLeft'?-1:1);
    else if(/^Digit[1-4]$/.test(code))assist(+code.slice(-1)-1);
    else if(code==='Space'||code==='Enter'||code==='KeyE'){
      if(mode==='preview')finish();
      else if(aim&&aim!==focus&&turn!=null)return true;
      else if(focus)pick(focus);
      else assist();
    }else if(code==='Backspace'&&mode==='preview')get('edit').click();
    else return false;
    return true;
  }
  function autoplay(dt){
    if(mode==='finished')return;
    if(!watching){
      if(mode==='trim')mode='preview';
      watching=true;hud.classList.add('watch');hud.inert=true;drag=null;stopStick();refresh();
    }
    demo+=dt;
    if(mode==='preview'){
      if(!kit.cars.length&&!trim.edited()&&demo>1.53){
        kit.cars.push({type:0,lights:1,logo:1},{type:1,lights:2,logo:3});
        trim.refresh();celebration=1;
      }
      if(demo>3.62)finish();return;
    }
    const next=plan?nextPiece():partsOnFloor.find(p=>parts[p.slot]<0&&p.choice===0);
    if(!next){preview();demo=0;return}
    if(demo>.42&&aim!==next)pointAt(next);
    if(demo>3.15){pick(next,true);demo=0}
  }
  function takeOver(){
    watching=false;demo=0;drag=turn=aim=null;
    if(mode==='search'&&plan)pointAt(nextPiece());
    hud.inert=false;hud.classList.remove('watch');refresh();
  }
  const projection=vec(),floorFacing=new T.Quaternion(),up=vec(0,1,0);
  function positionParts(dt){
    targets=[];focus=null;
    let best=Infinity;glints.count=0;
    camera.updateMatrixWorld();
    const show=mode==='search'&&zoom<.13;
    for(const {pos,mark} of markers){
      mark.hidden=true;
      if(!show||watching||foot.distanceTo(pos)<4.8)continue;
      projection.copy(pos).applyMatrix4(camera.matrixWorldInverse);
      if(projection.z>-.1)continue;
      projection.applyMatrix4(camera.projectionMatrix);
      const x=(1+projection.x)*w/2,y=(1-projection.y)*h/2;
      if(x<68||x>w-68||y<.29*h||y>.70*h)continue;
      mark.hidden=false;mark.style.left=x+'px';mark.style.top=y+'px';
    }
    for(const p of partsOnFloor){
      const {model,pad,slot,choice,scale,center,id,label}=p;
      const installed=parts[slot]===choice;
      p.blend=clamp(p.blend+dt*(installed?2.14:-2.85));
      const n=ease(p.blend),s=scale+(toy.scale.x-scale)*n;
      p.p.copy(pad.position);p.p.y+=p.height+.033*sin(2.4*t+id);
      const a=-p.angle+[-.94,-.683,-.569,-.58][slot]+.237*sin(.99*t+id);
      floorFacing.setFromAxisAngle(up,a);
      model.quaternion.copy(floorFacing).slerp(toy.quaternion,n);
      model.scale.setScalar(s);
      p.rest.copy(center).multiplyScalar(-s).applyQuaternion(model.quaternion).add(p.p);
      model.position.copy(p.rest).lerp(toy.position,n);
      model.position.y+=.967*sin(n*PI);
      model.visible=installed||zoom<.25;
      pad.visible=!installed&&zoom<.25;
      if(pad.visible){
        for(let k=0;k<5;k++){
          const angle=t*.76+k*tau/5+id,age=(t*.762+.201*k+id*.317)%1;
          spark.position.copy(pad.position).add(vec(.406*sin(angle),.089+age*.64,.406*cos(angle)));
          spark.scale.setScalar((p===aim?.056:.029)*sin(PI*age));
          spark.quaternion.copy(camera.quaternion);spark.rotateZ(angle);
          spark.updateMatrix();glints.setMatrixAt(glints.count++,spark.matrix);
        }
      }
      label.hidden=true;
      if(!show||installed||n>.2)continue;
      projection.copy(p.p).applyMatrix4(camera.matrixWorldInverse);
      const depth=-projection.z;
      if(depth<.4||depth>4.65)continue;
      projection.applyMatrix4(camera.projectionMatrix);
      const x=(1+projection.x)*w/2,y=(1-projection.y)*h/2;
      if(x<.036*w||x>.964*w||y<.131*h||y>.801*h)continue;
      const unit=h*.5*camera.projectionMatrix.elements[5]/depth;
      const radius=max(32,min(.497*unit,w*.205));
      const score=hypot(x-w*.5,(y-h*.5)*.65);
      if(score<best){best=score;focus=p}
      targets.push({id,slot,choice,name:p.name,x,y,radius,depth});
      projection.copy(p.p);projection.y=.074;projection.project(camera);
      const labelY=min(.741*h,(1-projection.y)*h*.5+9);
      if(x<54||x>w-54||labelY<y+p.p.y*unit*.42)continue;
      label.hidden=false;
      label.style.left=x+'px';label.style.top=labelY+'px';
    }
    for(const p of partsOnFloor)p.label.classList.toggle('highlight',p===focus);
    if(!reduced&&celebration>0&&(mode==='preview'||mode==='trim')){
      const f=1-celebration;
      for(let i=0;i<38;i++){
        const a=i*2.39996,r=.52+f*(.61+.29*sin(i*4.3));
        const scale=toy.scale.x/.531;
        spark.position.set(point.x+r*cos(a)*scale,point.y+(sin(a)*r+.17*sin(i+f*4)-.36*f*f)*scale,1.15+.26*scale*cos(i*1.395));
        spark.scale.setScalar(scale*(.022+.018*(1+sin(i*7)))*sin(PI*f));
        spark.quaternion.copy(camera.quaternion);spark.rotateZ(a+f*4);
        spark.updateMatrix();glints.setMatrixAt(glints.count++,spark.matrix);
      }
    }
    glints.instanceMatrix.needsUpdate=true;
  }
  const q=new T.Quaternion(),destination=vec(0,2.211,3.426),point=vec(0,1.573,1.061);
  function update(dt,pad={}){
    if(disposal)return;
    t+=dt;showTimer-=dt;celebration=max(0,celebration-dt*.89);
    const held=k=>!!pad.keys?.has(k);
    const dx=+held('KeyD')-Number(held('KeyA'))+stepX+(pad.sticks?.x||0);
    const step=+held('KeyW')-held('KeyS')+stepY-(pad.sticks?.y||0);
    const pan=pad.sticks?.rx||0,lookY=pad.sticks?.ry||0;
    if(mode==='search'&&!watching){
      if((pan||lookY)&&!drag){
        aim=turn=null;
        yaw=wrap(yaw+pan*dt*2.24);
        if(lookY){
          // Take over at the current camera pitch, including the automatic
          // tilt towards pieces on the floor, without jumping on first input.
          tilt=clamp(tilt-approach-lookY*dt*1.45,-1.04,.77);
          approach=0;manualLook=true;
        }
      }
      if(dx||step){
        turn=aim=null;
        const length=hypot(dx,step),v=3.26*dt/max(1,length);
        walk((sin(yaw)*step+cos(yaw)*dx)*v,(sin(yaw)*dx-cos(yaw)*step)*v);
        stride+=dt*9;
        if(!reduced)walking.y=1.42+.026*sin(stride);
      }else walking.y=1.42;
    }else if(!watching&&mode==='preview')previewTurn+=(pan||dx)*dt*2.3;
    foot.lerp(walking,1-exp(-dt*12));
    if(turn!=null){
      yaw=wrap(yaw+wrap(turn-yaw)*(1-exp(-dt*(watching?3.8:7.88))));
      if(abs(wrap(turn-yaw))<.004){yaw=turn;turn=null}
    }
    arrival=max(0,arrival-dt);
    const prior=zoom;
    zoom=clamp(zoom+(mode==='search'?-1.59:arrival>0?0:1.053)*dt);
    if(prior<.83&&zoom>=.83)celebration=1;
    const zoomed=ease(zoom),portrait=clamp((1-camera.aspect)*1.89);
    toy.visible=parts[0]>=0||zoom>.01;
    const view=trim.place(dt,t,count()===4,mode==='trim',previewTurn,bench,camera);
    destination.copy(view.eye);point.copy(view.aim);
    camera.position.copy(destination);camera.lookAt(point);q.copy(camera.quaternion);
    camera.position.copy(foot).lerp(destination,zoomed);
    // Keep the pieces at the player's feet in view on close approaches.
    let dip=0;
    if(!manualLook&&mode==='search'){
      for(const p of partsOnFloor){
        const x=p.pad.position.x-foot.x,z=p.pad.position.z-foot.z,d=hypot(x,z);
        if(d>2.5||parts[p.slot]===p.choice)continue;
        const facing=(x*sin(yaw)-z*cos(yaw))/max(d,.01);
        dip=max(dip,(atan2(1.08,d)-.303)*ease((facing-.42)/.48));
      }
    }
    approach+=(dip-approach)*(1-exp(-dt*11));
    camera.rotation.set(tilt-approach,-yaw,0,'YXZ');camera.quaternion.slerp(q,zoomed);
    const benchFov=camera.aspect<1.2?78+14*portrait:55;
    camera.fov=(65+18*portrait)*(1-zoomed)+benchFov*zoomed;
    camera.updateProjectionMatrix();
    tools.update(t);
    jack.visible=parts[0]<0;
    shadow.visible=toy.visible;
    animate(dt,t,null,0);room.update(t,dt);
    positionParts(dt);
    get('confirm').disabled=get('custom').disabled=zoom<.87;
    const total=count();
    const title=mode==='trim'?trim.title():mode!=='search'?(kit.cars.length?'Your train  ·  '+kit.cars.length+(kit.cars.length===1?' car':' cars'):plan?'You made a '+plans[plan].name.toLowerCase()+'!':'A toy for your sister'):showTimer>0?notice:
      aim?(aim.name==='Steam'?'Find the steam engine':'Find the '+aim.name.toLowerCase()):total===4?'Choose a different part':focus?'Choose '+(focus.slot===1?'an ':'a ')+slots[focus.slot].toLowerCase():'Explore the workshop';
    const message=watching?(mode==='search'?total+' of 4 parts':'Ready for Christmas morning'):mode!=='search'?
      (touch?'Drag to turn  ·  Add cars, paint, lights and logos':'← → Turn  ·  ↑ ↓ Extras  ·  C Decorate  ·  Space Wrap'):
      aim&&plan?(touch?'Tap the lit part to fit it':'Space fits the lit part  ·  ↑ ↓ Change plan'):
      touch?'Drag to look  ·  Tap a station or part':'WASD Walk  ·  Drag to look  ·  1–4 Stations  ·  ← → Choose  ·  Space Fit';
    if(goal.textContent!==title)goal.textContent=title;
    if(hint.textContent!==message)hint.textContent=message;
  }
  function resize(){
    w=canvas.clientWidth||innerWidth;h=canvas.clientHeight||innerHeight;
    camera.aspect=w/h;
    renderer.setPixelRatio(min(devicePixelRatio||1,1.75,Math.sqrt(2400000/(w*h))));
    renderer.setSize(w,h,false);effects?.resize();update(0);
  }
  function draw(){
    if(disposal)return;
    if(effects)effects.render(scene,t);else renderer.render(scene,camera);
  }
  function state(){
    return {mode,cars:kit.cars,engine:kit.engine,selected:trim.selected(),position:{x:foot.x,z:foot.z},station:focus?slots[focus.slot]:null,count:count(),parts:parts.slice(),plan:plans[plan].name,flightKit:kit.flight,next:aim?.name??null,yaw,tilt:tilt-approach,focus:focus?.id??null,
      targets:targets.filter(p=>parts[p.slot]!==p.choice),ready:zoom>=.87,watching};
  }
  function dispose(){
    if(disposal)return;
    disposal=true;hud.remove();trim.dispose();tools.dispose();
    const pool=new Set([scene.environment]);
    scene.traverse(o=>{
      if(o.geometry)pool.add(o.geometry);
      if(o.shadow)pool.add(o.shadow);
      if(o.isInstancedMesh)pool.add(o);
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        if(!m)continue;
        pool.add(m);
        for(const x of Object.values(m))if(x?.isTexture)pool.add(x);
      }
    });
    for(const resource of pool)resource?.dispose();
    effects?.dispose();renderer.resetState();
    const gl=renderer.getContext();
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    renderer.dispose();
  }
  refresh();resize();
  return {update,draw,resize,dispose,state,key,tap,assist,autoplay,takeOver};
};
