// Krista's finishing bench. Kit is shared by the workshop, morning train and globe.
window.createTrimShop=function(T,scene,hud,kit,toy,shadow,sound,onChange,close){
  'use strict';
  const names={type:['Coach','Gift wagon','Caboose'],
    paint:['Factory','Cranberry','Pine','Cobalt','Plum','Honey','Ice'],lights:['Off','Warm gold','Rainbow','Ice blue'],
    logo:['None','Game Changers AI','Snowflake','North star']};
  const labels={type:'Car type',paint:'Paint',lights:'Lights',logo:'Logo'};
  const maxCars=5,train=createTrainCars(T,scene);
  const panel=document.createElement('section');panel.className='trim-shop';panel.setAttribute('aria-label','Train decorating bench');
  hud.append(panel);
  panel.innerHTML='<div class="ts-top"><div class="ts-switch"></div><button class="ts-add">+ Add car</button></div>'+
    '<div class="ts-bottom"><div class="ts-pad-help">D-pad or stick to move · A Select · B View train</div><div class="ts-options"></div><div class="ts-foot">'+
    '<button class="ts-move" aria-label="Move car toward the engine">← Move</button>'+
    '<button class="ts-move" aria-label="Move car toward the rear">Move →</button>'+
    '<button class="ts-remove">Remove</button><button class="ts-done">View train</button></div></div>';
  const get=s=>panel.querySelector('.ts-'+s);
  const moves=[...panel.querySelectorAll('.ts-move')];
  let selected=0,swivel=0,signature='',edited=false;
  const active=()=>selected?kit.cars[selected-1]:kit.engine;
  function fit(){
    const id=JSON.stringify([kit.flight,kit.engine,kit.cars]);
    if(id!==signature){train.fit(kit,toy);signature=id}
  }
  const tabs=Array.from({length:maxCars+1},(_,i)=>{
    const b=document.createElement('button');get('switch').append(b);
    b.textContent=i?i:'Engine';b.onclick=()=>select(i);return b;
  });
  const fields=Object.keys(names).map(k=>{
    const box=document.createElement('div');box.dataset.field=k;
    box.innerHTML='<span>'+labels[k]+'</span><div><button aria-label="Previous '+labels[k].toLowerCase()+'">‹</button><button></button><button aria-label="Next '+labels[k].toLowerCase()+'">›</button></div>';
    get('options').append(box);
    const [prev,current,next]=box.querySelectorAll('button');
    prev.onclick=()=>cycle(k,-1);current.onclick=next.onclick=()=>cycle(k,1);
    return {box,current,k};
  });
  function refresh(){
    const n=kit.cars.length;
    hud.classList.toggle('with-cars',n>0);
    for(const [i,b] of tabs.entries()){
      b.hidden=i>n;
      if(!b.hidden){
        b.setAttribute('aria-pressed',i===selected);
        if(i)b.setAttribute('aria-label','Car '+i+' · '+names.type[kit.cars[i-1].type]);
      }
    }
    get('add').disabled=n===maxCars;
    get('add').textContent=n===maxCars?'5 / 5':'+ Add car';
    get('remove').hidden=!selected;
    moves.forEach((b,i)=>{b.hidden=!selected||n<2;b.disabled=i?selected===n:selected<2});
    for(const {box,current,k} of fields){
      const v=active()[k]??(k==='paint'?0:null);box.hidden=v==null;
      if(v==null)continue;
      current.textContent=names[k][v];current.setAttribute('aria-label',labels[k]+' · '+names[k][v]);
      if(k==='lights')box.dataset.lights=v;
      if(k==='paint'){
        box.dataset.paint=v;
        box.style.setProperty('--enamel',window.trainPaints[v]||'linear-gradient(135deg,#b91f3b 33%,#ffc35c 33% 66%,#008062 66%)');
      }
      if(k==='logo'&&v===1){
        const mark=document.getElementById('gameMark').cloneNode();mark.removeAttribute('id');mark.hidden=false;
        current.replaceChildren(mark,document.createTextNode('Game Changers AI'));
      }
    }
    fit();
  }
  function select(i){
    selected=Math.max(0,Math.min(kit.cars.length,i));swivel=0;refresh();sound?.('page');
  }
  function change(sfx='chime'){
    edited=true;refresh();sound?.(sfx);onChange();
  }
  function cycle(k,dir){
    const part=active(),count=names[k].length;
    if(part[k]==null&&k!=='paint')return;
    part[k]=((part[k]||0)+count+dir)%count;change(k==='type'?'crank':'chime');
  }
  function add(){
    if(kit.cars.length===maxCars)return;
    const i=kit.cars.length;
    kit.cars.push({type:i%3,lights:1+i%3,logo:1+i%3});selected=i+1;swivel=0;change('crank');
  }
  function remove(){
    if(!selected)return;
    kit.cars.splice(selected-1,1);selected=Math.min(selected,kit.cars.length);change('page');
  }
  function shift(by){
    const i=selected-1,j=i+by,cars=kit.cars;
    if(i<0||j<0||j>=cars.length)return;
    [cars[i],cars[j]]=[cars[j],cars[i]];selected+=by;change('crank');
  }
  get('add').onclick=add;get('remove').onclick=remove;get('done').onclick=close;
  moves[0].onclick=()=>shift(-1);moves[1].onclick=()=>shift(1);
  function key(k){
    if(k==='ArrowLeft'||k==='ArrowRight')select((selected+(k==='ArrowLeft'?-1:1)+kit.cars.length+1)%(kit.cars.length+1));
    else if(['KeyC','Equal','NumpadAdd'].includes(k))add();
    else if(k==='ArrowUp'||k==='ArrowDown'||k==='KeyT')cycle('type',k==='ArrowUp'?-1:1);
    else if(k==='KeyL')cycle('lights',1);
    else if(k==='KeyJ')cycle('paint',1);
    else if(k==='KeyG')cycle('logo',1);
    else if(k==='Delete'||k==='Minus')remove();
    else if(k==='BracketLeft'||k==='BracketRight')shift(k==='BracketLeft'?-1:1);
    else if(['Space','Enter','Backspace','KeyE'].includes(k))close();
  }
  // A straight brass display track replaces the round plinth for a longer build.
  const rail=new T.Group();scene.add(rail);
  const box=new T.BoxGeometry(),metal=new T.MeshStandardMaterial({color:0xfbd078,metalness:.64,roughness:.29}),
    walnut=new T.MeshStandardMaterial({color:0x542925,roughness:.57}),velvet=new T.MeshStandardMaterial({color:0x103f38});
  function strip(mat,x,y,z,a,b,c){
    const m=new T.Mesh(box,mat);m.scale.set(a,b,c);m.position.set(x,y,z);rail.add(m);
  }
  strip(walnut,0,-.072,0,1,.06,1);
  strip(metal,0,-.044,0,.987,.008,.978);
  strip(velvet,0,-.035,0,.976,.014,.964);
  for(let i=-13;i<=13;i++)strip(walnut,i*.0362,-.021,0,.017,.013,.74);
  for(const side of [-1,1])strip(metal,0,-.007,side*.242,.97,.014,.045);
  rail.position.set(0,1.023,1.064);
  const eye=new T.Vector3(),aim=new T.Vector3();
  let slide=0,zoom=0;
  function place(dt,t,show,editing,turn,bench,camera){
    const n=kit.cars.length,first=kit.flight===2?3.25:2.4,length=n?first+(n-1)*2.24:0;
    const scale=n?Math.min(.5,2.61/(length+2.58)):.531;
    const angle=n?-Math.PI/2:editing?-1.37:-.919+.292*Math.sin(.776*t)+turn;
    const off=length*scale/2;
    toy.scale.setScalar(scale);toy.rotation.y=angle;
    toy.position.set(-off,1.023,1.064);shadow.position.copy(toy.position);shadow.position.y+=.006;
    shadow.scale.set(scale*2.13,scale*3.02,1);shadow.rotation.set(-Math.PI/2,0,angle);
    rail.visible=n>0;bench.visible=!n;
    rail.scale.set(2.77,1,Math.min(.72,scale*1.54));
    for(const [i,obj] of train.cars.entries()){
      obj.visible=show;
      obj.position.set(-off+(first+i*2.24)*scale,1.023,1.064);
      obj.rotation.y=angle;obj.scale.setScalar(scale);
    }
    train.couple(toy);train.tick(t,0);
    const car=selected?train.cars[selected-1]:toy;
    const speed=1-Math.exp(-dt*9.5);
    slide+=((editing?car.position.x:0)-slide)*speed;
    zoom+=((editing?1:0)-zoom)*speed;
    const portrait=camera.aspect<1;
    const flight=!selected&&kit.flight!==0;
    // Preserve the selected car's size when the tall view widens the field of view.
    const lens=Math.tan(camera.fov*Math.PI/360);
    const compact=innerHeight<=530&&!portrait;
    const close=(selected?1.7:flight?2.45:2.04)*scale*(compact?1.52:1)/(lens*Math.min(1,camera.aspect));
    const far=n?(portrait?3.6/(camera.aspect*1.96):Math.max(2.4,3.55/camera.aspect)):2.362;
    const dist=far+(close-far)*zoom;
    const orbit=n?.38*Math.sin(turn)*(1-zoom)+swivel*zoom:swivel*zoom;
    const y=1.023+scale*(selected&&editing?.79:1.03);
    aim.set(slide,y-(editing?.012:0)*dist,1.064);
    eye.set(slide+Math.sin(orbit)*dist,y+.265*dist,1.064+Math.cos(orbit)*dist);
    return {eye,aim};
  }
  refresh();
  return {fit,place,key,select,add,refresh,dispose:()=>train.dispose(),
    edited:()=>edited,selected:()=>selected,swivel:v=>{swivel=Math.max(-.53,Math.min(.53,v))},
    title:()=>selected?'Car '+selected+'  ·  '+names.type[active().type]:'Decorate your engine'};
};
