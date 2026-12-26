// A hand-built snow globe. The title and the end of the card use the same credits.
(()=>{
'use strict';
function globe(canvas,report,reduced){
  const T=THREE,pi=Math.PI,tau=2*pi;
  const R=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.1,25);
  camera.position.set(0,1.3,8.65);camera.lookAt(0,-.18,0);
  const cube=new T.BoxGeometry(1,1,1),ball=new T.SphereGeometry(1,36,26),
    drum=new T.CylinderGeometry(1,1,1,64),cone=new T.ConeGeometry(1,1,10);
  const group=parent=>{const g=new T.Group();parent.add(g);return g};
  const mats=new Map();
  function mesh(parent,geo,c,x,y,z,w=1,h=w,d=w){
    if(typeof c==='number'){
      if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.68}));
      c=mats.get(c);
    }
    const m=new T.Mesh(geo,c);parent.add(m);m.position.set(x,y,z);m.scale.set(w,h,d);return m;
  }
  const gold=new T.MeshStandardMaterial({color:0xffbe5c,roughness:.33,metalness:.48}),
    red=0xb62635,green=0x005850,pine=0x004141,snow=0xcbeaff,wood=0x461820,
    warm=new T.MeshBasicMaterial({color:0xffdf84}),lit=new T.MeshBasicMaterial({color:0xfff7cf});
  scene.add(new T.HemisphereLight(0xfff9f2,0x798dd1,1.8));
  function light(x,y,z,c,strength){
    const l=new T.DirectionalLight(c,strength);l.position.set(x,y,z);scene.add(l);
  }
  light(-3,6,4,0xffe6bc,2.7);light(2,1,-3,0x7abaff,4);
  const moon=new T.PointLight(0xffae42,3,3);moon.position.set(0,1.1,.65);scene.add(moon);
  const world=group(scene);
  // Turned mahogany, brass inlay and a little brass badge.
  for(const [y,r,h,c] of [[-1.88,1.59,.09,gold],[-1.79,1.56,.13,wood],[-1.69,1.47,.09,gold],[-1.52,1.42,.29,wood],[-1.38,1.52,.06,gold],[-1.31,1.5,.08,red],[-1.24,1.56,.09,gold],[-1.15,1.55,.12,snow]])mesh(scene,drum,c,0,y,0,r,h,r);
  for(let i=0;i<42;i++){
    const angle=i*tau/42;
    const m=mesh(scene,cube,gold,1.424*Math.sin(angle),-1.532,1.424*Math.cos(angle),.075,.075,.018);
    m.rotation.y=angle;m.rotateZ(pi/4);
  }
  mesh(world,ball,snow,0,-1.1,0,1.56,.17,1.56);
  function ring(r,y,c,w){
    const m=mesh(world,new T.TorusGeometry(r,w,6,104),c,0,y,0);m.rotation.x=pi/2;
  }
  ring(1.32,-.967,wood,.018);ring(1.195,-.967,wood,.018);
  for(let i=0;i<59;i++){
    const a=tau*i/59;
    mesh(world,cube,0x77402c,1.25*Math.sin(a),-.985,1.25*Math.cos(a),.052,.031,.25).rotation.y=a;
  }
  const starShape=new T.Shape();
  for(let i=0;i<10;i++){
    const a=tau*i/10,r=i%2?.47:1;
    starShape[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
  }
  const star=new T.ExtrudeGeometry(starShape,{depth:.14,bevelThickness:.074,bevelSize:.045,bevelSegments:2});
  function tree(x,z,h,ornate){
    const o=group(world);o.position.set(x,-.97,z);o.scale.setScalar(h);
    mesh(o,drum,wood,0,.12,0,.047,.26,.047);
    for(let j=0;j<4;j++){
      const r=.30-j*.046,y=.31+j*.154;
      mesh(o,cone,j%2?pine:green,0,y,0,r,.406,r);
      mesh(o,cone,snow,0,y+.05,0,r*.95,.33,r*.95);
      if(ornate)for(let i=0;i<12;i++){
        const a=i*tau/12+j*.38;
        mesh(o,ball,i%4===1?red:i%3===1?gold:warm,r*.92*Math.cos(a),y-.175+.011*Math.sin(a*3),r*.92*Math.sin(a),.0155);
      }
    }
    if(ornate)mesh(o,star,lit,0,1.014,0,.093);
  }
  tree(-.18,-.26,2.43,true);
  for(const [x,z,h] of [[-1,.05,1.12],[.97,-.28,1.4],[.51,-.77,1.27],[-.64,-.75,1.12],[.99,.31,.76],[-.15,.86,.5]])tree(x,z,h);
  function cottage(x,z,angle,c,h){
    const g=group(world);g.position.set(x,-.985,z);g.rotation.y=angle;
    mesh(g,cube,c,0,h/2,0,.43,h,.39);
    mesh(g,cube,wood,.117,h+.16,-.07,.08,.26,.087);
    mesh(g,cube,snow,.117,h+.295,-.07,.119,.045,.124);
    for(const s of [-1,1]){
      mesh(g,cube,snow,s*.131,h+.045,0,.346,.075,.51).rotation.z=-s*.64;
      mesh(g,cube,warm,s*.117,h*.54,.2,.077,h*.365,.016);
      mesh(g,cube,wood,s*.117,h*.54,.213,.009,h*.37,.009);
      mesh(g,cube,wood,s*.117,h*.54,.213,.085,.009,.009);
    }
    mesh(g,cube,0x152735,0,.115,.201,.089,.23,.024);
  }
  cottage(-.615,.53,-.34,red,.47);cottage(.46,.54,.22,green,.56);
  const round=group(world),locomotive=group(round);
  for(let n=0;n<4;n++){
    const v=n?group(round):locomotive,a=n*.43;v.position.set(1.26*Math.sin(a),-.883,1.26*Math.cos(a));v.rotation.y=a;
    mesh(v,cube,0x101927,0,.03,0,.47,.061,.218);
    if(!n){
      mesh(v,drum,green,-.08,.148,0,.117,.32,.117).rotation.z=pi/2;
      mesh(v,drum,gold,-.224,.148,0,.123,.034,.123).rotation.z=pi/2;
      mesh(v,ball,lit,-.253,.16,0,.044);
      mesh(v,drum,wood,-.155,.296,0,.05,.17,.05);mesh(v,drum,gold,-.155,.38,0,.078,.044,.078);
      mesh(v,cube,red,.131,.188,0,.193,.28,.21);mesh(v,cube,gold,.131,.343,0,.24,.04,.255);
      mesh(v,cube,warm,.131,.233,0,.108,.111,.219);
    }else{
      mesh(v,cube,n%2?red:green,0,.162,0,.445,.237,.224);
      mesh(v,cube,gold,0,.283,0,.459,.027,.25);
      mesh(v,cube,snow,0,.31,0,.455,.04,.254);
      for(let j=-1;j<=1;j++)mesh(v,cube,warm,.125*j,.189,0,.078,.094,.233);
    }
    for(const x of [-.14,.14]){
      mesh(v,drum,wood,x,-.011,0,.073,.242,.073).rotation.x=pi/2;
      mesh(v,drum,gold,x,-.011,0,.039,.252,.039).rotation.x=pi/2;
    }
  }
  const puffs=Array.from({length:6},()=>mesh(locomotive,ball,new T.MeshBasicMaterial({color:0xfff8ed,transparent:true,depthWrite:false}),0,0,0));
  const flakes=[],coords=[];
  for(let i=0;i<330;i++){
    const a=i*2.4,r=1.79*Math.sqrt(Math.random());
    flakes.push([r*Math.cos(a),r*Math.sin(a),Math.random(),Math.sqrt(3.36-r*r)]);coords.push(0,0,0);
  }
  const geo=new T.BufferGeometry(),dust=new T.Float32BufferAttribute(coords,3);
  geo.setAttribute('position',dust);
  const flurry=new T.Points(geo,new T.PointsMaterial({size:.021,color:0xf4ffff,transparent:true,opacity:.86}));
  flurry.frustumCulled=false;scene.add(flurry);
  // Fresnel rim, reflected strip lights and a translucent blue tint.
  const glass=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'varying vec3 v,n;void main(){vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*p;}',
    fragmentShader:'varying vec3 v,n;void main(){vec3 N=normalize(n); float edge=pow(1.-max(dot(normalize(v),N),0.),2.7);float gleam=pow(max(dot(N,normalize(vec3(-.52,.62,.43))),0.),78.)*.43+pow(max(dot(N,normalize(vec3(.77,.34,.29))),0.),130.)*.32;gl_FragColor=vec4(vec3(.43,.75,1.)+vec3(gleam),min(.89,.045+edge*.9+gleam));}'});
  const shell=mesh(scene,new T.SphereGeometry(1.91,96,58,0,tau,0,2.265),glass,0,0,0);
  shell.renderOrder=8;
  // The holiday locomotive is in the menu. The ending runs the exact
  // workshop model on that same railway, with its own steering and motor.
  const model=report?.build?buildToyKit(T,world,false):null;
  const stock=model&&(report.cars?.length||report.engine)?window.createTrainCars(T,world):null;
  const keys=new Set(),dustTrail=[];
  let drag=null,angle=0,step=0,spin=0,held=false,charge=0,speed=0,rise=0,lap=.32,boosts=0;
  if(model){
    round.visible=false;
    const toyLight=new T.PointLight(0xffecbf,.94,3.2);toyLight.position.set(.5,1.08,1.72);scene.add(toyLight);
    model.fit(report.build,report.flightKit);
    model.shadow.visible=false;
    model.toy.scale.setScalar(report.flightKit===2?.237:model.canFly?.24:.276);
    if(stock){
      stock.fit(report,model.toy);
      for(const car of stock.cars)car.scale.copy(model.toy.scale);
      // Centre the coupled train around the near side of the globe.
      lap-=stock.cars.length*.253;
    }
    for(let n=0;n<20;n++)dustTrail.push(mesh(world,ball,n%3===1?lit:warm,0,0,0,.01));
    canvas.setAttribute('aria-label','Play with your toy. Hold or press Space to '+(model.canFly?'fly':'speed up')+'. Drag to spin the globe.');
  }
  function boost(){
    if(!model)return;
    charge=1.18;spin=.55;boosts++;
  }
  function key(code,down){
    if(!model)return;
    if(down){
      if(code==='Space'||code==='ArrowUp')boost();
      keys.add(code);
    }else keys.delete(code);
  }
  function tick(dt){
    if(!model)return;
    spin=Math.max(0,spin-dt);
    angle+=(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')))*dt*2.25;
    const fly=held||keys.has('Space')||keys.has('ArrowUp')||charge>0;
    const brake=keys.has('ArrowDown');
    const motor=[.99,1.28,1.1][report.build[1]];
    const goal=brake?0:fly?motor*1.46:reduced?0:.33*motor;
    speed+=(goal-speed)*(1-Math.exp(-dt*(brake?10:4)));
    const altitude=fly&&!brake&&model.canFly?1:0;
    rise+=(altitude-rise)*(1-Math.exp(-dt*(altitude?3.35:2.5)));
    lap-=dt*speed;
    charge=Math.max(0,charge-dt);
    const rotor=report.flightKit===2;
    const height=-.941+rise*(1.14+.24*Math.cos(lap*2));
    model.toy.position.set(1.23*Math.sin(lap),height,1.23*Math.cos(lap));
    model.toy.rotation.set(rotor?0:-rise*.16*Math.sin(2*lap),lap-pi/2,rotor?0:.22*rise,'YXZ');
    model.animate(dt,-lap,1.73*speed,-lap*5.8);
    let tail=lap;
    if(stock){
      const scale=model.toy.scale.x;
      for(const [i,car] of stock.cars.entries()){
        tail+=scale*(i?2.24:rotor?3.25:2.40)/1.23;
        car.position.set(1.23*Math.sin(tail),-.941+rise*(1.14+.24*Math.cos(tail*2)),1.23*Math.cos(tail));
        car.rotation.set(-rise*.16*Math.sin(2*tail),tail-pi/2,.10*rise,'YXZ');
      }
      stock.couple(model.toy);
      stock.tick(-lap,-lap*1.23/scale);
    }
    dustTrail.forEach((dot,i)=>{
      const t=i/20,u=tail+.28+t*.9;
      dot.visible=speed>.54;
      dot.position.set(1.23*Math.sin(u),-.831+rise*(1.14+.24*Math.cos(tail*2))+.048*Math.sin(7*i+u*9),1.23*Math.cos(u));
      dot.scale.setScalar((1-t)*(.023+.009*Math.sin(i*1.4+lap*7)));
    });
  }
  tick(0);
  function resize(){
    const w=canvas.clientWidth;if(!w)return;
    R.setPixelRatio(Math.min(2,devicePixelRatio,1150/w));R.setSize(w,w,false);
  }
  canvas.onpointerdown=e=>{
    e.stopPropagation();drag=e.clientX;
    canvas.setPointerCapture(e.pointerId);held=true;boost();
  };
  canvas.onpointermove=e=>{
    if(drag!=null){angle+=(e.clientX-drag)*.013;drag=e.clientX;spin=.6}
  };
  const lift=()=>{drag=null;held=false};
  const blur=()=>{keys.clear();lift()};
  window.addEventListener('blur',blur);
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=lift;
  function draw(time){
    const dt=Math.min(.1,Math.max(0,time-step));step=time;if(!model)spin=Math.max(0,spin-dt);
    world.rotation.y=.19*Math.sin(time*.43)+angle;
    round.rotation.y=-.38*time-.08;
    for(const [i,p] of puffs.entries()){
      const age=(time*.86+i/6)%1;
      p.position.set(-.155+age*.25,.39+age*.52,0);
      p.scale.setScalar(.037+.092*age);p.material.opacity=.62*(1-age);
    }
    flakes.forEach(([x,z,f,h],i)=>dust.setXYZ(i,x+.026*Math.sin(i+time),h-2*h*((f+time*.14+spin*.17)%1),z));
    dust.needsUpdate=true;R.render(scene,camera);
  }
  resize();
  return {draw,resize,tick,key,canFly:model?.canFly,state:()=>model?{speed,rise,boosts,angle,flightKit:report.flightKit,build:report.build,
      cars:report.cars||[],engine:report.engine,carPositions:stock?.cars.map(car=>car.position.toArray())||[]}:null,dispose(){
    window.removeEventListener('blur',blur);
    stock?.dispose();
    const pool=new Set();scene.traverse(o=>{if(o.material)pool.add(o.material);if(o.geometry)pool.add(o.geometry)});
    pool.forEach(v=>{v.map?.dispose();v.dispose()});R.dispose();R.forceContextLoss();
  }};
}

const eras=['Solo bells','Classical','Swing','Classic rock','Modern rock','Hip-hop','Techno','Starlight'];
window.createFinale=function(host,{report,exit,save,sound}){
  const end=!!report, reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let time=0,roll=0,tab=end?'results':'crew',auto=end&&!reduced,stopped=false,paused=reduced;
  const root=document.createElement('section');
  root.className='winterFinale'+(end?' endShow':' menuShow');
  root.setAttribute('aria-label',end?'Trip report and credits':'Credits');
  const rows=end?[
    ['Ticket punches',report.punches+' / 3 on green'],
    ['Cocoa',report.cocoa],
    ['Signal lamps',report.signalMatches+' / 3 · '+(report.signal==='First try'?'No misses':report.signal)],
    ['Speed in range',report.speed+'%'],
    ['Gift deliveries',report.delivered+' / 3'],
    ...(report.josh?[['Retries',String(report.retries)]]:[]),
    ['Ice crossing',report.escape],
    ['Sleigh rings',report.hits+' / 5'],
  ]:[];
  const people='<div class="headCredit">A game by AI pilot</div><h3>Zelda Hatzer</h3><p>A father–daughter adventure with <b>Will (Dad)</b><br>With <b>Pinky Hatzer</b></p>';
  const tools='<div class="creditsTools"><span><strong>Meshy</strong> · 3D character models</span><span><strong>ElevenLabs</strong> · Narrator, Captain June and chef</span><span><strong>OpenAI Sound</strong> · Santa, passengers, music and effects</span></div>';
  const credits=[
    ['Game Changers AI','North Pool Express','A Christmas adventure'],
    ['AI pilot','Zelda Hatzer','Game design and playtesting'],
    ['A father–daughter adventure','Will (Dad)','With Pinky Hatzer'],
    ['Character models','Meshy','Captain June, the chef and Santa'],
    ['Voices','ElevenLabs','Jessica · Narrator<br>Sarah · Captain June<br>Charlie · Cocoa chef'],
    ['Santa and 13 passengers','OpenAI Sound','Also music and sound effects'],
    ['Holiday music','Jingle Bells','James Pierpont · 1857'],
    ['Sleigh, gifts and voices','Hannah Hatzer','Playtesting and ideas'],
    ['Josh Mode','Joshua Hatzer','Hard mode idea'],
    ['Workshop design','Krista','Custom train cars, lights and logos'],
    ['Our inspiration','A family tradition','Watching <em>The Polar Express</em> together'],
    ['Game Changers AI','Merry Christmas','Thank you for riding with us!']
  ];
  const crew='<section class="castList" id="extraCredits">'+people+tools+
    '<div class="fineprint">Jingle Bells · James Pierpont, 1857<br>Silent Night · Franz Xaver Gruber<br>The First Noël · Traditional<br>Inspired by a family tradition of watching <em>The Polar Express</em>. An independent tribute, unaffiliated with the film.</div>'+
    '<details><summary>Family contributions</summary><p>Hannah Hatzer · Sleigh, gifts and passenger ideas<br>Joshua Hatzer · Josh Mode<br>Krista · Workshop design and train decorating</p></details></section>';
  let ticket='';
  if(end){
    const sought=report.sought.map(x=>'<span class="'+(x.found?'found':'')+'">'+(x.found?'✓ ':'○ ')+x.name+'</span>').join(' ');
    ticket='<section class="report"><div class="scoreRow"><span>'+(report.josh?'★ ★ ★':report.watched?'Autoplay':'Your trip')+' · '+report.duration+(report.best?'<br>Best on this device · '+report.best.toLocaleString('en-US'):'')+'</span><b>'+report.total.toLocaleString('en-US')+' pts</b></div>'+
      '<dl>'+rows.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'+
      '<div class="sightings"><div><b>Animal clues</b> '+(report.sought.length?report.matched+' / '+report.sought.length:'Free spotting')+' &nbsp;·&nbsp; '+report.bonus+' bonus pts</div>'+
      '<div class="animalList">'+(sought||(!report.animals?'No sightings':''))+report.species.filter(name=>!report.sought.some(s=>s.name===name)).map(name=>'<span class="extraSpot">+ '+name+'</span>').join('')+'</div></div>'+
      '<div class="buildLine"><b>Toy '+(report.model+81*report.flightKit)+' of 243</b> '+(report.cars?.length?' · '+report.cars.length+(report.cars.length===1?' car':' cars')+' · ':' &nbsp; ')+report.parts.join(' · ')+(report.flightKit?' · '+toyFlightNames[report.flightKit]:'')+'</div></section>';
  }
  root.innerHTML='<aside class="globeBox"><canvas aria-label="Drag to spin the miniature winter train"></canvas><div class="globeNote">Drag to spin</div>'+
    '<div id="recordLabel"></div></aside>'+
    '<div class="finalCopy"><div class="finalBrand"><img src="'+document.getElementById('gameMark').src+'" alt=""><div>Game Changers AI<small>North Pool Express · 2026</small></div></div>'+
    '<h2 id="finalHeading"></h2><div class="pages">'+ticket+crew+
    '<div class="creditRoll"><div class="scrollTrack">'+credits.map(([a,b,c])=>'<div><span>'+a+'</span><h3>'+b+'</h3><p>'+c+'</p></div>').join('')+'</div></div></div>'+
    '<div class="finalActions">'+(end?'<button id="showResults">Report card</button>':'')+
    '<button id="creditDetails">Credits</button><button id="rollToggle">Roll credits</button>'+
    (end?'<button id="cardSave">Save card</button>':'<button id="musicToggle">Play music</button>')+
    '<button id="cardMenu">Main menu</button></div></div>';
  host.append(root);
  const q=key=>root.querySelector(key),label=q('#recordLabel'),heading=q('h2'),toggle=q('#rollToggle'),creditsBtn=q('#creditDetails');
  const canvas=q('canvas');
  let ball,raf,prev=0,music=end?0:null;
  if(canvas.getContext('webgl2',{alpha:true,antialias:true}))ball=globe(canvas,report,reduced);
  else{canvas.hidden=true;root.classList.add('flat')}
  if(end&&ball)q('.globeNote').textContent=(matchMedia('(pointer:coarse)').matches?'Hold':'Hold Space')+(ball.canFly?' to fly':' to race')+'  ·  Drag to spin';
  const resize=()=>{ball?.resize();if(canvas.clientWidth)ball?.draw(reduced?0:time)};
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  function show(page){
    tab=page;root.dataset.page=page;q('.pages').scrollTop=0;
    heading.textContent=page==='results'?(report.josh?'Josh Mode won!':'Trip report'):page==='crew'?'Credits':'Merry Christmas';
    q('.report')?.toggleAttribute('hidden',page!=='results');
    q('.castList').hidden=page!=='crew';q('.creditRoll').hidden=page!=='roll';
    if(q('#showResults'))q('#showResults').hidden=page==='results';
    creditsBtn.hidden=page==='crew';
    toggle.textContent=page==='roll'?(paused?'Resume':'Pause'):'Roll credits';
    if(page==='roll'){roll=0;paused=false;toggle.textContent='Pause'}
  }
  function switchPage(next){auto=false;show(next);sound('page')}
  if(end){
    q('#showResults').onclick=()=>switchPage('results');q('#cardSave').onclick=save;
  }else{
    q('#musicToggle').onclick=()=>{
      music=music==null?time:null;score.soundtrack(music==null?null:'credits');
      q('#musicToggle').textContent=music==null?'Play music':'Stop music';
    };
  }
  q('#cardMenu').onclick=exit;
  creditsBtn.onclick=()=>switchPage('crew');
  toggle.onclick=()=>{
    if(tab!=='roll')switchPage('roll');
    else{paused=!paused;toggle.textContent=paused?'Resume':'Pause'}
  };
  show(tab);
  const rollBox=q('.creditRoll'),track=q('.scrollTrack');
  function update(dt){
    time+=dt;ball?.tick(dt);
    if(auto&&time>12){auto=false;show('roll')}
    if(tab==='roll'&&!paused){roll+=dt;if(roll>51)show('crew')}
    const sec=music==null?Infinity:time-music;
    const caption=sec<64?'Jingle Bells  ·  '+eras[Math.floor(sec/8)]:end?'Thank you for riding with us!':'';
    if(caption!==label.textContent)label.textContent=caption;
    if(!end&&music!==null&&sec>=64){music=null;score.soundtrack(null);q('#musicToggle').textContent='Play music'}
  }
  function draw(){
    if(tab==='roll'){
      const start=rollBox.clientHeight*.27;
      const travel=track.offsetHeight-rollBox.clientHeight*.77;
      track.style.transform='translate3d(0,'+(start-Math.max(0,Math.min(1,(roll-1)/47))*travel)+'px,0)';
    }
    ball?.draw(reduced?0:time);
  }
  function frame(now){
    if(stopped)return;
    if(!prev||now-prev>=32){update(prev?Math.min(.12,(now-prev)/1000):0);draw();prev=now}
    raf=requestAnimationFrame(frame);
  }
  if(!end)raf=requestAnimationFrame(frame);
  return {update,draw,resize,key:(code,down)=>ball?.key(code,down),state:()=>({tab,roll,paused,globe:ball?.state()}),dispose(){
    stopped=true;cancelAnimationFrame(raf);observer.disconnect();ball?.dispose();
    if(!end&&music!==null)score.soundtrack(null);root.remove();
  }};
};
})();
