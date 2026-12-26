// The North Pool Express. Everything below is in metres, with the vestibule at
// z = -14.1 and the dining car beyond. Caps, joinery, glass and upholstery are
// instanced by geometry and finish, so brass details share their draw calls.
window.buildTrainInterior = function buildTrainInterior(T,scene) {
  'use strict';
  const {PI,sin,cos,abs,pow,exp,max,min,sqrt}=Math;
  const H=PI/2,TAU=2*PI;
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  let seed=240517;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const obstacles=[],bounds=[-2.16,-29.6,2.16,2.0],start=[0,1.28,0];
  const block=(x,z,w,d)=>obstacles.push([x-w/2,z-d/2,x+w/2,z+d/2]);
  const animate=[],set=new T.Group();
  set.name='North Pool Express • Passenger cars';
  scene.add(set);
  const batch=new Map(),temp=new T.Object3D();
  function add(g,m,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0){
    const key=g.uuid+m.uuid;
    if(!batch.has(key))batch.set(key,{g,m,items:[]});
    const items=batch.get(key).items;
    temp.position.set(x,y,z);
    temp.rotation.set(rx,ry,rz,'XYZ');
    temp.scale.set(w,h,d);temp.updateMatrix();
    items.push(temp.matrix.clone());
  }
  function finish(){
    for(const {g,m,items} of batch.values()){
      const part=new T.InstancedMesh(g,m,items.length);
      items.forEach((mtx,i)=>part.setMatrixAt(i,mtx));
      part.receiveShadow=m.isMeshStandardMaterial;
      // Avoid rendering tiny trims into the shadow map. Contact shading on
      // velvet, wood panels and the carpet is baked into each surface below.
      part.castShadow=!!m.userData.large;
      set.add(part);
    }
    batch.clear();
  }
  const cube=new T.BoxGeometry(),quad=new T.PlaneGeometry();
  const pipe=new T.CylinderGeometry(1,1,1,12),sphere=new T.SphereGeometry(1,12,8);
  const sphereLow=new T.SphereGeometry(1,6,4),stud=new T.SphereGeometry(1,8,5);
  const cone=new T.CylinderGeometry(.52,1,1,14),ring=new T.TorusGeometry(1,.075,5,20);
  function soften(b){
    const geo=new T.BoxGeometry(1,1,1,3,3,3);
    const p=geo.attributes.position,n=geo.attributes.normal,uv=geo.attributes.uv,base=V(),dir=V();
    const seam=u=>u===0||u===1?u:(u<.5?b:1-b);
    for(let i=0;i<p.count;i++){
      dir.fromBufferAttribute(p,i);
      for(const k of ['x','y','z']){
        const s=Math.sign(dir[k]);base[k]=s*(.5-b);
        if(abs(dir[k])<.499)dir[k]=base[k];
      }
      dir.sub(base).normalize();base.addScaledVector(dir,b);
      p.setXYZ(i,base.x,base.y,base.z);n.setXYZ(i,dir.x,dir.y,dir.z);
      uv.setXY(i,seam(uv.getX(i)),seam(uv.getY(i)));
    }
    return geo;
  }
  const edge=soften(.047),padded=soften(.142);
  const box=(m,...args)=>add(cube,m,...args);
  const bevel=(m,...args)=>add(min(args[3],args[4],args[5])<.032?cube:edge,m,...args);
  const ball=(m,x,y,z,r,sy=r,sz=r)=>add(sphere,m,x,y,z,r,sy,sz);
  const cyl=(m,x,y,z,r,h,rx=0,rz=0)=>add(pipe,m,x,y,z,r,h,r,rx,0,rz);
  const hoop=(m,x,y,z,r,rx=H,ry=0)=>add(ring,m,x,y,z,r,r,r,rx,ry);
  const sheet=(m,x,y,z,w,h,rx=0,ry=0)=>add(quad,m,x,y,z,w,h,1,rx,ry);
  function lathe(points,n=28){
    return new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),n);
  }
  function grid(w,h,vertex){
    const g=new T.PlaneGeometry(1,1,w,h),p=g.attributes.position,uv=g.attributes.uv;
    const tint=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      const [x,y,z,b=1]=vertex(uv.getX(i),uv.getY(i));
      p.setXYZ(i,x,y,z);tint.fill(b,3*i,3*i+3);
    }
    g.setAttribute('color',new T.BufferAttribute(tint,3));
    g.computeVertexNormals();return g;
  }
  function curve(points,r,segments=22){
    return new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),segments,r,6);
  }
  function texture(w,h,draw,data=false){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    draw(c.getContext('2d'),w,h);
    const map=new T.CanvasTexture(c);
    if(!data)map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
    return map;
  }
  function star(c,x,y,r,points=8,inside=.32){
    c.beginPath();
    for(let i=0;i<points*2;i++){
      const a=PI*i/points,d=i%2?r*inside:r;
      c.lineTo(x+d*sin(a),y+d*cos(a));
    }
    c.closePath();c.fill();
  }
  function disc(c,x,y,r){c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
  function line(c,x,y,u,v){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
  function st(color,metalness=.03,roughness=.5,extra={}){
    return new T.MeshStandardMaterial({color,metalness,roughness,envMapIntensity:.34,...extra});
  }
  function basic(color,intensity=1,extra={}){
    return new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(intensity),...extra});
  }
  const soft=texture(128,128,c=>{
    const a=c.createRadialGradient(64,64,0,64,64,64);
    for(const [t,v] of [[0,1],[.43,.73],[.78,.1],[1,0]])a.addColorStop(t,'rgba(255,255,255,'+v+')');
    c.fillStyle=a;c.fillRect(0,0,128,128);
  });
  const pool=basic(0x160a04,1,{transparent:true,opacity:.86,depthWrite:false,map:soft});
  const shade=(x,y,z,w,d)=>sheet(pool,x,y,z,w,d,-H);
  const haze=texture(128,128,c=>{
    const a=c.createRadialGradient(64,64,0,64,64,64);
    for(const [t,v] of [[0,1],[.09,.64],[.21,.32],[.54,.057],[1,0]])a.addColorStop(t,'rgba(255,255,255,'+v+')');
    c.fillStyle=a;c.fillRect(0,0,128,128);
  });
  const glare=basic(0xff8e25,1,{blending:T.AdditiveBlending,transparent:true,opacity:.52,map:haze,depthWrite:false,side:T.DoubleSide});
  const brassFinish=texture(384,384,(c,w,h)=>{
    const d=c.createImageData(w,h);
    for(let y=0;y<h;y++){
      const striation=17*(random()-.5);
      for(let x=0;x<w;x++){
        const i=(y*w+x)*4;
        d.data[i]=125+striation+22*random();
        d.data[i+1]=119+71*random()+19*sin(x*.051+cos(.143*y));
        d.data[i+3]=255;
      }
    }
    c.putImageData(d,0,0);
    c.strokeStyle='#30ee0077';c.lineWidth=.66;
    for(let i=0;i<660;i++){
      const x=w*random(),y=h*random();line(c,x,y,x+32*random()**4,y+random()*10);
    }
  },true);
  const brass=st(0xf0ae52,.89,.38,{envMapIntensity:.88,roughnessMap:brassFinish,bumpMap:brassFinish,bumpScale:.006});
  const aged=st(0xad6428,.81,.53,{envMapIntensity:.56,roughnessMap:brassFinish});
  const iron=st(0x181a1b,.69,.35),golden=basic(0xffbc55,2.4),ivory=basic(0xffe7ae,3.4);
  const cherry=st(0x9c1730,.28,.23), holly=st(0x143e23,.03,.64);
  const walnutGrain=texture(768,512,(c,w,h)=>{
    // Layer fine grain over wider annual growth rings. Distort both around
    // knots and burls so the varnish follows the underlying grain.
    const img=c.createImageData(w,h);
    const irregular=Array.from({length:1024},()=>random());
    for(let i=0;i<w;i++){
      const x=i/w, ripple=11*sin(x*2*PI)+5*cos(x*6*PI)+1.5*sin(x*14*PI);
      for(let j=0;j<h;j++){
        const n=(j*w+i)*4, y=j/h, b=exp(-19*((x-.31)**2+4*(y-.57)**2));
        const v=j+ripple*.29+sin(y*8*PI+x*TAU)*2+35*b+1.1*sin(28*x+19*y);
        const line=.044*sin(v*.477)+.068*sin(v*2.6)+.218*irregular[(1024+Math.floor(v*1.41))%1024];
        const q=.71+line+.073*random()+.047*sin(v*.16)+.039*cos(7*x+v*.20)-.15*b;
        img.data[n]=min(251,164*q);img.data[n+1]=min(210,93*q*q);img.data[n+2]=min(156,48*q*q);
        img.data[n+3]=255;
      }
    }
    c.putImageData(img,0,0);
  });
  const walnut=st(0xffe1c5,.074,.329,{map:walnutGrain,bumpMap:walnutGrain,bumpScale:.003,envMapIntensity:.38});
  const oak=st(0xb58464,.117,.311,{map:walnutGrain,bumpMap:walnutGrain,bumpScale:.0025});
  const dark=st(0x74442b,.13,.32,{map:walnutGrain});
  const ceiling=st(0xffe5cf,.094,.366,{map:walnutGrain,side:T.DoubleSide,vertexColors:true,envMapIntensity:.45});
  const board=walnutGrain.clone();board.center.set(.5,.5);board.rotation=H;board.needsUpdate=true;
  const parquet=st(0xfcdebd,.09,.365,{map:board,bumpMap:board,bumpScale:.002,envMapIntensity:.28});
  const parquetDark=st(0xe1bd94,.09,.341,{map:board,envMapIntensity:.28});
  const textile=texture(256,256,(c,w,h)=>{
    const img=c.createImageData(w,h);
    for(let i=0;i<w*h;i++){
      const f=155+random()*99;
      img.data[i*4]=f;img.data[i*4+1]=f;img.data[i*4+2]=f;img.data[i*4+3]=255;
    }
    c.putImageData(img,0,0);
  },true);
  textile.repeat.set(2,2);
  const velvet=(color,vertexColors=false)=>new T.MeshPhysicalMaterial({color,vertexColors,
    roughness:.935,sheen:.74,sheenColor:new T.Color(color).lerp(new T.Color(0xffdabc),.19),
    sheenRoughness:.65,map:textile,bumpMap:textile,bumpScale:.0038,envMapIntensity:.165,side:T.DoubleSide});
  const ruby=velvet(0x831220),forest=velvet(0x104037);
  const redBack=velvet(0x92152a,true),greenBack=velvet(0x0b463c,true);
  const drape=velvet(0x871623,true);
  for(const mat of [walnut,oak,ruby,forest,redBack,greenBack])mat.userData.large=true;
  const grove=st(0x08312c,.35,.31),porcelain=st(0xfff1dc,.04,.17,{envMapIntensity:.74});
  const silver=st(0xbac6cc,.93,.245,{envMapIntensity:.76});

  // Jacquard runner with gold wire borders, snow rosettes and compass stars.
  function runner(red){
    const map=texture(640,768,(c,w,h)=>{
      c.fillStyle=red?'#871729':'#103c39';c.fillRect(0,0,w,h);
      c.fillStyle=red?'#9c2033':'#174a43';
      for(let i=0;i<w;i+=32)for(let j=0;j<h;j+=32)star(c,i,j,14,4,.35);
      c.lineWidth=2;c.strokeStyle='#dfa95977';
      for(let i=-1;i<4;i++)for(let j=0;j<6;j++){
        c.save();c.translate(95+i*151,64+j*128);c.rotate(PI/4);
        c.strokeRect(-31,-31,62,62);c.rotate(-PI/4);
        c.fillStyle='#e5af6078';star(c,0,0,23,8,.35);c.restore();
      }
      for(const x of [0,w]){
        c.save();c.translate(x,0);if(x)c.scale(-1,1);
        c.fillStyle='#411820';c.fillRect(0,0,78,h);
        for(const i of [4,12,19,61,71,82]){
          c.fillStyle=i%2?'#af7245':'#daa456';c.fillRect(i,0,i===19?4:2,h);
        }
        c.fillStyle='#ffc975';c.strokeStyle='#d68b43';c.lineWidth=3;
        for(let i=0;i<h;i+=64){
          star(c,42,i+28,15,8,.35);
          c.beginPath();c.moveTo(42,i);
          c.bezierCurveTo(3,i+29,80,i+42,42,i+64);c.stroke();
        }
        c.restore();
      }
      const g=c.createLinearGradient(0,0,w,0);
      g.addColorStop(0,'#16010270');g.addColorStop(.27,'#24040300');
      g.addColorStop(.74,'#20020100');g.addColorStop(1,'#17020670');
      c.fillStyle=g;c.fillRect(0,0,w,h);
      for(let i=0;i<27000;i++){
        c.fillStyle=i%2?'#1305002e':'#ffcd951a';
        c.fillRect(w*random(),h*random(),2,random()*5);
      }
    });
    return st(0xfedaca,0,.91,{map,bumpMap:textile,bumpScale:.003,envMapIntensity:.18});
  }
  const carpet=runner(true),diningCarpet=runner(false);

  function signBoard(words,hue='dark'){
    const map=texture(768,208,(c,w,h)=>{
      c.fillStyle=hue==='red'?'#632218':'#152d2c';
      c.fillRect(0,0,w,h);
      const ink=c.createLinearGradient(0,0,w,h);
      ['#bc7c39','#ffce7b','#fff2ac','#be8446','#ffd675'].forEach((s,i)=>ink.addColorStop(i/4,s));
      c.strokeStyle=c.fillStyle=ink;
      c.lineWidth=7;c.strokeRect(10,10,w-20,h-20);
      c.lineWidth=2;c.strokeRect(22,22,w-44,h-44);
      c.font='bold 78px Georgia, serif';c.textBaseline='middle';c.textAlign='center';
      c.fillText(words,w/2,h*.523,551);
      star(c,68,h/2,28);star(c,w-68,h/2,28);
    });
    return st(0xffffff,.23,.41,{map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.38});
  }
  const diningSign=signBoard('DINING CAR'),coachSign=signBoard('PULLMAN'),exitSign=signBoard('NORTH POOL','red');
  const brand=signBoard('NORTH POOL EXPRESS');
  const wallShadow=texture(128,128,(g,w,h)=>{
    const b=g.createLinearGradient(0,0,0,h);b.addColorStop(0,'#080405e4');
    b.addColorStop(.3,'#12070650');b.addColorStop(.68,'#14060537');b.addColorStop(1,'#0d030397');
    g.fillStyle=b;g.fillRect(0,0,w,h);
  });
  const dim=basic(0xffffff,1,{map:wallShadow,transparent:true,depthWrite:false});
  const warmPool=basic(0xff9a3d,1,{map:soft,transparent:true,depthWrite:false,opacity:.15,blending:T.AdditiveBlending});
  const relief=st(0x531914,.09,.55,{map:textile});
  const rearGlass=st(0x0d283d,.22,.14,{envMapIntensity:1.17});
  const shadeMap=texture(128,192,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#b56e1a');g.addColorStop(.2,'#ffce6f');g.addColorStop(.53,'#fffade');
    g.addColorStop(.84,'#ffcc73');g.addColorStop(1,'#b55715');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<w;i+=8){c.fillStyle='#8e350f30';c.fillRect(i,0,2,h)}
  });
  const milk=basic(0xffffff,2.39,{map:shadeMap});
  const lampChimney=lathe([[.048,-.18],[.071,-.149],[.085,-.13],[.103,-.036],[.095,.056],
    [.071,.106],[.064,.138],[.078,.163],[.081,.177],[0,.184]]);
  const ceilingGlobe=lathe([[0,-.148],[.086,-.145],[.164,-.127],[.215,-.103],[.26,-.055],[.274,.01],[0,.016]]);
  const finial=lathe([[0,-.091],[.019,-.076],[.056,-.024],[.052,.013],[.025,.031],[.021,.061],[.056,.069],[0,.078]],16);
  const lampBend=curve([[0,0,-.028],[0,-.091,-.091],[0,-.146,-.174],[0,-.128,-.249],[0,-.053,-.266]],.019);
  function sconce(side,z,y=1.73){
    const x=side*1.88;
    bevel(oak,side*2.124,y,z,.083,.755,.23);
    cyl(aged,side*2.052,y-.109,z,.119,.12,0,H);
    cyl(brass,side*1.972,y-.109,z,.087,.055,0,H);
    add(lampBend,brass,side*2.129,y-.097,z,1,1,1,0,side*H);
    add(finial,brass,x,y-.22,z);
    cyl(aged,x,y-.168,z,.123,.044);
    cyl(brass,x,y-.144,z,.108,.017);
    add(lampChimney,milk,x,y,z);
    cyl(brass,x,y+.177,z,.095,.028);
    cyl(aged,x,y+.199,z,.079,.029);
    add(finial,brass,x,y+.245,z,1,.71,1);
    sheet(glare,x-.145*side,y,z,1.19,1.19,0,H);
    sheet(glare,x,y,z+.127,1.04,1.04);
    sheet(glare,x,y,z-.127,1.04,1.04);
    sheet(warmPool,side*2.048,y,z,.88,1.71,0,-side*H);
  }
  const vaultY=x=>3.314-.159*x*x;
  const arch=grid(46,2,(u,v)=>{
    const x=(u-.5)*4.50;
    return [x,vaultY(x),v-.5,.56+.4*sin(PI*u)-.143*pow(abs(v-.5)*2,6)];
  });
  const rib=curve(Array.from({length:23},(_,i)=>{
    const x=(i/22-.5)*4.39;return [x,vaultY(x)-.036,0];
  }),.055,38);
  const goldRib=curve(Array.from({length:23},(_,i)=>{
    const x=(i/22-.5)*4.36;return [x,vaultY(x)-.083,0];
  }),.012,38);
  const ceilingRim=lathe([[0,0],[.391,0],[.388,-.021],[.335,-.048],[.334,-.076],[.317,-.091],[0,-.094]]);
  function ceilingLamp(z){
    add(ceilingRim,oak,0,3.301,z);
    hoop(brass,0,3.267,z,.358);
    cyl(brass,0,3.192,z,.32,.057);
    cyl(aged,0,3.13,z,.174,.163);
    cyl(brass,0,3.069,z,.258,.042);
    cyl(aged,0,3.038,z,.291,.046);
    hoop(brass,0,3.012,z,.269);
    add(ceilingGlobe,milk,0,3.012,z);
    hoop(aged,0,2.93,z,.236);
    cyl(brass,0,2.873,z,.122,.035);
    add(finial,brass,0,2.818,z,1,1,1);
    for(let i=0;i<12;i++){
      const a=i*TAU/12;
      add(stud,brass,.298*cos(a),3.151,z+.298*sin(a),.026,.017,.026);
    }
    sheet(glare,0,2.834,z,2.19,2.19,-H);
    sheet(glare,0,2.979,z+.269,1.8,1.8);
    sheet(glare,0,2.979,z-.269,1.8,1.8);
    const bulb=new T.PointLight(0xffb25e,10.75,5.36,2);
    bulb.position.set(0,2.671,z);
    set.add(bulb);
  }
  function ceilingRib(z){
    add(rib,oak,0,0,z);
    add(goldRib,brass,0,0,z);
    for(const s of [-1,1])for(const x of [.81,1.34,1.71]){
      const y=vaultY(x);
      bevel(aged,s*x,y-.057,z,.141,.116,.179,0,0,-s*Math.atan(.318*x));
      add(stud,brass,s*x,y-.117,z,.047,.035,.047);
    }
  }
  // Upholstered red curtains, modeled from vertical pleats, constricted at
  // the tie-back. The edge cords, hem and tassels are real geometry.
  const fold=(u,v,s,d)=>{
    const gather=1-.60*exp(-((v-.353)**2)*15);
    const wave=cos(12*PI*u+.41*sin(6*v+4*u));
    const depth=.046*sin(PI*v)+gather*(.055+.048*wave);
    return [s*(1.999-depth),.785+1.49*v+.016*wave*(1-v)**6,
      d*(1.31-(u*.304+.064)*gather),.64+.19*wave+.13*v];
  };
  const curtains=[];
  for(const s of [-1,1])for(const d of [-1,1]){
    curtains.push({s,d,
      cloth:grid(28,19,(u,v)=>fold(u,v,s,d)),
      cord:curve(Array.from({length:20},(_,i)=>fold(.985,i/19,s,d).slice(0,3)),.008),
      tie:curve(Array.from({length:10},(_,i)=>{
        const [x,y,z]=fold(i/9,.353,s,d);
        return [s*1.906,y-.031*sin(i*.349),z];
      }),.019,10)});
  }
  const frostTexture=texture(512,384,(c,w,h)=>{
    const halo=c.createRadialGradient(w*.51,h*.5,w*.147,w*.5,h*.47,w*.609);
    halo.addColorStop(0,'#9dbcf908');halo.addColorStop(.65,'#a9d4f628');halo.addColorStop(1,'#f1ffffa6');
    c.fillStyle=halo;c.fillRect(0,0,w,h);
    for(let i=0;i<5300;i++){
      const x=random(),y=random(),a=i%2?h*(1-y**6):h*y**9;
      c.fillStyle=i%3?'#b6d9f26c':'#e6faff50';
      c.fillRect(x*w,a,random()*1.92,.66+9*random()**9);
    }
    for(let i=0;i<161;i++){
      const x=random()*w,y=h*(1-random()**2*.164),d=2+random()**3*18;
      c.strokeStyle='#ffffff58';c.lineWidth=.76;
      for(let j=0;j<6;j++){
        const a=j*PI/3+i;line(c,x,y,x+d*cos(a),y+d*sin(a));
      }
    }
  });
  const glazing=new T.MeshStandardMaterial({color:0xb4d7f8,map:frostTexture,envMapIntensity:1.65,roughness:.126,
    transparent:true,depthWrite:false,opacity:.68,side:T.DoubleSide,emissiveMap:frostTexture,emissive:0x7d9ecb});
  function windows(z) {
    for(const s of [-1,1]){
      sheet(glazing,s*2.18,1.53,z,2.544,1.46,0,-s*H);
      for(const d of [-1,1]){
        const a=z+1.304*d;
        box(oak,s*2.213,1.55,a,.218,1.528,.176);
        bevel(walnut,s*2.104,1.545,a,.119,1.57,.129);
        bevel(brass,s*2.064,1.547,z+1.258*d,.054,1.477,.038);
        bevel(aged,s*2.045,1.565,a,.031,1.54,.018);
      }
      for(const y of [.821,2.239]){
        bevel(oak,s*2.139,y,z,.22,.123,2.73);
        bevel(brass,s*2.043,y,z,.053,.067,2.594);
      }
      bevel(walnut,s*2.025,.795,z,.296,.093,2.759);
      bevel(brass,s*1.884,.795,z,.021,.022,2.692);
      bevel(walnut,s*2.118,1.94,z,.108,.063,2.607);
      bevel(brass,s*2.064,1.94,z,.013,.032,2.574);
      // Cast brass sash latch.
      bevel(brass,s*2.021,1.955,z,.071,.094,.133);
      cyl(aged,s*1.97,1.951,z,.027,.105,0,H);
      cyl(brass,s*1.924,1.956,z+.048,.019,.136,H);
      cyl(brass,s*1.949,2.241,z,.025,2.79,H);
      for(let i=-1;i<=1;i+=2)for(let k=0;k<5;k++)hoop(aged,s*1.948,2.233,z+i*(.993+.067*k),.045,0);
    }
    for(const {s,d,cloth,cord,tie} of curtains){
      add(cloth,drape,0,0,z);add(cord,brass,0,0,z);add(tie,brass,0,0,z);
      const zz=z+d*1.17;
      cyl(brass,s*1.91,1.246,zz,.009,.116);
      add(finial,brass,s*1.91,1.18,zz,.68,.57,.68);
      add(cone,aged,s*1.91,1.098,zz,.047,.114,.047);
    }
  }
  // Slatted racks, brass guard rail, cases and tied gifts.
  const boxPaper=texture(192,192,(c,w,h)=>{
    c.fillStyle='#fcf4eb';c.fillRect(0,0,w,h);
    c.fillStyle='#917148';
    for(let i=0;i<4;i++)for(let j=0;j<4;j++)star(c,12+48*i,12+48*j,10,6,.28);
    c.fillStyle='#e5c598';
    for(let i=0;i<4;i++)for(let j=0;j<4;j++)star(c,36+48*i,36+48*j,9,4,.24);
  });
  const papers=[0x084b3d,0xa8131c,0xe4bb80,0x0b354f].map(col=>st(col,.084,.49,{map:boxPaper}));
  const leathers=[0x562416,0x18372d,0x422014,0x411016].map(col=>st(col,.099,.56,{bumpMap:textile,bumpScale:.003}));
  const handle=curve([[0,0,-.089],[0,.052,-.064],[0,.056,.064],[0,0,.089]],.013);
  function parcel(x,y,z,w,h,d,i){
    const ribbon=i===2?cherry:brass;
    bevel(papers[i],x,y+h/2,z,w,h,d);
    bevel(papers[i],x,y+h*.91,z,w+.023,h*.18,d+.024);
    box(ribbon,x,y+h*.5,z,w+.028,h+.007,.048);
    box(ribbon,x,y+h*.5,z,.049,h+.009,d+.032);
    for(const s of [-1,1]){
      add(ring,ribbon,x,y+h+.031,z+s*.042,.024,.027,.059,0,H,s*.39);
    }
    ball(ribbon,x,y+h+.026,z,.031,.036,.03);
  }
  function luggage(x,y,z,s,w,h,d,style){
    add(padded,leathers[style],x,y+h*.5,z,w,h,d);
    box(dark,x,y+h*.57,z,w+.008,.021,d+.007);
    add(handle,dark,x-s*(w*.5-.006),y+h*.5,z,1,1,1,0,0,s*H);
    for(const m of [-1,1]){
      bevel(aged,x-s*w*.5,y+h*.56,z+m*d*.165,.023,.049,.054);
      bevel(leathers[(style+1)%4],x,y+h*.5,z+m*.31*d,w+.014,h+.01,.048);
      bevel(brass,x-s*(w*.5+.011),y+h*.6,z+m*.31*d,.026,.061,.053);
      for(const k of [-1,1])bevel(aged,x-s*(w*.5-.01),y+h*(.5+.37*k),z+m*(d*.5-.023),.067,.057,.068);
    }
  }
  const shelfBrace=curve([[0,.036,0],[0,-.018,-.138],[0,-.015,-.303],[0,.002,-.497],[0,.092,-.569],[0,.149,-.57]],.024);
  const swag=curve(Array.from({length:25},(_,i)=>[0,.151*cos(i*TAU/24),3.25*(i/24-.5)]),.036,32);
  function rack(z){
    for(const s of [-1,1]){
      add(swag,holly,s*1.467,2.344,z);
      for(let j=0;j<56;j++){
        const zz=z+3.25*(j/56-.5),y=2.344+.151*cos(j*TAU/56);
        const a=j*2.22;
        add(firTip,grove,1.439*s,y+.016*cos(a),zz,.034,.143,.029,a,0,.42*s);
        add(firTip,holly,1.455*s,y+.012*sin(a),zz,.033,.171,.046,a+.6,.93,.27*s);
        if(j%7===0){
          const x=s*1.393;
          add(stud,j%2?jewel:golden,x,y,zz,.016,.021,.016);
          sheet(glare,x-.011*s,y,zz,.37,.37,0,H);
          sheet(glare,x,y,zz-.016,.32,.32);
        }
        if(j%7===3){
          add(stud,j%3?cherry:brass,s*1.423,y-.048,zz,.042,.049,.042);
          cyl(aged,s*1.423,y+.003,zz,.016,.024);
        }
      }
      for(let i=0;i<8;i++)cyl(i%3?aged:brass,s*(1.515+i*.074),2.331,z,.018,3.228,H);
      for(const y of [2.342,2.486])cyl(brass,s*1.494,y,z,.024,3.25,H);
      for(let i=-1;i<=1;i++){
        const k=z+i*1.44;
        add(shelfBrace,brass,s*2.058,2.331,k,1,1,1,0,s*H);
        ball(brass,s*1.49,2.488,k,.041);
      }
      for(let k=0;k<3;k++){
        const a=z+.929*(k-1),n=Math.floor(random()*4);
        if(random()>.53)luggage(s*1.795,2.356,a,s,.425,.227,.67+random()*.173,n);
        else {
          parcel(s*1.771,2.356,a+.169,.344,.158+random()*.104,.322,n);
          if(random()>.41)parcel(s*1.754,2.356,a-.211,.258,.196,.255,(n+1)%4);
        }
      }
    }
  }

  // A diamond-quilted panel, pulled in at the buttons. Compress the velvet
  // around each anchor and darken the seams without baking flat highlights.
  const cushionPanel=grid(48,24,(u,v)=>{
    const a=4*u+1.5*v,b=4*u-1.5*v;
    const cross=pow(abs(sin(PI*a)*sin(PI*b)),.44);
    const tuck=exp(-8*(sin(PI*a)**2+sin(PI*b)**2));
    const hem=(1-exp(-max(0,min(u,1-u))*54))*(1-exp(-max(0,min(v,1-v))*31));
    const bulge=.023+.075*hem+.032*cross*hem-.042*tuck*hem;
    return [(u-.5)*1.20,(v-.5)*.738,bulge-.061*v,.32+.43*hem+.235*cross-.27*tuck];
  });
  const armBracket=curve([[0,.086,0],[0,.048,.103],[0,.011,.183],[0,-.071,.201],[0,-.113,.181]],.039);
  const grip=curve([[-.149,0,0],[-.143,.074,0],[-.087,.094,0],[.088,.094,0],[.146,.074,0],[.15,0,0]],.016,18);
  function seat(s,z,d,dining){
    const x=s*1.469,a=z+d*1.1,rear=a+d*.314,rot=d===1?PI:0;
    const fabric=dining?forest:ruby,quilting=dining?greenBack:redBack;
    block(x,a+.043*d,1.358,.883);
    shade(x,.019,a,2.278,1.688);
    shade(x,.018,a,1.852,1.714);
    bevel(dark,x,.226,a,1.268,.396,.726);
    bevel(oak,x,.116,a,1.311,.104,.741);
    bevel(brass,x,.175,a,1.32,.021,.743);
    bevel(walnut,x,.352,a,1.344,.116,.738);
    bevel(brass,x,.397,a,1.343,.014,.746);
    // Two plump cushions above the floor vent.
    for(const j of [-1,1]){
      const xx=x+j*.301;
      add(padded,fabric,xx,.461,a-.032*d,.597,.159,.667);
      bevel(fabric,xx,.479,a-.051*d,.602,.015,.646);
    }
    bevel(walnut,x,.863,rear,1.307,.82,.186,-.063*d);
    bevel(oak,x,.894,rear+d*.093,1.174,.644,.03,-.063*d);
    for(const m of [-1,1]){
      bevel(aged,x+m*.578,.891,rear+d*.115,.019,.634,.019,-.062*d);
      bevel(aged,x,.89+m*.312,rear+d*(.118-.019*m),1.156,.016,.019);
    }
    for(let i=-8;i<=8;i++){
      bevel(dark,x+i*.063,.281,a-d*.366,.031,.087,.019);
    }
    add(cushionPanel,quilting,x,.887,rear-.092*d,1,1,1,0,rot);
    for(let j=1;j<3;j++)for(let i=0;i<4;i++){
      const u=(i+(j%2===1?.5:0))/4,v=j/3;
      if(u===0)continue;
      add(stud,fabric,x+(u-.5)*1.2,.887+.738*(v-.5),rear-d*(.158-v*.061),.022,.022,.015);
    }
    bevel(walnut,x,1.286,rear-.031*d,1.31,.084,.177);
    bevel(brass,x,1.309,rear-.04*d,1.335,.017,.178);
    bevel(oak,x,1.336,rear-.032*d,1.302,.036,.146);
    for(const m of [-1,1]){
      const xx=x+m*.624;
      bevel(walnut,xx,.859,rear-.044*d,.083,.911,.239,-.052*d);
      bevel(brass,xx,.888,rear-.17*d,.017,.76,.016,-.061*d);
      bevel(walnut,xx,.425,a-.078*d,.087,.513,.188);
      add(armBracket,oak,xx,.603,a-.123*d,1,1,1,0,rot);
      bevel(oak,xx,.689,a-.024*d,.118,.085,.673);
      bevel(brass,xx,.725,a-.024*d,.123,.019,.669);
      add(padded,fabric,xx,.763,a,.123,.083,.558);
      ball(aged,xx,.67,a-d*.288,.064,.068,.087);
    }
    // Scrollwork, brass grab and inlaid louvers on the aisle end.
    const side=s*.798;
    bevel(aged,side,.242,a,.042,.244,.506);
    bevel(oak,side-s*.014,.242,a,.037,.206,.469);
    for(let i=0;i<6;i++)box(dark,side-s*.031,.242,a-.166+i*.067,.021,.149,.035);
    add(grip,brass,x-s*.414,1.349,rear-.034*d);
    for(const dx of [-.15,.15])cyl(aged,x-s*.414+dx,1.359,rear-.034*d,.031,.026);
  }
  // Bone china with gold rims, steam-bent table edges, brass stem lamps,
  // silverware and tea lights. Keep the aisle half clear for collectibles.
  const plate=lathe([[0,.002],[.083,.002],[.132,.019],[.139,.028],[.127,.032],[.09,.014],[0,.011]]);
  const cup=lathe([[0,0],[.044,0],[.04,.016],[.055,.035],[.067,.071],[.069,.101],[.063,.10],
    [.057,.068],[.048,.043],[0,.033]]);
  const shadeProfile=lathe([[.089,-.107],[.168,-.087],[.175,-.074],[.146,-.046],[.128,.017],[.117,.094],[.093,.119],[0,.122]]);
  const coffee=st(0x2f0e07,0,.216);
  const clothTex=texture(256,512,(g,w,h)=>{
    g.fillStyle='#751122';g.fillRect(0,0,w,h);
    g.fillStyle='#ad3442';
    for(let i=0;i<8;i++)for(let j=0;j<8;j++)star(g,16+32*i,32+64*j,15,8,.42);
    g.fillStyle='#ebb671';
    for(const x of [12,19,w-12,w-19])g.fillRect(x,0,3,h);
    for(let j=0;j<4;j++)star(g,128,64+j*128,38,8,.36);
  });
  const cloth=st(0xffecd4,0,.83,{map:clothTex,bumpMap:textile,bumpScale:.008});
  function china(x,z,side){
    shade(x,.814,z,.397,.366);
    add(plate,porcelain,x,.814,z);
    hoop(brass,x,.843,z,.132);
    add(cup,porcelain,x,.826,z);
    hoop(brass,x,.926,z,.068);
    hoop(aged,x,.893,z,.066);
    cyl(coffee,x,.917,z,.06,.007);
    add(ring,porcelain,x+side*.074,.877,z,.036,.036,.041);
    add(stud,silver,x-side*.143,.822,z-.056,.023,.007,.033);
    bevel(silver,x-side*.143,.822,z+.021,.014,.008,.141);
  }
  function table(s,z){
    const x=1.564*s;
    block(x,z,1.161,.861);
    shade(x,.012,z,1.554,1.119);
    cyl(aged,x,.028,z,.196,.054);
    cyl(oak,x,.39,z,.079,.671);
    add(cone,brass,x,.077,z,.173,.059,.173);
    hoop(brass,x,.046,z,.191);
    for(const y of [.102,.204,.661])cyl(brass,x,y,z,.094,.037);
    bevel(oak,x,.729,z,1.091,.119,.778);
    bevel(brass,x,.759,z,1.168,.041,.851);
    bevel(walnut,x,.791,z,1.161,.042,.848);
    sheet(cloth,x,.813,z,.333,.842,-H);
    const lamp=1.913*s;
    shade(lamp,.814,z,.495,.451);
    cyl(aged,lamp,.845,z,.149,.039);
    cyl(brass,lamp,.876,z,.113,.031);
    add(finial,brass,lamp,.919,z);
    cyl(brass,lamp,1.055,z,.024,.238);
    cyl(aged,lamp,1.151,z,.077,.061);
    add(shadeProfile,milk,lamp,1.269,z);
    hoop(brass,lamp,1.189,z,.167);
    hoop(brass,lamp,1.352,z,.119);
    ball(brass,lamp,1.417,z,.031,.053,.031);
    sheet(glare,lamp-.192*s,1.267,z,1.155,1.155,0,H);
    sheet(warmPool,lamp-.082*s,.815,z,.95,.926,-H);
    for(const j of [-1,1])china(s*1.662,z+j*.227,s);
  }

  function floorAndWalls(z0,z1,firstCenter,dining) {
    const d=z0-z1,mid=(z0+z1)/2;
    box(dark,0,-.082,mid,4.46,.14,d);
    // Stagger the plank joints beneath the runner.
    for(let i=-7;i<=7;i++)for(let j=0;j<5;j++){
      const x=i*.299;
      box((i+j)%3?parquet:parquetDark,x,-.011,z0-(j+.5)*d/5,.296,.022,d/5-.008);
    }
    for(let j=0;j<9;j++){
      sheet(dining?diningCarpet:carpet,0,.008,z0-d*(j+.5)/9,1.278,d/9+.003,-H);
    }
    for(const s of [-1,1]){
      box(walnut,s*2.19,.392,mid,.195,.817,d);
      sheet(dim,s*2.091,.432,mid,d,.659,0,-s*H);
      box(walnut,s*2.183,2.439,mid,.185,.378,d);
      for(const y of [.08,.189,.716,2.284,2.44]){
        box(oak,s*2.071,y,mid,.091,.083,d);
        box(aged,s*2.023,y+.008,mid,.013,.024,d);
      }
      for(const u of [.804,1.344,1.707]){
        box(oak,s*u,vaultY(u)-.026,mid,.084,.057,d,0,0,-s*Math.atan(.317*u));
        cyl(brass,s*u,vaultY(u)-.051,mid,.012,d,H);
      }
    }
    const openings=[];
    for(let i=0;i<4;i++){
      const z=firstCenter-3.25*i;
      openings.push(z+1.296,z-1.296);
      windows(z);rack(z);
      for(const s of [-1,1]){
        for(const sign of [-1,1])seat(s,z,sign,dining);
        if(dining)table(s,z);
        sconce(s,z-1.625);
      }
      ceilingLamp(z);
    }
    // Solid wall bays between the glazed openings.
    openings.unshift(z0);openings.push(z1);
    for(let i=0;i<openings.length;i+=2){
      const center=(openings[i]+openings[i+1])*.5,span=openings[i]-openings[i+1];
      for(const s of [-1,1]){
        box(walnut,s*2.208,1.551,center,.21,1.555,span+.013);
        if(span>.42){
          bevel(oak,s*2.098,1.552,center,.039,1.527,span-.14);
          bevel(relief,s*2.071,1.552,center,.024,1.417,span-.237);
          for(const side of [-1,1])cyl(aged,s*2.044,1.55,center+side*(span-.224)*.5,.016,1.45);
        }
      }
    }
    for(const s of [-1,1])sconce(s,firstCenter+1.632);
    for(let i=0;i<9;i++){
      add(arch,ceiling,0,0,z0-d*(i+.5)/9,1,1,d/9+.025);
      ceilingRib(z0-i*d/9);
    }
    ceilingRib(z1);
  }

  // Moonlit snowfields sweep past the windows. Different physical distances
  // for the horizon, villages, pine belts and flakes supply motion parallax.
  function pine(c,x,y,h,far=false){
    const n=far?16:28;
    c.save();c.translate(x,y);c.scale(h,h);c.fillStyle='#0c1b35';c.fillRect(-.012,-.945,.024,.957);
    c.lineCap='round';
    for(let j=0;j<n;j++){
      const q=1-j/n,a=-1+.876*q;
      for(const sign of [-1,1]){
        const w=(.011+.158*q)*(.67+random()*.55),rise=.064*random()*q;
        const shadow=far?'#1a3354':(j%3?'#07172c':'#12263c');
        const frost=far?'#5b779c':(random()>.29?'#4f709a':'#7e9cbc');
        const tips=far?9:22;
        c.strokeStyle=shadow;c.lineWidth=.024*q+.006;
        line(c,0,a-.006,sign*w,a+rise);
        for(let k=0;k<tips;k++){
          const f=k/tips,t=(1-f)*.73+.27;
          const x0=sign*f*w,y0=a+f*rise-.016*sin(PI*f)*q;
          const tip=x0+sign*t*w*(.19+random()*.32);
          const low=y0+t*q*(.035+.09*random());
          c.strokeStyle=shadow;c.lineWidth=.008+.023*q*t;
          line(c,x0,y0,tip,low);
          c.strokeStyle=frost;c.lineWidth=.006+.017*q*t;
          line(c,x0,y0-.008,tip,low-.014*q);
          if(!far){
            c.strokeStyle='#bbdcfa85';c.lineWidth=.003+.007*q;
            line(c,x0,y0-.014*q,tip,low-.027*q);
            c.strokeStyle=shadow;c.lineWidth=.0035;
            line(c,tip,low,tip+sign*.008,low+.025*q*random());
          }
        }
      }
    }
    c.restore();
  }
  function nightScene(c,w,h){
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#030c26');g.addColorStop(.34,'#143e73');g.addColorStop(.61,'#618db8');g.addColorStop(1,'#a4c7ee');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let j=0;j<2600;j++){
      c.fillStyle=j%3?'#ffffffaa':'#b7e6ff52';disc(c,w*random(),.67*h*random(),random()**3*1.56+.37);
    }
    const sky=c.createRadialGradient(w*.26,h*.29,0,w*.26,h*.29,h*.23);
    sky.addColorStop(0,'#edfcff');sky.addColorStop(.34,'#cdebff7c');sky.addColorStop(1,'#9ed7ec00');
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    c.fillStyle='#fcffff';disc(c,w*.26,h*.29,h*.057);
    for(let i=0;i<4;i++){
      const back=.48+i*.078;
      c.beginPath();c.moveTo(0,h);
      for(let x=0;x<=w;x+=2){
        const a=TAU*x/w,b=a*7+i;
        c.lineTo(x,h*(back+.07*sin(b)+.042*cos(13*a)+.017*sin(39*a+i)+.009*random()));
      }
      c.lineTo(w,h);c.closePath();c.fillStyle=['#7197b7','#385a87','#264875','#7399bc'][i];c.fill();
    }
    for(let i=0;i<95;i++)pine(c,w*random(),h*(.694+.091*random()),h*(.122+.158*random()),true);
    for(let i=0;i<26;i++){
      const x=w*random(),y=h*(.71+.122*random()),k=h/768*(.59+random()*.58);
      c.fillStyle='#223662';c.fillRect(x,y,69*k,39*k);
      c.fillStyle='#172844';c.fillRect(x+12*k,y-31*k,9*k,31*k);
      c.fillStyle='#c0d4ef';c.fillRect(x+11*k,y-34*k,11*k,4*k);
      c.beginPath();c.moveTo(x-9*k,y);c.lineTo(x+12*k,y-24*k);c.lineTo(x+59*k,y-24*k);c.lineTo(x+78*k,y);c.fillStyle='#d8eaff';c.fill();
      c.fillStyle='#0d1e3f';c.fillRect(x,y,68*k,5*k);
      for(let n=0;n<3;n++){
        const u=x+9*k+21*n*k;
        c.fillStyle='#ffc07d';c.fillRect(u,y+9*k,10*k,17*k);
        c.fillStyle='#311f31';c.fillRect(u+4*k,y+9*k,2*k,17*k);
        c.fillRect(u,y+16*k,10*k,2*k);
        const p=c.createRadialGradient(u,y+14*k,0,u,y+14*k,27*k);
        p.addColorStop(0,'#ffaf3abc');p.addColorStop(1,'#ffa83600');
        c.fillStyle=p;disc(c,u,y+14*k,28*k);
      }
    }
  }
  const mountains=texture(2048,768,nightScene);
  const trees=texture(2048,512,(c,w,h)=>{
    for(let i=0;i<23;i++)pine(c,w*random(),h*.971,h*(.328+random()*.53));
    c.fillStyle='#7c9ec7';c.fillRect(0,h*.911,w,h);
  });
  const nearPines=texture(2048,768,(c,w,h)=>{
    for(let j=0;j<7;j++)pine(c,(j+.38+random()*.31)*w/7,h*.992,h*(.47+random()*.412));
  });
  function panorama(distance,altitude,height,width,map,speed){
    const surface=basic(0xffffff,1,{map,side:T.DoubleSide,fog:false,alphaTest:.35});
    for(const s of [-1,1])sheet(surface,s*distance,altitude,-14,224,height,0,H);
    map.repeat.x=224/width;
    animate.push(t=>{map.offset.x=t*speed/width});
  }
  panorama(18,3.99,17.2,50,mountains,1.45);
  panorama(9.23,2.44,8.87,41,trees,8.25);
  panorama(5.4,2.66,7.44,24,nearPines,8.25);
  const snowGround=basic(0x7192bb,1,{fog:false});
  sheet(snowGround,0,-1.099,-13,60,224,-H);
  const snowG=new T.BufferGeometry(),snowPos=new Float32Array(2850*3);
  for(let i=0;i<snowPos.length;i+=3){
    snowPos[i]=(i%2?1:-1)*(2.51+random()*7.5);
    snowPos[i+1]=random()*7.3;
    snowPos[i+2]=random()*64;
  }
  snowG.setAttribute('position',new T.BufferAttribute(snowPos,3));
  const flakes=new T.Points(snowG,new T.ShaderMaterial({
    uniforms:{time:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time;
      varying float intensity;
      void main(){
        vec3 p=position;
        p.y=mod(p.y-.84*time,7.3)-1.3;
        p.z=mod(p.z+8.25*time,64.)-46.;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        intensity=.89*smoothstep(19.,0.,-eye.z);
        gl_PointSize=clamp(12./max(.4,-eye.z),1.,7.);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying float intensity;
      void main(){
        vec2 p=gl_PointCoord-.5;
        gl_FragColor=vec4(.81,.91,1.,intensity*(1.-smoothstep(.0,.52,length(p))));
      }`
  }));
  flakes.frustumCulled=false;set.add(flakes);
  animate.push(t=>{flakes.material.uniforms.time.value=t});

  // The carriage ends and their brass-trimmed connecting passage.
  const painting=texture(768,384,nightScene);
  const print=st(0xfbd5aa,.04,.68,{map:painting,emissiveMap:painting,emissive:0xffffff,emissiveIntensity:.33});
  const poster=texture(768,384,(c,w,h)=>{
    c.fillStyle='#0a2631';c.fillRect(0,0,w,h);
    c.strokeStyle=c.fillStyle='#ecbb6a';c.lineWidth=4;c.strokeRect(15,15,w-30,h-30);
    c.lineWidth=1.3;c.strokeRect(24,24,w-48,h-48);
    c.textAlign='center';c.font='bold 42px Georgia, serif';c.fillText('NORTH POOL EXPRESS',384,76);
    c.font='26px Georgia, serif';c.fillText('★    THE MIDNIGHT SERVICE    ★',384,338);
    for(const x of [80,688])star(c,x,62,20,8);
    line(c,100,286,668,286);line(c,100,290,668,290);
    c.save();c.translate(367,221);c.scale(1.28,1.28);
    c.fillRect(-145,-26,174,52);c.fillRect(-156,-31,14,61);
    c.fillRect(22,-58,72,81);c.fillRect(16,-63,86,7);
    c.fillRect(101,-18,85,46);c.fillRect(-178,14,375,15);
    for(const x of [-54,-16]){disc(c,x,-33,9);c.fillRect(x-9,-33,18,8)}
    c.fillRect(-131,-48,21,31);c.fillRect(-136,-57,31,15);
    c.fillRect(-161,-18,13,15);
    c.fillStyle='#0a2631';c.fillRect(33,-47,22,33);c.fillRect(63,-47,22,33);
    c.fillRect(-143,-21,156,35);c.fillRect(107,-11,73,32);
    c.lineWidth=2;
    for(const x of [-125,-90,-55,-20])line(c,x,-23,x,17);
    for(const [x,r] of [[-142,12],[-114,12],[-74,22],[-25,22],[24,22],[68,13],[120,13],[171,13]]){
      const y=49-r;
      disc(c,x,y,r);c.beginPath();c.arc(x,y,r,0,TAU);c.stroke();
      for(let i=0;i<8;i++)line(c,x,y,x+r*cos(.785*i),y+r*sin(.785*i));
    }
    c.lineWidth=5;line(c,-83,28,36,34);
    for(let i=0;i<7;i++){
      c.fillStyle=i%2?'#dbc9976b':'#ecbb6a65';disc(c,-121+i*12,-67-6*Math.sqrt(i),7+1.6*i);
    }
    c.restore();
  });
  const lithograph=st(0xffecd1,.04,.62,{map:poster,emissiveMap:poster,emissive:0xffffff,emissiveIntensity:.38});
  const watch=texture(384,384,(c,w,h)=>{
    c.fillStyle='#f5dfb8';c.fillRect(0,0,w,h);c.translate(w/2,h/2);
    c.fillStyle=c.strokeStyle='#23120d';c.textAlign='center';c.textBaseline='middle';
    c.font='bold 36px Georgia';
    const roman=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
    for(let i=0;i<60;i++){
      const a=i*TAU/60;c.lineWidth=i%5===0?6:2;
      line(c,174*sin(a),-174*cos(a),188*sin(a),-188*cos(a));
      if(i%5===0)c.fillText(roman[i/5],137*sin(a),-137*cos(a));
    }
    c.lineWidth=12;line(c,0,0,-20,-96);
    c.lineWidth=7;line(c,0,0,-112,64);disc(c,0,0,12);
  });
  const dial=basic(0xffeacf,1.25,{map:watch});
  const clockFace=new T.CircleGeometry(1,52);
  const starEtching=texture(256,256,c=>{
    c.fillStyle=c.strokeStyle='#fcdea4';c.lineWidth=3.6;
    for(const r of [111,119]){
      c.beginPath();c.arc(128,128,r,0,TAU);c.stroke();
    }
    star(c,128,128,98,8,.27);
    for(let i=0;i<8;i++){
      const a=(i+.5)*PI/4;
      star(c,128+77*cos(a),128+77*sin(a),11,4,.29);
    }
  });
  const etching=st(0xffdf99,.31,.28,{map:starEtching,alphaTest:.42,emissive:0xac7941,emissiveIntensity:.48});
  const firTip=new T.ConeGeometry(1,1,4,1,true),jewel=basic(0xffffce,4.5);
  function garland(z,d,base=2.77){
    for(let i=0;i<127;i++){
      const q=i/126,x=-2.1+4.2*q,y=base+.186*cos(q*PI*4);
      if(abs(x)<.209)continue;
      const u=z+d*(.26+.023*sin(i*6.8));
      add(sphereLow,holly,x,y,u,.082,.076,.075);
      for(let k=0;k<3;k++){
        const a=sin(i*17+k)*1.64;
        add(firTip,k===1?grove:holly,x+.05*cos(a),y+.043*sin(a),u+.02*d,.024,.23,.033,sin(i*12),a,a);
      }
      if(i%4===0)add(stud,i%3?cherry:brass,x,y-.038,u+.074*d,.041,.041,.041);
      if(i%5===0){
        add(stud,i%3?golden:jewel,x,y+.017,u+.101*d,.022,.022,.022);
        sheet(glare,x,y+.017,u+.128*d,.293,.293);
      }
    }
  }
  function endWall(z,d,sign,open,hasClock){
    const rot=d===1?0:PI,depth=u=>z+u*d;
    for(const s of [-1,1]){
      const x=s*1.447;
      box(oak,x,1.69,z,1.484,3.412,.165);
      for(const y of [.08,.735,2.25]){
        bevel(walnut,x,y,depth(.105),1.466,.094,.087);
        bevel(brass,x,y+.031,depth(.152),1.45,.016,.023);
      }
      for(const dx of [-.53,.53]){
        bevel(walnut,x+dx,1.18,depth(.111),.144,2.29,.119);
        cyl(aged,x+dx,1.521,depth(.176),.017,1.466);
      }
      bevel(dark,x,1.536,depth(.124),.909,.64,.129);
      bevel(brass,x,1.536,depth(.193),.878,.592,.026);
      sheet(s*d>0?print:lithograph,x,1.536,depth(.213),.818,.527,0,rot);
      bevel(walnut,.747*s,1.183,depth(.118),.146,2.394,.196);
      cyl(brass,.677*s,1.181,depth(.217),.022,2.348);
      bevel(oak,.752*s,.174,depth(.136),.222,.307,.263);
      bevel(aged,.752*s,.324,depth(.144),.242,.044,.274);
      bevel(aged,.752*s,2.24,depth(.119),.228,.079,.265);
    }
    box(oak,0,2.917,z,1.438,1.25,.182);
    bevel(walnut,0,2.331,depth(.121),1.648,.107,.207);
    bevel(brass,0,2.318,depth(.232),1.601,.027,.041);
    bevel(aged,0,2.519,depth(.141),1.39,.349,.167);
    sheet(sign,0,2.52,depth(.23),1.363,.325,0,rot);
    if(hasClock){
      cyl(aged,0,2.981,depth(.217),.273,.286,H);
      add(clockFace,dial,0,2.981,depth(.37),.226,.226,.226,0,rot);
      hoop(brass,0,2.981,depth(.381),.235,0);
    }
    garland(z,d,2.793);
    if(!open){
      box(walnut,0,1.173,z,1.437,2.356,.144);
      bevel(brass,0,.026,depth(.085),1.428,.042,.244);
      box(oak,0,-.045,z,4.446,.09,.36);
      for(const y of [.45,1.552]){
        const h=y<1?.628:1.094;
        bevel(dark,0,y,depth(.091),1.019,h+.107,.054);
        bevel(brass,0,y,depth(.129),.955,h+.04,.036);
        bevel(y<1?oak:rearGlass,0,y,depth(.15),.922,h,.024);
      }
      sheet(brand,0,.429,depth(.173),.834,.215,0,rot);
      sheet(etching,0,1.51,depth(.17),.399,.399,0,rot);
      for(const x of [-.258,.258])cyl(aged,x,1.55,depth(.183),.014,1.07);
      bevel(aged,.539,1.053,depth(.114),.084,.411,.065);
      cyl(brass,.539,1.077,depth(.189),.033,.11,H);
      cyl(brass,.464,1.077,depth(.252),.023,.168,0,H);
      ball(brass,.379,1.077,depth(.252),.041);
    }
  }
  floorAndWalls(2,-13.5,-.15,false);
  floorAndWalls(-14.65,-29.6,-16.75,true);
  endWall(2.09,-1,brand,false,false);
  endWall(-13.5,1,diningSign,true,true);
  endWall(-14.65,-1,coachSign,true,true);
  endWall(-29.74,1,exitSign,false,true);
  // Two old cases beneath the Pullman print, stacked with the late parcels.
  block(-1.58,-12.62,.871,.868);
  shade(-1.58,.011,-12.62,1.52,1.46);
  luggage(-1.58,0,-12.62,-1,.778,.31,.831,2);
  luggage(-1.64,.32,-12.65,-1,.621,.25,.701,1);
  parcel(-1.71,.582,-12.74,.387,.311,.327,2);
  parcel(-1.42,.582,-12.46,.219,.211,.189,1);
  // The dining-car service trolley has a fluted copper urn and dispensing tap.
  function serviceTrolley(x,z){
    block(x,z,1.133,.743);
    shade(x,.011,z,1.635,1.274);
    bevel(walnut,x,.217,z,1.096,.071,.553);
    bevel(brass,x,.246,z,1.102,.023,.567);
    bevel(walnut,x,.792,z,1.112,.095,.573);
    bevel(aged,x,.771,z,1.121,.024,.581);
    bevel(brass,x,.835,z,1.122,.017,.579);
    for(const side of [-1,1]){
      const x0=x+side*.471;
      for(const d of [-1,1]){
        cyl(brass,x0,.519,z+d*.237,.021,.746);
        ball(brass,x0,.901,z+d*.237,.036);
        cyl(iron,x0,.092,z+d*.237,.092,.047,H);
        cyl(aged,x0,.092,z+d*.237,.064,.052,H);
        cyl(brass,x0,.092,z+d*.237,.022,.064,H);
      }
      cyl(brass,x0,.895,z,.012,.477,H);
    }
    cyl(aged,x,.893,z-.237,.015,.937,0,H);
    const u=x-.177;
    const copper=st(0xfa8b4c,.88,.39,{envMapIntensity:.87,roughnessMap:brassFinish});
    const urn=lathe([[0,0],[.167,0],[.165,.031],[.114,.052],[.097,.091],[.109,.183],
      [.155,.217],[.181,.246],[.196,.299],[.197,.515],[.183,.538],[.161,.553],[.157,.58],
      [.166,.592],[.161,.608],[.123,.639],[.086,.654],[0,.666]],36);
    shade(u,.846,z,.612,.555);
    add(urn,copper,u,.846,z);
    for(const [h,r] of [[.032,.166],[.201,.124],[.302,.195],[.507,.197],[.591,.165]])hoop(brass,u,.846+h,z,r);
    for(let i=0;i<28;i++){
      const a=i*TAU/28;
      cyl(aged,u+.193*cos(a),1.248,z+.193*sin(a),.008,.197);
    }
    cyl(brass,u,1.513,z,.025,.054);
    ball(dark,u,1.558,z,.049,.032,.049);
    cyl(brass,u,1.112,z+.196,.027,.154,H);
    cyl(brass,u,1.099,z+.252,.023,.076);
    cyl(aged,u,1.153,z+.252,.016,.087);
    cyl(dark,u,1.196,z+.252,.016,.099,0,H);
    for(const d of [-1,1])add(ring,brass,u+d*.192,1.312,z,.075,.061,.099);
    for(let i=0;i<3;i++){
      const v=x-.333+i*.333;
      for(let j=0;j<=i;j++){
        const y=.259+j*.034;
        add(plate,porcelain,v,y,z);
        hoop(brass,v,y+.031,z,.132);
      }
    }
    for(let j=0;j<4;j++){
      add(plate,porcelain,x+.284,.846+j*.036,z);
      hoop(brass,x+.284,.877+j*.036,z,.132);
    }
    add(cup,porcelain,x+.284,.969,z);
    hoop(brass,x+.284,1.07,z,.068);
    add(ring,porcelain,x+.358,1.018,z,.036,.036,.041);
  }
  serviceTrolley(1.421,-28.865);
  for(const s of [-1,1]){
    block(1.405*s,-14.071,1.554,1.824);
    box(dark,1.454*s,1.635,-14.073,1.531,3.3,1.176);
    for(let i=0;i<10;i++)bevel(iron,.703*s,1.162,-13.554-.116*i,.073,2.333,.073);
    cyl(brass,.628*s,1.046,-14.071,.024,1.106,H);
  }
  box(oak,0,-.056,-14.076,1.588,.112,1.176);
  box(walnut,0,2.37,-14.071,1.438,.178,1.171);
  for(const z of [-13.49,-14.669])bevel(brass,0,.018,z,1.409,.029,.111);
  for(const s of [-1,1]){
    block(1.407*s,-29.485,1.498,.419);
    block(1.407*s,1.859,1.498,.397);
  }
  const fill=new T.HemisphereLight(0xffeed3,0x8e664b,.367);
  set.add(fill);
  scene.background=new T.Color(0x153157);
  finish();
  return {start,bounds,obstacles,update(t,dt){for(const fn of animate)fn(t,dt)}};
};
