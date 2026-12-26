// The workbench, bedroom and snow globe use the same parts and flight kits.
// Local +Z is the nose of the model. The bedroom and its rails use metres.
window.toyPartNames=[
  ['Rail wheels','Road tires','Skis'],['Steam','Race motor','Propeller'],
  ['Cab','Spoiler','Wings'],['Brass key','Pinwheel','Wishing star']
];
window.toyFlightNames=['No extra','Extra wings','Helicopter rotor'];
window.buildToyKit=function(T,scene,pedestal){
  'use strict';
  const {PI,sin,cos}=Math,H=PI/2,tau=2*PI,vec=(...v)=>new T.Vector3(...v);
  let seed=2512;
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  function texture(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    draw(c.getContext('2d'),w,h);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return map;
  }
  const matte=(color,metalness=.09,roughness=.42,extra)=>new T.MeshStandardMaterial({color,metalness,roughness,...extra});
  const enamel=c=>matte(c,.33,.219);
  const red=enamel(0xbb0917),teal=enamel(0x00615b),blue=enamel(0x114999),ivory=enamel(0xffe8b7);
  const gold=matte(0xf5b045,.82,.211),satin=matte(0xd58a35,.58,.31),silver=matte(0xc3d3df,.83,.24);
  const black=matte(0x111725,.57,.29),tyre=matte(0x15151b,.04,.55),leather=matte(0x671f15,.04,.49);
  const glass=matte(0x23688b,.52,.12),lamp=new T.MeshBasicMaterial({color:new T.Color(4.4,2.1,.58)});
  const windowGlow=matte(0xffb327,.15,.33,{emissive:0xff8509,emissiveIntensity:.88});
  const enamelLabel=matte(0xffffff,.22,.34,{map:texture(256,256,(c,w,h)=>{
    c.fillStyle='#fff3d0';c.fillRect(0,0,w,h);
    c.strokeStyle='#b70e1f';c.lineWidth=9;c.beginPath();c.arc(128,128,114,0,tau);c.stroke();
    c.fillStyle='#16172e';c.font='italic 900 140px Georgia';c.textAlign='center';c.fillText('25',120,173);
  })});
  const plane=new T.PlaneGeometry(),round=new T.SphereGeometry(1,24,15);
  const pipe=new T.CylinderGeometry(1,1,1,36),hoop=new T.TorusGeometry(1,.057,8,40);
  const disk=new T.CircleGeometry(1,36),tab=new T.BoxGeometry(1,1,1,5,5,5);
  // Rounded enamel edges catch the white window reflections in the probe.
  {
    const p=tab.attributes.position,n=tab.attributes.normal;
    const norm=vec(),v=vec(),r=.118;
    for(let j=0;j<p.count;j++){
      v.fromBufferAttribute(p,j);
      norm.copy(v).sub(v.clampScalar(r-.5,.5-r)).normalize();v.addScaledVector(norm,r);
      p.setXYZ(j,v.x,v.y,v.z);n.setXYZ(j,norm.x,norm.y,norm.z);
    }
  }
  const shape=new T.Shape();
  for(let i=0;i<10;i++){
    const a=i*PI/5+H,r=i%2?.46:1;shape[i?'lineTo':'moveTo'](r*cos(a),r*sin(a));
  }
  shape.closePath();
  const star=new T.ExtrudeGeometry(shape,{depth:.076,bevelThickness:.035,bevelSize:.038,bevelSegments:2});
  function lathe(profile){
    return new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),40);
  }
  function group(parent,x=0,y=0,z=0){
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  }
  const toy=group(scene),base=group(toy),stage=group(scene);
  // Workshop modules detach to their floor stands, so keep references to
  // their body enamels here. Small details retain the original materials.
  const paintable=[];
  function finish(factory,shade=1){
    const material=factory.clone();
    paintable.push({material,factory,shade});
    return material;
  }
  const boiler=finish(teal),racer=finish(red),airframe=finish(blue),roof=finish(teal,.36);
  toy.setPaint=tint=>{
    for(const {material,factory,shade} of paintable){
      if(tint)material.color.set(tint).multiplyScalar(shade);
      else material.color.copy(factory.color);
    }
  };
  const modules=Array.from({length:4},()=>Array.from({length:3},()=>group(toy)));
  const sections=new Map(),tmp=new T.Object3D();
  const signs=[-1,1],wheels=[],rods=[];
  let parent=base;
  function put(geometry,material,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const key=parent.id+'/'+geometry.id+'/'+material.id;
    if(!sections.has(key))sections.set(key,{parent,geometry,material,instances:[]});
    tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz);tmp.scale.set(w,h,d);tmp.updateMatrix();
    sections.get(key).instances.push(tmp.matrix.clone());
  }
  const box=(m,...a)=>put(tab,m,...a);
  const ball=(m,x,y,z,w,h=w,d=w,...angle)=>put(round,m,x,y,z,w,h,d,...angle);
  const cylinder=(m,x,y,z,r,l,rx=0,rz=0)=>put(pipe,m,x,y,z,r,l,r,rx,0,rz);
  const ring=(m,x,y,z,r,rx=0,ry=0)=>put(hoop,m,x,y,z,r,r,r,rx,ry);
  const badge=(m,x,y,z,r,ry=0,rx=0)=>put(star,m,x,y,z,r,r,r,rx,ry);
  function strut(m,a,b,r){
    const v=vec(...a),u=vec(...b),l=u.distanceTo(v);
    tmp.quaternion.setFromUnitVectors(vec(0,1,0),u.sub(v).normalize());
    put(pipe,m,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,l,r,...tmp.rotation.toArray().slice(0,3));
  }
  function wheel(z,r,x,width,type){
    const frame=parent;parent=group(frame,0,r,z);wheels.push({axle:parent,r});
    cylinder(black,0,0,0,.042,x*2,0,H);
    for(const j of signs){
      const side=x+width*.5;
      cylinder(type===0?black:tyre,j*x,0,0,r,width,0,H);
      for(const b of [-1,1])ring(type===0?silver:tyre,j*(x+b*width*.407),0,0,r*.955,0,H);
      cylinder(type===1?ivory:gold,j*side,0,0,r*.83,.014,0,H);
      cylinder(type===0?red:type===1?black:blue,j*(side+.012),0,0,r*.702,.02,0,H);
      for(let n=0;n<6;n++)box(type===0?satin:silver,j*(side+.024),0,0,.015,r*1.36,.019,n*PI/6);
      cylinder(gold,j*(side+.036),0,0,r*.291,.054,0,H);
      ball(type===0?red:gold,j*(side+.068),0,0,.024,.042,.042);
    }
    parent=frame;
  }
  // Common sockets are visible when an attachment lifts off its pins.
  box(black,0,.415,0,.691,.138,2.064);
  box(gold,0,.486,0,.762,.046,2.083);
  box(boiler,0,.635,-.625,.732,.285,.8);
  box(gold,0,.773,-.625,.761,.038,.82);
  for(const j of signs){
    cylinder(satin,.31*j,.072+.415,-.58,.034,.224);
    for(let i=0;i<5;i++)ball(gold,.369*j,.557,-.94+.149*i,.014);
    badge(gold,.37*j,.671,-.625,.099,H*j);
  }

  // 1. Running gear. The eccentric pins of the steam drive move its rods.
  parent=modules[0][0];
  box(racer,0,.352,0,.82,.095,2.17);
  for(const z of [-.682,0,.682])wheel(z,.24,.343,.158,0);
  for(const j of signs){
    const g=parent;parent=group(g,.518*j,.24,0);rods.push(parent);
    box(silver,0,0,0,.033,.062,1.423);
    for(const z of [-.682,0,.682]){
      cylinder(gold,0,0,z,.059,.052,0,H);cylinder(black,.033*j,0,z,.023,.025,0,H);
    }
    parent=g;
    cylinder(gold,j*.296,.346,1.135,.063,.163,H);
    cylinder(black,j*.296,.346,1.227,.076,.041,H);
    for(let n=0;n<5;n++)box(red,j*(.04+n*.088),.187,1.15-n*.017,.044,.297,.057,-.47);
  }
  box(gold,0,.06,1.184,.895,.049,.076);
  parent=modules[0][1];
  for(const z of [-.687,.687])wheel(z,.258,.415,.266,1);
  for(const j of signs){
    box(racer,.435*j,.228,0,.23,.114,.945);
    box(silver,.554*j,.242,0,.022,.048,.901);
    for(const z of [-.687,.687]){
      const arch=new T.TorusGeometry(.301,.049,10,30,PI);
      put(arch,racer,j*.43,.26,z,1,1,3.34,0,H);
    }
    cylinder(gold,j*.414,.451,.966,.091,.134,H);
    cylinder(lamp,j*.414,.451,1.042,.073,.021,H);
    ball(red,j*.36,.453,-1.015,.059,.065,.069);
  }
  box(silver,0,.263,1.09,1.01,.072,.104);
  box(silver,0,.263,-1.09,1.01,.072,.104);
  parent=modules[0][2];
  for(const z of [-.69,.69])wheel(z,.136,.284,.133,2);
  for(const j of signs){
    for(const z of [-.69,.69])strut(satin,[.248*j,.42,z*.56],[.311*j,.129,z],.036);
    ball(airframe,.413*j,.163,0,.104,.088,1.038);
    box(ivory,.413*j,.119,0,.192,.04,1.773);
    for(const z of [-.627,.627])ring(gold,.413*j,.169,z,.088);
    ball(gold,.413*j,.172,.948,.071,.066,.113);
  }

  // 2. Power plants. Each engine has a different profile, finish and nose.
  parent=modules[1][0];
  cylinder(boiler,0,.823,.365,.35,1.16,H);
  for(const z of [-.182,.074,.42,.788,.928])cylinder(gold,0,.823,z,.358,.037,H);
  cylinder(black,0,.823,.961,.342,.074,H);
  ring(gold,0,.823,1.004,.316);
  cylinder(satin,0,.823,1.025,.193,.065,H);
  cylinder(black,0,.823,1.063,.163,.047,H);
  ball(lamp,0,.823,1.084,.119,.119,.043);
  for(let k=0;k<14;k++)ball(satin,.261*sin(k*tau/14),.823+.261*cos(k*tau/14),1.003,.014);
  put(lathe([[0,0],[.155,0],[.12,.11],[.115,.306],[.184,.421],[.195,.493],[.143,.493],[.12,.362],[0,.32]]),
    black,0,1.134,.61,1,1,1);
  cylinder(gold,0,1.216,.61,.135,.038);
  cylinder(gold,0,1.594,.61,.197,.044);
  cylinder(tyre,0,1.628,.61,.142,.011);
  cylinder(gold,0,1.212,.017,.128,.149);
  ball(gold,0,1.288,.017,.128,.094,.128);
  for(const j of signs){
    cylinder(gold,j*.362,.857,.366,.018,1.032,H);
    for(const z of [-.1,.366,.82])ball(satin,j*.357,.857,z,.034);
    cylinder(black,j*.35,.602,.6,.078,.563,H);
    for(const z of [.356,.833])cylinder(satin,j*.35,.602,z,.084,.046,H);
  }
  parent=modules[1][1];
  box(racer,0,.697,.395,.688,.407,1.23);
  cylinder(racer,0,.844,.386,.34,1.196,H);
  for(const j of signs){
    box(ivory,.072*j,1.177,.386,.066,.017,1.19,0,0,-.205*j);
    for(let k=0;k<7;k++)box(black,.351*j,.852,.027+k*.091,.019,.185,.033,-.164);
    for(let k=0;k<3;k++)strut(silver,[.332*j,.681,.23+.173*k],[.463*j,.594,.065+.173*k],.047);
    cylinder(silver,.461*j,.594,.081,.062,.73,H);
    cylinder(black,.461*j,.594,-.29,.05,.027,H);
  }
  box(silver,0,.814,1.002,.537,.566,.081);
  box(black,0,.814,1.053,.475,.522,.041);
  for(let k=-4;k<=4;k++)box(silver,.048*k,.814,1.078,.017,.476,.032);
  cylinder(gold,0,.824,1.108,.14,.027,H);
  put(disk,enamelLabel,0,.824,1.128,.126,.126,1);
  parent=modules[1][2];
  cylinder(airframe,0,.827,.31,.329,1.064,H);
  for(const z of [-.162,.578,.82])cylinder(gold,0,.827,z,.342,.036,H);
  for(const j of signs){
    box(ivory,.324*j,.81,.164,.024,.081,.698);
    cylinder(ivory,.343*j,.829,.211,.151,.025,0,H);
    badge(red,.358*j,.829,.211,.117,H*j);
  }
  cylinder(red,0,.828,.857,.388,.238,H);
  cylinder(black,0,.828,.982,.352,.021,H);
  ring(gold,0,.828,.995,.37);
  for(let n=0;n<9;n++){
    const a=n*tau/9;
    cylinder(silver,.226*cos(a),.828+.226*sin(a),1.019,.049,.177,0,a-H);
    ball(gold,.323*cos(a),.828+.323*sin(a),1.016,.026);
  }
  cylinder(satin,0,.828,1.122,.104,.264,H);
  const prop=group(parent,0,.828,1.274);parent=prop;
  for(let j=0;j<3;j++){
    const angle=j*tau/3;
    ball(black,.327*sin(angle),.327*cos(angle),0,.083,.349,.024,0,.12,-angle);
    ball(ivory,.596*sin(angle),.596*cos(angle),0,.062,.081,.026,0,.12,-angle);
  }
  ball(gold,0,0,.016,.15,.15,.221);ring(red,0,0,.026,.15);
  // 3. The cab, race wing and flying surfaces attach to the rear deck.
  parent=modules[2][0];
  box(racer,0,1.091,-.622,.757,.652,.788);
  for(const j of signs){
    box(gold,.378*j,1.119,-.626,.045,.46,.622);
    for(const z of [-.474,-.777]){
      box(black,.404*j,1.135,z,.024,.397,.275);
      box(windowGlow,.42*j,1.14,z,.015,.342,.222);
      box(satin,.43*j,1.182,z,.014,.021,.228);
    }
    for(const z of [-.992,-.249])box(roof,.389*j,1.107,z,.075,.618,.076);
    box(satin,.394*j,.849,-.622,.059,.031,.755);
    box(gold,.192*j,1.158,-1.016,.302,.349,.038);
    box(windowGlow,.192*j,1.158,-1.042,.254,.302,.026);
  }
  box(gold,0,1.419,-.623,.964,.063,.976);
  box(roof,0,1.488,-.623,.985,.108,.997);
  for(const x of [-.304,0,.304])box(gold,x,1.544,-.623,.018,.019,.902);
  cylinder(black,0,1.36,-.191,.108,.115,H);
  cylinder(lamp,0,1.36,-.128,.078,.024,H);
  function cockpit(){
    box(leather,0,.815,-.65,.538,.124,.518);
    box(leather,0,.977,-.892,.531,.41,.134,-.15);
    for(let j=-2;j<=2;j++)box(leather,j*.096,.992,-.81,.09,.321,.064,-.15);
    box(glass,0,.91,-.304,.622,.303,.063,-.37);
    box(silver,0,1.044,-.36,.663,.035,.055);
    for(const j of signs)box(silver,.31*j,.918,-.311,.033,.322,.052,-.37);
  }
  parent=modules[2][1];cockpit();
  for(const j of signs){
    box(racer,.334*j,.826,-.63,.116,.131,.768);
    box(black,.268*j,1.046,-1.057,.052,.619,.102,-.255);
    box(gold,.268*j,1.304,-1.127,.081,.062,.16);
    box(racer,.65*j,1.371,-1.115,.079,.281,.511,-.091);
    put(disk,enamelLabel,.694*j,1.374,-1.115,.115,.115,1,0,H*j);
    box(red,.183*j,.655,-1.068,.214,.091,.051);
  }
  box(racer,0,1.364,-1.12,1.303,.102,.499,-.15);
  for(const j of signs)box(ivory,.099*j,1.416,-1.117,.091,.012,.491,-.15);
  box(silver,0,1.329,-.878,1.24,.024,.036);
  parent=modules[2][2];cockpit();
  for(const j of signs){
    for(const y of [.789,1.453]){
      const span=y>1?1.652:1.377;
      box(airframe,j*span*.5,y,-.463,span,.094,.543);
      ball(airframe,j*span,y,-.463,.111,.047,.266);
      for(const k of [0,1])box(k?ivory:red,j*(span-.16+k*.117),y,-.463,.082,.099,.549);
      box(gold,j*span*.5,y,-.194,span,.038,.023);
      for(let n=0;n<5;n++)box(satin,j*(.434+n*.153),y+.048,-.468,.009,.006,.49);
      if(y>1){
        put(disk,ivory,j*1.18,y+.051,-.46,.184,.184,1,-H);
        badge(red,j*1.18,y+.053,-.46,.165,0,-H);
      }
    }
    for(const z of [-.27,-.649]){
      strut(gold,[j*.42,.791,z],[j*.659,1.453,z],.019);
      strut(gold,[j*1.159,.791,z],[j*1.267,1.453,z],.025);
      strut(silver,[j*.659,1.453,z],[j*1.159,.791,z],.008);
    }
  }
  box(airframe,0,1.453,-.463,.216,.098,.544);
  ball(red,0,.898,-1.089,.622,.048,.236);
  ball(red,0,1.028,-1.121,.05,.316,.181,-.29);
  for(const j of signs)badge(ivory,j*.052,1.096,-1.125,.102,H*j);

  // All three roofs meet the charm socket at the same height.
  parent=modules[2][1];
  strut(gold,[0,1.395,-1.103],[0,1.552,-.636],.045);
  parent=modules[2][2];cylinder(gold,0,1.529,-.636,.073,.058);
  for(const m of modules[3]){
    parent=m;
    cylinder(black,0,1.574,-.636,.133,.052);
    cylinder(gold,0,1.61,-.636,.121,.033);
    cylinder(gold,0,1.742,-.636,.042,.247);
  }
  const key=group(modules[3][0],0,1.904,-.636);
  parent=key;
  const bow=new T.TorusGeometry(.166,.038,10,34);
  for(const j of signs)put(bow,gold,.17*j,0,0,1,.898,1);
  box(gold,0,-.086,0,.159,.159,.074);
  ball(red,0,-.044,0,.072,.072,.061);
  const mill=group(modules[3][1],0,1.926,-.636);
  mill.rotation.y=-.33;
  const leaf=new T.Shape();
  leaf.moveTo(0,0);leaf.lineTo(-.237,.233);
  leaf.quadraticCurveTo(.134,.36,.02,0);leaf.closePath();
  const foil=new T.ExtrudeGeometry(leaf,{depth:.023,bevelSegments:2,bevelSize:.011,bevelThickness:.009});
  for(let n=0;n<4;n++){
    parent=group(mill);parent.rotation.z=n*H;
    put(foil,red,0,0,0,1,1,1,.15,.13);
    put(foil,ivory,0,.045,.038,.749,.77,.32,.15,.13);
  }
  parent=mill;ball(gold,0,0,.044,.095);ball(blue,0,0,.099,.053);
  const beacon=group(modules[3][2],0,1.911,-.636);parent=beacon;
  badge(gold,0,0,-.022,.356);
  for(const j of signs){
    badge(lamp,0,0,.031*j,.284,j<0?PI:0);
    badge(gold,0,0,.064*j,.162,j<0?PI:0);
    ball(red,0,0,.08*j,.068);
  }

  // The flight kit has its own socket on the engine, ahead of the roof and
  // charm. Even a biplane can have an extra pair of wings or a working rotor.
  const wings=group(toy),helicopter=group(toy);
  parent=wings;
  box(boiler,0,.971,.387,.87,.136,.493);
  for(const j of signs){
    const root=group(wings,.281*j,.97,.395);
    root.rotation.z=.112*j;root.rotation.y=.071*j;parent=root;
    const span=1.442;
    box(boiler,j*span/2,0,0,span,.098,.596);
    ball(boiler,j*span,0,0,.143,.049,.294);
    box(gold,j*span/2,0,.301,span,.043,.025);
    for(const k of [0,1])box(k?red:ivory,j*(span-.211+k*.105),0,0,.104,.105,.602);
    put(disk,ivory,j*.824,.051,.001,.205,.205,1,-H);
    badge(red,j*.824,.055,0,.166,0,-H);
    for(const z of [-.19,.19])strut(satin,[j*.09,-.445,z],[j*.866,-.047,z],.019);
    ball(j>0?lamp:red,1.573*j,0,0,.038);
  }
  parent=helicopter;
  const z=.211;
  cylinder(satin,0,1.165,z,.156,.145);
  cylinder(red,0,1.251,z,.133,.061);
  cylinder(black,0,1.788,z,.069,1.12);
  for(const y of [1.313,1.492,2.19,2.325])cylinder(gold,0,y,z,.104,.046);
  for(const j of signs)strut(satin,[j*.285,1.025,z],[0,1.605,z],.022);
  const rotor=group(helicopter,0,2.375,z);
  for(let i=0;i<3;i++){
    parent=group(rotor);parent.rotation.y=i*tau/3;
    cylinder(satin,0,0,.186,.039,.367,H);
    box(black,0,0,.949,.193,.054,1.38,.015,.013,-.097);
    box(gold,0,0,1.559,.207,.062,.097);
    box(red,0,.002,1.441,.203,.061,.116);
    box(ivory,0,.003,1.323,.201,.056,.065);
  }
  parent=rotor;
  cylinder(gold,0,.032,0,.17,.087);ball(red,0,.067,0,.137,.089,.137);
  parent=helicopter;
  strut(teal,[0,.682,-.987],[0,.933,-1.861],.072);
  box(red,0,1.055,-1.848,.084,.661,.239,-.321);
  box(ivory,0,1.227,-1.909,.091,.095,.25,-.321);
  cylinder(gold,0,1.071,-1.885,.082,.278,0,H);
  const tail=group(helicopter,-.144,1.071,-1.885);
  parent=tail;
  box(black,0,0,0,.038,.571,.083);
  for(const j of signs)box(ivory,0,.217*j,0,.043,.067,.088);
  ball(gold,0,0,0,.062);
  function equip(id){
    wings.visible=id===1;helicopter.visible=id===2;
  }
  function fit(parts,id=0){
    modules.forEach((slot,i)=>slot.forEach((m,k)=>m.visible=parts[i]===k));
    equip(id);
  }
  equip(0);
  function animate(dt,t,speed,spin){
    for(const {axle,r} of wheels)axle.rotation.x=spin/r;
    for(const rod of rods){rod.position.y=.24+.115*cos(spin/.24);rod.position.z=.115*sin(spin/.24)}
    prop.rotation.z+=dt*(speed==null?1.21:speed*14);
    const onBench=speed==null;
    if(helicopter.visible){
      const rate=onBench?2.66:Math.min(16,speed*5.75);
      rotor.rotation.y+=dt*rate;tail.rotation.x-=dt*rate*1.86;
    }
    key.rotation.y=(onBench?.61:-.46)+.19*sin(1.3*t)+spin*.28;
    mill.rotation.y=onBench?.62:-.33;
    mill.rotation.z-=dt*(speed==null?1.48:speed*4+.28);
    beacon.rotation.set(.058*sin(t*3),(onBench?.67:-.32)+.24*sin(2*t),.133*cos(3.3*t));
  }

  const soft=texture(96,96,c=>{
    const g=c.createRadialGradient(48,48,0,48,48,48);
    for(const [s,a] of [[0,.99],[.45,.64],[1,0]])g.addColorStop(s,'rgba(14,3,1,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,96,96);
  });
  const shadow=new T.Mesh(plane,new T.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false}));
  shadow.rotation.x=-H;scene.add(shadow);
  if(pedestal){
    // Soft-focus garlands, lamps, paned windows and wooden shelves.
    scene.background=texture(1680,1050,(c,w,h)=>{
      const sky=c.createLinearGradient(0,0,0,h);
      sky.addColorStop(0,'#182039');sky.addColorStop(.56,'#371c19');sky.addColorStop(1,'#160d18');
      c.fillStyle=sky;c.fillRect(0,0,w,h);c.filter='blur(10px)';
      for(const x of [0,360,720,1080,1440]){
        c.fillStyle='#70381e';c.fillRect(x-21,0,42,h);
        if(x===360||x===1080){
          for(let k=0;k<2;k++)for(let n=0;n<3;n++){
            c.fillStyle=['#193453','#254a6a','#385679'][n];c.fillRect(x+35+154*k,26+n*145,132,123);
          }
        }else for(let j=0;j<5;j++){
          c.fillStyle='#572e20';c.fillRect(x+22,35+j*126,318,24);
          for(let k=0;k<9;k++){
            const hh=27+65*rand();
            c.fillStyle=['#b26737','#8c3329','#643724','#214542'][k%4];
            c.fillRect(x+32+33*k,35+j*126-hh,28,hh);
          }
        }
      }
      const disc=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()};
      for(let n=0;n<380;n++){
        const x=rand()*w,y=96+85*sin(.009*x)+rand()*92;
        disc(x,y,22+36*rand(),n%2?'#103828':'#09231e');
      }
      for(const [x,y,r] of [[237,233,59],[1228,179,37],[1514,232,58],[523,142,38]]){
        disc(x,y,r,'#a51113');disc(x-17,y-17,14,'#fcc660');
      }
      c.filter='none';
      for(let n=0;n<138;n++){
        const x=rand()*w,y=n<59?161+85*sin(.009*x)+rand()*31:rand()*620;
        const r=4+14*rand(),tint=n%11===0?'254,61,17':n%7===0?'255,154,21':'255,222,135';
        const g=c.createRadialGradient(x,y,1,x,y,r*4.7);
        for(const [s,a] of [[0,.94],[.19,.74],[.24,.22],[1,0]])g.addColorStop(s,'rgba('+tint+','+a+')');
        disc(x,y,r*4.7,g);
      }
    });
    const wood=texture(1024,512,(c,w,h)=>{
      c.fillStyle='#864223';c.fillRect(0,0,w,h);
      for(let j=0;j<12400;j++){
        c.fillStyle=j%3?'#4d1a0f29':'#fab14b2c';c.fillRect(rand()*w,rand()*h,4+rand()*179,.13+rand()*2);
      }
      for(let k=1;k<7;k++){
        c.fillStyle='#421809';c.fillRect(0,k*78,w,3);c.fillStyle='#c07845';c.fillRect(0,k*78+4,w,1);
      }
    });
    const walnut=matte(0xd7ac90,.09,.61,{map:wood,bumpMap:wood,bumpScale:.007});
    const felt=texture(512,512,(c,w,h)=>{
      c.fillStyle='#084e42';c.fillRect(0,0,w,h);
      for(let k=0;k<41000;k++){
        c.fillStyle=k%2?'#ffffda22':'#04152c55';c.fillRect(rand()*w,rand()*h,1,1);
      }
    });
    const pad=matte(0xffffff,.025,.78,{map:felt,bumpMap:felt,bumpScale:.006});
    parent=scene;put(plane,walnut,0,-.367,2.83,24,12,1,-H);
    parent=stage;
    put(lathe([[0,-.365],[1.97,-.365],[2,-.309],[1.92,-.261],[1.898,-.112],[1.975,-.069],[1.965,-.032],[0,-.032]]),leather,0,0,0,1,1,1);
    cylinder(gold,0,-.086,0,1.965,.031);
    cylinder(satin,0,-.302,0,1.99,.024);
    cylinder(gold,0,-.035,0,1.969,.029);
    cylinder(pad,0,-.012,0,1.917,.024);
    cylinder(satin,0,-.008,0,1.743,.019);
    cylinder(pad,0,-.004,0,1.727,.013);
    for(let k=0;k<36;k++){
      const a=tau*k/36;
      badge(gold,1.901*sin(a),-.193,1.901*cos(a),.069,a);
      for(const b of [-.063,.063])ball(satin,1.904*sin(a+b),-.193,1.904*cos(a+b),.019);
      badge(gold,1.824*sin(a),.001,1.824*cos(a),.056,0,-H);
    }
    const sun=new T.DirectionalLight(0xffe9bd,2.25);
    sun.position.set(-3,5,3);sun.castShadow=true;
    Object.assign(sun.shadow.camera,{left:-2.3,right:2.3,top:2.3,bottom:-2.3,near:.5,far:12});
    sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.004;sun.shadow.bias=-.00016;
    const rim=new T.DirectionalLight(0xffb253,2.87);rim.position.set(2,2,-5);
    const bounce=new T.DirectionalLight(0xb2dcff,1.24);bounce.position.set(3,1,2);
    scene.add(sun,rim,bounce,new T.HemisphereLight(0xffede1,0xe09451,.69));
  }
  for(const {parent,geometry,material,instances} of sections.values()){
    const m=new T.InstancedMesh(geometry,material,instances.length);
    instances.forEach((matrix,i)=>m.setMatrixAt(i,matrix));
    m.castShadow=pedestal&&parent!==stage&&parent!==scene;m.receiveShadow=!!pedestal;
    parent.add(m);
  }
  sections.clear();
  return {toy,base,stage,modules,shadow,animate,texture,star,tmp,equip,fit,
    get canFly(){return wings.visible||helicopter.visible||modules[2][2].visible}};
};
window.createCardToy=function(canvas,parts,home,kit){
  'use strict';
  kit??={flight:0};
  const T=window.THREE,{PI,sin,cos,atan2,hypot,min,max,exp,abs}=Math,H=PI/2,tau=2*PI;
  const vec=(...v)=>new T.Vector3(...v),clamp=(x,a=0,b=1)=>min(b,max(a,x));
  const ease=f=>clamp(f)**2*(3-2*clamp(f));
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.015,40);
  const effects=window.createCameraEffects?.(renderer,camera,'interior');
  scene.environment=window.makeProbe?.()||null;
  const room=home?buildBedroom(T,scene,true):null;
  const body=buildToyKit(T,scene,!home);
  const {toy,stage,modules,shadow,animate,texture,star,tmp}=body;
  body.equip(kit.flight);
  const stock=home&&(kit.cars?.length||kit.engine)?window.createTrainCars(T,scene):null;
  stock?.fit(kit,toy);
  const cars=stock?.cars||[];
  const signs=[-1,1];
  if(!home){
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  }else{
    for(const o of room.group.children){
      if(o.name==='Clockwork locomotive'||o.name==='Passenger coach'||
          (o.isMesh&&!o.isInstancedMesh&&o.geometry.type==='CylinderGeometry'&&o.scale.x===.012))o.visible=false;
    }
    const key=new T.PointLight(0xffefd1,.68,1.57);camera.add(key);scene.add(camera);
    toy.scale.setScalar(.169);
  }


  let time=0,idle=0,active=false,lap=0,speed=0,travel=0,demo=false;
  let flying=false,flight=0,launch=0,ready=true,disposed=false;
  const selected=[-1,-1,-1,-1],swaps=[0,0,0,0];
  function assemble(dt){
    for(let i=0;i<4;i++){
      const next=clamp(parts[i]|0,0,2);
      if(selected[i]!==next){
        swaps[i]=selected[i]<0?0:.43;
        selected[i]=next;
        modules[i].forEach((m,n)=>m.visible=next===n);
      }
      swaps[i]=max(0,swaps[i]-dt);
      const p=swaps[i]/.43,m=modules[i][next];
      const drop=ease(p*1.42)-.135*sin(p*10)*p;
      m.position.set(0,drop*(i===0?-.205:.63),i===1?drop*.82:0);
      m.rotation.y=drop*(i===1?.42:-.38);
      m.scale.setScalar(1-.44*drop);
    }
  }
  // At the far side, take off along the track tangent and swoop over the
  // duvet. Approach the near straight on its tangent for a smooth landing.
  const circuit=home&&new T.CatmullRomCurve3([
    room.trackPoint(.69),room.trackPoint(.713).add(vec(0,.016,0)),
    vec(2.31,1.186,.419),vec(.42,2.091,-.23),vec(-1.306,2.179,-.513),
    vec(-2.648,1.867,.278),vec(-2.711,1.918,1.651),vec(-1.173,2.276,2.504),
    vec(.828,1.614,2.699),vec(2.016,1.026,2.517),
    room.trackPoint(.223).add(vec(0,.013,0)),room.trackPoint(.25)
  ]);
  const length=home?circuit.getLength():0;
  // Sample actual wheel travel. The last coach should lift off and land
  // at the same places as the engine, even after braking in midair.
  const routeSize=320,trail=cars.length?Array.from({length:routeSize},()=>({d:0,p:vec()})):[];
  let head=0;
  if(trail.length){
    let f=0;
    for(let i=0;i<routeSize;i++){
      const sample=trail[(routeSize-i)%routeSize];
      sample.d=-i*.011;sample.p.copy(room.trackPoint(f));
      f-=.011/(tau*hypot(1.275*sin(tau*f),1.006*cos(tau*f)));
    }
    for(const car of cars)car.scale.copy(toy.scale);
  }
  const shade=cars.map(()=>{
    const contact=shadow.clone();contact.material=shadow.material.clone();
    contact.scale.set(.414,.56,1);scene.add(contact);return contact;
  });
  function recordPath(){
    if(!trail.length||travel-trail[head].d<.009)return;
    head=(head+1)%routeSize;
    const sample=trail[head];sample.d=travel;
    if(flying)circuit.getPointAt(flight,sample.p);
    else sample.p.copy(room.trackPoint(lap));
  }
  const ahead=vec(),behind=vec();
  function follow(){
    let cursor=head;
    function sample(point,d){
      // Calls are ordered from engine to tail, with both axles on
      // each curve. Read at most one pass through the trailing path.
      const target=travel-d;
      while(trail[cursor].d>target)cursor=(cursor+routeSize-1)%routeSize;
      const prev=trail[cursor],next=trail[(cursor+1)%routeSize];
      point.lerpVectors(prev.p,next.p,(target-prev.d)/(next.d-prev.d));
    }
    for(const [i,car] of cars.entries()){
      const d=((kit.flight===2?3.25:2.40)+i*2.24)*toy.scale.x;
      sample(ahead,d-.098);sample(behind,d+.098);
      car.position.lerpVectors(ahead,behind,.5);
      const dir=ahead.sub(behind).normalize(),heading=atan2(dir.x,dir.z);
      const air=ease((car.position.y-.92)/.3);
      car.rotation.set(-Math.asin(dir.y),heading,.081*air*sin(heading),'YXZ');
      const contact=shade[i];
      contact.rotation.set(-H,0,heading);contact.position.copy(car.position);
      contact.position.y=.893;contact.visible=air<1;contact.material.opacity=.78*(1-air);
    }
    stock.couple(toy);
  }
  function run(dt){
    const [chassis,motor,roof,charm]=selected;
    const twist=abs(cos(tau*lap));
    const top=[2.07,2.74,2.42][motor]*(roof===1?1.29:1)*(charm===1?1.066:1);
    const goal=top*(1-[.191,.067,.124][chassis]*twist*twist);
    const target=active?(flying?top*1.39:goal):0;
    const response=active?[2.43,3.23,1.95][chassis]*(charm===0?1.38:1):charm===0?4.5:6.4;
    speed+=(target-speed)*(1-exp(-dt*response));
    if(speed<.002)speed=0;
    const distance=speed*dt;
    travel+=distance;
    if(!flying){
      const phase=tau*lap;
      const prev=lap;
      lap+=distance/(tau*hypot(1.275*sin(phase),1.006*cos(phase)));
      if(ready&&body.canFly&&active&&speed>1&&prev%1<.69&&lap%1>=.69){
        flying=true;ready=false;launch=Math.floor(lap)+.69;flight=0;
      }
    }
    if(flying){
      flight=min(1,flight+distance/length);
      lap=launch+.56*flight;
      if(flight===1){flying=false;ready=!demo}
    }
    recordPath();
  }
  // Exhaust is left at the chimney's previous world position rather than
  // attached to the turning car. Tiny brass stars follow both wing tips.
  const vapor=texture(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#fffcf1');g.addColorStop(1,'#fff7dd00');
    c.fillStyle=g;c.fillRect(0,0,64,64);
  });
  const steam=Array.from({length:9},(_,k)=>{
    const p=new T.Sprite(new T.SpriteMaterial({map:vapor,transparent:true,depthWrite:false}));
    p.visible=false;scene.add(p);return {p,age:k/9};
  });
  const lights=new T.InstancedMesh(star,new T.MeshBasicMaterial({color:new T.Color(5,2.46,.34)}),26);
  lights.frustumCulled=false;scene.add(lights);
  function details(dt){
    const scale=toy.scale.x;
    for(const puff of steam){
      const p=puff.p;
      puff.age+=dt*(home?2.91:1.56);
      if(puff.age>=1){
        puff.age%=1;
        p.visible=selected[1]===0&&(!home||speed>.034);
        p.position.set(0,1.663,.61).multiplyScalar(scale).applyQuaternion(toy.quaternion).add(toy.position);
      }
      if(!p.visible)continue;
      p.position.y+=dt*.65*scale;
      p.position.x+=dt*.156*scale*sin(time*6+puff.age);
      p.scale.setScalar(scale*(.167+.42*puff.age));
      p.material.opacity=.229*(1-puff.age);
    }
    lights.visible=flying||selected[3]===2&&speed>.14;
    if(!lights.visible)return;
    lights.count=0;
    if(!flying){
      for(let i=0;i<14;i++){
        const age=(i/14+time*1.237)%1;
        tmp.position.copy(room.trackPoint(lap-.015-age*.093*speed));
        tmp.position.x+=.084*sin(2.41*i);
        tmp.position.y+=.271+age*(.118+.105*sin(4.915*i));
        tmp.quaternion.copy(camera.quaternion);tmp.rotateZ(3*time+i);
        tmp.scale.setScalar(.017*(1-age)*clamp(speed));
        tmp.updateMatrix();lights.setMatrixAt(lights.count++,tmp.matrix);
      }
      lights.instanceMatrix.needsUpdate=true;
      return;
    }
    for(let i=0;i<13;i++){
      const age=(i/13+time*2.1)%1;
      const f=flight-age*.157;
      if(f<=0)continue;
      const p=circuit.getPointAt(f),dir=circuit.getTangentAt(f);
      for(const side of signs){
        tmp.position.copy(p).addScaledVector(vec(dir.z,0,-dir.x),side*(.26+.037*sin(i*7)));
        tmp.position.y+=.21-.173*age+.066*sin(i+side);
        tmp.quaternion.copy(camera.quaternion);tmp.rotateZ(2*time+i);
        tmp.scale.setScalar(.021*(1-age)*ease(f*7)*ease((1-flight)*10));
        tmp.updateMatrix();lights.setMatrixAt(lights.count++,tmp.matrix);
      }
    }
    lights.instanceMatrix.needsUpdate=true;
  }
  function miniature(dt){
    const p=flying?circuit.getPointAt(flight):room.trackPoint(lap);
    const dir=flying?circuit.getTangentAt(flight):room.trackPoint(lap+.0001).sub(p).normalize();
    const air=flying?ease(flight*6)*ease((1-flight)*6):0;
    const rotor=kit.flight===2;
    const roll=flying?(rotor?-.16:-.44)*air*sin(flight*PI):-min(.12,[.007,.012,.018][selected[0]]*speed**2)*(.5+.5*cos(lap*tau)**2);
    if(rotor)p.y+=air*(.093+.057*sin(3*time));
    const heading=atan2(dir.x,dir.z);
    toy.position.copy(p);
    toy.rotation.set(-Math.asin(dir.y)*(rotor?.26:1),heading,roll,'YXZ');
    shadow.rotation.set(-H,0,heading);shadow.position.set(p.x,.893,p.z);
    shadow.scale.set(.433,.653,1);shadow.visible=p.y<1.1;
    shadow.material.opacity=.84*(1-ease((p.y-.92)/.18));
    // Keep the hero in the same area of the frame across the launch and
    // landing. A fixed side offset lets the moving model show its profile.
    const factor=max(air,clamp(speed*.377)),portrait=clamp((1-camera.aspect)*1.65);
    const side=-.669-.27*factor+air*(1.21+.36*cos(flight*tau));
    const z=.563+.36*factor+.52*air;
    const focus=p.clone().addScaledVector(dir,.055*factor);
    focus.y+=rotor?.186:.139;
    camera.position.set(p.x+side,p.y+.446+.34*factor-.284*air,min(3.609,p.z+z));
    camera.fov=46+factor*4+portrait*41+air*7+(rotor?6:0);
    if(cars.length){
      follow();
      // Pull back to reveal the whole train. Aim slightly ahead of the
      // midpoint to give the engine room on the next curve.
      focus.copy(p).multiplyScalar(1.33);
      for(const car of cars)focus.add(car.position);
      focus.multiplyScalar(1/(cars.length+1.33));
      const framing=.57+cars.length*.234+(rotor?.18:0);
      focus.y+=.15;
      const airborne=ease((focus.y-1.07)/.56),side=(-.81+.27*airborne)*framing;
      camera.position.set(max(-3.9,focus.x+side),min(3.4,focus.y+(.57+.37*airborne)*framing+.15),
        min(3.90,focus.z+(.875+.37*airborne)*framing));
      // Keep a minimum horizontal view on phones, even when the last
      // carriage is still flying and the locomotive has already landed.
      const vertical=51+airborne*11+(rotor?4:0),horizontal=50+cars.length*2.8+airborne*12;
      camera.fov=max(vertical,2*Math.atan(Math.tan(horizontal*PI/360)/camera.aspect)*180/PI);
    }
    camera.lookAt(focus);camera.updateProjectionMatrix();
    room.update(time,dt,{lap,gift:1});
  }
  function display(){
    const yaw=-.96+sin(.435*time)*.487;
    toy.rotation.y=stage.rotation.y=yaw;
    shadow.rotation.set(-H,0,yaw);shadow.position.y=.009;
    shadow.scale.set(1.83,3.45,1);shadow.material.opacity=.86;
    const size=max(1,1.116/camera.aspect);
    camera.fov=32;
    const y=.681-.19*(size-1);
    camera.position.set(0,y+2.43*size,6.94*size);
    camera.lookAt(0,y,0);camera.updateProjectionMatrix();
  }
  function update(dt,input={}){
    if(disposed)return;
    time+=dt;assemble(dt);
    const pressed=!!(input.thrust||input.keys?.has('Space')||input.keys?.has('ArrowUp'));
    if(pressed||!input.autoplay)idle=0;
    if(home){
      if(!pressed&&!flying&&!demo)ready=true;
      for(let rem=dt;rem>0;rem-=1/90){
        const step=min(1/90,rem);
        if(!pressed&&input.autoplay)idle+=step;
        demo=!!input.autoplay&&idle>=4;
        active=pressed||demo;
        run(step);
      }
      miniature(dt);
    }else display();
    details(dt);
    animate(dt,time,home?flying&&kit.flight===2?max(1.3,speed):speed:null,travel/.169);
    stock?.tick(time,travel/.169);
  }
  function resize(){
    const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;
    camera.aspect=w/h;
    if(!home){
      // Crop the backdrop instead of stretching the light circles on phones.
      scene.background.repeat.set(min(1,camera.aspect/1.6),min(1,1.6/camera.aspect));
      scene.background.offset.copy(scene.background.repeat).multiplyScalar(-.5).addScalar(.5);
    }
    renderer.setPixelRatio(min(2,devicePixelRatio||1,Math.sqrt(3060000/(w*h))));
    renderer.setSize(w,h,false);
    effects?.resize();
    if(home&&selected[0]>=0)miniature(0);
    if(!home)display();
  }
  function draw(){
    if(disposed)return;
    if(effects)effects.render(scene,time);else renderer.render(scene,camera);
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    stock?.dispose();
    const pool=new Set([scene.environment,scene.background]);
    scene.traverse(o=>{
      if(o.geometry)pool.add(o.geometry);
      if(o.isInstancedMesh)pool.add(o);
      if(o.shadow)pool.add(o.shadow);
      if(!o.material)return;
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        pool.add(m);
        for(const p of Object.values(m))if(p?.isTexture)pool.add(p);
      }
    });
    for(const a of pool)a?.dispose();
    effects?.dispose();renderer.resetState();
    const gl=renderer.getContext();
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    renderer.dispose();
  }
  resize();update(0);
  return {update,draw,resize,dispose,state:()=>({speed,lap,flying,active,demo,parts:selected.slice(),flightKit:kit.flight,canFly:body.canFly,
    cars:kit.cars||[],engine:kit.engine,carPositions:cars.map(car=>car.position.toArray()),enginePosition:toy.position.toArray()})};
};
