// Miniature rolling stock. Local +Z faces the engine. A shared library of
// indexed enamel shells keeps the same detail in the shop, bedroom and globe.
window.trainPaints=Object.freeze([null,'#b91f3b','#008062','#195bcb','#9039aa','#ed8c20','#64d8ed']);
window.createTrainCars=function(T,parent){
  'use strict';
  const H=Math.PI/2,sides=[-1,1],cars=[],links=[],resources=new Set(),cache=new Map();
  const keep=x=>{resources.add(x);return x};
  const vec=(...p)=>new T.Vector3(...p);
  const mat=(color,metalness=.34,roughness=.28)=>keep(new T.MeshStandardMaterial({color,metalness,roughness}));
  const enamel=mat(0xffffff);enamel.vertexColors=true;
  const dark=mat(0x071827,.45,.18);
  const windows=keep(new T.MeshBasicMaterial({color:new T.Color(1.58,.68,.144)}));
  const lamps=keep(new T.MeshBasicMaterial({vertexColors:true}));
  const connector=mat(0xe3ab54,.58);
  const red=0xae1326,cranberry=0x67132a,pine=0x005454,ivory=0xffedc4,
        blue=0x103b85,brass=0xe6a647,gold=0xffcf72,iron=0x142336;
  const box=keep(new T.BoxGeometry(1,1,1)),pipe=keep(new T.CylinderGeometry(1,1,1,16));
  const ball=keep(new T.SphereGeometry(1,10,7)),plane=keep(new T.PlaneGeometry());
  const round=keep(new T.BoxGeometry(1,1,1,3,3,3));
  const hoop=keep(new T.TorusGeometry(.09,.019,6,16));
  const a=vec(),b=vec(),c=new T.Color(),matrix=new T.Matrix4(),normal=new T.Matrix3();
  const axis=vec(0,1,0),rot=new T.Euler(),q=new T.Quaternion();
  const corners=round.attributes.position;
  for(let i=0;i<corners.count;i++){
    a.fromBufferAttribute(corners,i);b.copy(a).clampScalar(-.433,.433);
    a.sub(b).normalize();round.attributes.normal.setXYZ(i,a.x,a.y,a.z);
    b.addScaledVector(a,.067);corners.setXYZ(i,b.x,b.y,b.z);
  }
  // Bake repeated trim, panelling and rivets into one draw call per body.
  function geometry(key,draw){
    if(cache.has(key))return cache.get(key);
    const xyz=[],rgb=[],normals=[],indices=[];
    function put(shape,tint,x,y,z,w,h,d,rx=0,ry=0,rz=0){
      const pos=shape.attributes.position,n=shape.attributes.normal,base=xyz.length/3;
      matrix.compose(a.set(x,y,z),q.setFromEuler(rot.set(rx,ry,rz)),b.set(w,h,d));
      normal.getNormalMatrix(matrix);
      c.set(tint);
      for(let i=0;i<pos.count;i++){
        a.fromBufferAttribute(pos,i).applyMatrix4(matrix);
        b.fromBufferAttribute(n,i).applyNormalMatrix(normal);
        xyz.push(a.x,a.y,a.z);normals.push(b.x,b.y,b.z);rgb.push(c.r,c.g,c.b);
      }
      for(const i of shape.index.array)indices.push(base+i);
    }
    draw(put,put.bind(null,box),put.bind(null,round));
    const out=keep(new T.BufferGeometry());
    for(const [id,arr] of [['position',xyz],['normal',normals],['color',rgb]])
      out.setAttribute(id,new T.Float32BufferAttribute(arr,3));
    out.setIndex(indices);cache.set(key,out);return out;
  }
  function mesh(host,shape,material,x=0,y=0,z=0){
    const item=new T.Mesh(shape,material);
    item.position.set(x,y,z);host.add(item);return item;
  }
  function wheelset(){
    return geometry('axle',(put,bar)=>{
      put(pipe,iron,0,0,0,.047,.72,.047,0,0,H);
      for(const s of sides){
        put(pipe,iron,s*.337,0,0,.187,.143,.187,0,0,H);
        put(pipe,gold,s*.411,0,0,.15,.019,.15,0,0,H);
        put(pipe,red,s*.423,0,0,.127,.014,.127,0,0,H);
        for(let i=0;i<4;i++)bar(brass,s*.435,0,0,.015,.254,.024,i*H/2);
        put(pipe,iron,s*.444,0,0,.056,.036,.056,0,0,H);
        put(ball,gold,s*.463,0,0,.025,.033,.033);
      }
    });
  }
  function chassis(type,tint){
    // Only the baked shell depends on paint. Badges, lamps, wheels and
    // parcels keep their own colours even on two cars of the same type.
    return geometry('car'+type+'-'+tint,(put,bar,soft)=>{
      const coach=type===0,wagon=type===1,base=tint||[pine,blue,red][type];
      const trim=tint&&new T.Color(tint).multiplyScalar(.31);
      const edge=tint&&new T.Color(tint).lerp(new T.Color(ivory),.23);
      soft(iron,0,.299,0,.585,.133,1.61);
      soft(base,0,.386,0,.91,.112,1.87);
      bar(gold,0,.437,0,.928,.043,1.872);
      for(const s of sides){
        for(const z of [-.70,.70])bar(iron,s*.209,.275,z,.079,.19,.157);
        for(const z of [-.823,-.352,0,.352,.823])put(ball,gold,s*.454,.388,z,.014,.016,.016);
        for(const x of [-.306,.306])put(pipe,iron,x,.358,s*.939,.063,.087,.063,H);
        bar(iron,0,.338,s*.90,.141,.092,.142);
      }
      if(wagon){
        soft(tint||0x16488d,0,.64,0,.836,.396,1.74);
        soft(brass,0,.839,0,.898,.044,1.801);
        for(const s of sides){
          for(const y of [.546,.663,.77])bar(edge||0x3974b3,.421*s,y,0,.012,.014,1.699);
          for(const z of [-.811,-.387,.387,.811])soft(trim||pine,s*.435,.649,z,.043,.415,.067);
        }
        function gift(x,z,width,h,d,tint,ribbon){
          const y=.846;
          soft(tint,x,y+h/2,z,width,h,d);
          soft(tint,x,y+.94*h,z,width+.034,h*.161,d+.034);
          bar(ribbon,x,y+h*.52,z,width+.04,h*1.04,.076);
          bar(ribbon,x,y+h*.52,z,.082,h*1.04,d+.04);
          for(const s of sides)put(hoop,ribbon,x+s*.074,y+h+.069,z,1,.52,.91,0,0,s*.42);
          put(ball,ribbon,x,y+h+.04,z,.046,.049,.048);
        }
        gift(-.1,-.567,.541,.39,.45,0x00a499,gold);
        gift(.061,-.022,.605,.581,.523,red,gold);
        gift(.038,.567,.621,.339,.50,ivory,cranberry);
        return;
      }
      const length=coach?1.723:1.345;
      soft(base,0,.813,0,.839,.732,length);
      for(const s of sides){
        const end=s*length*.5;
        soft(iron,0,.819,end,.442,.655,.044);
        soft(trim||(coach?red:pine),0,.819,end+s*.026,.379,.614,.027);
        bar(gold,0,.963,end+s*.038,.262,.256,.019);
        put(ball,brass,-.114,.756,end+.067*s,.024,.024,.021);
        if(!coach){
          for(const x of [-.382,.382]){
            put(pipe,brass,x,.617,s*.861,.021,.39,.021);
            bar(gold,x,.8,s*.763,.031,.043,.227);
          }
          bar(gold,0,.80,s*.861,.799,.033,.033);
          bar(iron,0,.976,s*.889,.046,.41,.055);
          soft(gold,0,1.09,s*.889,.184,.18,.14);
        }
        bar(edge||ivory,s*.42,.913,0,.028,.437,length-.07);
        for(const y of [.521,.714,1.128])bar(gold,.428*s,y,0,.028,.029,length-.031);
        const panels=coach?[.397,.675]:[.433];
        for(const side of sides)for(const off of panels){
          const z=side*off;
          soft(brass,s*.438,.926,z,.031,.356,.254);
          bar(iron,s*.452,.926,z,.013,.318,.218);
          bar(brass,s*.47,.96,z,.014,.022,.223);
          bar(brass,s*.466,.926,z,.012,.303,.018);
          soft(iron,s*.432,.609,z,.018,.116,.215);
          bar(edge||(coach?pine:cranberry),s*.446,.609,z,.018,.081,.171);
        }
        for(const side of sides)bar(brass,s*.42,.797,side*(length*.5-.034),.038,.671,.036);
      }
      bar(gold,0,1.177,0,.957,.042,1.823);
      soft(trim||(coach?cranberry:pine),0,1.255,0,.975,.135,1.853);
      for(const s of sides)bar(gold,s*.348,1.325,0,.016,.014,1.72);
      if(coach){
        soft(base,0,1.335,0,.429,.081,1.55);
        for(const z of [-.442,0,.442])soft(gold,0,1.387,z,.255,.029,.134);
      }else{
        soft(base,0,1.441,.051,.717,.261,.615);
        for(const s of sides){
          bar(gold,s*.358,1.445,.051,.037,.194,.488);
          bar(iron,s*.389,1.445,.051,.02,.175,.022);
        }
        soft(brass,0,1.582,.051,.831,.043,.747);
        soft(trim||pine,0,1.642,.051,.875,.089,.764);
        put(pipe,iron,0,1.398,-.559,.065,.177,.065);
        put(pipe,brass,0,1.487,-.559,.094,.051,.094);
      }
    });
  }
  function panes(type){
    return geometry('windows'+type,(_,bar)=>{
      for(const s of sides){
        for(const z of type===0?[-.675,-.397,.397,.675]:[-.433,.433])
          bar(0xffffff,s*.46,.926,z,.009,.297,.195);
        bar(0xffffff,0,.963,s*(type===0?.913:.727),.222,.217,.009);
        if(type===2){
          bar(0xffffff,s*.38,1.445,.051,.009,.157,.438);
          bar(0xffffff,0,1.09,s*.964,.111,.122,.014);
        }
      }
    });
  }
  const palettes=[null,[0xffdb70],[0xff3747,0xffcd29,0x13eb96,0x32abff,0xd358fa],[0x36bdff,0xd2f8ff,0x4793ff]];
  function bulbs(type,style){
    return geometry('lights'+type+'-'+style,put=>{
      const palette=palettes[style],lamp=(x,y,z,i)=>{
        const color=palette[i%palette.length];
        put(ball,c.setHex(color).multiplyScalar(style===2?2.65:2.23),x,y,z,.046,.046,.046);
      };
      for(const s of sides){
        if(type<0){
          for(let i=0;i<5;i++)lamp(.435*s,.48,.167+i*.177,i);
          for(let i=0;i<5;i++)lamp(-.298+i*.149,.487,1.058*s,i+2);
        }else{
          const y=type===1?.84:1.242;
          for(let i=0;i<10;i++)lamp(s*(type===1?.46:.494),y,-.80+i*.178,i);
          for(let i=0;i<5;i++)lamp(-.35+i*.175,y,s*(type===1?.909:.934),i+1);
        }
      }
    });
  }
  function seal(logo){
    const id='mark'+logo;
    if(cache.has(id))return cache.get(id);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
    const ctx=canvas.getContext('2d'),gameMark=document.getElementById('gameMark');
    const map=keep(new T.CanvasTexture(canvas));map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    ctx.fillStyle=['','#252223','#072664','#6d1221'][logo];ctx.fillRect(0,0,256,256);
    ctx.fillStyle='#ffe4a1';ctx.strokeStyle='#edfaff';ctx.lineWidth=12;ctx.lineCap='round';
    if(logo===1){
      if(gameMark){
        const draw=()=>{ctx.drawImage(gameMark,0,0,256,256);map.needsUpdate=true};
        if(gameMark.complete&&gameMark.naturalWidth)draw();
        else gameMark.addEventListener('load',draw,{once:true});
      }else{
        ctx.font='bold 70px Arial';ctx.textAlign='center';ctx.fillText('GCAI',128,153);
      }
    }else{
      ctx.translate(128,128);
      if(logo===2){
        ctx.beginPath();
        for(let i=0;i<6;i++){
          ctx.rotate(Math.PI/3);ctx.moveTo(0,0);ctx.lineTo(0,103);
          ctx.moveTo(-28,75);ctx.lineTo(0,51);ctx.lineTo(28,75);
          ctx.moveTo(-18,94);ctx.lineTo(0,74);ctx.lineTo(18,94);
        }
        ctx.stroke();
      }else{
        ctx.beginPath();
        for(let i=0;i<16;i++){
          ctx.lineTo(0,i%2?32:i%4?76:116);ctx.rotate(Math.PI/8);
        }
        ctx.closePath();ctx.fill();ctx.fillStyle='#e18c2b';ctx.beginPath();ctx.arc(0,0,17,0,2*Math.PI);ctx.fill();
      }
    }
    const material=keep(new T.MeshBasicMaterial({map}));
    cache.set(id,material);return material;
  }
  function decorate(host,type,design={},wings=false){
    const {lights,logo}=design;
    if(lights){
      if(type<0)mesh(host,geometry('wire',(_,bar)=>{
        for(const s of sides)bar(gold,.399*s,.48,.546,.044,.026,.941);
      }),enamel);
      mesh(host,bulbs(type,lights),lamps);
    }
    if(!logo)return;
    // Move the boiler plate ahead of the optional wing struts so its
    // painted face is still readable on the flying builds.
    const [x,y,z,w]=type===-1?[.409,.874,wings?.855:.37,.362]:type===1?[.471,.63,0,.413]:[.479,.818,0,.507];
    const plate=geometry('badge'+type+'-'+z,(_,bar,soft)=>{
      for(const s of sides){
        soft(brass,s*(x-.041),y,z,.076,w+.045,w+.045);
        bar(iron,s*(x-.004),y,z,.006,w+.005,w+.005);
      }
    });
    mesh(host,plate,enamel);
    for(const s of sides){
      const badge=mesh(host,plane,seal(logo),s*x,y,z);
      badge.rotation.y=s*H;badge.scale.set(w,w,1);
    }
  }
  const engine=new T.Group(),axles=[];
  function paint(index){
    return Number.isInteger(index)?window.trainPaints[index]||null:null;
  }
  function fit(kit,toy){
    toy.setPaint?.(paint(kit.engine?.paint));
    if(engine.parent!==toy)toy.add(engine);
    engine.clear();decorate(engine,-1,kit.engine,(kit.flight??kit.flightKit)===1);
    const choices=kit.cars||[];
    while(cars.length>choices.length){cars.pop().removeFromParent();links.pop().removeFromParent()}
    axles.length=0;
    for(const [i,design] of choices.entries()){
      const {type,lights}=design;
      if(!cars[i]){
        const car=new T.Group();cars.push(car);parent.add(car);
        const rod=mesh(parent,pipe,connector);rod.visible=false;links.push(rod);
      }
      const car=cars[i];car.clear();
      car.name=['Passenger coach','Gift wagon','Caboose'][type];
      mesh(car,chassis(type,paint(design.paint)),enamel);
      for(const s of sides)axles.push(mesh(car,wheelset(),enamel,0,.187,.58*s));
      if(type!==1)mesh(car,panes(type),lights?windows:dark);
      decorate(car,type,design);
    }
  }
  // Connect adjacent floor sockets after applying their curve tangents.
  // The bench may use isolated car views, so linking is opt-in.
  function couple(toy){
    cars.forEach((car,i)=>{
      const front=cars[i-1]||toy,rod=links[i];
      a.set(0,.335,i?-.87:-.97).multiply(front.scale).applyQuaternion(front.quaternion).add(front.position);
      b.set(0,.335,.87).multiply(car.scale).applyQuaternion(car.quaternion).add(car.position);
      rod.visible=front.visible&&car.visible;
      rod.position.copy(a).lerp(b,.5);
      const r=.054*car.scale.x;rod.scale.set(r,a.distanceTo(b),r);
      rod.quaternion.setFromUnitVectors(axis,b.sub(a).normalize());
    });
  }
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tick(t,spin=0){
    for(const axle of axles)axle.rotation.x=spin/.187;
    lamps.color.setScalar(reduced?1:1+.195*Math.sin(2.7*t));
  }
  function dispose(){
    engine.removeFromParent();
    for(const item of [...cars,...links])item.removeFromParent();
    for(const obj of resources)obj.dispose();
    resources.clear();cache.clear();
  }
  return {cars,fit,tick,couple,dispose};
};
