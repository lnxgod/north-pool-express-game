// Local camera space keeps the locomotive near the origin even on the
// long approach. The rail, lamp and deer positions share one centerline.
window.buildMainlineView=function(T,scene,camera,renderer,glow,sim,clock,travel,snow,moon){
  const route=sim.route,land=buildLineLandscape(T,glow,route,camera),track=buildLineTrack(T,glow,route);
  const engine=buildIceEngine(T,glow),cab=buildCockpit(T,false,glow);
  const coaches=sim.state().card?engine.userData.attachCoaches(scene):null;
  const headlight=new T.SpotLight(0xffd996,130,60,.53,.55,1.38);
  const {sin,cos,min,max,abs,PI}=Math;
  const smooth=x=>{x=min(1,max(0,x));return x*x*(3-2*x)};
  const span=(d,a,b,r)=>smooth((d-a+r)/r)*smooth((b+r-d)/r);
  scene.add(land,track,engine,cab,snow,headlight,headlight.target);
  const sphere=new T.SphereGeometry(1,12,9);
  const fur=new T.MeshStandardMaterial({color:0x965739,roughness:.86});
  const cream=new T.MeshLambertMaterial({color:0xffe5b9}),dark=new T.MeshLambertMaterial({color:0x241c28});
  const antler=new T.MeshLambertMaterial({color:0xeaad67});
  const collar=new T.MeshBasicMaterial({color:0xcd3016}),bell=new T.MeshBasicMaterial({color:new T.Color(5,3,.5)});
  const family=new T.Group();scene.add(family);
  function deer(scale,offset,z){
    const body=new T.Group(),legs=[];
    function oval(group,m,x,y,z,sx,sy,sz,tilt=0){
      const o=new T.Mesh(sphere,m);group.add(o);
      o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.z=tilt;return o;
    }
    oval(body,fur,0,1.14,0,.88,.42,.34);
    oval(body,cream,.09,1.01,0,.71,.31,.31);
    oval(body,cream,-.79,1.31,0,.19,.098,.1,-.63);
    oval(body,fur,.64,1.54,0,.274,.62,.263,-.46);
    oval(body,cream,.88,1.48,0,.119,.37,.221,-.45);
    oval(body,collar,.75,1.75,0,.27,.068,.26,.43);
    oval(body,bell,.99,1.76,.062,.058,.063,.058);
    oval(body,fur,.94,2.04,0,.352,.239,.219,-.2);
    oval(body,cream,1.15,1.94,0,.243,.14,.159,-.08);
    oval(body,dark,1.37,1.97,0,.079,.061,.109);
    for(const side of [-1,1]){
      oval(body,dark,1.076,2.095,side*.196,.045,.048,.026);
      oval(body,fur,.76,2.22,side*.196,.077,.191,.09,.95);
      if(scale>1){
        oval(body,antler,.84,2.43,side*.159,.04,.33,.04,.46);
        for(let k=0;k<3;k++)oval(body,antler,.97-.104*k,2.46+.107*k,side*.159,.027,.17,.028,-.42);
      }
      for(const dir of [-1,1]){
        const leg=new T.Group();leg.position.set(.52*dir,1.13,.18*side);
        body.add(leg);legs.push(leg);
        oval(leg,fur,0,-.25,0,.137,.38,.12);
        oval(leg,dark,.018,-.769,0,.061,.348,.063);
        oval(leg,dark,.058,-1.05,0,.105,.076,.082);
      }
    }
    body.scale.setScalar(scale);family.add(body);
    return (a,d,t)=>{
      const run=max(0,a.age-z*.025),stride=run*15;
      let s=a.s+z;
      body.position.set(route.x(s)-route.x(d)+offset+run*run*3.5+run*5.5,route.y(s)-route.y(d)+.17+
        min(1,run*2.8)*(.20+.2*sin(stride))+.023*sin(t*3+z),d-s);
      body.rotation.y=-route.turn(s);
      body.rotation.z=.035*sin(t+z)+.11*min(1,run*3)*cos(stride);
      legs.forEach((l,i)=>l.rotation.z=min(1,run*4)*.65*sin(stride+i*PI*.73));
    };
  }
  const herd=[deer(1.11,1,0),deer(.76,-1.1,1.9),deer(.94,-3.14,4)];
  // The three parcel stops are farther apart than the visible stretch of
  // railway. Reuse one snow-covered landing, its present and all the sparks.
  function giftStop(){
    const stop=new T.Group(),parcel=new T.Group();
    land.add(stop,parcel);
    const box=new T.BoxGeometry(),disk=new T.CylinderGeometry(1,1,1,40);
    const band=new T.TorusGeometry(1,.09,6,28);
    const paint=new T.MeshPhongMaterial({specular:0xffedbc,shininess:48});
    const light=new T.MeshBasicMaterial(),gold=0xffb636,red=0xe41133,green=0x025549;
    const warm=new T.Color(5,2.9,.6),ice=new T.Color(1.7,3.2,2.5);
    const pen=new T.Object3D(),tint=new T.Color();
    function batch(group,shape,material,draw){
      const transforms=[],colors=[];
      draw((c,x,y,z,w,h,l,rx=0,ry=0,rz=0)=>{
        pen.position.set(x,y,z);pen.scale.set(w,h,l);
        pen.rotation.set(rx,ry,rz);pen.updateMatrix();
        pen.matrix.toArray(transforms,transforms.length);
        tint.set(c).toArray(colors,colors.length);
      });
      const mesh=new T.InstancedMesh(shape,material,transforms.length/16);
      mesh.instanceMatrix.array.set(transforms);
      mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(colors),3);
      group.add(mesh);
    }
    const sides=[-1,1];
    batch(stop,box,paint,put=>{
      put(green,0,.64,0,4.32,1.85,5.36);
      put(gold,0,1.34,0,4.39,.17,5.45);
      put(0xe6f5ff,0,1.63,0,4.53,.28,5.57);
      for(const u of sides){
        for(const v of sides){
          const x=u*1.95,z=v*2.36;
          put(gold,x,1.32,z,.42,1.51,.44);
          const n=v<0?13:3;
          for(let i=0;i<n;i++)put(i%2?0xfff1d4:red,x,2.14+.28*i,z,.23,.29,.23);
          put(gold,x,2.02+.28*n,z,.4,.19,.4);
        }
        put(0x812326,0,4.85+u*.86,-2.37,4.14,.22,.16);
      }
    });
    // A jewel-like roundel echoes the red box and gold bow in flight.
    batch(stop,disk,paint,put=>{
      put(red,0,1.79,0,1.76,.10,1.76);
      put(gold,0,4.89,-2.23,1.96,.24,1.96,PI/2);
      put(green,0,4.89,-2.07,1.81,.13,1.81,PI/2);
    });
    batch(stop,box,light,put=>{
      put(red,0,4.52,-1.96,1.85,1.18,.12);
      put(0xff4254,0,5.04,-1.87,2.06,.38,.13);
      put(warm,0,4.64,-1.75,.28,1.41,.04);
      put(warm,0,4.89,-1.81,2.06,.17,.04);
    });
    batch(stop,new T.TorusGeometry(1,.23,6,24),light,put=>{
      for(const u of sides)put(warm,u*.42,5.54,-1.81,.48,.23,.36,0,0,u*.5);
    });
    batch(stop,sphere,light,put=>{
      for(let i=0;i<24;i++)put(warm,1.88*sin(i*PI/12),4.89+1.88*cos(i*PI/12),-2.09,.078,.078,.078);
      for(const u of sides){
        put(warm,1.95*u,5.91,-2.36,.23,.3,.23);
        put(warm,1.95*u,3.09,2.36,.23,.3,.23);
        for(let i=-3;i<=3;i++)put(i%2?warm:ice,i*.49,1.16,2.69*u,.088,.088,.088);
      }
    });
    function halo(group,x,y,z,r){
      const sprite=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xffac3e,
        blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
      sprite.position.set(x,y,z);sprite.scale.set(r,r,1);group.add(sprite);return sprite;
    }
    for(const u of sides){halo(stop,1.95*u,5.91,-2.14,4.7);halo(stop,1.95*u,3.09,2.57,4.7)}
    const target=new T.Mesh(band,new T.MeshBasicMaterial({color:warm}));
    target.position.y=1.86;target.rotation.x=PI/2;stop.add(target);
    const lacquer=new T.MeshPhongMaterial({color:0xff3152,emissive:0xb8071a,specular:0xfecdb5,shininess:23});
    batch(parcel,box,lacquer,put=>{
      put(0xffffff,0,-.1,0,1.72,1.44,1.72);
      put(0xffcccc,0,.62,0,1.91,.42,1.91);
    });
    batch(parcel,box,light,put=>{
      const ribbon=new T.Color(1.94,1.02,.13);
      put(ribbon,0,0,0,.33,1.70,1.93);put(ribbon,0,0,0,1.93,1.70,.33);
    });
    batch(parcel,band,light,put=>{
      for(const u of sides)put(warm,u*.35,1.08,0,.47,.2,.64,0,0,u*.50);
    });
    const shine=halo(parcel,0,.98,.12,4.4);
    const sparks=new T.InstancedMesh(new T.OctahedronGeometry(),light,64);
    sparks.frustumCulled=false;land.add(sparks);
    for(let i=0;i<64;i++)sparks.setColorAt(i,i%3?warm:ice);
    const from=new T.Vector3(),to=new T.Vector3();
    return (d,t,chase)=>{
      const row=route.deliveries.find(r=>r.at>=d-25&&r.at<=d+129);
      stop.visible=!!row;parcel.visible=sparks.visible=false;
      if(!row)return;
      const {at,side,launched}=row;
      stop.position.set(route.x(at)+5.5*side,route.y(at),-at);
      stop.rotation.y=-route.turn(at);
      const pulse=.5+.5*sin(t*5),gap=at-d;
      target.scale.setScalar(1.37+.24*pulse);
      target.material.color.copy(launched>=0?ice:warm);
      target.visible=launched>=0||!row.missed&&(row.ready??(gap>=8&&gap<=92));
      if(launched<0||d<launched)return;
      // The arc is tied to railway metres, so pauses and throttle changes
      // keep the ribbon, gift and target registered even round the bend.
      const range=at-launched,age=d-launched,span=min(19+range*.19,max(12,range*.64));
      const p=min(1,age/span),after=max(0,age-span),peak=min(7,range*.052+2);
      const start=launched+(chase?4:min(11,range*.58));
      from.set(route.x(start)+side*1.35,route.y(start)+5.15,-start);
      to.copy(stop.position);to.y+=2.72;
      function arc(pos,k){
        pos.lerpVectors(from,to,k);pos.y+=(chase?4:2.6)*peak*k*(1-k);
        pos.x+=side*(chase?1.9:.65)*sin(k*PI);
      }
      parcel.visible=true;
      arc(parcel.position,p);
      parcel.position.y+=max(0,1-after/9)*.43*abs(sin(after*.55));
      parcel.rotation.set(.34*sin(p*PI),side*(.42+4.95*(1-p)),-side*.48*sin(p*PI*2));
      parcel.scale.setScalar(1+(chase?.46:0)*sin(p*PI));
      shine.material.opacity=.56+.34*pulse;
      if(after>=23)return;
      sparks.visible=true;sparks.count=0;
      for(let i=0;i<64;i++){
        const a=i*2.4,seed=(i*.743)%1;
        let size;
        if(p<1){
          const lag=i/64,k=p-lag*.52;
          if(k<0)break;
          arc(pen.position,k);
          if(!chase&&-d-pen.position.z<3)break;
          pen.position.x+=cos(a)*lag;pen.position.y+=sin(a)*lag;
          size=(1-lag)*(.09+.13*seed);
          if(!chase)size*=smooth((-d-pen.position.z-3)/10);
        }else{
          const phase=after/23,spread=(.38+phase*6.5)*(.55+.52*seed);
          pen.position.copy(to);pen.position.x+=spread*cos(a);
          pen.position.z+=spread*sin(a);pen.position.y+=.57+phase*(13+8*seed-19*phase);
          size=(1-phase)*(.10+.12*seed);
        }
        pen.rotation.set(0,a,a+t*3);pen.scale.set(size,size*2.14,size);pen.updateMatrix();
        sparks.setMatrixAt(sparks.count++,pen.matrix);
      }
      sparks.instanceMatrix.needsUpdate=true;
    };
  }
  const gifts=route.deliveries?giftStop():null;
  // Metal tools render above the actual parked train, in the same WebGL context.
  const workshop=new T.Scene(),eye=new T.OrthographicCamera(-3,3,2,-2,.1,30);
  const tools=buildServiceTools(T,glow);eye.position.z=10;
  const shade=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshBasicMaterial({color:0x010817,transparent:true,opacity:.82,depthWrite:false}));
  shade.position.z=-3;shade.renderOrder=-20;
  const key=new T.DirectionalLight(0xffefca,2.4);key.position.set(-4,5,4);
  const fill=new T.DirectionalLight(0xabcfff,1.1);fill.position.set(4,2,1);
  workshop.environment=scene.environment;
  workshop.add(tools,key,fill,new T.HemisphereLight(0xb2dbff,0x412e26,.8));
  function serviceSize(){
    const h=max(3.21,3.09/camera.aspect);
    return {height:h,unit:innerHeight/(2*h)};
  }
  function overlay(f){
    if(!f.repair)return;
    const {height:h}=serviceSize();
    eye.top=h;eye.bottom=-h;eye.left=-h*camera.aspect;eye.right=-eye.left;
    eye.updateProjectionMatrix();
    tools.userData.update(f.repair,clock.value);
    // The dimming plane goes first, ahead of the transparent glass.
    renderer.autoClear=false;renderer.clearDepth();
    shade.visible=true;workshop.add(shade);tools.visible=false;
    renderer.render(workshop,eye);
    shade.visible=false;tools.visible=true;
    renderer.render(workshop,eye);renderer.autoClear=true;
  }
  function point(px,py){
    const a=sim.state().repair;
    if(!a||a.done)return null;
    const unit=serviceSize().unit,x=(px-innerWidth/2)/unit,y=(innerHeight/2-py)/unit;
    const n=a.kind==='fuse'?.5+Math.atan2(x-(a.selected-1)*1.67,y)/(1.5*PI):
      a.kind==='water'?.5+y/1.68:.5+x/3.44;
    return min(1,max(0,n));
  }
  // Escaping steam issues from the feed pipe even with the regulator closed.
  const leak=new T.Group();scene.add(leak);
  for(let n=0;n<23;n++){
    const sprite=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xd9f6ff,opacity:.52,depthWrite:false}));
    leak.add(sprite);
  }
  let roll=0;
  function update(dt,input){
    sim.update(dt,input);
    const f=sim.state();roll+=f.slip*f.throttle*dt*6;
  }
  function render(){
    const t=clock.value,d=travel.value,f=sim.frame(),angle=f.turn,slope=f.slope;
    const bridge=span(d,1675,2040,65),tunnel=span(d,2980,3278,45);
    const tight=max(bridge,tunnel),storm=span(d,4350,4530,190);
    const bob=.013*sin(d*2.3)+.016*f.slip*sin(t*41);
    const a=route.x(d),b=route.y(d);
    const chase=f.view==='chase';
    engine.position.set(0,.26+bob,0);engine.rotation.set(slope,-angle,-.013*f.slip*cos(t*19),'YXZ');
    engine.userData.animate(t,f,d+roll);engine.visible=chase;
    coaches?.(chase,t,f.speed,z=>({x:route.x(d-z)-a,y:route.y(d-z)-b+.26}));
    cab.visible=!chase;
    if(chase&&coaches){
      const wide=smooth((camera.aspect-.45)/1.12);
      // Stay over the rails until the departure canopy clears the lens.
      const clear=smooth((d-29)/53);
      // Drop beside the carriages at the foot of the hill. The camera
      // follows the grade of the rear coach and rises again at the crest.
      const climb=smooth((d-141)/88)*smooth((330-d)/70);
      const side=2.72+clear*(.36+wide*5.09+sin(d*.018)*(.56+wide*1.48))+climb*wide*1.32;
      camera.position.set(route.x(d-31)-a+side,route.y(d-31)-b+14.19-wide*1.68*clear-1.74*climb+bob,31);
      camera.lookAt(route.x(d+3)-a,.45+route.y(d+3)-b,-3);
    }else if(chase){
      const side=2.65*smooth((camera.aspect-.57)/.91)*(1-tight);
      camera.position.set(route.x(d-16)-a+side,route.y(d-16)-b+9.38-tight*1.94+bob,16);
      camera.lookAt(route.x(d+13)-a,route.y(d+13)-b+.39,-13);
    }else{
      camera.position.set(0,5.08+bob,0);
      camera.rotation.set(-.122+slope,-angle,0,'YXZ');
      cab.position.copy(camera.position);cab.position.y-=.64;
      cab.rotation.set(slope,-angle,.009*f.slip*cos(t*23),'YXZ');
      cab.userData.animate(t,0,f);
    }
    camera.rotateZ(.036*sin(t*24)*f.shaking);
    leak.visible=f.pipe==='leaking';
    if(leak.visible){
      leak.rotation.set(slope,-angle,0,'YXZ');
      leak.children.forEach((o,i)=>{
        const age=(i*.613+t*1.85)%1,power=(1-f.seal);
        const size=.61+age*3;
        o.position.set(1.13+age*(2.7+.78*power),3.55+age*1.12+age*.6*sin(i*17+t),-3.4+age*age*f.speed*.43);
        o.scale.set(size*1.34,size,1);o.material.rotation=i+age;
        o.material.opacity=(1-age)*.86*power;
      });
    }
    headlight.position.set(route.x(d+5)-a,3.6+(coaches?route.y(d+5)-b:0),-5);
    headlight.target.position.set(route.x(d+17)-a,route.y(d+17)-b,-17);
    land.userData.update(f,d,t);track.userData.update(f,d,t);gifts?.(d,t,chase);
    const group=f.deer.find(a=>a.s-d<175&&d-a.s<22&&a.age<2.1);
    family.visible=!!group;if(group)herd.forEach(draw=>draw(group,d,t));
    scene.fog.density=.0088+.009*storm-.002*bridge;
    scene.fog.color.set(0x416a8c).lerp(new T.Color(0x101723),tunnel);
    moon.intensity=1.96-1.49*tunnel;
    snow.visible=tunnel<.67;snow.geometry.setDrawRange(0,coaches?2600:Math.floor(900+1700*storm));
    return f;
  }
  return {update,render,overlay,point,workshop,blowWhistle:()=>engine.userData.blowWhistle(clock.value)};
};
