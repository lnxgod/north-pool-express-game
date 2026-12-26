// The valley is laid out once in railway metres. Meshes share world-space
// sampling at the edges of each section; only the nearby sections are drawn.
window.buildLineLandscape = function buildLineLandscape(T,glow,route,camera) {
  'use strict';
  const land=new T.Group(), sections=[], waves={value:0};
  const {sin,cos,abs,PI,max,min,pow}=Math;
  const sat=x=>min(1,max(0,x)), ease=x=>sat(x)**2*(3-2*sat(x));
  const band=(s,a,b,fade)=>ease((s-a+fade)/fade)*ease((b-s+fade)/fade);
  const mix=(a,b,t)=>a+(b-a)*t;
  let seed=8719;
  const rnd=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const centers=[[0,100],[745,850],[1278,1322],[2130,2250],[3510,3660],[4083,4127],[4770,4900]];
  const riverY=min(route.y(1700),route.y(1855),route.y(2010))-22.5;
  const span=96;
  const row=s=>{
    const pass=band(s,2790,3370,210),trestle=band(s,1700,2010,9);
    const tunnel=band(s,2990,3260,17);
    const firs=band(s,630,1620,110)+band(s,3500,4310,110);
    const towns=band(s,-150,540,80)+band(s,2090,2520,75);
    const lake=band(s,4600,5800,250);
    let yard=0;
    for(const [a,b] of centers)yard=max(yard,band(s,a-6,b+6,24));
    return {s,pass,trestle,tunnel,firs,towns,lake,yard,
      x:route.x(s),y:route.y(s),clear:6.7+yard*7.8+tunnel*1.6};
  };
  function surface(r,x){
    const {s,y,pass,trestle,tunnel,yard,lake,towns}=r;
    const w=abs(x);
    const rings=sin(s*.061+x*.052)+sin(s*.173-x*.219)*.58+cos(s*.313+x*.19)*.25;
    const undulation=.108*cos(s*1.73+x*1.54)+.122*sin(s*.52+x*.77)+.15*cos(s*.26-x*.37);
    const bank=ease((w-2.5)/4)*(1-yard);
    const mound=bank*(.61+.24*rings+undulation);
    const swell=ease((w-11-yard*5)/26)*(1.9+1.6*rings+.7*undulation)*(1-.71*towns);
    const skyline=pow(ease((w-22)/74),1.2)*(16+12*sin(.029*s+x*.01)+4*rings+undulation);
    const crag=pass*ease((w-7.8)/(11+6*sin(s*.046)+13*(1-tunnel)))*(17+12*tunnel+5.4*rings+3.2*undulation);
    const hill=skyline+swell+mound+crag;
    const shore=lake*ease((w-6-9*yard)/13);
    const upland=y+mix(hill,-1.3+.42*rings+skyline*ease((w-48)/34),shore);
    if(!trestle)return upland;
    const bend=x-7*sin(.045*s);
    const wall=8*ease((abs(bend)-6)/19)+22*ease((abs(bend)-17)/32);
    const canyon=riverY-2.3+wall+rings*2.08+undulation*2+skyline;
    return mix(upland,canyon,trestle);
  }
  const stone=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const tmp=new T.Object3D(),colour=new T.Color();
  const wood=new T.MeshLambertMaterial(), lit=new T.MeshBasicMaterial();
  const cube=new T.BoxGeometry(), quad=new T.PlaneGeometry();
  const cloud=new T.MeshBasicMaterial({map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const lod=new T.DodecahedronGeometry(1,0);
  const gable=new T.CylinderGeometry(1,1,1,3,1,false);
  const shade=new T.MeshBasicMaterial({map:glow,opacity:.79,transparent:true,depthWrite:false});
  function mesh(positions,colors,indices){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    return geo;
  }
  // Far spruces are layered bough silhouettes. Nearer pines have a second
  // crossing crown so their thickness remains visible as we pass them.
  function pineTexture(){
    const canvas=document.createElement('canvas'),w=canvas.width=384,h=canvas.height=768;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#2d2424';ctx.fillRect(185,20,14,748);
    ctx.lineCap='round';
    function stroke(color,width,x,y,X,Y){
      ctx.strokeStyle=color;ctx.lineWidth=width;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();
    }
    for(let i=0;i<164;i++){
      const v=(164-i)/164,y=12+v*614,side=i%2?-1:1;
      const reach=(12+146*pow(v,.86))*(.29+rnd()*.71);
      const sag=24+v*69;
      stroke('#142735',4,192,y,192+side*reach,y+sag*.65);
      const snow=rnd()>.17;
      for(let k=0;k<56;k++){
        const p=k/56,x=192+side*reach*p,b=y+sag*(.81*p+.17*sin(p*3.75));
        const len=(.51+v)*(.54+1.05*rnd())*(1.1-.64*p);
        stroke(k%3?'#0d2531':'#193748',2+3*len,x,b,x+side*len*14,b+len*(10+17*rnd()));
        stroke('#244153',1+2*len,x,b-1,x+side*len*11,b-4*len);
        if(snow){
          stroke('#466385',2+5*len,x,b-3,x+side*len*9,b-7*len);
          if(rnd()>.21)stroke(side<0?'#bbd8f1':'#84a9ce',1+2.8*len,x,b-5,x+side*len*9,b-10*len);
        }
      }
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    return new T.MeshBasicMaterial({map,alphaTest:.43,side:T.DoubleSide});
  }
  const wind=createWinterWind(T);
  const needles=[wind.bend(pineTexture()),wind.bend(pineTexture())];
  const bough=wind.bend(stone.clone(),0),crown=new T.PlaneGeometry(1,1,1,4);
  // Large branches in the near field project up from the silhouette.
  const limb=(()=>{
    const verts=[],cols=[],ix=[];
    function vertex(x,y,z,tone){
      verts.push(x,y,z);colour.setHex(tone).toArray(cols,cols.length);
    }
    for(let i=0;i<59;i++){
      const angle=i*2.4,level=i/59,r=(.021+.21*(1-level))*(.76+rnd()*.32),h=.19+.8*level;
      const dx=cos(angle)*r,dz=sin(angle)*r,n=verts.length/3;
      vertex(0,h+.037,0,0x203745);
      vertex(.7*dx-.18*dz,h-r*.23,.7*dz+.18*dx,0x1c3649);
      vertex(dx,h-r*.35,dz,0x233e4f);
      vertex(.7*dx+.18*dz,h-r*.23,.7*dz-.18*dx,0x1c3649);
      vertex(.59*dx,h-.015*r+.007,.59*dz,rnd()<.8?0xb0cee9:0x3f5a63);
      ix.push(n,n+4,n+1,n+1,n+4,n+2,n+2,n+4,n+3,n+3,n+4,n);
    }
    return mesh(verts,cols,ix);
  })();
  // A cold, moving river at the foot of the ravine. Bright reflected ice
  // banks narrow downstream, with a different current in each side channel.
  const stream=new T.Mesh(new T.PlaneGeometry(114,334),new T.ShaderMaterial({
    uniforms:{time:waves},transparent:false,side:T.DoubleSide,
    vertexShader:'varying vec2 p; void main(){p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
     uniform float time;
     varying vec2 p;
     void main(){
       float x=p.x+sin(p.y*.043)*7.;
       float u=p.y-time*2.6;
       float a=sin(3.7*x+sin(u*.41)*2.)*.49+sin(11.3*x+sin(u*.77)+u*.47)*.27+sin(x*8.+u*.67)*.24;
       float rim=smoothstep(8.,15.,abs(x)+a*2.);
       vec3 c=mix(vec3(.008,.052,.087),vec3(.14,.33,.49),.18+.68*pow(abs(a),4.));
       c+=vec3(.25,.43,.52)*smoothstep(.73,.92,a)*(.3+.7*rim);
       gl_FragColor=vec4(c,1.);
     }`
  }));
  stream.rotation.x=-PI/2;stream.position.set(route.x(1855),riverY,-1855);land.add(stream);
  const left=[0,1.5,2.5,3.2,4.1,5.2,6.45,7.8,9,10.5,12,14,16,18,21,24,28,33,40,51,64,82,110,152];
  const lateral=left.slice(1).reverse().map(v=>-v).concat(left);
  const earthStep=start=>start+span>2720&&start<3420?1.5:2;
  // Match the rendered triangle under each animal's feet, including bends.
  function snowHeight(s,x){
    const step=earthStep(Math.floor(s/span)*span),at=Math.floor(s/step)*step;
    const a=row(at),b=row(at+step),v=(s-at)/step;
    const dx=x+route.x(s)-mix(a.x,b.x,v);
    const i=lateral.findIndex(n=>n>=dx),lo=lateral[i-1],hi=lateral[i];
    const u=(dx-lo)/(hi-lo),y1=surface(a,hi),y2=surface(b,lo);
    return u+v<=1?surface(a,lo)*(1-u-v)+u*y1+v*y2:
      surface(b,hi)*(u+v-1)+(1-v)*y1+(1-u)*y2;
  }
  function earth(group,start){
    const xyz=[],cols=[],ix=[],w=lateral.length;
    const end=start+span,step=earthStep(start);
    for(let s=start;s<=end;s+=step){
      const r=row(s);
      for(let i=0;i<w;i++){
        const x=lateral[i],y=surface(r,x);
        const n=xyz.length/3;
        xyz.push(r.x+x,y,-s);
        if(i<w-1&&s<end)ix.push(n,n+1,n+w,n+w,n+1,n+w+1);
        const ballast=1-ease((abs(x)-1.4)/1.23);
        const ice=r.lake*ease((abs(x)-6-r.yard*10)/16)*(1-ease((abs(x)-64)/25));
        const cliff=sat(abs(surface(r,x+.5)-surface(r,x-.5))*.65);
        const frost=sat(.94-.7*cliff+sin(x*3.1+s*.78)*.06-.12*cos(s*.24+x*.93));
        colour.setHex(0xb5d4ec).multiplyScalar(.45+frost*.5);
        colour.lerp(jade,ice*.75).lerp(shale,cliff*.86).lerp(gravel,ballast*.95);
        colour.toArray(cols,cols.length);
      }
    }
    const geo=mesh(xyz,cols,ix);
    group.add(new T.Mesh(geo,stone));
  }
  const jade=new T.Color(0x146382),shale=new T.Color(0x2c3b52),gravel=new T.Color(0x39435a);
  function decorate(group,start){
    const packets=new Map();
    function put(shape,mat,c,x,y,z,a,b,d,rx=0,ry=0,rz=0){
      const key=mat.id*100000+shape.id;
      if(!packets.has(key))packets.set(key,{shape,mat,data:[]});
      tmp.position.set(x,y,z);tmp.scale.set(a,b,d);tmp.rotation.set(rx,ry,rz);
      tmp.updateMatrix();
      const data=packets.get(key).data;
      const base=data.length;
      tmp.matrix.toArray(data,base);
      colour.set(c).toArray(data,base+16);
    }
    const board=(...args)=>put(cube,wood,...args);
    function tree(r,side,range,height,near){
      const X=side*range,x=r.x+X,z=-r.s,y=surface(r,X)-.15;
      const m=needles[rnd()>.5?0:1];
      const tint=r.firs>.48||r.pass>.4?0x91bada:0xd9eaff;
      const yaw=(rnd()-.5)*.86;
      put(crown,m,tint,x,y+height*.5,z,height*.53,height,1,0,yaw);
      if(near){
        put(crown,needles[1],0xaccee3,x,y+height*.5,z,height*.52,height,1,0,yaw+PI/2);
        put(limb,bough,0xffffff,x,y,z,height,height,height,0,PI*rnd());
        put(quad,shade,0x03101f,x,y+.37,z,height*.93,height,1,-PI/2);
      }
    }
    function chalet(r,side,range){
      const w=5+rnd()*3.1,depth=w*1.17,h=(rnd()>.44?5.8:3.1)+.4*rnd();
      const x=r.x+range*side,z=-r.s,y=surface(r,side*range)-.8;
      const front=z+.5*depth;
      const rafters=0x42251e,trim=0xd9af82,powder=0xc1d8ef;
      const paint=[0x952d28,0x763322,0xb06c36,0x285452,0x314568][Math.floor(rnd()*5)];
      board(paint,x,y+h*.5,z,w,h,depth);
      board(rafters,x,y+.58,z,w+.31,.8,depth+.36);
      board(trim,x,y+h-.22,z,w+.2,.17,depth+.19);
      for(let j=1;j<h/.32;j++)board(0x503b37,x,y+j*.32,front,w,.025,.075);
      const peak=y+h+w*.46;
      put(gable,wood,paint,x,y+h+.15*w,z,w*.57,depth,.31*w,-PI/2);
      for(const a of [-1,1]){
        board(rafters,x+a*w*.49,y+h/2,front,.23,h,.25);
        for(let j=0;j<2;j++)board(j?powder:rafters,x+a*w*.283,y+h+w*.18+j*.23,z,.821*w,.28,depth+1,0,0,-a*.76);
        for(let i=1;i<9;i++){
          const rx=x+a*w*.069*i,ry=peak-i*w*.067;
          put(cube,lit,i%4?hot:red,rx,ry,front+.54,.11,.11,.12);
          put(quad,cloud,i%4?0xff990f:0xff2732,rx,ry,front+.61,1.5,1.5,1);
        }
      }
      function windowpanes(u,v,p,turn=0){
        const wx=turn?.13:1.14,wz=turn?1.14:.13;
        board(trim,u,v,p,wx+.12,1.61,wz+.12);
        put(cube,lit,rnd()>.10?hot:0x152032,u,v,p,wx*2.1*(turn?1:.46),1.42,wz*2.1*(turn?.46:1));
        board(rafters,u,v,p,turn?.33:.08,1.47,turn?.08:.33);
        board(rafters,u,v+.09,p,turn?.33:1.11,.09,turn?1.11:.33);
        board(powder,u,v-.81,p,wx+.34,.12,wz+.34);
        put(quad,cloud,0xff8b28,u-(turn?side*.2:0),v,p+(turn?0:.2),4.1,4.5,1,0,turn?-side*.94:0);
      }
      for(const a of [-1,1])for(let j=0;j<(h>5?2:1);j++){
        const level=y+h-1.56-2.41*j;
        windowpanes(x+a*w*.265,level,front+.11);
        windowpanes(x-side*w*.51,level,z+a*depth*.235,1);
      }
      windowpanes(x,y+h+.87,front+.07);
      const stack=x+w*.235;
      board(0x873f2f,stack,peak-.36,z,.79,2.1,.72);
      board(powder,stack,peak+.71,z,.98,.16,.96);
      board(0x443130,x,y+1.6,front+.08,1.14,2.61,.19);
      for(let k=0;k<3;k++)put(quad,cloud,0x49536c,stack+.41*k,peak+1.4+k,z,1.82+k,2.72+k,1,0,0,-.22);
      put(quad,shade,0x0a1626,x,y+1.09,z,3.7*w,depth*3.1,1,-PI/2);
    }
    for(const side of [-1,1]){
      for(let i=0;i<215;i++){
        const r=row(start+rnd()*span);
        const range=25+rnd()*71;
        if(r.trestle>.1&&range<42||r.lake>.38&&range<65)continue;
        tree(r,side,range,6+rnd()*16,false);
      }
      for(let i=0;i<16;i++){
        const r=row(start+i*6+2+rnd()*2);
        if(r.trestle>0||r.tunnel>0||r.lake>.66||r.towns>.5&&i%3!==0)continue;
        const h=5+rnd()*(7+r.firs*6);
        const range=r.clear+h*.255+rnd()*10;
        tree(r,side,range,h,true);
      }
      for(let i=0;i<5;i++){
        const r=row(start+(i+.5)*span/5);
        if(r.towns<.45||r.trestle>0||rnd()<.23)continue;
        chalet(r,side,r.clear+6+rnd()*5);
      }
      // Wind-cut granite above the pass, and ice-coated boulders below.
      for(let i=0;i<56;i++){
        const r=row(start+rnd()*span);
        const size=r.pass*4.9+r.trestle*3.6+.5;
        if(rnd()>.21+r.pass+r.trestle||r.lake>.47)continue;
        const w=(.46+.63*rnd())*size,h=w*(.58+1.32*rnd()),len=w*(1.1+.5*rnd());
        const p=r.clear+1+w+rnd()*18+(r.trestle>.1?7:0);
        const x=r.x+side*p,y=surface(r,side*p);
        const a=(rnd()-.5)*.42,b=.6*rnd();
        put(lod,wood,0x354154,x,y,-r.s,w,h,len,a,b);
        put(lod,wood,0xb2cde6,x,y+h*.55,-r.s,w*.93,h*.53,len*.93,a,b);
      }
    }
    for(const {shape,mat,data} of packets.values()){
      const batch=new T.InstancedMesh(shape,mat,data.length/19);
      batch.instanceColor=new T.InstancedBufferAttribute(new Float32Array(batch.count*3),3);
      for(let n=0;n<batch.count;n++){
        for(let k=0;k<16;k++)batch.instanceMatrix.array[n*16+k]=data[n*19+k];
        for(let k=0;k<3;k++)batch.instanceColor.array[n*3+k]=data[n*19+16+k];
      }
      group.add(batch);
    }
  }
  const hot=new T.Color(3.54,1.59,.45),red=new T.Color(2.22,.064,.02);
  for(let start=-span;start<5600;start+=span){
    const group=new T.Group();
    earth(group,start);
    decorate(group,start);
    sections.push({start,group});land.add(group);
  }
  const wildlife=buildLineWildlife(T,glow,route,camera,snowHeight);
  land.add(wildlife);
  land.userData.update=(f,d,t)=>{
    wind.update(t);wildlife.userData.update(f,d,t);
    waves.value=t;
    land.position.set(-route.x(d),-route.y(d),d);
    stream.visible=d>1420&&d<2070;
    for(const {start,group} of sections)group.visible=start<d+255&&start+span>d-45;
  };
  land.userData.update(null,0,0);
  return land;
};
