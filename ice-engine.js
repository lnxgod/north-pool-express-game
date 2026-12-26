// No. 24. Wheel tread centres are 1.82 m apart. The driving gear
// turns with the distance covered, even as the driver shuts off the steam.
window.buildIceEngine = function buildIceEngine(T, glow) {
  'use strict';
  const {sin,cos,min,max,PI}=Math, Q=PI/2, TAU=PI*2;
  const rig=new T.Group(),V=(...a)=>new T.Vector3(...a);
  let seed=174;
  const rnd=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const paint=(w,h,draw)=>{
    const c=document.createElement('canvas');c.width=w;c.height=h;
    draw(c.getContext('2d'),w,h);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    return tex;
  };
  // Build the finish maps once. Fine grain breaks up the probe reflections,
  // while the larger patches of soot stay legible from the chase camera.
  const wear=paint(256,256,(g,w,h)=>{
    const layer=document.createElement('canvas');
    g.fillStyle='#cacaca';g.fillRect(0,0,w,h);
    for(const [n,alpha] of [[8,.43],[24,.32],[64,.23],[256,.16]]){
      layer.width=layer.height=n;
      const ctx=layer.getContext('2d'),pixels=ctx.createImageData(n,n);
      for(let i=0;i<pixels.data.length;i+=4){
        const v=130+125*rnd();
        pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;
        pixels.data[i+3]=255;
      }
      ctx.putImageData(pixels,0,0);
      g.globalAlpha=alpha;g.drawImage(layer,0,0,w,h);
    }
    g.globalAlpha=1;
    for(let i=0;i<530;i++){
      g.fillStyle=i%3?'#fffb':'#62534e77';
      g.fillRect(rnd()*w,rnd()*h,.4+rnd(),1+19*rnd()**4);
    }
  });
  wear.colorSpace=T.NoColorSpace;
  const patina=paint(256,256,(g,w,h)=>{
    g.fillStyle='#fff';g.fillRect(0,0,w,h);
    g.globalAlpha=.35;g.drawImage(wear.image,0,0);g.globalAlpha=1;
    // Water collects along panel joints, with a narrow polished lip.
    const edge=g.createLinearGradient(0,0,0,h);
    for(const [a,c] of [[0,'#fff9'],[.016,'#391d0c40'],[.1,'#34291e00'],[.8,'#19253200'],[.978,'#19253255'],[1,'#ffebbd9a']])edge.addColorStop(a,c);
    g.fillStyle=edge;g.fillRect(0,0,w,h);
    for(let i=0;i<145;i++){
      const x=rnd()*w,y=rnd()*h,length=2+18*rnd()**3;
      g.fillStyle=i%3?'#8e502312':'#35221536';
      g.fillRect(x,y,.6+rnd()*2,length);
      g.fillStyle='#ffebb563';g.fillRect(x+.7,y,.55,length*.85);
    }
  });
  const metal=new T.MeshStandardMaterial({map:patina,roughnessMap:wear,bumpMap:wear,bumpScale:.003,
    vertexColors:true,metalness:.51,roughness:.53,envMapIntensity:.69});
  const dull=new T.MeshStandardMaterial({map:patina,vertexColors:true,roughness:.91,envMapIntensity:.51});
  const shine=new T.MeshStandardMaterial({roughnessMap:wear,vertexColors:true,metalness:.83,roughness:.325,envMapIntensity:.87});
  const teal=0x11546a,black=0x101a24,red=0x9e2319,iron=0x354457,brass=0xf1ad53,
        copper=0xbf6733,steel=0x9baec0, snow=0xd9ebff,wood=0x582b1c;
  const tail=new T.MeshBasicMaterial({color:new T.Color(2.3,.18,.022)});
  const ember=new T.MeshBasicMaterial({color:new T.Color(4,1.68,.36)});
  const lamp=new T.MeshBasicMaterial({color:new T.Color(6,4,1.7)});
  const box=new T.BoxGeometry(), cyl=new T.CylinderGeometry(1,1,1,36);
  const pin=new T.CylinderGeometry(1,1,1,8),oval=new T.SphereGeometry(1,18,10);
  const stud=new T.IcosahedronGeometry(1,0),quad=new T.PlaneGeometry();
  const packets=new Map(),obj=new T.Object3D(),col=new T.Color();
  function part(geo,m,x=0,y=0,z=0,w=1,h=1,l=1,rx=0,ry=0,rz=0){
    const mat=typeof m!=='number'?m:m===snow||m===wood?dull:m===brass||m===steel?shine:metal;
    if(!packets.has(mat))packets.set(mat,[]);
    const color=col.set(typeof m==='number'?m:0xffffff).clone();
    obj.position.set(x,y,z);obj.scale.set(w,h,l);obj.rotation.set(rx,ry,rz);obj.updateMatrix();
    packets.get(mat).push({geo,color,tr:obj.matrix.clone()});
  }
  // Pack static parts by finish, keeping the rods and wheels separate.
  function bake(parent){
    const vec=V(),nm=new T.Matrix3();
    for(const [mat,items] of packets){
      const count=items.reduce((n,a)=>n+a.geo.attributes.position.count,0);
      const xyz=new Float32Array(count*3),normal=xyz.slice(),colors=xyz.slice(),uv=new Float32Array(count*2),indices=[];
      let off=0;
      for(const {geo,color,tr} of items){
        const a=geo.attributes;
        nm.getNormalMatrix(tr);
        for(let i=0;i<a.position.count;i++){
          const j=off+i;
          vec.fromBufferAttribute(a.position,i).applyMatrix4(tr).toArray(xyz,j*3);
          vec.fromBufferAttribute(a.normal,i).applyNormalMatrix(nm).toArray(normal,j*3);
          color.toArray(colors,j*3);
          if(a.uv){uv[j*2]=a.uv.getX(i);uv[j*2+1]=a.uv.getY(i)}
        }
        if(geo.index){for(const i of geo.index.array)indices.push(off+i)}
        else for(let i=0;i<a.position.count;i++)indices.push(off+i);
        off+=a.position.count;
      }
      const g=new T.BufferGeometry();
      for(const [key,arr] of Object.entries({position:xyz,normal,color:colors,uv}))g.setAttribute(key,new T.BufferAttribute(arr,arr===uv?2:3));
      g.setIndex(indices);parent.add(new T.Mesh(g,mat));
    }
    packets.clear();
  }
  const beam=(m,...a)=>part(box,m,...a);
  const shaft=(m,x,y,z,r,h,rx=0,rz=0)=>part(r<.07?pin:cyl,m,x,y,z,r,h,r,rx,0,rz);
  const bead=(m,x,y,z,r)=>part(stud,m,x,y,z,r,r,r);
  const rim=(m,x,y,z,r,t,rx=0,ry=0)=>part(new T.TorusGeometry(r,t,6,36),m,x,y,z,1,1,1,rx,ry);
  // A continuous, wind-scoured cap instead of rows of overlapping spheres.
  // Let the thin inner edge of the snow disappear into the roof planks.
  function drifts(halfWidth,halfLength,centre,top,bend){
    const g=new T.PlaneGeometry(halfWidth*2,halfLength*2,36,Math.ceil(halfLength*20)).rotateX(-Q);
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),dx=halfWidth-Math.abs(x),dz=halfLength-Math.abs(z);
      const edge=dx/(.43+.116*sin(z*4+x)+.052*cos(z*11-x));
      const end=dz/(1.13+.21*cos(6*x+z)+.133*sin(14*x-z));
      const bank=max(0,1-min(edge,end)**2)*min(1,max(0,min(dx,dz)*12));
      p.setY(i,top-bend*x*x-.023+bank*(.089+.014*sin(7*x+4*z)+.024*rnd()));
    }
    g.computeVertexNormals();
    part(g,snow,0,0,centre);
  }
  // Two shared textures. The rear cab stays transparent so its actual
  // gauges and fire show through. Coach glazing uses the existing lamp batch.
  function glazing(cab){
    return paint(128,160,(g,w,h)=>{
      const glass=g.createRadialGradient(62,62,6,64,78,98);
      const tones=cab?['#fff5cf05','#f6bc640f','#64819649','#3e586e9b']:
        ['#ffefd2','#ffd299','#cb7a3b','#562b21'];
      tones.forEach((c,i)=>glass.addColorStop([0,.49,.84,1][i],c));
      g.fillStyle=glass;g.fillRect(0,0,w,h);
      const glint=g.createLinearGradient(0,0,w,h*.5);
      for(const [a,c] of [[0,'#b7e6ff00'],[.28,'#a8e0ff26'],[.3,'#fff4'],[.38,'#b9e0ff03'],[.61,'#b4ddff00'],[.63,'#fff2'],[1,'#fff0']])glint.addColorStop(a,c);
      g.fillStyle=glint;g.fillRect(0,0,w,h);
      for(let i=0;i<1350;i++){
        const x=rnd()*w,y=rnd()*h;
        if(min(x,w-x,y,h-y)>rnd()**3*30)continue;
        g.fillStyle=i%4?'#d3ecff57':'#f6faffb0';
        g.fillRect(x,y,1+rnd(),1+9*rnd()**5);
      }
    });
  }
  function pipe(m,r,path){
    part(new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p=>V(...p))),path.length*3,r,7),m);
  }
  function light(color,x,y,z,size,opacity){
    const sprite=new T.Sprite(new T.SpriteMaterial({color,map:glow,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    sprite.scale.set(size,size,1);sprite.position.set(x,y,z);rig.add(sprite);return sprite;
  }
  const plaque=new T.MeshBasicMaterial({map:paint(640,202,(g,w,h)=>{
    g.fillStyle='#0f2932';g.fillRect(0,0,w,h);
    g.strokeStyle='#d59142';g.lineWidth=10;g.strokeRect(6,6,w-12,h-12);
    g.fillStyle='#ffe19c';g.textAlign='center';g.font='bold 134px Georgia';g.fillText('24',320,147);
    for(const x of [111,529])for(let i=0;i<8;i++){
      g.save();g.translate(x,102);g.rotate(i*PI/4);g.beginPath();g.moveTo(-13,0);g.lineTo(0,i%2?42:68);g.lineTo(13,0);g.fill();g.restore();
    }
  })});
  const wheels=[],rods=[];
  const axles=[-2.08,-.16,1.76],small=[-4.67,-3.61,3.66,4.81];
  for(const r of [.92,.49]){
    const wheel=new T.Group();
    shaft(iron,0,0,0,.21,.31,0,Q);
    shaft(brass,.17,0,0,.158,.065,0,Q);
    rim(steel,0,0,0,r-.08,.08,0,Q);rim(black,.03,0,0,r-.164,.061,0,Q);
    rim(brass,.09,0,0,r-.115,.014,0,Q);
    for(let i=0;i<8;i++)beam(red,0,0,0,.105,.072,2*r-.28,i*PI/8);
    if(r>.5){
      shaft(red,.06,0,.43,.20,.08,0,Q);
      shaft(steel,.148,0,.43,.116,.15,0,Q);
      beam(iron,.06,0,-.558,.09,.77,.187);
    }
    bake(wheel);
    const row=r>.5?axles:small;
    for(const {geometry,material} of wheel.children){
      const batch=new T.InstancedMesh(geometry,material,row.length*2);
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
      rig.add(batch);wheels.push({batch,row,r});
    }
  }
  for(const s of [-1,1]){
    const rod=new T.Group(),arm=new T.Group();
    beam(steel,s*1.17,0,-.16,.127,.146,4.1);
    beam(red,s*1.244,0,-.16,.016,.05,3.94);
    for(const z of axles){
      shaft(iron,s*1.21,0,z,.138,.161,0,Q);
      shaft(brass,s*1.304,0,z,.077,.047,0,Q);
    }
    bake(rod);
    beam(steel,s*1.33,0,-1.74,.144,.111,3.48);
    shaft(copper,s*1.349,0,0,.115,.12,0,Q);
    bake(arm);rig.add(rod,arm);rods.push({s,rod,arm});
  }
  // Running boards, pilot, plough and couplers.
  beam(black,0,1.16,.13,1.55,.67,10.8);
  for(const z of [...small,...axles])shaft(iron,0,small.includes(z)?.49:.92,z,.127,1.87,0,Q);
  beam(black,0,1.94,-1.2,2.86,.16,7.88);
  beam(iron,0,1.57,4.18,3.05,.21,3.53);
  for(const s of [-1,1]){
    beam(brass,1.428*s,1.974,-1.2,.044,.056,7.88);
    shaft(iron,s*1.197,.989,-4,.292,1.29,Q);
    for(const z of [-4.6,-3.6,-3.4])shaft(brass,s*1.197,.989,z,.30,.057,Q);
    for(const z of [-5.18,5.57]){
      if(s===1)beam(red,0,.99,z,2.94,.35,.32);
      shaft(black,.92*s,1,z+Math.sign(z)*.1,.184,.42,Q);
      shaft(iron,.92*s,1,z+Math.sign(z)*.32,.255,.12,Q);
      for(let i=0;i<7;i++)bead(brass,s*(.1+.207*i),1.09,z+Math.sign(z)*.166,.037);
    }
    for(let i=0;i<8;i++)beam(iron,s*(.06+.168*i),.58,-5.59+.04*i,.112,.12,1.08,-.68);
    beam(brass,.655*s,.249,-5.854,1.43,.092,.12,0,-s*.235);
    for(const z of [-4.67,-3.61,3.66,4.81]){
      beam(iron,s*.664,.628,z,.12,.62,.18);
      beam(black,s*.682,.794,z,.132,.131,1.068);
    }
    for(let i=0;i<3;i++)beam(iron,s*1.32,.51+.356*i,5.26,.56,.11,.694);
    for(const z of [5,5.53])beam(black,s*1.42,.97,z,.11,1.08,.079);
  }
  // Jacketed boiler, firebox, stack and an eight-point illuminated lamp.
  shaft(teal,0,2.51,-.49,1,6.74,Q);
  shaft(black,0,2.51,-4.374,1.018,1.16,Q);
  for(const z of [-4.97,-3.79,-3.68,-2.47,-1.05,.49,2.01,2.61]){
    shaft(brass,0,2.51,z,1.037,.068,Q);
    for(let k=-8;k<=8;k++)bead(copper,sin(k*.23)*1.025,2.51+cos(k*.23)*1.025,z-.073,.037);
  }
  shaft(iron,0,2.51,-5.06,.851,.216,Q);
  rim(brass,0,2.51,-5.19,.753,.04);
  for(let i=0;i<4;i++)beam(brass,0,2.51,-5.203,.093,1.15,.082,0,0,i*PI/4);
  shaft(brass,0,2.51,-5.223,.34,.18,Q);
  shaft(lamp,0,2.51,-5.332,.29,.087,Q);
  light(0xffb43d,0,2.51,-5.428,5,.93);
  const chimney=[[.40,3.39],[.37,3.54],[.28,3.62],[.25,3.99],[.398,4.33],[.407,4.39],[.335,4.39],[.19,3.97],[0,3.8]];
  part(new T.LatheGeometry(chimney.map(([x,y])=>new T.Vector2(x,y)),36),black,0,0,-4.1);
  for(const [y,r] of [[3.58,.352],[3.94,.262],[4.32,.404],[4.381,.403]])rim(brass,0,y,-4.1,r,.026,Q);
  for(const [z,r] of [[-2.81,.305],[-.42,.48],[1.19,.36]]){
    shaft(teal,0,3.573,z,r,.61);
    part(oval,copper,0,3.84,z,r,.228,r);
    for(const y of [3.51,3.61,3.83])rim(brass,0,y,z,r,.038,Q);
    part(oval,snow,0,4.012,z,r*.83,.072,r*.91);
  }
  for(const s of [-1,1]){
    for(const y of [2.37,2.61,3.07]){
      const x=(y>3?.898:1.07)*s;
      shaft(y>3?brass:copper,x,y,-.86,.041,7.55,Q);
      for(let i=0;i<7;i++)shaft(iron,x,y,-4.54+i*1.113,.062,.081,Q);
    }
    pipe(copper,.063,[[.27*s,3.69,1.2],[.72*s,3.52,1.2],[1.01*s,3.11,1.26],[1.11*s,2.286,1.28],[1.21*s,2.17,2.77]]);
    pipe(brass,.078,[[1.23*s,1,-4.01],[1.27*s,2.15,-4.09],[.71*s,3.17,-4.12]]);
  }
  // Open back of the driver's cab. The fire and gauges show through the
  // windows of the rear bulkhead. The roof has a clerestory and snow cap.
  const brakeLights=[];
  beam(wood,0,2.87,2.873,2.81,2.46,.135);
  beam(teal,0,2.004,5.6,2.94,.847,.173);
  for(const y of [1.69,2.36,3.94])beam(brass,0,y,5.709,2.94,.052,.038);
  for(let j=0;j<11;j++){
    const x=j*.266-1.33;
    beam(wood,x,1.688,4.09,.25,.046,2.896);
    for(const y of [1.736,2.301])bead(brass,x,y,5.692,.03);
  }
  const brand=document.getElementById('gameMark');
  let badge;
  if(brand){
    const map=new T.Texture(brand);
    map.colorSpace=T.SRGBColorSpace;
    if(brand.complete)map.needsUpdate=true;
    else brand.addEventListener('load',()=>map.needsUpdate=true,{once:true});
    badge=new T.MeshBasicMaterial({map});
    beam(brass,0,2.19,5.739,1.014,1.016,.061);
    part(quad,badge,0,2.19,5.776,.952,.952,1);
  }else part(quad,plaque,0,2.04,5.705,1.493,.484,1);
  shaft(black,0,2.59,3.2,.88,.654,Q);
  shaft(ember,0,2.52,3.55,.475,.11,Q);
  rim(brass,0,2.52,3.615,.51,.055);
  for(let i=-3;i<=3;i++)beam(black,.13*i,2.52,3.644,.068,.962,.038);
  const fire=new T.PointLight(0xff9139,8,5.73);
  fire.position.set(0,3.01,4.25);rig.add(fire);
  const glass=new T.MeshBasicMaterial({map:glazing(true),transparent:true,depthWrite:false});
  part(quad,glass,0,3.14,5.588,1.25,1.45,1);
  for(const s of [-1,1]){
    const x=1.421*s;
    beam(teal,x,2.05,4.229,.144,.927,2.857);
    beam(teal,x,3.953,4.229,.144,.27,2.857);
    for(const z of [2.903,4.237,5.541]){
      beam(teal,x,3.13,z,.165,1.651,.226);
      for(let i=0;i<7;i++)bead(copper,1.51*s,2.63+.18*i,z,.039);
    }
    for(const z of [3.567,4.887]){
      part(quad,glass,x,3.16,z,1.161,1.282,1,0,Q*s);
      beam(brass,x,3.44,z,.119,.047,1.27);
      beam(brass,x,3.16,z,.055,1.39,.052);
      for(const y of [2.534,3.799])beam(brass,x,y,z,.16,.062,1.21);
    }
    for(const y of [1.771,2.468,4.03])beam(brass,1.514*s,y,4.209,.057,.052,2.93);
    part(quad,plaque,1.513*s,2.11,4.24,1.423,.463,1,0,Q*s);
    beam(black,s*1.34,3.229,5.596,.284,1.838,.127);
    beam(teal,s*.682,3.209,5.613,.09,1.673,.13);
    beam(brass,s*.625,3.209,5.647,.044,1.673,.077);
    beam(copper,s*.918,3.41,5.63,.657,.057,.071);
    part(quad,glass,s*.95,3.14,5.59,.546,1.47,1);
    beam(brass,s*.96,2.447,5.711,.574,.047,.079);
    shaft(brass,s*1.212,2.68,5.754,.044,2.14);
    for(const y of [1.67,2.47,3.71])bead(brass,s*1.212,y,5.754,.068);
    shaft(black,s*1.064,2.11,5.77,.198,.224,Q);
    rim(brass,s*1.064,2.11,5.91,.17,.036);
    part(oval,tail,s*1.064,2.11,5.902,.145,.145,.083);
    // Cast lamp hoods and outboard grab rails stand clear of the cab wall.
    beam(black,s*1.064,2.309,5.855,.431,.064,.334,.14);
    beam(brass,s*1.064,2.29,6.017,.439,.045,.043);
    shaft(brass,s*1.599,2.022,5.343,.042,1.45);
    for(const y of [1.31,2.733])beam(iron,s*1.493,y,5.343,.279,.087,.094);
    brakeLights.push(light(0xff4415,s*1.064,2.11,6,2.03,.69));
    shaft(ember,s*1.16,3.032,4.302,.123,.471);
    for(const y of [2.795,3.26])shaft(brass,s*1.16,y,4.302,.187,.08);
    light(0xff881d,s*1.16,3.032,4.387,1.92,.51);
    for(const z of [3.64,3.927]){
      const k=z>3.8?.319:.717;
      shaft(brass,k*s,3.32,z,.164,.124,Q);
      shaft(lamp,k*s,3.32,z+.07,.132,.023,Q);
      beam(black,k*s,3.33,z+.087,.019,.179,.017,0,0,s*.79);
      pipe(copper,.036,[[k*s,3.32,z],[s*k,3.54,z-.292],[k*s,3.59,2.98]]);
    }
    for(let j=0;j<18;j++)bead(brass,s*(.035+j*.082),3.963,5.828,.027);
    // Walnut seat boxes and bright valve handles against the dark cab.
    beam(wood,s*1.106,1.981,4.812,.49,.54,.74);
    beam(red,s*1.106,2.281,4.812,.546,.1,.818);
    shaft(brass,s*1.001,2.278,3.688,.062,1.21);
    rim(red,s*1.001,2.897,3.724,.174,.031);
    for(let i=0;i<3;i++)beam(red,s*1.001,2.897,3.724,.033,.312,.035,0,0,i*PI/3);
    bead(brass,s*1.001,2.897,3.724,.061);
  }
  beam(teal,0,3.992,5.663,3.021,.235,.243);
  bake(rig);
  const throttle=new T.Group();
  shaft(brass,0,.302,0,.041,.604);
  shaft(red,0,.595,0,.067,.345,0,Q);
  bake(throttle);throttle.position.set(.858,2.426,4.221);rig.add(throttle);
  function roof(x){return 4.287-.087*x*x}
  for(let i=-8;i<=8;i++){
    const x=i*.196;
    beam(black,x,roof(x),4.247,.206,.189,3.259,0,0,-x*.174);
    beam(brass,x,roof(x),5.891,.206,.066,.052,0,0,-x*.174);
    beam(teal,x,roof(x)+.097,4.231,.205,.058,3.242,0,0,-x*.174);
    beam(black,x,roof(x)-.131,5.723,.207,.179,.215,0,0,-x*.174);
  }
  drifts(1.655,1.607,4.231,4.413,.087);
  for(const s of [-1,1]){
    beam(brass,1.661*s,4.077,4.245,.059,.075,3.315);
    for(let j=0;j<17;j++){
      const z=-4.791+j*.425;
      const drift=.56+.24*sin(z*3.1+s)+.20*sin(z*6.3);
      part(oval,snow,(1.206+.033*sin(2.97*z))*s,2.018,z,.072+.179*drift,.013+.068*drift,.269+rnd()*.069);
      if(j%4===0){
        shaft(brass,1.34*s,2.157,z,.022,.349);
        bead(brass,1.34*s,2.318,z,.049);
      }
    }
    shaft(brass,1.34*s,2.318,-1.385,.026,6.862,Q);
    shaft(brass,.854*s,4.412,4.252,.034,2.859,Q);
    for(const z of [3,4.227,5.51])shaft(brass,.854*s,4.336,z,.052,.193);
  }
  beam(black,0,4.416,4.242,1.374,.162,1.424);
  for(let i=0;i<7;i++){
    const z=3.634+i*.206;
    beam(copper,0,4.546,z,1.193,.064,.136,-.57);
    beam(ember,0,4.511,z-.08,1.067,.016,.051);
  }
  for(const s of [-1,1])beam(brass,.645*s,4.51,4.242,.075,.05,1.476);
  bake(rig);

  // Billowing exhaust and wheel steam. Keep the exhaust low-contrast and
  // disperse it behind the stack, away from the driver's view of the rails.
  const smoke=paint(128,128,g=>{
    for(let i=0;i<278;i++){
      const a=rnd()*TAU,r=43*rnd()**.7,x=64+r*sin(a),y=64+r*cos(a);
      const grad=g.createRadialGradient(x,y,0,x,y,9+14*rnd());
      grad.addColorStop(0,'rgba(238,247,255,.34)');grad.addColorStop(1,'rgba(205,223,255,0)');
      g.fillStyle=grad;g.fillRect(x-24,y-24,48,48);
    }
  });
  const exhaust=Array.from({length:28},(_,i)=>{
    const p=new T.Sprite(new T.SpriteMaterial({map:smoke,transparent:true,depthWrite:false}));
    rig.add(p);
    const side=i<14?0:i%2?1:-1;
    p.material.color.set(side?0xddefff:0x8ea7bd);
    return {p,side,phase:side?Math.floor((i-14)/2)/7:i/14,spin:rnd()*TAU,low:(i&2)!==0};
  });
  let whistleAt=-9;
  const steam=[];
  rig.userData.blowWhistle=t=>{whistleAt=t};
  const sparks=new T.InstancedMesh(new T.IcosahedronGeometry(1),ember,62);
  sparks.frustumCulled=false;rig.add(sparks);
  rig.userData.animate=(t,f,d)=>{
    const speed=max(0,f.speed||0),power=f.boosting?1:f.throttle||0,brake=+!!f.braking;
    const dry=1-min(1,(f.sink||0)*1.54);
    fire.intensity=dry*(7+power*4+sin(t*11)+.61*sin(t*24));
    ember.color.setRGB(4*dry,.98*dry,.22*dry);
    tail.color.setRGB(.911+brake*6,.054+.16*brake,.021);
    brakeLights.forEach(l=>{
      l.material.opacity=.48+.52*brake;
      l.scale.setScalar(1.31+brake*1.73);
    });
    throttle.rotation.x=.67-power*1.16;
    const angle=(r,side)=>-d/r+(side===1?0:Q);
    obj.scale.set(1,1,1);
    for(const {batch,row,r} of wheels){
      let i=0;
      for(const side of [-1,1]){
        obj.rotation.set(angle(r,side),0,side<0?PI:0);
        for(const z of row){
          obj.position.set(.91*side,r,z);obj.updateMatrix();
          batch.setMatrixAt(i++,obj.matrix);
        }
      }
      batch.instanceMatrix.needsUpdate=true;
    }
    for(const {s,arm,rod} of rods){
      const a=angle(.92,s);
      rod.position.set(0,.92-.43*sin(a),.43*cos(a));
      arm.position.copy(rod.position);arm.position.z-=.16;
      arm.rotation.x=Math.atan2(.989-arm.position.y,arm.position.z+3.54);
      arm.scale.z=(arm.position.z+3.54)/(3.48*cos(arm.rotation.x));
    }
    // The same seven wisps per cylinder skim the lake as the engine leaves
    // the ramp. Use the continuous regulator here, not the boost threshold.
    const lake=f.rail===false?max(0,1-(f.rise||0)/.26):0;
    const jet=lake*min(1,speed/12)*min(1,1.3*(f.throttle??power));
    const drift=jet*((f.wind||0)*.72-(f.vx||0)*.5+.14*sin(t*1.9));
    for(const {p,side,phase,spin,low} of exhaust){
      const age=(phase+t*(side?1.25:.89)+(side>0?lake/14:0))%1;
      const size=side?.48+age*1.52:.54+age*(2.77+.41*sin(spin));
      const z=(side?-4.03:-4.1)+min(10.5,speed*.68)*age;
      if(side&&jet>.02){
        // The outboard jets fan down first. Alternate flat ribbons with
        // curling tips and let the crosswind carry both behind the rods.
        const curl=sin(spin+age*5.6),spread=1-(1-min(1,age*4))**2;
        const fan=jet*spread;
        const x=1.32+age*1.14+fan*((low?.88:.54)+.19*curl);
        const y=.68+age*.48-fan*(low?.53+.28*age:.38-.16*curl);
        p.position.set(side*x+age*drift,y,z);
        p.scale.set(size*(1.14+fan*(low?.86:.41)),size*(1-fan*(low?.51:.16)),1);
        p.material.rotation=side*(.1-age*.18)+curl*(low?.09:.37);
        p.material.opacity=dry*sin(age*PI)*(.121*(.7+brake+power)+fan*(low?.118:.056));
        continue;
      }
      p.position.set(side?side*(1.32+age*1.14):sin(spin)*age*.93,side?.68+age*.48:4.336+age*3.31,z);
      p.scale.set(size*1.14,size,1);
      p.material.rotation=spin+age*1.6;
      p.material.opacity=dry*sin(age*PI)*(side?.121*(.7+brake+power):.153+.142*power);
    }
    for(let i=0;i<steam.length;i++){
      const p=steam[i],age=(t-whistleAt-i*.038)/.93;
      p.visible=age>0&&age<1;
      if(!p.visible)continue;
      const size=.33+age*2.75;
      p.position.set(.45+sin(i*3.79)*age*.64,4.12+age*(6.58-age*2.76),1.16+speed*.52*age*age);
      p.scale.set(size,size*1.18,1);p.material.rotation=i+age*1.43;
      p.material.opacity=.59*sin(PI*age**.57);
    }
    const scrape=min(1,brake*.7+(f.slip||0));
    sparks.visible=scrape>.12&&speed>.8&&dry>.1;
    if(sparks.visible){
      for(let i=0;i<sparks.count;i++){
        const age=(i*.719+t*(2.11+(i%4)*.31))%1,side=i%2?1:-1;
        const stretch=scrape*(1-age);
        obj.position.set(side*(1.01+age*(.94+.63*sin(i))),.048+age*(1-age)*(.88+.67*cos(i)),i%5-1+age*speed*.34);
        obj.scale.set(.012*stretch,.019*stretch,.188*stretch);
        obj.rotation.set(-.19,.13*side,0);obj.updateMatrix();sparks.setMatrixAt(i,obj.matrix);
      }
      sparks.instanceMatrix.needsUpdate=true;
    }
  };
  // In the short trip the camera follows the whole consist. Build one
  // lacquered coach and share its geometry and materials with the second.
  // The two bodies have separate suspension and follow the coupler ahead.
  rig.userData.attachCoaches=scene=>{
    for(let i=0;i<11;i++){
      const p=new T.Sprite(new T.SpriteMaterial({map:smoke,color:0xd1eaff,transparent:true,depthWrite:false}));
      p.visible=false;rig.add(p);steam.push(p);
    }
    const coach=new T.Group(),body=new T.Group(),bogies=new T.Group();
    coach.add(bogies,body);
    const burgundy=0x911427,cranberry=0xc32d29;
    const warm=new T.MeshBasicMaterial({map:glazing(false),color:new T.Color(2.04,1.21,.58)});
    const holly=new T.MeshBasicMaterial({color:new T.Color(.16,2.14,.92)});
    const lens=new T.MeshBasicMaterial({color:new T.Color(5,.1,.035)});
    beam(black,0,.94,0,2.59,.30,6.12);
    beam(iron,0,.86,0,.37,.26,6.94);
    for(const s of [-1,1]){
      beam(iron,s*1.22,.71,0,.09,.18,5.92);
      for(const j of [-1,1]){
        beam(black,s*1.08,.51,j*1.88,.34,.23,1.64);
        for(const z of [j*1.35,j*2.41]){
          shaft(iron,s*.91,.462,z,.458,.186,0,Q);
          shaft(steel,s*1.023,.462,z,.395,.063,0,Q);
          shaft(black,s*1.062,.462,z,.31,.045,0,Q);
          // Eight flats on the exposed axle nuts.
          part(pin,brass,s*1.257,.462,z,.13,.093,.13,0,0,Q);
        }
        for(let i=0;i<3;i++)beam(brass,s*1.41,.66+i*.118,j*2.79,.22,.054,.57);
      }
    }
    bake(bogies);
    beam(burgundy,0,2.175,0,2.88,2.31,5.97);
    const bonnet=new T.CylinderGeometry(.14,.257,.094,10);
    for(const s of [-1,1]){
      beam(teal,s*1.442,1.42,0,.035,.38,5.93);
      for(const y of [1.067,1.227,1.61,1.872,3.13,3.224]){
        beam(brass,s*1.47,y,0,.055,.047,6.05);
        beam(brass,0,y,s*3.008,2.93,.046,.05);
      }
      beam(black,0,2.145,s*3.034,.91,1.94,.148);
      beam(wood,0,2.158,s*3.12,.787,1.89,.063);
      beam(warm,0,2.49,s*3.161,.57,.788,.043);
      beam(brass,0,1.257,s*3.158,.852,.065,.086);
      // Projecting vestibule and paired rails, inside the coupler clearance.
      beam(iron,0,1.064,s*3.133,2.26,.152,.315);
      beam(brass,0,1.119,s*3.288,2.25,.046,.036);
      beam(teal,0,3.132,s*3.135,1.31,.12,.299);
      beam(brass,0,3.169,s*3.282,1.344,.06,.04);
      for(const j of [-1,1]){
        shaft(brass,j*.54,1.721,s*3.212,.039,1.148);
        beam(iron,j*.54,2.306,s*3.118,.092,.087,.253);
        beam(iron,j*.855,.912,s*3.081,.111,.347,.304,-.68*s);
        beam(copper,j*.358,2.171,s*3.166,.038,1.812,.037);
        for(const y of [1.348,1.945,2.992])bead(brass,j*.357,y,s*3.195,.036);
        beam(black,j*.962,2.43,s*3.013,.74,1.146,.063);
        beam(warm,j*.962,2.43,s*3.051,.61,.99,.059);
        beam(wood,j*.962,2.609,s*3.097,.642,.044,.035);
        beam(wood,j*.962,2.43,s*3.097,.038,.995,.035);
        beam(brass,j*.962,1.924,s*3.081,.757,.048,.096);
        beam(brass,j*.962,2.957,s*3.067,.73,.029,.054);
        beam(brass,j*1.41,2.191,s*3.046,.064,2.21,.098);
        shaft(brass,j*1.257,1.574,s*3.09,.145,.223,Q);
        shaft(lens,j*1.257,1.574,s*3.226,.114,.057,Q);
        // Corner lanterns project beyond the windows under flared brass caps.
        const x=j*1.615,z=s*2.868;
        beam(iron,j*1.56,2.503,z,.396,.085,.189);
        part(pin,warm,x,2.698,z,.097,.305,.097);
        part(pin,brass,x,2.563,z,.132,.069,.132);
        part(bonnet,brass,x,2.883,z,.67,1,.67);
        part(pin,iron,x,3.149,z,.034,.465,.034);
      }
      for(let i=0;i<5;i++){
        const z=(i-2)*1.088;
        beam(black,s*1.47,2.49,z,.087,1.134,.917);
        beam(warm,s*1.522,2.49,z,.044,.987,.801);
        beam(copper,s*1.551,2.676,z,.054,.045,.866);
        beam(brass,s*1.555,2.48,z,.027,1.036,.036);
        beam(wood,s*1.53,1.93,z,.14,.078,.973);
        beam(brass,s*1.48,1.42,z,.036,.214,.215,PI*.25);
        // Raised pilasters cast a narrow dark line between the bright panes.
        if(i<4){
          beam(teal,s*1.495,2.503,z+.544,.122,1.195,.111);
          beam(brass,s*1.562,2.503,z+.544,.028,1.199,.038);
        }
        for(const j of [-1,1])beam(cranberry,s*1.549,2.694,z+j*.363,.046,.659,.084,j*.146);
        if(i!==1){
          // Travellers in silhouette behind the frosted glass.
          const face=z+(i%2?.14:-.147),h=i===2?2.21:2.317;
          part(stud,wood,s*1.548,h,face,.022,.177,.148);
          part(stud,wood,s*1.548,1.999,face,.026,h-2.041,.297);
        }
      }
      // Glass bulbs follow the swags along both eaves.
      for(let i=0;i<26;i++){
        const z=(i-12.5)*.231;
        bead(i%5===1?holly:i%5===3?lens:lamp,s*1.545,3.265-.15*Math.abs(sin(z*1.102)),z,.071);
      }
    }
    for(let i=-7;i<=7;i++){
      const x=i*.204,y=3.677-.14*x*x,r=-.28*x;
      beam(teal,x,y,0,.22,.174,6.21,0,0,r);
      for(const s of [-1,1]){
        beam(brass,x,y,s*3.122,.218,.125,.062,0,0,r);
      }
    }
    drifts(1.519,3.091,0,3.764,.14);
    beam(burgundy,0,3.786,0,1.39,.242,4.676);
    for(const s of [-1,1]){
      // Low clerestory vents flank the compass and leave the badge clear.
      const vent=s*1.831;
      part(pin,brass,0,3.947,vent,.243,.075,.243);
      part(pin,black,0,4.035,vent,.171,.114,.171);
      part(bonnet,copper,0,4.133,vent);
      beam(brass,s*.724,3.89,0,.09,.082,4.782);
      beam(copper,s*.628,3.913,0,.026,.02,4.61);
      beam(brass,0,3.89,s*2.368,1.526,.081,.073);
      beam(brass,s*1.56,3.391,0,.063,.121,6.31);
      for(let i=0;i<11;i++){
        const z=(i-5)*.408;
        beam(warm,s*.714,3.80,z,.046,.112,.323);
        bead(brass,s*.623,3.926,z,.027);
      }
      for(const z of [.4,1.38,2.28])beam(copper,0,3.947,s*z,1.32,.057,.081);
    }
    // A compass rose on the roof reads even from high above the ice.
    for(let i=0;i<4;i++){
      beam(brass,0,3.983,0,.063,.038,i%2?.785:1.16,0,i*PI*.25);
      for(const j of [-1,1]){
        const a=i*Q;
        beam(lamp,.235*sin(a),4.002,.235*cos(a),.043,.03,.493,0,a+j*.18);
      }
    }
    shaft(warm,0,4.026,0,.128,.044);
    // A pine wreath, berries and ribbon frame the last door.
    for(let j=0;j<27;j++){
      const a=TAU*j/27,x=.412*sin(a),y=2.243+.412*cos(a);
      bead(j%3?0x126545:0x1e8957,x,y,3.21,.131);
      if(!(j%3))bead(j%2?brass:lens,x,y,3.319,j%2?.047:.038);
    }
    for(const s of [-1,1]){
      part(stud,cranberry,.171*s,2.666,3.317,.217,.135,.084,0,0,s*.337);
      beam(red,s*.133,2.54,3.305,.092,.342,.061,0,0,s*.481);
    }
    bead(brass,0,2.651,3.362,.082);
    bake(body);
    const follower=coach.clone();
    if(badge){
      // The coaches hide the cab plaque. Repeat it on the last roof.
      beam(brass,0,4.081,0,1.28,.052,1.28);
      part(quad,badge,0,4.112,0,1.193,1.193,1,-Q);
      bake(follower.children[1]);
    }
    scene.add(coach,follower);
    for(const s of [-1,1]){
      const light=new T.Sprite(new T.SpriteMaterial({
        color:0xff341c,map:glow,opacity:.62,depthWrite:false,blending:T.AdditiveBlending
      }));
      light.position.set(s*1.257,1.574,3.28);light.scale.setScalar(1.39);
      follower.children[1].add(light);
    }
    const hitch=V(),forward=V(),cars=[coach,follower];
    return (behind,t,speed,sample)=>{
      for(const c of cars)c.visible=behind;
      if(!behind)return;
      hitch.set(0,0,6.27).applyQuaternion(rig.quaternion).add(rig.position);
      const rolling=min(1,speed/12);
      for(let i=0;i<cars.length;i++){
        const c=cars[i],start=hitch.z;
        const p=sample(start+6.58);
        forward.set(p.x-hitch.x,p.y-hitch.y,6.58).normalize();
        c.position.copy(hitch).addScaledVector(forward,3.29);
        c.rotation.set(-Math.asin(forward.y),Math.atan2(forward.x,forward.z),0,'YXZ');
        const phase=t*3.65-1.46*i,shift=sin(phase)+.26*sin(phase*1.85);
        const shell=c.children[1];
        shell.rotation.z=.045*shift*rolling;
        shell.position.set(-.062*shift*rolling,.036*cos(phase*2)*rolling,0);
        hitch.addScaledVector(forward,6.58);
      }
    };
  };
  rig.userData.animate(0,{},0);
  return rig;
};
