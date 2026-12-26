// The little railway at home. Positions are metres in the player space.
// Brasswork, foliage and cabinetry are batched by material per moving assembly.
window.buildBedroom = function buildBedroom(T,scene,morning=false) {
  const points={
    bed:[-1.88,.83,-.23],lamp:[-3.48,1.33,1.42],boots:[-1.57,.31,-3.31],
    rail:[1.38,.95,1.57],present:[2.46,.45,-1.58],door:[0,1.1,-4]
  };
  const obstacles=[],bounds=[-4.5,-4,4.5,4.5],start=[0,3.56,0];
  const {PI,sin,cos,abs,pow,exp,max,min,sqrt}=Math;
  const H=PI/2,TAU=2*PI;
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  let seed=240517;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const block=(x,z,w,d)=>obstacles.push([x-w/2,z-d/2,x+w/2,z+d/2]);
  const set=new T.Group();
  set.name='The Christmas bedroom';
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
  // Compact static subassemblies once, retaining the local origins of
  // animated parts such as axles, the door leaf and the plane.
  const stationary=new Map();
  function finish(parent=set,moving=false){
    if(!moving){
      parent.updateMatrix();
      for(const [key,{g,m,items}] of batch){
        if(!stationary.has(key))stationary.set(key,{g,m,items:[]});
        const out=stationary.get(key).items;
        for(const mat of items)out.push(mat.premultiply(parent.matrix));
      }
    }else emit(parent,batch);
    batch.clear();
  }
  function emit(parent,map){
    for(const {g,m,items} of map.values()){
      const part=new T.InstancedMesh(g,m,items.length);
      items.forEach((mtx,i)=>part.setMatrixAt(i,mtx));
      part.receiveShadow=m.isMeshStandardMaterial;
      // Avoid rendering tiny trims into the shadow map. Contact shading on
      // velvet, wood panels and the carpet is baked into each surface below.
      part.castShadow=!!m.userData.large;
      parent.add(part);
    }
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
  const drape=velvet(0x871623,true);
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
  const carpet=runner(true);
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
  const finial=lathe([[0,-.091],[.019,-.076],[.056,-.024],[.052,.013],[.025,.031],[.021,.061],[.056,.069],[0,.078]],16);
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
  const boxPaper=texture(192,192,(c,w,h)=>{
    c.fillStyle='#fcf4eb';c.fillRect(0,0,w,h);
    c.fillStyle='#917148';
    for(let i=0;i<4;i++)for(let j=0;j<4;j++)star(c,12+48*i,12+48*j,10,6,.28);
    c.fillStyle='#e5c598';
    for(let i=0;i<4;i++)for(let j=0;j<4;j++)star(c,36+48*i,36+48*j,9,4,.24);
  });
  const papers=[0x084b3d,0xa8131c,0xe4bb80,0x0b354f].map(col=>st(col,.084,.49,{map:boxPaper}));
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
    if(morning){g.addColorStop(0,'#4979a2');g.addColorStop(.32,'#ffe7b7');g.addColorStop(.58,'#ffd397');g.addColorStop(1,'#fff3d4')}else{g.addColorStop(0,'#030c26');g.addColorStop(.34,'#143e73');g.addColorStop(.61,'#618db8');g.addColorStop(1,'#a4c7ee');}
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
      
      if(abs(x)<.32)continue;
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
  function group(name,x=0,y=0,z=0,parent=set){
    const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;
  }
  const cream=velvet(0xffdfb6),snow=st(0xe8f2ff,0,.91,{bumpMap:textile,bumpScale:.006});
  const ivoryPaint=st(0xe8c589,.23,.36),teal=st(0x076564,.24,.28);
  const navy=st(0x12364d,.31,.41),lacquer=st(0xb21f20,.38,.243);
  const evergreen=st(0x0e392a,.05,.78),pineTips=st(0x206742,0,.81);
  const enamel=[lacquer,teal,navy,ivoryPaint,grove];
  const paper=texture(384,384,(c,w,h)=>{
    c.fillStyle='#2d6163';c.fillRect(0,0,w,h);
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      c.save();c.translate(i*96,j*96);c.lineWidth=1.1;c.strokeStyle='#d3b16f7d';
      c.beginPath();c.moveTo(0,-48);c.bezierCurveTo(0,-27,-16,-7,-48,0);
      c.bezierCurveTo(-16,7,0,27,0,48);c.bezierCurveTo(0,27,16,7,48,0);
      c.bezierCurveTo(16,-7,0,-27,0,-48);c.stroke();c.fillStyle='#fce2a47a';
      star(c,0,0,13,8,.36);star(c,48,48,21,4,.3);c.restore();
    }
    for(let i=0;i<17000;i++){c.fillStyle=i%2?'#02060822':'#fbe9ac18';c.fillRect(w*random(),h*random(),1,4)}
  });
  paper.repeat.set(4.5,1.42);
  const wallpaper=st(0xfff0dc,0,.79,{map:paper,bumpMap:textile,bumpScale:.003});
  const damask=st(0xad7057,.08,.74,{map:paper});
  const tapestry=texture(1024,1024,(c,w,h)=>{
    c.fillStyle='#861e2a';c.fillRect(0,0,w,h);
    for(let i=-1;i<12;i++)for(let j=-1;j<12;j++){
      const x=i*102.4,y=j*102.4;
      c.save();c.translate(x,y);c.rotate(PI/4);c.strokeStyle='#cca2655b';c.lineWidth=3;
      c.strokeRect(-35,-35,70,70);c.rotate(-PI/4);c.fillStyle='#da8042a8';star(c,0,0,24,8,.37);c.restore()
    }
    for(let i=0;i<4;i++){
      c.translate(w,0);c.rotate(H);c.fillStyle='#113a3b';c.fillRect(0,0,w,109);
      for(const j of [6,12,22,86,94,104]){c.fillStyle=j%3?'#a36c3f':'#f3c477';c.fillRect(0,j,w,3)}
      for(let x=32;x<w;x+=64){c.fillStyle='#e5b774';star(c,x,54,25);c.fillStyle='#942c28';star(c,x,54,14);disc(c,x+32,54,7)}
    }
    for(let i=0;i<10;i++){
      c.fillStyle=['#c9974a','#152e32','#b75f39','#193936'][i%4];star(c,512,512,383-i*22,12,.692)
    }
    c.fillStyle='#742721';disc(c,512,512,101);c.fillStyle='#ffcf72';star(c,512,512,94,12,.44);
    for(let i=0;i<66591;i++){c.fillStyle=i%2?'#dfba7e2b':'#230b062b';c.fillRect(random()*w,random()*h,1.72,6.2*random())}
  });
  const rug=st(0xf9e6cd,0,.94,{map:tapestry,bumpMap:textile,bumpScale:.011});
  // Wood floor, rug, wainscot panels and heavy oak beams.
  box(dark,0,-.094,.25,9.17,.145,8.65);
  for(let i=0;i<30;i++){
    const x=(i-14.5)*.3;
    let z=-4.05;
    while(z<4.53){
      const d=min(4.55-z,(z< -4?1.15:2.4)+random()*1.8);
      box(random()<.25?parquetDark:parquet,x,-.032,z+d/2,.298,.064,d-.003);z+=d;
    }
  }
  sheet(rug,-.26,.008,.33,4.82,5.24,-H);
  sheet(carpet,0,.014,-3.36,1.57,1.25,-H);
  box(oak,0,3.874,.25,9.12,.16,8.64);
  for(let i=0;i<26;i++)box(parquet,(i-12.5)*.35,3.801,.25,.348,.041,8.58);
  for(let x=-4.4;x<4.5;x+=2.2)bevel(dark,x,3.722,.25,.151,.154,8.52);
  for(const z of [-3.85,-1.12,1.67,4.33]){
    bevel(oak,0,3.656,z,9,.221,.221);
    bevel(aged,0,3.566,z,9,.021,.229);
  }
  // All four wall elevations are assembled in their local X/Y planes.
  function wall(start,end,windows=[]){
    const w=end-start,x=(start+end)/2;
    box(walnut,x,.566,0,w,1.13,.14);
    const count=Math.ceil(w/.68);
    for(let j=0;j<count;j++){
      const u=start+w*(j+.5)/count;
      bevel(dark,u,.535,.068,w/count-.045,.794,.053);
      bevel(oak,u,.535,.094,w/count-.126,.721,.041);
      bevel(walnut,u,.532,.123,w/count-.17,.67,.024);
    }
    const edges=[start,...windows.flat(),end];
    for(let i=0;i<edges.length;i+=2){
      const width=edges[i+1]-edges[i],xx=(edges[i]+edges[i+1])*.5;
      box(wallpaper,xx,2.405,0,width,2.756,.144);
      sheet(dim,xx,2.39,.077,width,2.74);
    }
    for(const [a,b] of windows)box(wallpaper,(a+b)/2,3.409,0,b-a,.75,.144);
    for(const y of [.106,.978,1.075,3.496,3.673]){
      bevel(y===.978?walnut:oak,x,y,.079,w,.117,.169);
      box(aged,x,y+.02,.169,w,.02,.022);
    }
  }
  finish();
  for(const [z,angle] of [[-4.07,0],[4.57,PI]]){
    const side=group('Paneling',0,0,z);side.rotation.y=angle;
    if(z<0){wall(-4.6,-.838);wall(.838,4.6);box(wallpaper,0,3.165,0,1.69,1.39,.14)}
    else wall(-4.61,4.61);
    finish(side);
  }
  const panes=[];
  for(const [s,slots] of [[-1,[[-3.61,-1.68],[2.17,4.07]]],[1,[[-.25,2.74]]]]){
    let side=group('Window wall',s*4.57,0,.25);side.rotation.y=-s*H;
    wall(-4.38,4.38,slots.map(([a,b])=>[s*(a-.25),s*(b-.25)].sort((a,b)=>a-b)).sort((a,b)=>a[0]-b[0]));
    finish(side);
    for(const [a,b] of slots){
      const z=(a+b)/2,w=b-a;
      const glass=group('Frosted sash',s*4.5,0,z);glass.rotation.y=-s*H;
      const skyMap=texture(1080,960,(c,W,h)=>{
        nightScene(c,W,h);
        for(let j=0;j<8;j++)pine(c,random()*W,.958*h,h*(.32+.448*random()));
        c.fillStyle=morning?'#fff3d5':'#accbe9';c.fillRect(0,h*.929,W,h);
      });
      const landscape=basic(0xffffff,morning?1.42:.98,{map:skyMap,side:T.DoubleSide});
      sheet(landscape,0,2.039,-.026,w+.164,2.23);
      sheet(glazing,0,2.039,.001,w,2.16);
      panes.push({glass,w});
      for(let j=-1;j<=1;j+=2){
        bevel(oak,w*.5*j,2.032,.03,.148,2.308,.234);
        bevel(aged,(w*.5-.069)*j,2.032,.117,.021,2.14,.034);
        bevel(walnut,0,2.044+1.042*j,.071,w+.273,.134,.263);
        bevel(snow,0,2.044+1.016*j,.032,w+.01,.039,.062);
      }
      for(let i=1;i<3;i++){
        bevel(oak,w*(i/3-.5),2.047,.068,.038,2.155,.057);
        bevel(walnut,0,1.001+i*.696,.068,w,.047,.084);
      }
      bevel(walnut,0,1.062,.146,w+.451,.089,.408);
      bevel(brass,0,1.076,.35,w+.43,.024,.011);
      cyl(aged,0,3.19,.21,.031,w+.634,0,H);
      for(const sign of [-1,1]){
        ball(brass,sign*(w/2+.316),3.19,.21,.081,.062,.057);
        for(let i=0;i<7;i++)hoop(brass,sign*(w/2-.272+i*.081),3.145,.21,.07,0,H);
      }
      finish(glass);
      for(const {s:ss,d,cloth,cord,tie} of curtains)if(ss===s){
        const offset=z+d*(w*.5-1.159);
        add(cloth,drape,2.197*s,-1.145,offset,1,1.9,1);
        add(cord,aged,2.197*s,-1.145,offset,1,1.9,1);
        add(tie,brass,2.197*s,-1.145,offset,1,1.9,1);
        cyl(brass,s*4.08,1.232,offset+d*1.184,.015,.252);
        add(cone,aged,s*4.08,1.056,offset+d*1.184,.061,.185,.062);
      }
      finish();
    }
  }
  // Opening the front door carries its raised panels, hardware and wreath.
  for(const s of [-1,1]){
    bevel(oak,.929*s,1.291,-3.946,.199,2.626,.243);
    cyl(aged,.836*s,1.255,-3.813,.026,2.514);
    bevel(walnut,.925*s,.141,-3.911,.228,.297,.249);
    bevel(walnut,.932*s,2.477,-3.925,.246,.173,.296);
  }
  bevel(walnut,0,2.605,-3.909,2.152,.201,.315);
  bevel(aged,0,2.538,-3.745,2.161,.025,.027);
  garland(-3.96,1,2.923);
  cyl(dark,0,3.111,-3.856,.341,.19,H);
  hoop(brass,0,3.111,-3.71,.298,0);
  add(clockFace,dial,0,3.111,-3.719,.297,.297,.297);
  finish();
  const door=group('Front door',-.824,0,-4.026);
  bevel(oak,.824,1.234,0,1.649,2.475,.092);
  for(const side of [-1,1]){
    for(const i of [-1,1])for(const [y,h] of [[.594,.793],[1.719,1.16]]){
      const x=.824+.374*i;
      bevel(dark,x,y,.051*side,.613,h,.031);
      bevel(aged,x,y,.075*side,.55,h-.052,.026);
      bevel(walnut,x,y,.096*side,.52,h-.092,.023);
    }
    bevel(aged,1.511,1.052,.092*side,.137,.376,.075);
    cyl(brass,1.511,1.11,.133*side,.046,.153,H);
    ball(brass,1.511,1.11,.206*side,.073,.075,.066);
    ball(dark,1.511,.977,.138*side,.019,.027,.011);
  }
  function wreath(x,y,z,r){
    for(let i=0;i<92;i++){
      const a=i*TAU/92,xx=x+r*cos(a),yy=y+r*sin(a);
      add(sphereLow,evergreen,xx,yy,z,.089,.079,.088);
      for(let j=0;j<4;j++)add(firTip,j===0?pineTips:holly,xx,yy,z+.035,.048,.25,.036,random()*2,a,a-1.46+random()*2.86);
      if(i%5===0)ball(i%3?cherry:brass,xx,yy,z+.102,.037);
      if(i%7===0){ball(jewel,xx,yy,z+.115,.015);sheet(glare,xx,yy,z+.132,.355,.355)}
    }
    for(const i of [-1,1]){
      add(cone,ruby,x+i*.086,y-r,z+.107,.087,.164,.082,0,0,i*H);
      bevel(ruby,x+i*.068,y-r-.119,z+.089,.078,.264,.039,0,0,i*.369);
    }
    ball(brass,x,y-r,z+.162,.051);
  }
  wreath(.825,1.795,.174,.314);
  finish(door,true);
  // Grandpa's railway. Rolling stock follows an analytic ellipse. The brass
  // rails use that same curve, including the varying tangent in each bend.
  const cx=2.63,cz=1.49;
  function trackPoint(fraction){
    const a=fraction*TAU;
    return V(cx-1.275*cos(a),.92,cz+1.006*sin(a));
  }
  const heading=f=>Math.atan2(1.275*sin(f*TAU),1.006*cos(f*TAU));
  block(cx,cz,3,2.5);shade(cx,.021,cz,4.41,3.88);
  for(const i of [-1,1])for(const j of [-1,1]){
    const x=cx+1.312*i,z=cz+1.106*j;
    cyl(walnut,x,.405,z,.099,.628);
    ball(oak,x,.11,z,.122,.109,.122);
    for(const y of [.185,.289,.558])cyl(brass,x,y,z,.109,.032);
    bevel(oak,x,.659,z,.228,.211,.228);shade(x,.023,z,.613,.622);
  }
  bevel(walnut,cx,.709,cz,2.926,.156,2.403);
  bevel(brass,cx,.758,cz,2.967,.062,2.451);
  bevel(oak,cx,.786,cz,3,.093,2.506);
  bevel(walnut,cx,.818,cz,2.994,.061,2.488);
  bevel(grove,cx,.846,cz,2.922,.016,2.392);
  for(const i of [-1,1]){
    box(brass,cx+1.474*i,.851,cz,.011,.015,2.382);
    box(brass,cx,.851,cz+1.204*i,2.938,.015,.011);
    for(const j of [-1,1]){
      const x=cx+1.343*i,z=cz+1.077*j;
      cyl(aged,x,.856,z,.094,.017);
      cyl(oak,x,.866,z,.081,.014);
      sheet(etching,x,.875,z,.152,.152,-H);
    }
  }
  const ballast=grid(144,1,(u,v)=>{
    const p=trackPoint(u),a=heading(u),r=(v-.5)*.196;
    return [p.x+r*cos(a),.861,p.z-r*sin(a)];
  });
  add(ballast,st(0xc7b798,0,.84,{map:textile,side:T.DoubleSide}),0,0,0);
  for(let j=0;j<108;j++){
    const f=j/108,p=trackPoint(f),a=heading(f);
    box(oak,p.x,.876,p.z,.199,.029,.035,0,a);
    for(const s of [-1,1])box(iron,p.x+s*.055*cos(a),.891,p.z-s*.055*sin(a),.032,.008,.028,0,a);
  }
  for(const s of [-1,1]){
    const path=new T.CatmullRomCurve3(Array.from({length:120},(_,i)=>{
      const f=i/120,p=trackPoint(f),a=heading(f);
      return p.add(V(s*.055*cos(a),-.012,-s*.055*sin(a)));
    }),true);
    add(new T.TubeGeometry(path,164,.012,7,true),brass,0,0,0);
  }
  // A painted village and skating pond at the heart of the railway.
  const ice=st(0x3d6d8e,.41,.215,{envMapIntensity:.48});
  const rink=new T.SphereGeometry(1,42,16);
  const powder=st(morning?0x9cabbe:0xc7d7e8,0,.93,{bumpMap:textile,bumpScale:.006});
  add(rink,powder,cx,.847,cz,1.041,.075,.784);
  add(rink,ice,cx-.386,.915,cz+.124,.392,.019,.294);
  function smallTree(x,y,z,h){
    cyl(dark,x,y+h*.138,z,h*.044,h*.271);
    for(let j=0;j<3;j++){
      const r=h*(.228-j*.04);
      add(firTip,holly,x,y+h*(.381+j*.19),z,r,h*.49,r);
      add(firTip,snow,x,y+h*(.424+j*.19),z,r*.83,h*.481,r*.83);
    }
  }
  function cottage(x,z,w,m){
    const y=.91;
    shade(x,.924,z,.489,.36);
    bevel(m,x,y+w*.297,z,w,w*.61,w*.766);
    for(const s of [-1,1]){
      bevel(oak,x+s*w*.241,y+w*.738,z,w*.692,w*.079,w*.91,0,0,-s*.54);
      bevel(snow,x+s*w*.241,y+w*.786,z,w*.692,w*.063,w*.912,0,0,-s*.54);
      for(let j=-1;j<=1;j+=2)
        bevel(golden,x+s*w*.236,y+w*.314,z+w*.393*j,w*.17,w*.251,w*.026);
      box(aged,x+w*.5*s,y+w*.328,z,w*.016,w*.199,w*.231);
      box(ivory,x+w*.506*s,y+w*.328,z,w*.018,w*.169,w*.187);
    }
    box(oak,x+w*.237,y+w*.84,z,w*.138,w*.38,w*.143);
    box(snow,x+w*.237,y+w*1.036,z,w*.16,w*.04,w*.156);
  }
  cottage(cx+.172,cz-.271,.303,lacquer);
  cottage(cx+.524,cz+.029,.237,teal);
  cottage(cx+.108,cz+.253,.194,navy);
  for(let i=0;i<24;i++){
    const a=i*TAU/24,r=.73+random()*.165;
    if(i<3||i>21||i===7||i===18)continue;
    smallTree(cx+cos(a)*r,.892,cz+sin(a)*r*.69,.181+random()*.29);
  }
  const trainBeam=basic(0xffdf99,2.96),trainHalo=glare.clone();
  finish();
  const stock=[],couplings=[];
  for(let i=0;i<2;i++){
    const chain=new T.Mesh(pipe,aged);set.add(chain);couplings.push(chain);
  }
  const vertical=V(0,1,0),axis=V();
  for(let j=0;j<3;j++){
    const engine=j===0,car=group(engine?'Clockwork locomotive':'Passenger coach');
    const m=[teal,lacquer,navy][j];
    bevel(iron,0,.066,0,.159,.034,.386);
    bevel(lacquer,0,.09,0,.178,.031,.408);
    bevel(brass,0,.111,0,.187,.014,.398);
    if(engine){
      cyl(teal,0,.177,.052,.081,.269,H);
      for(const z of [-.072,-.027,.076,.151,.189])cyl(brass,0,.177,z,.084,.013,H);
      cyl(iron,0,.177,.193,.069,.018,H);
      cyl(aged,0,.176,.206,.046,.016,H);cyl(trainBeam,0,.176,.22,.032,.018,H);
      sheet(trainHalo,0,.177,.244,.48,.48);
      cyl(iron,0,.263,.119,.024,.102);
      add(cone,iron,0,.311,.119,.048,.061,.048,PI);
      cyl(brass,0,.344,.119,.051,.013);
      cyl(iron,0,.352,.119,.041,.009);
      cyl(brass,0,.254,.009,.031,.049);
      ball(brass,0,.28,.009,.031,.025,.031);
      bevel(lacquer,0,.176,-.129,.184,.144,.148);
      for(const i of [-1,1]){
        bevel(brass,.092*i,.237,-.132,.011,.096,.112);
        bevel(golden,.097*i,.239,-.132,.011,.072,.089);
        box(aged,.105*i,.237,-.132,.007,.084,.009);
        for(const k of [-1,1])box(teal,.079*i,.257,-.13+.066*k,.029,.106,.016);
        cyl(aged,i*.073,.039,.203,.017,.054,H);
        for(let p=0;p<5;p++)box(lacquer,i*(.012+.018*p),.048,.231,.008,.081,.013,-.57);
      }
      bevel(brass,0,.296,-.131,.219,.019,.189);
      add(padded,teal,0,.313,-.131,.219,.036,.191);
    }else{
      bevel(m,0,.192,0,.17,.156,.36);
      for(const y of [.127,.171,.251])bevel(brass,0,y,0,.176,.008,.366);
      for(const i of [-1,1])for(let k=0;k<5;k++){
        const z=-.135+.067*k;
        bevel(aged,.086*i,.213,z,.011,.072,.054);
        box(golden,.092*i,.214,z,.005,.055,.046);
      }
      add(padded,iron,0,.278,0,.21,.041,.385);
      bevel(brass,0,.298,0,.156,.014,.341);
    }
    shade(0,-.027,0,.35,.55);
    finish(car,true);
    const axles=group('Wheels',0,0,0,car);
    const wheels=[];
    for(const z of [-.127,0,.127]){
      const axle=group('Drive axle',0,.048,z,axles);
      for(const i of [-1,1]){
        cyl(iron,.068*i,0,0,.051,.033,0,H);
        cyl(lacquer,.088*i,0,0,.043,.011,0,H);
        cyl(brass,.096*i,0,0,.011,.011,0,H);
        for(let k=0;k<4;k++)box(aged,i*.096,0,0,.009,.083,.006,PI*k/4);
      }
      finish(axle,true);wheels.push(axle);
    }
    stock.push({car,wheels});
  }
  const steam=[];
  for(let i=0;i<10;i++){
    const fog=basic(0xffead6,.88,{transparent:true,opacity:.32,map:soft,depthWrite:false,side:T.DoubleSide});
    const puff=new T.Mesh(quad,fog);set.add(puff);steam.push(puff);
  }
  const crank=group('Winding key',1.115,.719,1.57);
  cyl(brass,-.078,0,0,.024,.18,0,H);
  for(const i of [-1,1])hoop(brass,-.173,0,i*.058,.061,0,H);
  finish(crank,true);
  function railway(t,status){
    const lap=status.lap||0,v=status.speed||0,p=status.power||0;
    let f=lap;
    for(const {car,wheels} of stock){
      car.position.copy(trackPoint(f));car.rotation.y=heading(f);
      for(const axle of wheels)axle.rotation.x=lap*TAU*23;
      // Keep couplings nearly rigid through the tighter ends of the ellipse.
      const mid=(f-.034)*TAU;
      f-=.495/(TAU*Math.hypot(1.275*sin(mid),1.006*cos(mid)));
    }
    for(let i=0;i<couplings.length;i++){
      const part=couplings[i],a=stock[i].car.position,b=stock[i+1].car.position;
      part.position.copy(a).lerp(b,.5);part.position.y+=.072;
      axis.subVectors(b,a);part.scale.set(.012,axis.length(),.012);
      part.quaternion.setFromUnitVectors(vertical,axis.normalize());
    }
    crank.rotation.x=lap*TAU*5;
    trainBeam.color.setHex(0xffdf99).multiplyScalar(.49+4.2*p+1.1*v);
    trainHalo.opacity=.19+.7*p;
    for(let j=0;j<steam.length;j++){
      const puff=steam[j],q=(j*.1+t*1.245)%1;
      puff.visible=v>.015;
      if(!puff.visible)continue;
      const f=lap+.0165-q*v*.083;
      puff.position.copy(trackPoint(f));puff.position.y+=.345+.325*q;
      puff.position.x+=.027*q*sin(2.1*t+j);puff.rotation.y=H+.389*sin(t*3+j);puff.rotation.x=.86;
      puff.scale.setScalar(.067+.235*q);puff.material.opacity=.432*(1-q)*v;
    }
  }
  // Hand-quilted blanket with a folded edge. Extra fabric hangs under
  // gravity at both sides and bunches where the hem meets the footboard.
  const knit=texture(1024,768,(c,w,h)=>{
    c.fillStyle='#9a1825';c.fillRect(0,0,w,h);
    for(let k=0;k<2;k++){
      c.save();if(k){c.translate(w,0);c.rotate(H)}
      for(let j=0;j<13;j++){
        const x=j*128;
        c.fillStyle='#1c222d89';c.fillRect(x-28,0,56,1024);
        c.fillStyle='#223b34a3';c.fillRect(x-19,0,38,1024);
        for(const s of [-24,24,57,68]){c.fillStyle='#ffce7669';c.fillRect(x+s,0,3,1024)}
      }
      c.restore();
    }
    for(let i=0;i<8;i++)for(let j=0;j<6;j++){
      c.fillStyle='#f4dcaa';star(c,128*i+64,128*j+64,30,8,.27);
      c.fillStyle='#deba77';star(c,128*i,128*j,14,4);
    }
    for(const x of [9,15,24,w-9,w-15,w-24]){c.fillStyle='#f0c18c';c.fillRect(x,0,3,h)}
    for(let j=0;j<h;j+=3){c.fillStyle='#ffcaa816';c.fillRect(0,j,w,1)}
    for(let i=0;i<79000;i++){c.fillStyle=i%2?'#431a135c':'#fffabc39';c.fillRect(w*random(),h*random(),1,random()*4)}
  });
  const duvet=st(0xfff6ea,.005,.923,{map:knit,bumpMap:textile,bumpScale:.008,vertexColors:true,side:T.DoubleSide});
  const bx=-3.059,bz=-.23;
  block(bx,bz,2.77,2.01);
  shade(bx,.021,bz,4.051,3.28);shade(bx,.019,bz,3.537,3.198);
  bevel(oak,bx,.31,bz,2.531,.383,1.89);
  bevel(walnut,bx,.479,bz,2.565,.134,1.921);
  bevel(brass,bx,.508,bz,2.577,.028,1.923);
  add(padded,cream,bx,.605,bz,2.574,.279,1.879);
  for(const [x,h] of [[-4.277,1.395],[-1.773,.824]]){
    bevel(oak,x,h*.59,bz,.149,h*.705,1.974);
    bevel(aged,x+.072,h*.639,bz,.026,h*.491,1.71);
    bevel(walnut,x+.087,h*.639,bz,.024,h*.425,1.634);
    bevel(walnut,x,h-.051,bz,.193,.127,1.956);
    bevel(brass,x,h-.092,bz,.203,.017,1.942);
    for(const s of [-1,1]){
      const z=bz+.954*s;
      bevel(walnut,x,h*.477,z,.172,h*.96,.171);
      for(const y of [.109,h-.12,h+.028])cyl(aged,x,y,z,.105,.041);
      cyl(oak,x,h+.054,z,.058,.167);
      ball(brass,x,h+.155,z,.095,.11,.095);
    }
  }
  for(const j of [-1,1]){
    const z=bz+j*.417;
    add(padded,cream,-3.892,.913,z,.552,.276,.856,-j*.036,.012,-.466);
    bevel(ivoryPaint,-3.892,.92,z,.555,.023,.86,-j*.036,.012,-.466);
  }
  const blanket=grid(88,92,(u,v)=>{
    const x=-3.632+1.801*u,z=(v-.5)*2.66;
    const side=abs(z),drop=max(0,side-.875),edge=max(0,side-.796);
    const quilt=pow(abs(sin(u*PI*7)*sin(v*PI*11)),.475);
    const wrinkle=(.014+.021*edge)*sin(31*u+9*v)+.009*cos(61*u-12*v)+.017*sin(15*z+3*u);
    const y=.798+.061*quilt+wrinkle+.117*exp(-180*(u-.086)**2)-.974*drop;
    const z0=side>.88?Math.sign(z)*(.88+.146*(1-exp(-drop*12))+.012*sin(49*u)):z;
    return [x+.029*cos(z*11)*(1-u),y,bz+z0,.679+.32*quilt-.12*edge];
  });
  add(blanket,duvet,0,0,0);
  const hem=grid(16,60,(u,v)=>{
    const z=(v-.5)*2.662,a=abs(z),drop=max(0,a-.875);
    return [-3.655+.222*u+.022*sin(z*13),.925+.059*sin(u*PI)-.94*drop+.021*sin(z*11),bz+(a>.88?Math.sign(z)*(.883+.145*(1-exp(-drop*12))):z)];
  });
  add(hem,st(0xffe5c0,.01,.962,{map:textile,side:T.DoubleSide}),0,0,0);
  const fur=velvet(0xdc8751),eye=st(0x110808,.06,.185);
  function teddy(x,y,z,s,angle){
    finish();
    const toy=group('Velvet-bellied bear',x,y,z);
    toy.rotation.y=angle;toy.scale.setScalar(s);
    ball(fur,0,.256,0,.209,.262,.166);
    ball(cream,0,.237,.108,.149,.149,.083);
    ball(fur,0,.552,0,.215,.185,.178);
    for(const f of [-1,1]){
      ball(fur,.164*f,.677,0,.081,.083,.062);
      ball(cream,.164*f,.678,.032,.058,.057,.043);
      ball(eye,.082*f,.569,.163,.024);
      ball(cream,.084*f,.578,.179,.007);
      ball(fur,.172*f,.107,.129,.105,.118,.149);
      ball(cream,.174*f,.106,.244,.069,.075,.028);
      add(sphere,fur,.205*f,.321,.017,.083,.163,.092,-.265,.04,f*.407);
      add(cone,ruby,.056*f,.407,.146,.058,.102,.047,0,0,f*H);
    }
    ball(cream,0,.489,.153,.097,.067,.052);
    ball(eye,0,.519,.208,.037,.023,.024);
    ball(brass,0,.404,.193,.033);
    finish(toy);
  }
  teddy(-3.416,.89,.055,1.01,1.285);
  // Nightstand and pleated silk lamp, with a real pull-chain.
  const lx=-3.73,lz=1.412;
  block(lx,lz,1.055,1.018);
  shade(lx,.02,lz,1.823,1.619);
  bevel(oak,lx,.364,lz,.854,.685,.881);
  bevel(brass,lx,.674,lz,.943,.042,.957);
  bevel(walnut,lx,.72,lz,.997,.082,.985);
  for(let j=0;j<3;j++){
    bevel(walnut,lx+.44,.168+j*.186,lz,.073,.162,.766);
    for(const d of [-1,1])ball(brass,lx+.501,.169+j*.186,lz+d*.224,.037);
  }
  const base=lathe([[0,0],[.219,0],[.219,.03],[.164,.071],[.098,.107],[.076,.168],[.136,.244],[.128,.305],[.053,.416],[.041,.541],[.096,.572],[0,.583]]);
  add(base,brass,lx,.766,lz);shade(lx,.765,lz,.677,.699);
  for(const y of [.884,.927,1.101,1.253])hoop(aged,lx,y,lz,.084);
  const lampshade=grid(144,7,(u,v)=>{
    const r=.361-.179*v+.013*cos(36*TAU*u);
    return [r*sin(TAU*u),.534*v,r*cos(TAU*u),.78+.21*cos(36*TAU*u)];
  });
  milk.vertexColors=true;milk.side=T.DoubleSide;
  add(lampshade,milk,lx,1.248,lz);
  for(const [r,y] of [[.359,1.252],[.184,1.777]])hoop(aged,lx,y,lz,r);
  cyl(brass,lx,1.798,lz,.036,.124);
  ball(aged,lx,1.886,lz,.041,.057,.041);
  for(let j=0;j<13;j++)add(stud,brass,lx+.298,1.425-.023*j,lz+.12,.009,.014,.009);
  add(finial,brass,lx+.298,1.086,lz+.12,.646,.76,.646);
  const lampAura=glare.clone();
  sheet(lampAura,lx+.35,1.513,lz,2.083,2.08,0,H);sheet(lampAura,lx,1.513,lz+.36,1.98,1.98);
  // Tree layers use bent, irregular branch tips. Bulbs and reflective
  // ornaments follow a second spiral, independent from the foliage tiers.
  const tx=3.166,tz=-2.341;
  block(tx,tz,1.943,1.97);shade(tx,.026,tz,3.775,3.695);
  cyl(aged,tx,.225,tz,.363,.401);
  cyl(oak,tx,.648,tz,.121,1.12);
  const starShape=new T.Shape();
  for(let i=0;i<10;i++){
    const a=PI*i/5,r=i%2?.42:1;
    starShape[i===0?'moveTo':'lineTo'](sin(a)*r,cos(a)*r);
  }
  starShape.closePath();
  const starGeo=new T.ExtrudeGeometry(starShape,{depth:.134,bevelSegments:2,bevelSize:.074,bevelThickness:.109});
  add(starGeo,golden,tx,3.213,tz,.244,.244,.244,0,-.511);
  sheet(glare,tx,3.21,tz+.131,1.807,1.844);
  const needle=new T.ConeGeometry(1,1,7);
  const spray=texture(224,128,(c,w,h)=>{
    c.strokeStyle='#735732';c.lineWidth=5;line(c,0,64,210,64);
    for(let i=0;i<110;i++)for(const d of [-1,1]){
      const x=i*1.84,r=(1-i/130)*(.31+.68*random());
      c.strokeStyle=i%2?'#307040':'#1f4c2e';c.lineWidth=3.5;
      line(c,x,64,x+42*r,64+d*62*r);
      for(let k=0;k<7;k++){
        c.strokeStyle=k%2?'#275d35':'#579450';c.lineWidth=1.7;
        const t=k/7;
        line(c,x+42*r*t,64+d*62*r*t,x+42*r*t+16,64+d*(62*r*t+9));
      }
    }
  });
  const needles=st(0xcce5c4,.015,.75,{map:spray,side:T.DoubleSide,alphaTest:.49});
  for(let j=0;j<14;j++){
    const h=.442+j*.183,r=1.077-.066*j,n=14+Math.round(r*14);
    add(needle,evergreen,tx,h+.314,tz,r*.874,.785,r*.874);
    for(let i=0;i<n;i++){
      const a=TAU*(i+.195*j)/n,len=r*(.854+.185*random()),v=h+random()*.148;
      const x=tx+.714*len*cos(a),z=tz+.714*len*sin(a);
      const m=i%4?holly:evergreen;
      add(sphereLow,m,x,v,z,len*.4,.139,.162,0,-a,-.397);
      for(let k=0;k<7;k++){
        const aa=a+.383*(random()-.5),rad=len*(.815+.158*random());
        const y=v+.12*random();
        sheet(needles,tx+rad*cos(aa),y,tz+rad*sin(aa),.332,.174,random()*1.364,-a+random()*1.1-.55);
        if(k%3===1)add(needle,(k===0||k===4)?pineTips:m,tx+rad*cos(aa),y,tz+rad*sin(aa),.048,.19,.056,random()*1.364,a,random()*2.651-1.29);
      }
    }
  }
  const ribbon=[];
  for(let i=0;i<=210;i++){
    const q=i/210,a=5.56*TAU*q,r=1.159-1.032*q;
    const x=tx+r*cos(a),y=.617+2.437*q,z=tz+r*sin(a);
    ribbon.push([x,y,z]);
    if(i%2===0){
      const v=.018+random()*.012;
      ball(i%3?golden:jewel,x,y,z,v);
      sheet(glare,x,y,z+.021,.348,.348);
      sheet(glare,x-.028,y,z,.343,.343,0,H);
    }
    if(i%4===2){
      const m=i%5===0?teal:i%3?cherry:brass;
      cyl(aged,x,y-.061,z,.014,.099);ball(m,x,y-.157,z,.078,.092,.078);
      cyl(brass,x,y-.086,z,.032,.028);
      if(i%3===0)hoop(aged,x,y-.158,z,.078);
    }
  }
  add(curve(ribbon,.009,235),aged,0,0,0);
  for(let i=0;i<13;i++){
    const a=TAU*i/13;
    const x=tx+.925*cos(a),z=tz+.899*sin(a);
    if(abs(x-2.46)<.609&&abs(z+1.58)<.594)continue;
    parcel(x,.015,z,.349+random()*.14,.212+random()*.231,.367,i%4===2?0:i%4);shade(x,.012,z,.765,.69);
  }
  finish();
  const present=group('A present for you',2.46,.014,-1.58);
  parcel(0,0,0,.597,.439,.52,2);
  shade(0,.001,0,.89,.806);
  finish(present,true);
  const boots=group('Snow boots',-1.57,.012,-3.31);
  const leather=st(0x613022,.04,.414,{bumpMap:textile,bumpScale:.004});
  for(const s of [-1,1]){
    const x=s*.137;
    shade(x,0,.061,.41,.741);
    add(padded,iron,x,.043,.052,.227,.085,.475);
    add(padded,leather,x,.105,.054,.214,.152,.459);
    ball(leather,x,.116,.202,.101,.084,.101);
    cyl(leather,x,.221,-.053,.106,.342);
    cyl(cream,x,.379,-.053,.122,.105);
    cyl(iron,x,.433,-.053,.087,.009);
    for(let j=0;j<4;j++){
      const z=.072-.007*j,y=.169+j*.045;
      for(const u of [-1,1]){
        ball(aged,x+.061*u,y,z-.013,.013);
        box(cream,x,y,z,.139,.011,.015,0,0,u*.205);
      }
    }
  }
  finish(boots,true);
  // A brick-lined hearth with carved surround, a marble lip and two
  // hand-knit stockings. Flames use a scrolling, soft-edged density field.
  const ox=-1.664,oz=4.225;
  const tiles=[0x69301c,0x522213,0x77311c].map(c=>st(c,0,.865,{map:textile,bumpMap:textile,bumpScale:.011}));
  const brick=st(0x34211a,0,.934,{map:textile,bumpMap:textile,bumpScale:.014});
  block(ox,4.078,2.753,.846);
  shade(ox,.021,4.056,3.89,2.27);
  bevel(dark,ox,.821,4.227,2.461,1.691,.442);
  bevel(iron,ox,.661,3.967,1.799,1.27,.086);
  bevel(brick,ox,.678,3.918,1.381,1.011,.079);
  for(let j=0;j<9;j++)for(let k=-3;k<=3;k++)
    box(tiles[(j+2*k+9)%3],ox+k*.212+(j%2)*.093,.247+j*.105,3.861,.204,.096,.049);
  bevel(dark,ox,.071,4.072,2.753,.147,.819);
  bevel(oak,ox,.139,4.014,2.568,.109,.712);
  bevel(aged,ox,.114,3.651,2.547,.024,.022);
  for(const s of [-1,1]){
    const x=ox+s*.981;
    bevel(walnut,x,.86,3.965,.318,1.403,.392);
    bevel(oak,x,.927,3.765,.256,1.064,.057);
    for(const k of [-1,0,1])cyl(aged,x+k*.071,.909,3.732,.024,.965);
    for(const y of [.303,1.398]){
      bevel(walnut,x,y,3.903,.393,.217,.468);
      bevel(aged,x,y+.058,3.895,.413,.031,.477);
    }
  }
  bevel(walnut,ox,1.472,3.926,2.337,.287,.389);
  bevel(brass,ox,1.578,3.963,2.519,.046,.609);
  bevel(walnut,ox,1.645,3.955,2.591,.124,.68);
  bevel(oak,ox,1.316,3.93,2.338,.065,.431);
  for(const s of [-1,1]){
    const x=ox+s*.807,mat=s<0?forest:ruby;
    cyl(brass,x,1.585,3.568,.027,.156,H);
    hoop(aged,x,1.563,3.522,.048,0);
    add(padded,mat,x,1.302,3.556,.211,.494,.142,0,0,-.082*s);
    add(padded,mat,x+.064*s,1.059,3.555,.353,.191,.149,0,0,.258*s);
    add(padded,cream,x,1.474,3.554,.264,.134,.159);
    ball(cream,x+s*.213,1.097,3.553,.086,.094,.07);
    sheet(etching,x,1.287,3.483,.151,.151,0,PI);
  }
  for(const x of [-.44,-.242,0,.229,.462]){
    cyl(dark,ox+x,.304,3.776,.084,.274,H);
    cyl(tiles[1],ox+x,.304,3.634,.071,.023,H);
  }
  cyl(iron,ox,.289,3.614,.021,1.409,0,H);
  for(let i=-5;i<=5;i++)cyl(iron,ox+i*.128,.352,3.598,.014,.248);
  const fireM=new T.ShaderMaterial({
    uniforms:{time:{value:0},amount:{value:1}},transparent:true,side:T.DoubleSide,
    depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float time,amount;varying vec2 v;
      float wave(vec2 p){return sin(p.x*8.+sin(p.y*6.))*sin(p.y*3.+sin(p.x*8.6))*.42+sin(p.x*17.1+p.y*5.)*.23;}
      void main(){
        float h=v.y,x=v.x-.5,t=time*1.4;
        vec2 p=vec2(x*4.+.1*sin(t*3.+h*4.),h*2.-t);
        float n=wave(p)+.32*wave(p*2.42);
        float f=1.-min(1.,pow(abs(x)*2.,1.54))-h*1.42+h*n;
        f*=smoothstep(.0,.18,h);
        vec3 flame=mix(vec3(2.96,.281,.01),vec3(3.62,1.49,.19),smoothstep(.23,.65,f));
        gl_FragColor=vec4(flame,amount*smoothstep(.0,.37,f));
      }`});
  sheet(fireM,ox,.704,3.738,1.48,.892,0,PI);
  for(const k of [-1,0,1]){
    const x=ox+.224*k;
    smallTree(x,1.715,3.813,.438+random()*.299);
  }
  // Illustrated framed prints hang over the bed and fireplace.
  function framed(x,y,z,rot,w,h,m){
    const xx=sin(rot),zz=cos(rot);
    bevel(oak,x,y,z,w+.194,h+.186,.084,0,rot);
    bevel(brass,x+xx*.046,y,z+zz*.046,w+.117,h+.12,.034,0,rot);
    bevel(ivoryPaint,x+xx*.063,y,z+zz*.063,w+.091,h+.096,.019,0,rot);
    sheet(m,x+xx*.082,y,z+zz*.082,w,h,0,rot);
  }
  framed(ox,2.701,4.402,PI,1.67,.938,print);
  framed(-4.378,2.43,-.237,H,1.93,1.038,lithograph);
  framed(-2.865,2.146,-3.878,0,1.441,.929,print);
  // Wooden shelves, cloth-bound books, a little wooden
  // airplane and a silver-framed snow globe.
  const sx=2.208;
  block(sx,4.158,3.344,.703);
  shade(sx,.017,4.103,4.117,1.349);
  bevel(oak,sx,1.442,4.382,3.177,2.764,.141);
  for(let j=-1;j<=1;j++){
    const x=sx+j*1.047;
    bevel(dark,x,1.521,4.284,1.022,2.489,.096);
    for(let k=0;k<=4;k++){
      const y=.204+k*.624;
      bevel(walnut,x,y,4.099,1.056,.091,.565);
      bevel(aged,x,y+.031,3.812,1.034,.017,.019);
      if(k===4)continue;
      if((j+1+k)%3===0){
        parcel(x-.158,y+.055,4.084,.41,.275,.367,k%4);
        parcel(x+.232,y+.055,4.114,.273,.39,.304,(k+2)%4);
        continue;
      }
      let xx=x-.462;
      while(xx<x+.352){
        const w=.057+random()*.071,h=.341+.191*random();
        const cz=4.064+random()*.092;
        bevel(enamel[Math.floor(random()*enamel.length)],xx+w*.5,y+.055+h/2,cz,w,h,.363);
        for(const r of [.114,.245,.819])box(aged,xx+w/2,y+.055+h*r,cz-.185,w*.843,.018,.009);
        if(w>.089)sheet(etching,xx+w/2,y+.055+h*.566,cz-.189,.074,.074,0,PI);
        xx+=w+.012;
      }
    }
  }
  for(let j=0;j<=3;j++){
    const x=sx+(j-1.5)*1.047;
    bevel(walnut,x,1.453,4.101,.094,2.716,.582);
    box(brass,x,1.454,3.809,.019,2.514,.019);
  }
  for(const y of [.112,2.78])bevel(walnut,sx,y,4.096,3.338,.181,.639);
  bevel(brass,sx,2.842,4.086,3.366,.039,.639);
  for(const s of [-1,1]){
    smallTree(sx+s*.84,2.873,4.012,.638);
    parcel(sx+s*1.291,2.875,4.043,.404,.339,.348,s+1);
  }
  const glassM=st(0xaddbff,.42,.123,{transparent:true,opacity:.19,depthWrite:false,envMapIntensity:1.32});
  cyl(brass,sx,2.943,4.036,.203,.137);
  ball(glassM,sx,3.156,4.036,.229);
  ball(snow,sx,3.047,4.036,.177,.05,.173);smallTree(sx,3.072,4.036,.251);
  // The toy chest and teddy over by the boots.
  block(-3.127,-3.391,1.64,.838);
  shade(-3.127,.013,-3.391,2.144,1.369);
  bevel(oak,-3.127,.328,-3.391,1.584,.599,.745);
  bevel(walnut,-3.127,.643,-3.391,1.615,.132,.771);
  bevel(aged,-3.127,.568,-3.391,1.608,.033,.767);
  for(const x of [-3.639,-2.614])bevel(aged,x,.381,-3.391,.059,.691,.771);
  bevel(brass,-3.127,.517,-2.996,.122,.162,.041);
  parcel(-3.58,.722,-3.321,.429,.311,.424,1);
  teddy(-2.741,.721,-3.357,.868,.417);
  // Suspended biplane with lacquered wings and brass propeller.
  const plane=group('Biplane',-2.29,2.952,-1.796);
  plane.rotation.set(.092,1.091,.147);
  ball(lacquer,0,0,0,.117,.096,.478);
  for(const y of [-.053,.155]){
    add(padded,teal,0,y,.098,1.072,.041,.242);
    for(const d of [-1,1])bevel(brass,d*.402,y,.098,.058,.044,.247);
  }
  for(const i of [-1,1])for(const k of [-1,1])cyl(aged,i*.336,.053,.105+k*.081,.011,.206);
  add(padded,teal,0,.018,-.336,.476,.042,.145);
  add(padded,teal,0,.09,-.334,.032,.195,.147);
  cyl(aged,0,0,.412,.093,.102,H);
  ball(iron,0,0,.477,.05);
  add(sphere,walnut,0,0,.469,.035,.256,.019,0,0,.766);
  finish(plane,true);
  cyl(aged,-2.29,3.392,-1.796,.004,.851);
  // The ceiling light has a molded brass rim and inverted opal bowl.
  cyl(dark,0,3.517,0,.257,.089);cyl(brass,0,3.422,0,.052,.203);
  cyl(brass,0,3.299,0,.344,.071);
  const opal=basic(0xffdd9d,2.335);
  ball(opal,0,3.285,0,.323,.164,.323);
  hoop(aged,0,3.279,0,.336);hoop(brass,0,3.171,0,.241);
  add(finial,brass,0,3.089,0);
  finish();

  emit(set,stationary);stationary.clear();
  const glowBulbs=golden.color.clone(),stars=jewel.color.clone(),warm=milk.color.clone();
  const dome=new T.HemisphereLight(0xffe9dc,0x936441,.482);set.add(dome);
  function light(hex,power,dist,x,y,z){
    const l=new T.PointLight(hex,power,dist,2);l.position.set(x,y,z);set.add(l);return l;
  }
  const lamp=light(0xffab54,6.53,7.6,lx+.303,1.45,lz-.187);
  const treeLight=light(0xff942f,7.61,7.4,1.934,2.234,-1.406);
  const hearth=light(0xff8f44,6,6.9,ox,.779,3.165);
  const roomLight=light(0xffc87e,11.1,8.71,-.14,3.047,-.148);
  light(morning?0xfff4df:0x6ba9ff,morning?13.36:4.92,8.366,3.711,2.318,1.54);
  light(morning?0xfff1da:0x76b1ff,morning?11.81:3.97,8.45,-3.836,2.39,-2.451);
  const blue=new T.Color(0x4884ce),pale=new T.Color(morning?0xf5f0ed:0xffe9dc);
  const snowMap=texture(48,48,c=>{c.fillStyle='white';disc(c,24,24,22)});
  const snowflake=basic(0xd4edff,1.421,{map:snowMap,alphaTest:.5});
  const drifts=[];
  for(const {glass,w} of panes){
    const n=118;
    const mesh=new T.InstancedMesh(quad,snowflake,n),flakes=[];
    for(let i=0;i<n;i++)flakes.push([random(),random(),random()]);
    mesh.frustumCulled=false;glass.add(mesh);drifts.push({mesh,flakes,w});
  }
  function update(t,dt,status={}){
    const q=status.dark||0;
    door.rotation.y=(status.door||0)*1.594;
    boots.visible=!status.boots&&!morning;
    const unwrapped=status.gift||0;
    present.visible=morning&&unwrapped<.998;
    present.scale.setScalar(max(.002,1-unwrapped*unwrapped));
    lamp.intensity=(1-q)*(morning?2.91:7.97);
    roomLight.intensity=(morning?12.85:10.22)*(1-q)+.206;
    dome.color.copy(pale).lerp(blue,q);
    dome.intensity=(morning?.938:.543)*(1-q)+.18;
    treeLight.intensity=(morning?4.72:8.18)*(1-q*.954);
    hearth.intensity=(morning?2.94:6.5)*(1-q*.93)*(1+.063*sin(t*8)+.03*sin(t*19.46));
    milk.color.copy(warm).multiplyScalar((1-q)**2+.014);
    lampAura.opacity=(1-q)*.71;
    glare.opacity=.55-q*.377;
    golden.color.copy(glowBulbs).multiplyScalar((1-q*.763)*(1+.11*sin(3*t)));
    jewel.color.copy(stars).multiplyScalar(1-q*.76);
    fireM.uniforms.time.value=t;
    fireM.uniforms.amount.value=(1-q*.986)*(morning?.55:1);
    opal.color.setHex(0xffdd9d).multiplyScalar((1-q)**2*2.335+.013);
    plane.rotation.z=.147+.041*sin(t*1.64);
    railway(t,status);
    for(const {mesh,flakes,w} of drifts){
      flakes.forEach(([x,y,k],i)=>{
        const r=.003+.017*k;
        temp.position.set((x-.5)*w*.94+.021*sin(t+i),3.07-1.945*((y+t*(.095+.145*k))%1),-.011);
        temp.rotation.set(0,0,0);temp.scale.set(r,r,1);temp.updateMatrix();mesh.setMatrixAt(i,temp.matrix);
      });
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  update(0,0,{});
  return {group:set,points,start,bounds,obstacles,trackPoint,update};
};
