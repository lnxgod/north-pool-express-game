// Guided visits use the same dining car seats as the walkable journey.
window.cardGuests=[
  ['Rosa','penguin','A penguin in a red scarf. Wave back if you see it!','A village full of lights. Follow the amber ones across the ice.'],
  ['Pip','fox','A fox with a white-tipped tail. Watch it bounce through the snow!','All the roofs wear snow caps. I bet there’s a bakery under one.'],
  ['Wren','owl','A snowy owl. Look for gold eyes and wide, white wings.','Quiet enough to hear the snow land on your hat.'],
  ['Leon','bear','A polar bear in a red scarf. Can you spot both cubs too?','Just past the lake. Keep the marker in the green to find the rails.'],
  ['Em','reindeer','A reindeer with a little gold bell. Look for the antlers!','The toy shop is open all night. I’m making my dad a tiny train.']
].map(([name,kind,clue,place])=>({name,kind,animal:window.animalNames[kind],clue,place}));

// Optional coach conversations, with figures built around seated joints.
// All positions are in metres with the seat cushion at 53 cm.
window.createPassengers=function(T,scene,camera,sound,stop,glow){
  'use strict';
  const {PI,cos,sin,abs,max,min,hypot,exp}=Math,TAU=2*PI;
  const clamp=(x,a=0,b=1)=>min(b,max(a,x)),V=(...a)=>new T.Vector3(...a);
  const color=c=>c?.isColor?c:new T.Color(c);
  const shade=(c,f)=>color(c).clone().multiplyScalar(f);
  const ink=0x201827,cream=0xffedcd,gold=0xffc767,white=0xfff8ef;
  // Name, side, bay, scale, skin, hair, coat, knitwear, headwear, prop,
  // greeting and two possible responses with a unique reply to each.
  const seats=[
    ['Nell',-1,0,.95,0xb66c48,0x2b1924,0x1c6877,0xe04239,'pom','gift',
      'I wrapped this myself. Can you guess what’s inside?',
      'A toy train','Close! A station for my brother’s railway. The clock even works.',
      'A tiny bell','It does rattle! That’s the clock on my brother’s toy station.'],
    ['Ollie',1,0,1.02,0xf1b98b,0x813e24,0x962f34,0x30726e,'cap','book',
      'See this line on my map? It runs right over the lake!',
      'Where are we?','Just past the pines. Look on the seats for your gold ticket.',
      'What lives there?','Bears! Count the little paw prints beside the big ones.'],
    ['Kit',1,1,.92,0xe9ae87,0x30202a,0x35559b,0xe9a73b,'ears','gift',
      'My sister says she saw a penguin wearing a scarf.',
      'What color?','Red! I think it was looking for its other mitten.',
      'Let’s look!','Try the next bend. I’ll watch this side of the train.'],
    ['Bea',-1,2,1.08,0x8d5038,0x443030,0x793760,0xecd17a,'beret','book',
      'I collect stories from every stop. Tell me one?',
      'A snow story','A snowflake rode the chimney all the way to North Pool. A fine start!',
      'A train story','Once a little engine lost its whistle. Who could have found it?'],
    ['Timo',1,2,.94,0xe3a57b,0x53251f,0x287652,0xe4442d,'pom','gift',
      'I’m saving the ribbon for my kite. Which tail should I make?',
      'A long one','Long enough to tickle a cloud. I like it!',
      'Lots of bows','I can tie a bow for every stop. Want to help?'],
    ['Ada',-1,3,1.03,0xf1bc91,0xb3a296,0x294782,0xba385a,'ears','book',
      'First trip north? I’ve made this trip sixty times.',
      'Best part?','That first glimpse of light through the pines. I still lean out to see it.',
      'Any advice?','When the rails get slippery, a little sand goes a long way.'],
    ['Rosa',-1,4,1.01,0xe0a06b,0x46242a,0x9c3147,0x16866e,'ears','cup',
      'Care to join me for cocoa?',
      'What do you think North Pool will be like?','All lights and ice! Follow the amber lights. When the marker turns green, hold your line.',
      'What’s in your cocoa?','Cinnamon. Just a pinch makes it smell like my grandma’s kitchen.'],
    ['Pip',1,4,.94,0x975034,0x281a23,0x236b83,0xf4b33f,'pom','cup',
      'I made a mustache out of cocoa foam. What do you see?',
      'A walrus','Then I need two candy cane tusks!',
      'A gentleman','Good evening, dear traveler. Another cup, perhaps?'],
    ['Wren',-1,5,.97,0xf0b88d,0xa84a22,0x306859,0xc74035,'beret','cup',
      'The chef let me name tonight’s special. Help me pick?',
      'Snowdrift swirl','Perfect. Extra cream and a dusting of sugar.',
      'Midnight mocha','Dark as the night outside, with a little gold star on top.'],
    ['Leon',1,5,1.06,0xca8252,0x4a2d20,0x39578e,0xd4592b,'cap','book',
      'I’m drawing a new mug for the dining car. What goes on it?',
      'A polar bear','A big bear here, with a little cub on the handle.',
      'A locomotive','The steam from the cocoa can come out of the smokestack!'],
    ['Em',-1,6,.95,0xa76343,0x37222a,0x7a3660,0x2b9597,'pom','cup',
      'If we toast with hot chocolate, what should we wish for?',
      'A snowy morning','And footprints all the way to the sledding hill!',
      'Another ride','Same train next year. I’ll save you a seat.'],
    ['Lou',1,6,1.05,0xebbd94,0x8a7770,0x923b2b,0x436593,'ears','cup',
      'My recipe has a secret. See if you can guess it.',
      'Vanilla?','A tiny drop. You have an excellent nose!',
      'More chocolate?','Always! And one drop of vanilla brings it all together.'],
    ['Juno',1,7,.97,0xe9a875,0x432832,0x236359,0xde4877,'beret','cup',
      'One cookie left. Shall we share it?',
      'Half each','You get the half with the big chocolate chip!',
      'Save it','I’ll wrap it up for the chef. He’s been on his feet all night.']
  ];
  // Batch the small pieces of each pose together. Only independently
  // animated joints need separate draw calls.
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.76,envMapIntensity:.32});
  // Follow each knitted piece in local space, filtering the weave when
  // viewed down the aisle. The patterned yokes have no separate texture.
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float cloth; varying vec4 vWool;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vWool=vec4(position,cloth);');
    shader.fragmentShader='varying vec4 vWool;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
        #include <color_fragment>
        vec3 p=vWool.xyz;
        float u=atan(p.x,p.z)/6.28318;
        float v=p.y;
        vec2 uv=vec2(u*118.,v*202.);
        float row=cos(uv.y*6.28318-1.8*abs(fract(uv.x)-.5)*4.);
        float yarn=clamp(1.-length(fwidth(uv))*.54,0.,1.);
        float pat=abs(fract(u*20.)-.5)*2.;
        float edge=abs((v-.549)*25.);
        if (vWool.w>.5) {
          if (vWool.w>1.5) {
            float diamonds=1.-smoothstep(.58,.73,pat+edge);
            float stripe=smoothstep(.57,.69,edge)*(1.-smoothstep(.76,.88,edge));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.71,.42),.88*max(stripe,diamonds));
          }
          diffuseColor.rgb*=1.+yarn*(.13*row+.09*cos(6.28318*uv.x));
        }
        if (vWool.w<-.5) diffuseColor.rgb*=1.+.17*yarn*sin(uv.x*8.+24.*v);
      `);
  };
  const sphere=new T.SphereGeometry(1,16,11),pearl=new T.SphereGeometry(1,9,7),
    skull=new T.SphereGeometry(1,42,30),cube=new T.BoxGeometry(1,1,1),
    cylinder=new T.CylinderGeometry(1,1,1,22),band=new T.TorusGeometry(1,.1,7,36);
  const obj=new T.Object3D(),vec=V(),normal=V(),normalMat=new T.Matrix3(),up=V(0,1,0);
  let pos=[],norm=[],rgb=[],idx=[],fibres=[];
  const fabrics=new Map();
  function add(geometry,c,x=0,y=0,z=0,w=1,h=1,d=1,a=0,b=0,r=0,paint=null){
    const offset=pos.length/3,base=color(c);
    obj.position.set(x,y,z);
    if(a?.isQuaternion)obj.quaternion.copy(a);
    else obj.rotation.set(a,b,r);
    obj.scale.set(w,h,d);obj.updateMatrix();normalMat.getNormalMatrix(obj.matrix);
    const g=geometry.attributes,fibre=fabrics.get(c)||0;
    for(let i=0;i<g.position.count;i++){
      vec.fromBufferAttribute(g.position,i);fibres.push(fibre);
      const tint=paint?paint(vec,base):base;
      vec.applyMatrix4(obj.matrix);pos.push(vec.x,vec.y,vec.z);
      normal.fromBufferAttribute(g.normal,i).applyNormalMatrix(normalMat);
      norm.push(normal.x,normal.y,normal.z);rgb.push(tint.r,tint.g,tint.b);
    }
    const indices=geometry.index.array;
    for(let i=0;i<indices.length;i++)idx.push(indices[i]+offset);
  }
  function bake(parent,x=0,y=0,z=0){
    const g=new T.BufferGeometry();
    for(const [name,values] of [['position',pos],['normal',norm],['color',rgb]]){
      g.setAttribute(name,new T.Float32BufferAttribute(values,3));
    }
    g.setAttribute('cloth',new T.Float32BufferAttribute(fibres,1));g.setIndex(idx);
    const m=new T.Mesh(g,material);
    m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);
    pos=[];norm=[];rgb=[];idx=[];fibres=[];return m;
  }
  const oval=(...args)=>add(sphere,...args),dot=(...args)=>add(pearl,...args);
  function limb(c,p1,p2,r,round=true){
    const diff=V(...p2).sub(V(...p1)),length=diff.length(),center=V(...p1).lerp(V(...p2),.5);
    add(round?sphere:cylinder,c,...center.toArray(),r,round?.5*length+r*.72:length,r,
      new T.Quaternion().setFromUnitVectors(up,diff.normalize()));
  }
  const seam=(c,points,r=.002)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),12,r,6),c);
  const wool=(c,x,y,z,w,h,d)=>add(band,c,x,y,z,w,d,h,PI/2);
  const random=(i,k)=>.5+.5*sin(i*34.345+k*9.017);
  function figure(row,n){
    const [name,side,bay,scale,skin,hair,coat,knit,hat,prop]=row;
    const gift=prop==='gift',cup=prop==='cup',book=prop==='book';
    const root=new T.Group();
    root.name=name;
    const x=side*1.30,z=(bay>=4?-16.75:-.15)-3.25*(bay%4)-1.05;
    root.position.set(x,.535,z);root.rotation.y=-side*.19;root.scale.setScalar(scale);
    scene.add(root);
    const woolTrim=shade(knit,1.29),rib=shade(coat,.63),leather=shade(ink,.66);
    fabrics.clear();
    for(const c of [coat,knit,woolTrim,rib])fabrics.set(c,1);
    fabrics.set(hair,-1);
    for(const s of [-1,1]){
      const foot=.124*s;
      limb(0x343644,[s*.094,.063,.02],[foot,.055,.357],.084);
      oval(0x343644,foot,.043,.384,.075,.079,.075);
      limb(0x343644,[foot,.053,.395],[foot,-.284,.377],.065);
      oval(leather,foot,-.304,.386,.075,.144,.084);
      oval(0x643429,foot,-.412,.431,.083,.073,.141);
      oval(leather,foot,-.461,.438,.084,.033,.149);
      wool(0x87583f,foot,-.24,.386,.069,.13,.073);
      for(let i=0;i<3;i++)dot(gold,foot,-.277-.042*i,.467,.008,.007,.004);
    }
    // Tailored coat, double row of buttons and a ribbed scarf.
    oval(coat,0,.299,.026,.194,.28,.147,-.11);
    oval(coat,0,.13,.04,.195,.132,.157,-.09);
    oval(coat,0,.454,.018,.206,.13,.129);
    oval(skin,0,.608,.018,.086,.129,.089);
    seam(rib,[[.008,.151,.196],[.008,.296,.177],[.008,.47,.151]],.004);
    for(let i=0;i<3;i++)for(const s of [-1,1])dot(gold,s*.049,.181+i*.096,.194-.016*i,.012,.012,.007);
    for(const s of [-1,1]){
      const elbow=[s*.209,.235,.106],hand=[s*(cup?.088:.125),gift?.267:.4,cup?.25:.272];
      const mid=V(...elbow).lerp(V(...hand),.68).toArray();
      limb(coat,[s*.155,.478,.017],elbow,.076);
      oval(coat,...elbow,.075,.079,.074);
      limb(coat,elbow,mid,.071);
      limb(rib,V(...elbow).lerp(V(...hand),.62).toArray(),V(...elbow).lerp(V(...hand),.75).toArray(),.066,false);
      const palm=cup?skin:knit;
      limb(palm,mid,hand,.053);
      oval(palm,...hand,.048,.05,.053);
      dot(palm,hand[0]-s*.022,hand[1]+.024,hand[2]-.013,.026,.041,.022,0,0,.46*s);
      if(cup)for(let i=0;i<4;i++)oval(skin,s*.077,.372+i*.016,.285,.029,.009,.016,0,0,s*.07);
    }
    oval(knit,-.089,.419,.15,.049,.164,.024,-.17,0,-.17);
    for(let i=0;i<3;i++)oval(i===1?knit:cream,-.109+i*.003,.292+i*.014,.17,.039,.008,.011);
    fabrics.set(knit,2);fabrics.set(woolTrim,2);
    for(let i=0;i<3;i++)wool(i===1?woolTrim:knit,0,.545+.025*i,.03,.145,.272,.12);
    oval(knit,0,.543,.03,.171,.059,.139);
    fabrics.set(knit,1);fabrics.set(woolTrim,1);
    if(cup){
      add(cylinder,cream,0,.405,.254,.077,.142,.077);
      for(const h of [.352,.456,.473])wool(h===.456?knit:gold,0,h,.254,.076,.043,.076);
      add(cylinder,0x542a1a,0,.477,.254,.07,.006,.07);
      for(let i=0;i<4;i++)dot(white,.038*cos(i*4),.481,.254+.04*sin(i*4),.018,.012,.014);
      for(let i=0;i<8;i++)dot(knit,.016*cos(i*PI/4),.408+.016*sin(i*PI/4),.33,.0048,.0048,.004);
    }else if(gift){
      add(cube,0xc62c40,0,.245,.282,.22,.152,.168);
      add(cube,0xe73c43,0,.317,.282,.23,.031,.178);
      add(cube,gold,0,.251,.282,.026,.171,.183);
      add(cube,gold,0,.251,.282,.232,.171,.026);
      for(const s of [-1,1])add(band,gold,s*.036,.363,.282,.047,.021,.061,0,0,s*.54);
    }else{
      for(const s of [-1,1]){
        add(cube,cream,s*.093,.396,.29,.19,.186,.019,-.17,s*.35);
        add(cube,n%2?0x285577:0x405834,s*.097,.4,.303,.204,.201,.013,-.17,s*.35);
        add(band,gold,s*.097,.407,.313,.039,.04,.026,-.17,s*.35);
      }
    }
    const body=bake(root),mist=[];
    if(cup){
      for(let i=0;i<8;i++){
        const wisp=new T.Sprite(new T.SpriteMaterial({map:glow,transparent:true,depthWrite:false,
          color:0xfff2df,blending:T.AdditiveBlending,opacity:0}));
        body.add(wisp);mist.push(wisp);
      }
    }

    // Sculpted cheeks with blushed vertex colours and a tapered jaw.
    const rosy=color(0xcb4b49),lips=shade(skin,.55).lerp(color(0xdf4854),.48);
    add(skull,skin,0,0,0,.146,.166,.14,0,0,0,(v,c)=>{
      const blush=v.z>0?exp(-21*(v.y+.24)**2-25*(abs(v.x)-.52)**2):0;
      v.x*=1-.17*clamp((-v.y-.28)*1.44);
      if(v.z>0){
        v.z+=.052*blush+.22*clamp(-v.y-.23);
        v.z+=.036*exp(-17*(v.y+.42)**2-11*v.x*v.x);
      }
      return shade(c,.94+.06*v.y).lerp(rosy,.46*blush);
    });
    for(const s of [-1,1]){
      oval(skin,s*.139,-.011,.003,.025,.045,.026);
      oval(lips,s*.149,-.01,.022,.011,.025,.006);
      if(n%3!==1)dot(gold,s*.149,-.047,.017,.009,.012,.009);
      // Soft eyebrows sit above each separate blinking eye assembly.
      seam(hair,[[.021*s,.036,.135],[.048*s,.043,.133],[.069*s,.042,.125],[.084*s,.034,.114]],.005);
      if(n%3!==0)for(let k=0;k<5;k++){
        const xx=.055+.039*random(n,k),yy=-.032-.02*random(k,n);
        dot(shade(skin,.48),xx*s,yy,.14*Math.sqrt(1-(xx/.146)**2-(yy/.166)**2)+.008,.0021,.0021,.0021);
      }
    }
    oval(skin,0,-.014,.137,.015,.034,.013,-.28);
    oval(color(skin).lerp(rosy,.18),0,-.035,.15,.022,.015,.019);
    for(const s of [-1,1])dot(shade(skin,.3),s*.011,-.043,.159,.0045,.0026,.004);
    seam(lips,[[-.036,-.061,.132],[-.018,-.07,.137],[0,-.072,.139],[.018,-.07,.137],[.036,-.061,.132]],.0047);
    seam(0x6c2c2d,[[-.036,-.061,.134],[0,-.068,.14],[.036,-.061,.134]],.0026);
    oval(hair,0,.046,-.039,.157,.16,.138);
    const curls=[0,3,7,10].includes(n),long=hat==='ears'||hat==='beret';
    const shine=shade(hair,1.32);
    for(const s of [-1,1]){
      oval(hair,s*.123,.043,.007,.042,.098,.062,0,0,.16*s);
      if(long){
        oval(hair,s*.12,-.065,-.056,.043,.147,.068,.15,s*.2,s*.14);
        for(let j=0;j<6;j++)oval(j%2?hair:shine,s*(.112+.02*cos(j*2)),-.068-.02*j,-.024,.028,.057,.038,.17,s*.32,s*.27);
      }
    }
    for(let i=0;i<13;i++){
      const a=(i-6)*.22,y=.1+.029*sin(a*2+n*.47);
      if(curls)dot(i%2?hair:shine,.119*sin(a),y,.113*cos(a),.04,.046,.039);
      else oval(i%3?hair:shine,.114*sin(a),y+.009,.113*cos(a),.029,.057,.021,.12,-a*.45,.78*cos(a));
    }
    const specs=book&&n!==1||name==='Lou';
    if(specs){
      for(const s of [-1,1]){
        add(band,0x976331,.058*s,-.004,.154,.048,.041,.041,0,.115*s);
        limb(gold,[.104*s,.001,.147],[.153*s,.014,.001],.0035,false);
      }
      seam(gold,[[-.013,.003,.157],[0,.009,.161],[.013,.003,.157]],.003);
    }
    if(hat==='ears'){
      seam(knit,[[-.173,0,-.018],[-.15,.144,-.022],[0,.211,-.017],[.15,.144,-.022],[.173,0,-.018]],.015);
      for(const s of [-1,1]){
        oval(cream,s*.163,.007,.006,.041,.069,.068);
        oval(knit,s*.182,.007,.006,.032,.06,.059);
        for(let j=0;j<15;j++)dot(woolTrim,s*.184,.007+.052*sin(j*TAU/15),.006+.052*cos(j*TAU/15),.018,.014,.015);
      }
    }else if(hat==='pom'){
      oval(knit,0,.122,-.014,.165,.128,.161);
      for(let i=0;i<4;i++)wool(i===2?cream:woolTrim,0,.101+i*.014,-.008,.16,.122,.155);
      for(let i=0;i<22;i++)dot(cream,.145*cos(i*TAU/22),.178+.008*cos(PI*i),-.015+.143*sin(i*TAU/22),.008,.014,.009);
      oval(cream,0,.269,-.029,.053,.052,.053);
      for(let i=0;i<20;i++)dot(i%2?cream:white,.036*sin(i*2.1),.273+.035*sin(i*1.7),-.03+.035*cos(i*2.1),.021,.021,.021);
    }else{
      const tilt=hat==='cap'?.033:.205;
      oval(knit,-tilt*.164,.151,-.005,.185,.082,.177,-.09,0,tilt);
      wool(woolTrim,0,.113,0,.156,.171,.149);
      if(hat==='cap'){
        oval(rib,0,.094,.126,.144,.016,.094,.106);
        oval(knit,0,.105,.119,.148,.016,.099,.106);
      }
      dot(woolTrim,-.042,.227,0,.019,.022,.019);
      dot(gold,.086,.148,.142,.016,.017,.011);
    }
    const head=bake(body,0,.736,.034);
    for(const s of [-1,1]){
      const iris=n%3===1?0x31635f:n%4===2?0x39527e:0x65341f;
      oval(0xfff4dd,s*.052,0,.129,.032,.018,.012,0,s*.318);
      oval(ink,s*.052,0,.14,.0159,.017,.007,0,s*.19);
      oval(iris,s*.052,-.001,.142,.014,.014,.007,0,s*.19);
      oval(ink,s*.052,.002,.146,.009,.011,.006);
      dot(white,s*.052-.004,.008,.152,.004,.004,.002);
      seam(hair,[[.022*s,.003,.14],[.044*s,.017,.141],[.068*s,.014,.133],[.085*s,.001,.123]],.0028);
    }
    const eyes=bake(head,0,-.004,0);
    for(const s of [-1,1])seam(hair,[[.023*s,-.004,.14],[.042*s,-.01,.138],[.068*s,-.009,.129],[.084*s,-.004,.122]],.0028);
    const lids=bake(head);
    oval(0x601f20,0,0,0,.023,.01,.004);
    const mouth=bake(head,0,-.07,.14);
    return {row,x,z,root,body,head,eyes,lids,mouth,side,scale,n,look:0,mist};
  }
  const riders=seats.map(figure);
  const diningGuests=window.cardGuests.map(g=>riders.find(r=>r.row[0]===g.name));

  const walk=document.getElementById('walk'),controls=document.createElement('div');
  controls.id='fellowTravelers';
  controls.innerHTML='<button id="greetGuest" hidden title="Talk to the nearest passenger (T)"><svg width="23" height="21" viewBox="0 0 24 22" aria-hidden="true"><path d="M6 2h12a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-6l-6 4v-4a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4Z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="8" cy="9" r="1"/><circle cx="12" cy="9" r="1"/><circle cx="16" cy="9" r="1"/></svg><span></span><kbd>T</kbd></button><section id="guestDialogue" aria-label="Passenger conversation" aria-live="polite" hidden><strong class="label"></strong><p></p><div><button type="button"></button><button type="button"></button></div><button type="button" aria-label="End conversation" id="leaveGuest">×</button></section>';
  walk.append(controls);
  const greet=controls.querySelector('#greetGuest'),dialog=controls.querySelector('section');
  const [first,second,close]=dialog.querySelectorAll('button'),choose=dialog.querySelector('div');
  let nearby=null,guest=null,guided=false,reply=-1,talking=0;
  const eye=r=>V(r.x, .535+.736*r.scale, r.z);
  function display(){
    const inChat=guest&&!guided;
    walk.classList.toggle('chatting',!!guest);dialog.hidden=!inChat;
    greet.hidden=!!guest||!nearby;
    if(!inChat)return;
    const row=guest.row;
    dialog.querySelector('strong').textContent=row[0];
    dialog.querySelector('p').textContent=reply<0?row[10]:row[12+2*reply];
    first.textContent=reply<0?row[11]:'Back to the aisle';
    second.textContent=row[13];second.hidden=reply>=0;
    choose.classList.toggle('replied',reply>=0);
  }
  let spoken=null,openness=0;
  function speakGuest(part){
    spoken=guest.row[0]+'-'+part;
    score.speak(spoken);
    talking=window.passengerLengths?.[spoken]||2.5;
    return talking;
  }
  function finish(){
    if(spoken)score.speak(null);
    spoken=null;openness=0;
    guest=null;reply=-1;talking=0;guided=false;stop();display();
  }
  function speak(r){
    if(!r||guest)return;
    stop();guest=r;reply=-1;display();sound('page');speakGuest('hello');
  }
  function respond(index){
    if(reply!==-1)return finish();
    reply=index;display();sound('click');speakGuest(index?'second':'first');
  }
  function guestView(on,index=0){
    if(!on)return finish();
    stop();guest=diningGuests[index]||diningGuests[0];guided=true;talking=0;display();
  }
  greet.onclick=()=>speak(nearby);close.onclick=finish;
  first.onclick=()=>respond(0);second.onclick=()=>respond(1);
  function key(code){
    if(guided)return false;
    if(!guest&&nearby&&code==='KeyT'){speak(nearby);return true}
    if(!guest)return false;
    if(['KeyT','KeyE','Backspace'].includes(code)){finish();return true}
    if(code==='Digit1'||code==='Digit2'||code==='Enter'||code==='Space'){
      const focused=document.activeElement;
      if((code==='Enter'||code==='Space')&&close===focused)finish();
      else respond(+(code==='Digit2'||code!=='Digit1'&&focused===second));
      return true;
    }
    return false;
  }
  function tap(px,py){
    if(guest)return true;
    const testX=2*px/innerWidth-1,testY=1-2*py/innerHeight;
    // Hit region extends from the crown of the hat to the front of the coat.
    for(const r of riders){
      if(!r.visible)continue;
      const p=eye(r).project(camera),q=eye(r).add(V(0,.25,0)).project(camera);
      const size=abs(q.y-p.y);
      if(p.z>1||p.z< -1)continue;
      if(abs(testX-p.x)<size/camera.aspect&&testY>p.y-2.17*size&&testY<p.y+size){
        speak(r);return true;
      }
    }
    return false;
  }
  function update(t,dt,available){
    if(!available&&!guided){controls.hidden=true;return}
    controls.hidden=guided;
    const z0=camera.position.z,x0=camera.position.x;
    let best=Infinity;nearby=null;
    if(!guest){
      camera.updateMatrixWorld();
      for(const r of riders){
        const dz=z0-r.z,dx=x0-r.x;
        r.visible=dz>-.33&&dz<3.41&&abs(dx)<2.68;
        // The vestibule is solid to either side. Only invite a conversation
        // from inside the same coach, with the guest in front of the viewer.
        if(!r.visible||((z0<-14.2)!==(r.z<-14.2)))continue;
        const p=eye(r).project(camera);
        if(p.z>1||p.z< -1)continue;
        const cost=hypot(dx,dz)+min(1,abs(p.x))-.19*(r.side<0);
        if(cost<best){best=cost;nearby=r}
      }
      greet.hidden=!nearby;
      if(nearby){
        const label='Talk to '+nearby.row[0];
        if(greet.children[1].textContent!==label)greet.children[1].textContent=label;
      }
    }else{
      const f=eye(guest),s=guest.side,portrait=camera.aspect<1;
      const push=.028*sin(t*.66);
      camera.position.set(f.x-s*(.46+push),f.y+.12,f.z+1.12+push);
      camera.lookAt(f.x,f.y-(guided?.155:portrait?.16:.125),f.z);
      camera.fov=portrait?55:43;
      talking=max(0,talking-dt);
    }
    for(const r of riders){
      const {root,body,head,eyes,lids,mouth,n,side}=r;
      root.visible=abs(camera.position.z-r.z)<12;
      if(!root.visible)continue;
      const selected=guest===r,phase=t+n*1.317;
      const dx=camera.position.x-r.x,dz=camera.position.z-r.z;
      const looking=dz>-.12&&dz<3.5;
      const target=selected||looking?clamp(Math.atan2(dx,dz)-root.rotation.y,-.88,.88):-.21*side+.19*sin(phase*.7);
      r.look+=((selected?target:target*.87)-r.look)*(1-exp(-dt*7.3));
      for(let i=0;i<r.mist.length;i++){
        const age=(phase*.68+i/8)%1,cloud=r.mist[i];
        cloud.position.set(.028*sin(9*age+phase)+age*.025*cos(phase*4),.49+.225*age,.253+.014*sin(phase*4+age));
        cloud.scale.set(.045+.085*age,.134+.055*age,1);
        cloud.material.opacity=.079*sin(age*PI);cloud.material.rotation=.39*cos(phase+age*9);
      }
      body.rotation.x=.013*cos(phase*2.34);
      body.rotation.z=.009*sin(phase*2.17);
      // Sample only this passenger's dry track, never the music or another actor.
      const voiced=selected&&spoken&&score.speaking()===spoken;
      const talk=selected&&(voiced||talking>0);
      if(selected){
        const level=voiced?score.articulation():0;
        openness+=(level-openness)*(1-exp(-dt*(level>openness?36:18)));
      }
      head.rotation.set((selected?-.076:.038)+.027*sin(phase*2.5)+(talk?.047*sin(t*6):0),r.look+.045*sin(phase*1.35),.052*sin(phase*1.58));
      const blink=abs(phase%(3.4+.1*(n%5))-.8);
      eyes.scale.y=clamp((blink-.021)*12,.03,1);
      lids.visible=eyes.scale.y<.3;eyes.visible=!lids.visible;
      mouth.scale.y=.09+openness*.92;
      mouth.visible=selected&&openness>.04;
    }
  }
  function state(){
    return {passengers:riders.map(r=>({name:r.row[0],x:r.x,z:r.z})),
      nearbyPassenger:nearby?.row[0],conversation:guest?{name:guest.row[0],guided,reply,voice:spoken,openness,words:guided?null:dialog.querySelector('p').textContent}:null};
  }
  const seatsInCar=diningGuests.map(r=>({name:r.row[0],x:r.x,z:r.z,y:eye(r).y}));
  return {update,key,tap,guestView,speakGuest,voiceKey:()=>spoken,state,seats:()=>seatsInCar,busy:()=>!!guest,dispose(){controls.remove();walk.classList.remove('chatting')}};
};
