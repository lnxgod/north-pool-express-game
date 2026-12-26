// North Pool Express • the clockmakers’ hall
window.buildWorkshopInterior = function (T, scene) {
  'use strict';
  const {PI,sin,cos,sqrt,abs,min,max}=Math, TAU=2*PI, half=PI/2;
  const V=(...v)=>new T.Vector3(...v);
  let seed=21286;
  const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=a=>a[Math.floor(r()*a.length)];
  const obstacles=[],tick=[];
  const block=(x,z,w,d)=>obstacles.push([x-w/2,z-d/2,x+w/2,z+d/2]);

  // Textures are prepared once and reused on the beams, turned legs, parquet
  // and gingerbread-colored wall panels. They travel with the moving doors.
  function textile(width,height,draw){
    const c=document.createElement('canvas');c.width=width;c.height=height;
    draw(c.getContext('2d'),width,height);
    const map=new T.CanvasTexture(c);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return map;
  }
  const grain=textile(512,256,(g,w,h)=>{
    const image=g.createImageData(w,h);
    const f=new Float32Array(h);for(let i=0;i<h;i++) f[i]=r();
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const s=x/w*TAU,j=y+5*sin(s+y*.033)+1.4*sin(3*s+y*.17);
      const n=190+6*sin(1.57*j)+8*sin(.166*j)+27*f[Math.floor(j+256)%256]+40*(r()-.5);
      const k=4*(y*w+x);
      image.data[k]=n;image.data[k+1]=n*.95;image.data[k+2]=n*.89;image.data[k+3]=255;
    }
    g.putImageData(image,0,0);
    for(let i=0;i<480;i++){
      g.strokeStyle=r()>.78?'#fff8c646':'#1c0b0024';g.lineWidth=.4+r()*.55;
      const x=r()*w,y=r()*h;
      g.beginPath();g.moveTo(x,y);g.lineTo(x+8+r()*r()*140,y+r()*2-1);g.stroke();
    }
  });
  const rugMap=textile(768,1536,(g,w,h)=>{
    g.fillStyle='#9d2035';g.fillRect(0,0,w,h);
    for(let i=0;i<70000;i++){g.fillStyle=i%2?'#31030e30':'#ffb77622';g.fillRect(r()*w,r()*h,6,2);}
    g.strokeStyle='#ebbd74';
    for(let j of [7,14,53,60,69]){g.lineWidth=j===53?6:2;g.strokeRect(j,j,w-2*j,h-2*j);}
    function flake(x,y,d){
      g.save();g.translate(x,y);g.scale(d,d);
      g.lineWidth=.06;
      for(let a=0;a<6;a++){
        g.beginPath();g.moveTo(0,0);g.lineTo(0,1);g.moveTo(-.3,.54);g.lineTo(0,.83);g.lineTo(.3,.54);
        g.moveTo(-.22,.31);g.lineTo(0,.53);g.lineTo(.22,.31);
        g.stroke();g.rotate(PI/3);
      }
      g.restore();
    }
    for(let j=0;j<2;j++){
      for(let y=35;y<h;y+=40)flake(34+j*(w-68),y,18);
      for(let x=75;x<w-34;x+=40)flake(x,34+j*(h-68),17);
    }
    g.strokeStyle='#d7895780';
    for(let j=0;j<11;j++)for(let i=0;i<4;i++){
      const x=150+i*156,y=121+j*129;
      if((i===0||i===3||abs(j-5)>2))flake(x,y,38);
    }
    g.strokeStyle='#edc481';flake(w/2,h/2,154);
    g.lineWidth=4;g.beginPath();g.arc(w/2,h/2,173,0,TAU);g.stroke();
  });
  const glowMap=textile(128,128,g=>{
    const grad=g.createRadialGradient(64,64,1,64,64,64);
    for(const [s,c] of [[0,'#fff'],[.16,'#ffffffbd'],[.57,'#ffffff2b'],[1,'#ffffff00']])grad.addColorStop(s,c);
    g.fillStyle=grad;g.fillRect(0,0,128,128);
  });
  function pbr(options={}){return new T.MeshStandardMaterial({roughness:.61,envMapIntensity:.31,...options})}
  const paint=pbr(), woodMat=pbr({map:grain,bumpMap:grain,bumpScale:.009,roughness:.4}),
    polished=pbr({roughness:.283,metalness:.85,envMapIntensity:.72}),
    silk=pbr({roughness:.37,metalness:.17}),
    unlit=new T.MeshBasicMaterial(),
    softShade=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:glowMap,opacity:.91}),
    glint=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:glowMap,blending:T.AdditiveBlending});
  const tint=(m,c,v=1)=>({m,c:new T.Color(c).multiplyScalar(v)});
  const wood=c=>tint(woodMat,c),brass=tint(polished,0xffba5b),gold=tint(polished,0xffda80),
    copper=tint(polished,0xc9744b),iron=tint(polished,0x4a3941),green=tint(silk,0x156356),
    blue=tint(silk,0x1f4a68),red=tint(silk,0xaf1025),ivory=tint(paint,0xffe9bc),
    spruce=tint(paint,0x17503b),w=wood(0x874027),dark=wood(0x482532),light=wood(0xcd7944),
    chest=wood(0x673225),black=tint(paint,0x201521),warm=tint(unlit,0xffc166,4.4),
    honey=tint(unlit,0xffac41,1.65),fire=tint(unlit,0xff9234,2.9),
    glow=tint(glint,0xff993e,.53),shade=tint(softShade,0x0e060f);
  const colors=[red,blue,green,ivory,gold,copper];
  const cube=new T.BoxGeometry(),quad=new T.PlaneGeometry(),sphere=new T.SphereGeometry(1,12,8),
    bead=new T.SphereGeometry(1,6,4),tube=new T.CylinderGeometry(1,1,1,12),taper=new T.CylinderGeometry(.62,1,1,14),
    cone=new T.ConeGeometry(1,1,8),hoop=new T.TorusGeometry(1,.046,6,36),
    ribbon=new T.TorusGeometry(1,.123,4,12),crown=new T.TorusGeometry(1,.054,6,28,PI);
  // Batch all fixed ornamentation by material and geometry. Each rotating
  // assembly gets a local batch and only its parent matrix changes per frame.
  let mount=scene,basis=new T.Matrix4();
  const pools=new Map(),helper=new T.Object3D(),matrix=new T.Matrix4();
  function part(geo,m,x,y,z,a,b,c,rx=0,ry=0,rz=0){
    helper.position.set(x,y,z);
    helper.scale.set(a,b,c);
    if(rx?.isQuaternion)helper.quaternion.copy(rx);else helper.rotation.set(rx,ry,rz,'YXZ');
    helper.updateMatrix();matrix.multiplyMatrices(basis,helper.matrix);
    const key=[mount.id,geo.id,m.m.id].join('.');
    let pool=pools.get(key);
    if(!pool){pool={geo,mat:m.m,mount,items:[]};pools.set(key,pool)}
    pool.items.push([matrix.clone(),m.c]);
  }
  function at(x,y,z,yaw,fn){
    const prev=basis;
    basis=prev.clone().multiply(new T.Matrix4().makeRotationY(yaw).setPosition(x,y,z));
    fn();basis=prev;
  }
  function moving(x,y,z,yaw,build,update){
    const prev=basis,parent=mount,obj=new T.Group();
    parent.add(obj);
    basis.clone().multiply(new T.Matrix4().makeRotationY(yaw).setPosition(x,y,z)).decompose(obj.position,obj.quaternion,obj.scale);
    mount=obj;basis=new T.Matrix4();
    build(obj);basis=prev;mount=parent;
    if(update)tick.push(t=>update(obj,t));return obj;
  }
  const box=(...a)=>part(cube,...a),barrel=(m,x,y,z,d,h,...a)=>part(tube,m,x,y,z,d,h,d,...a),
    ball=(m,x,y,z,d,h=d,b=d)=>part(d<.092?bead:sphere,m,x,y,z,d,h,b),
    ring=(m,x,y,z,d,flat=false)=>part(hoop,m,x,y,z,d,d,d,flat?half:0),
    soft=(x,z,dx,dz,y=.015)=>part(quad,shade,x,y,z,dx,dz,1,-half);
  function strut(m,a,b,d,depth=d){
    const v=V(...b).sub(V(...a)),len=v.length();
    if(!len)return;
    box(m,(b[0]+a[0])*.5,(b[1]+a[1])*.5,(b[2]+a[2])*.5,d,len,depth,
      new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()));
  }
  function bulb(x,y,z,d=.05,m=warm){
    ball(m,x,y,z,d);
    if(d>.11)for(const rot of [0,half])part(quad,glow,x,y,z,d*10,d*10,1,0,rot);
  }
  function lightSource(color,intensity,x,y,z,reach){
    const lamp=new T.PointLight(color,intensity,reach,1.85);
    lamp.position.set(x,y,z);scene.add(lamp);return lamp;
  }
  function lamp(x,y,z,size,top=7.8){
    barrel(iron,x,(top+y)/2,z,.024,top-y);
    bulb(x,y,z,size);
    for(const j of [-1,1]){
      barrel(brass,x,y+j*.8*size,z,size*.73,size*.21);
      ball(copper,x,y+j*size,z,size*.55,size*.20);
    }
    for(const ry of [0,half])part(hoop,brass,x,y,z,size*1.03,size*1.03,size*1.1,0,ry);
    ring(brass,x,y,z,size*1.02,true);
    ball(gold,x,y-size*1.38,z,size*.21,size*.38);
  }
  function present(x,y,z,a,b,c,mat=pick(colors),yaw=.18){
    at(x,y,z,yaw,()=>{
      const stripe=mat===gold||mat===ivory?red:gold;
      box(mat,0,b*.5,0,a,b,c);box(mat,0,b*.91,0,a*1.045,b*.19,c*1.05);
      box(stripe,0,b*.5,0,a*.16,b*1.023,c*1.07);
      box(stripe,0,b*.5,0,a*1.062,b*1.035,c*.15);
      for(const s of [-1,1])part(ribbon,stripe,s*a*.12,b+a*.07,0,a*.125,a*.069,a*.23,0,0,s*.41);
      ball(stripe,0,b+a*.04,0,a*.061);
    });
  }
  function bow(x,y,z,s){
    ball(red,x,y,z,s*.32);
    for(const side of [-1,1]){
      part(sphere,red,x+side*.58*s,y+.11*s,z-.02,s*.61,s*.44,s*.27,0,0,side*.43);
      box(red,x+side*.37*s,y-.76*s,z+.03,.4*s,1.52*s,.1*s,0,0,side*.34);
      ball(gold,x,y,z+s*.29,s*.14);
    }
  }
  function garland(x,y,z,width,sag){
    const n=Math.ceil(width/.18);
    for(let j=0;j<=n;j++){
      const a=j/n,px=x+(a-.5)*width,py=y-sag*sin(PI*a);
      part(bead,j%2?spruce:green,px,py,z,.227,.138,.158,0,0,sin(j*4)*.64);
      if(j%3===1)ball(j%2?gold:red,px,py-.122,z+.068,.077);
      else bulb(px,py-.04+sin(j)*.06,z+.139,.031);
    }
    bow(x,y-sag,z+.14,.29);
  }
  function star(x,y,z,radius,bright){
    const n=5;
    for(let i=0;i<n;i++){
      const a=i*TAU/n;
      part(cone,bright?warm:brass,x+sin(a)*radius*.42,y+cos(a)*radius*.42,z,radius*.29,radius*1.16,radius*.26,0,0,-a);
    }
    ball(bright?warm:gold,x,y,z,radius*.31);
  }

  // Moonlit valley seen through all three elevations.
  const skyMaterial=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{time:{value:0}},
    vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.999995;}',
    fragmentShader:`varying vec3 ray;uniform float time;
    void main(){
      vec3 v=normalize(ray); float x=atan(v.x,v.z);
      float b=v.y-.31-.05*sin(7.*x+time*.17)-.03*cos(17.*x-time*.08);
      float c=(.55+.3*cos(x*9.+time*.32)+.08*sin(83.*x)) * exp(-abs(b)*14.);
      vec3 sky=mix(vec3(.03,.105,.36),vec3(.004,.01,.065),smoothstep(.04,.54,v.y));
      sky+=c*mix(vec3(.005,.55,.78),vec3(.31,.032,.50),smoothstep(-.03,.1,b));
      vec2 texel=vec2(x,v.y)*68.;
      float star=fract(sin(dot(floor(texel),vec2(17.83,91.14)))*42277.735);
      sky+=vec3(.73,.92,1.1)*smoothstep(.68,1.,star)*exp(-length(fract(texel)-.5)*21.);
      gl_FragColor=vec4(sky,1.);`+'\n#include <colorspace_fragment>\n}'});
  const night=new T.Mesh(new T.SphereGeometry(55,48,24),skyMaterial);scene.add(night);
  tick.push(t=>skyMaterial.uniforms.time.value=t);
  const skyBlue=tint(unlit,0x285081),snow=tint(unlit,0x629cd2),pine=tint(unlit,0x112d56);
  for(let j=0;j<68;j++){
    const a=TAU*j/68,x=35*cos(a),z=35*sin(a),h=3+r()*5;
    part(cone,skyBlue,x,0,z,6,h*2,7);
    part(cone,snow,x,.65*h,z,2.35,.75*h,2.7);
  }
  box(snow,0,-1.02,0,75,.2,75);
  for(let j=0;j<114;j++){
    const a=r()*TAU,d=16+r()*14,x=d*cos(a),z=d*sin(a),h=1.15+r()*6;
    for(let i=0;i<3;i++){
      const rad=(.22-.047*i)*h;
      part(cone,pine,x,h*(i*.24+.13),z,rad,h*.69,rad);
      part(cone,snow,x,h*(i*.24+.22),z,rad*.89,h*.61,rad*.89);
    }
  }
  for(let k=0;k<22;k++)at(23*sin(k*2.4),0,23*cos(k*2.4),k*2.4+PI,()=>{
    const a=1.4+r(),b=1.7+r()*1.8;
    box(skyBlue,0,b*.5,0,a,b,1.8);
    part(cone,snow,0,b+.4,0,a*.94,1.42,a*.94,0,PI/4);
    for(let j=0;j<4;j++)box(honey,(j%2-.5)*a*.51,(.23+Math.floor(j/2)*.46)*b,.91,.32,.55,.04);
  });
  const snowPts=new Float32Array(2250*3);
  for(let i=0;i<snowPts.length;i+=3){
    const a=TAU*r(),d=14.1+r()*17;
    snowPts[i]=sin(a)*d;snowPts[i+1]=r()*16;snowPts[i+2]=cos(a)*d;
  }
  const outside=new T.BufferGeometry();
  outside.setAttribute('position',new T.BufferAttribute(snowPts,3));
  const flakes=new T.Points(outside,new T.PointsMaterial({color:0xdbf9ff,map:glowMap,size:.135,transparent:true,depthWrite:false}));
  scene.add(flakes);
  tick.push(t=>{flakes.rotation.y=t*.008;flakes.position.y=-t*.6%16});
  const flakes2=flakes.clone();scene.add(flakes2);
  tick.push(()=>{flakes2.rotation.y=flakes.rotation.y;flakes2.position.y=flakes.position.y+16});

  // Wide oak planks, a narrow brass inlay and the woven runner.
  box(dark,0,-.12,0,18.6,.16,22.6);
  const boards=[0xb6734e,0xaa5c37,0xc88857,0xc57746,0xbb7149,0xa96040].map(wood);
  for(let k=0;k<64;k++){
    let x=-9.4;
    while(x<9){
      const len=min(9.4-x,1.4+3.7*r());
      box(pick(boards),x+len/2,-.033,-11+(k+.5)*22/64,len-.009,.066,22/64-.009);
      x+=len;
    }
  }
  const rug=tint(pbr({roughness:.89,map:rugMap}),0xffffff);
  for(let z of [-6.45,5.53])part(quad,rug,0,.006,z,3.42,8.78,1,-half);
  for(let j of [-1,1]){
    box(brass,j*6.61,.003,0,.035,.009,21.8);
    box(brass,j*6.51,.003,0,.016,.009,21.8);
  }
  function panel(x,y,z,a,h,tone=chest,edge=light){
    box(tone,x,y,z,a,h,.075);
    for(let i of [-1,1]){
      box(edge,x,y+i*(h/2-.043),z+.05,a-.025,.072,.052);
      box(edge,x+i*(a/2-.04),y,z+.05,.06,h,.052);
    }
  }
  function pillar(x,z){
    box(chest,x,4.62,z,.41,9.24,.52);
    for(const y of [.18,.52,1.19,4.1,6.64,8.4]){
      box(dark,x,y,z,.61,.19,.62);
      box(brass,x,y+.09,z,.635,.042,.65);
    }
    for(let d of [-1,1])barrel(w,x+d*.148,4.18,z+.245,.073,6.18);
    box(w,x,2.64,z+.29,.11,2.57,.11);
  }
  function windowBay(width){
    const radius=width*.418,head=6.04,foot=1.25,wall=width/2-radius;
    box(chest,0,.6,0,width,1.22,.38);
    for(let j=0;j<5;j++)panel((j-2)*width*.19,.63,.19,width*.183,.94);
    for(let s of [-1,1])box(dark,s*(radius+wall/2),5.2,0,wall,8.1,.46);
    box(dark,0,9.22,0,width,1.72,.47);
    // Carved arch header, with the curved reveal cut through to the sky.
    const profile=new T.Shape();
    profile.moveTo(-radius,9.15);profile.lineTo(radius,9.15);
    profile.lineTo(radius,head);
    profile.absarc(0,head,radius,0,PI,false);
    profile.closePath();
    part(new T.ExtrudeGeometry(profile,{depth:.21,bevelEnabled:false,curveSegments:24}),w,0,0,-.1,1,1,1);
    for(const m of [[w,radius,.12],[brass,radius-.11,.14],[dark,radius-.18,.11]])part(crown,m[0],0,head,m[2],m[1],m[1],m[1]);
    for(let i=-1;i<=1;i++){
      const px=i*radius*.62;
      part(crown,brass,px,head,.11,radius*.315,radius*.315,1.65);
      box(chest,px,3.63,.06,.073,4.94,.16);
    }
    ring(brass,0,head+radius*.63,.12,radius*.285);
    star(0,head+radius*.63,.16,.31,false);
    for(let j=-5;j<6;j++){
      const px=j*radius*.154,top=head+sqrt(radius*radius-px*px);
      box(j%2?iron:dark,px,(foot+top)/2,.015,j%2?.035:.054,top-foot,.096);
    }
    for(let j=0;j<=6;j++)box(dark,0,foot+(head-foot)*j/6,.02,2*radius,j%3?.036:.091,.12);
    box(w,0,1.2,.18,width,.157,.58);box(brass,0,1.27,.22,width,.042,.54);
    garland(0,6.03,.42,width-.38,.93);
  }
  for(let side of [-1,1]){
    at(side*9,0,0,-half*side,()=>{
      for(let j=0;j<4;j++)at((j-1.5)*5.5,0,0,0,()=>windowBay(5.5));
      for(let j=0;j<=4;j++)pillar((j-2)*5.5,.24);
    });
    at(6.25*side,0,-11,0,()=>windowBay(5.5));
    pillar(side*3.5,-10.73);
  }
  // Ridge, ties, diagonal braces and the clerestory.
  box(dark,0,11.3,0,19,.25,23);
  for(let s of [-1,1]){
    box(chest,s*4.59,10.15,0,9.64,.2,22.7,0,0,-s*.265);
    for(let j=0;j<6;j++)box(w,s*(.55+j*1.49),10.96-.39*j,0,.17,.21,22.1);
  }
  for(let z of [-10.62,-5.5,0,5.5,10.62]){
    box(w,0,8.5,z,18,.39,.31);
    for(let s of [-1,1]){
      strut(w,[s*8.65,8.42,z],[0,10.91,z],.34,.34);
      strut(w,[s*8.59,5.71,z],[s*6.1,8.55,z],.29,.25);
      strut(w,[s*4.7,8.58,z],[0,10.97,z],.25,.26);
      strut(brass,[s*8.6,6.12,z+.14],[s*6.36,8.5,z+.14],.036);
      box(gold,s*6.23,8.44,z,.2,.55,.42);
    }
    box(chest,0,9.33,z,.32,2.98,.46);
  }

  // Santa's lock. Real hinged leaves meet in the center of a glowing vault.
  const doors=[];
  const crimson=wood(0x8c1723),deep=wood(0x13504d);
  box(dark,0,7.83,-11.11,7.1,7,.52);
  box(dark,0,10.6,11.1,7.1,1.57,.52);
  box(dark,0,-.112,-12.7,5.8,.18,4.1);
  for(let sign of [-1,1]){
    box(chest,2.72*sign,2.21,-11.02,1.81,4.5,.52);
    panel(sign*2.61,2.26,-10.69,1.24,3.86,deep,w);
    for(let y of [.52,1.54,3.65])star(sign*2.61,y,-10.57,.216,false);
    for(let j of [1.88,3.29]){
      const px=sign*j;
      barrel(w,px,2.18,-10.6,.174,4.37);
      for(let height of [.12,.44,3.99,4.31]){
        barrel(brass,px,height,-10.6,.23,.087);
        barrel(dark,px,height-.088,-10.6,.24,.1);
      }
    }
    lamp(sign*2.6,2.68,-10.23,.256,4.14);
    box(brass,sign*2.61,4.16,-10.51,.09,.08,.75);
    const leaf=moving(sign*1.77,0,-10.94,0,()=>{
      const px=-sign*.883;
      box(crimson,px,2.16,0,1.764,4.32,.198);
      panel(px,2.73,.112,1.38,2.78,crimson,w);
      panel(px,.72,.112,1.38,.91,crimson,w);
      for(let d of [-1,1]){
        box(gold,px+d*.777,2.16,.142,.035,4.22,.064);
        box(brass,px+d*.57,2.77,.19,.033,2.5,.04);
        box(brass,px,2.77+d*1.25,.19,1.16,.037,.04);
        box(gold,px,2.14+d*1.99,.131,1.62,.052,.06);
        box(gold,px,.72+d*.318,.195,1.16,.037,.04);
        box(gold,px+d*.57,.72,.19,.035,.65,.04);
        for(let j=0;j<14;j++)ball(brass,px+d*.787,j*.302+.19,.184,.032);
        box(gold,px+d*.757,2.16,-.131,.041,4.17,.035);
        box(gold,px,2.16+d*2,-.131,1.56,.041,.035);
        box(brass,px,2.16+d*1.06,-.131,1.49,.028,.035);
      }
      ring(gold,px,2.16,-.129,.631);
      star(px,2.16,-.154,.53,false);
      for(let h of [.25,1.28,3.48,4.11]){
        barrel(brass,0,h,.14,.085,.338);
        box(iron,-sign*.255,h,.167,.61,.094,.068);
        ball(gold,-sign*.6,h,.196,.094);
      }
      const knob=-1.443*sign;
      box(iron,knob,1.36,.163,.214,.724,.085);
      for(let h of [1.08,1.65])ball(gold,knob,h,.228,.082);
      barrel(gold,knob,1.355,.285,.055,.559);
      ring(brass,px,2.81,.223,.478);ring(gold,px,2.81,.241,.42);
      star(px,2.81,.257,.395,false);
      for(let k=0;k<8;k++){
        const angle=k*PI/4;
        ball(honey,px+.453*cos(angle),2.81+.453*sin(angle),.244,.033);
      }
      for(let j=0;j<3;j++)ball(brass,px+(j-1)*.36,.717,.221,.053);
    });
    doors.push([leaf,sign]);
  }
  for(const h of [4.35,4.53]){
    box(chest,0,h,-10.77,7.08,.195,.735);
    box(gold,0,h+.07,-10.36,7.08,.032,.073);
  }
  garland(0,4.71,-10.32,6.94,.53);
  const portalTex=textile(384,512,(g,width,height)=>{
    const gr=g.createRadialGradient(width*.5,height*.4,0,width*.5,height*.4,width*.81);
    gr.addColorStop(0,'#fffbd2');gr.addColorStop(.46,'#ffc363');gr.addColorStop(1,'#f87016');
    g.fillStyle=gr;g.fillRect(0,0,width,height);
  });
  const portalMat=new T.MeshBasicMaterial({map:portalTex,color:new T.Color(1,.97,.8).multiplyScalar(3.1)});
  part(quad,tint(portalMat,0xffffff),0,2.46,-14.23,8,6,1);
  for(const s of [-1,1]){
    box(honey,s*2.47,2.27,-12.45,.25,4.69,3.22);
    for(let j=0;j<4;j++)barrel(gold,s*2.24,2.11,-11.13-j*.85,.154,4.6);
  }
  box(honey,0,4.56,-12.54,4.92,.3,3.3);
  box(honey,0,-.011,-12.54,4.92,.02,3.3);
  const portalLight=lightSource(0xffb757,0,0,2.65,-9.8,9);
  const haloMat=new T.MeshBasicMaterial({map:glowMap,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,color:0xffb351,opacity:0});
  const halo=new T.Mesh(quad,haloMat);halo.position.set(0,2.16,-10.52);scene.add(halo);
  const goldSpill=halo.clone();goldSpill.rotation.x=-half;goldSpill.position.set(0,.019,-9.33);scene.add(goldSpill);
  const dustMaterial=new T.PointsMaterial({size:.11,map:glowMap,color:0xffce7c,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,opacity:0});
  const dustAttr=new T.BufferAttribute(new Float32Array(220*3),3),dustGeo=new T.BufferGeometry();
  dustGeo.setAttribute('position',dustAttr);
  const dust=new T.Points(dustGeo,dustMaterial);
  dust.frustumCulled=false;scene.add(dust);
  const randomDust=Array.from({length:220},()=>[r(),r(),r()]);
  tick.push(t=>{
    if(!dust.visible)return;
    randomDust.forEach(([x,y,z],i)=>{
      const u=(t*(.24+y*.19)+z)%1;
      dustAttr.setXYZ(i,(x-.5)*(2.4+u*3)+sin(4*u+y*13)*.45,y*4.1+.3*sin(7*u+x*7),-10.97+u*4.9);
    });
    dustAttr.needsUpdate=true;
    halo.scale.y=7.4+sin(t*3)*.29;
  });
  function openDoors(amount){
    const k=max(0,min(1,amount)),a=k*k*(3-2*k);
    for(const [door,side] of doors)door.rotation.y=a*side*1.71;
    portalLight.intensity=a*(52-27*a);
    haloMat.opacity=sqrt(a)*(.71-.51*a);
    halo.scale.x=3.82+a*5.91;
    goldSpill.scale.set(3.61+a*4.2,8.02,1);
    dust.visible=halo.visible=goldSpill.visible=k>0;
    dustMaterial.opacity=a*1.86;
  }
  openDoors(0);

  // Pierced flywheels and meshing teeth at different pitches.
  function wheel(x,y,z,radius,teeth,speed,metal){
    moving(x,y,z,0,()=>{
      ring(metal,0,0,0,radius*.88);
      ring(metal,0,0,.055,radius*.82);
      for(let j=0;j<teeth;j++){
        const a=j*TAU/teeth;
        box(metal,sin(a)*radius*.955,cos(a)*radius*.955,0,radius*PI/teeth,radius*.162,.154,0,0,-a);
      }
      for(let j=0;j<8;j++){
        const a=j*PI/4;
        box(metal,sin(a)*radius*.462,cos(a)*radius*.462,0,radius*.095,radius*.839,.128,0,0,-a);
        ball(gold,sin(a)*radius*.795,cos(a)*radius*.795,.129,.046);
      }
      barrel(copper,0,0,.032,radius*.245,.21,half);
      barrel(brass,0,0,.107,radius*.154,.264,half);
      ball(gold,0,0,.232,radius*.094);
    },(g,t)=>g.rotation.z=t*speed);
  }
  const face=textile(512,512,g=>{
    const grad=g.createRadialGradient(256,256,42,256,256,254);
    grad.addColorStop(0,'#ffe9b8');grad.addColorStop(.87,'#fcc674');grad.addColorStop(1,'#a34e18');
    g.fillStyle=grad;g.fillRect(0,0,512,512);
    g.strokeStyle=g.fillStyle='#4c2216';g.textAlign='center';g.textBaseline='middle';g.font='bold 38px Georgia';
    const digits=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
    g.save();g.translate(256,256);
    for(let i=0;i<60;i++){
      g.fillRect(-1.5,-230,i%5?2:4,i%5?10:18);
      if(!(i%5))g.fillText(digits[i/5],0,-179);
      g.rotate(PI/30);
    }
    for(let s of [121,132,237]){
      g.beginPath();g.arc(0,0,s,0,TAU);g.lineWidth=s===132?4:2;g.stroke();
    }
    g.restore();
  });
  function clock(x,y,z,size){
    barrel(w,x,y,z,size*1.13,.28,half);
    part(new T.CircleGeometry(1,64),tint(new T.MeshBasicMaterial({map:face}),0xffdbb4,1.07),x,y,z+.159,size,size,1);
    ring(gold,x,y,z+.181,size*1.027);
    for(let h of [.55,.84]){
      moving(x,y,z+.24,0,()=>{
        box(iron,0,h*size*.37,0,.048,h*size*1.28,.035);
        part(cone,black,0,h*size*.83,0,.068,.26,.037);
        ball(brass,0,-.14,0,.067);
      },(g,t)=>g.rotation.z=h<.6?.61-t*.000875:.051-t*.01047);
    }
    ball(brass,x,y,z+.29,.085);
  }
  wheel(-2.02,5.87,-10.54,1.07,28,.28,brass);
  wheel(2.02,5.87,-10.54,1.07,28,-.28,copper);
  wheel(1.15,7.13,-10.4,.65,16,.49,brass);
  wheel(-1.15,7.13,-10.4,.65,16,-.49,copper);
  clock(0,6.0,-10.22,1.235);
  garland(0,8.36,-10.35,6.91,.52);

  // Small hanging spruce boughs overlap the branches below. Drooping tips
  // and irregular lengths let the bulbs and baubles sit between layers.
  const needles=textile(192,256,g=>{
    g.lineCap='round';
    function branch(x,y,ex,ey){
      const a=Math.atan2(ey-y,ex-x);
      g.strokeStyle='#124533';g.lineWidth=7;
      g.beginPath();g.moveTo(x,y);g.lineTo(ex,ey);g.stroke();
      for(let j=0;j<56;j++){
        const u=j/55,px=x+u*(ex-x),py=y+u*(ey-y);
        const l=12+r()*16,q=a+(j%2?-1:1)*(.46+r()*.68);
        g.strokeStyle=pick(['#0a2f20','#174331','#175336','#206641','#398454']);
        g.lineWidth=2+r()*2;
        g.beginPath();g.moveTo(px,py);g.lineTo(px+l*cos(q),py+l*sin(q));g.stroke();
      }
    }
    for(let j=0;j<8;j++){
      const i=j*21;
      for(const side of [-1,1])branch(96,10+i,96+side*(73-i*.23),74+i);
    }
    branch(96,17,96,239);
  });
  const tip=tint(pbr({map:needles,alphaTest:.33,side:T.DoubleSide,roughness:.92}),0xd5fff0);
  function tree(x,z,h,radius){
    block(x,z,radius*1.93,radius*1.89);soft(x,z,radius*3.18,radius*3.18);
    const boughs=[0x09372a,0x165236,0x246743,0x153e2c,0x235135].map(c=>tint(paint,c));
    barrel(w,x,.9,z,.19,1.8);
    barrel(red,x,.22,z,1.14,.41);
    for(let j=0;j<14;j++){
      const u=j/14,y=.62+u*(h-1),rad=radius*(1-.91*u);
      part(cone,pick(boughs),x,y+.68,z,rad*.94,1.99*(1-u*.53),rad*.94);
      const count=10+Math.floor(17*(1-u));
      for(let k=0;k<count;k++){
        const a=k*TAU/count+j*2.237,depth=rad*(.85+.18*r());
        const px=x+sin(a)*depth*.67,pz=z+cos(a)*depth*.67;
        part(cone,pick(boughs),px,y+.306+r()*.18,pz,depth*.21,.61+depth*.47,depth*.31,-.61-r()*.35,a);
        for(let m of [-1,1]){
          part(cone,pick(boughs),x+sin(a+m*.093)*depth*.884,y+.082+r()*.161,z+cos(a+m*.093)*depth*.884,
            .074+depth*.064,.38+depth*.22,.054+depth*.082,-.35-r()*.52,a+.32*m);
          const out=a+m*.108;
          part(quad,tip,x+sin(out)*(depth+.027),y+.063,z+cos(out)*(depth+.027),
            .273+depth*.205,.42+depth*.201,1,-.44-r()*.21,out,m*.32);
        }
        if((k+j)%2){
          const n=.087+r()*.079;
          const tx=x+sin(a)*(depth*1.02+.074),tz=z+cos(a)*(depth*1.02+.074);
          ball(pick([red,gold,gold,ivory,copper,blue]),tx,y+.041,tz,n);
          barrel(brass,tx,y+.068+n,tz,n*.35,.06);
        }
      }
    }
    let last;
    for(let j=0;j<305;j++){
      const u=j/305,a=u*TAU*9.4,rad=radius*(1-.934*u)+.089;
      const p=[x+sin(a)*rad,1.08+u*(h-1.49)+.11*sin(a*5),z+cos(a)*rad];
      if(last)strut(brass,p,last,.021);
      bulb(...p,.032+r()*.031,j%7?warm:fire);last=p;
    }
    star(x,h,z,.57,true);
    for(let j=0;j<12;j++){
      const a=TAU*j/12,dist=radius*(.68+r()*.28);
      const tx=x+sin(a)*dist,tz=z+cos(a)*dist;
      const b=.29+.46*r();present(tx,.01,tz,.59+r()*.41,b,.52+r()*.27,pick(colors),a);
      soft(tx,tz,1.37,1.34);
      if(j%3===0)present(tx,b+.02,tz,.4,.32,.41,green,a+.31);
    }
  }
  tree(-5.73,-7.63,7.1,2.01);

  // Open shelves of candy-striped tops, tin soldiers, teddy bears and blocks.
  function soldier(x,y,z,s){
    at(x,y,z,0,()=>{
      for(let d of [-1,1]){
        barrel(black,d*s*.079,.157*s,.018,.061*s,.274*s);
        ball(black,d*s*.079,.046*s,.038,s*.083,.045*s,s*.119);
        barrel(red,d*.17*s,.416*s,0,.041*s,.284*s);
        ball(gold,d*.17*s,.531*s,0,.058*s);
        ball(ivory,d*.17*s,.259*s,0,.044*s);
      }
      barrel(red,0,.393*s,0,.132*s,.3*s);
      barrel(brass,0,.3*s,0,.137*s,.053*s);
      barrel(ivory,0,.64*s,0,.123*s,.228*s);
      barrel(black,0,.841*s,0,.149*s,.239*s);
      barrel(brass,0,.755*s,0,.157*s,.04*s);
      for(let d of [-1,1]){
        ball(black,d*s*.046,.652*s,.114*s,.017*s);
        ball(black,d*.044*s,.599*s,.11*s,.053*s,.019*s,.035*s);
      }
      for(let j=0;j<3;j++)ball(brass,0,(.353+j*.067)*s,.136*s,.023*s);
      ball(gold,0,.866*s,.134*s,.045*s);
    });
  }
  function teddy(x,y,z,s){
    const coat=wood(0xc18347);
    ball(coat,x,y+.33*s,z,s*.229,s*.301,s*.186);
    ball(coat,x,y+.668*s,z,s*.251,s*.226,s*.241);
    for(let d of [-1,1]){
      ball(coat,x+d*.175*s,y+.839*s,z,s*.104);
      ball(coat,x+d*.182*s,y+.142*s,z+s*.119,s*.126,s*.126,s*.181);
      ball(coat,x+d*.235*s,y+.395*s,z,s*.097,s*.157,s*.102);
      ball(black,x+d*.093*s,y+.697*s,z+s*.229,.023*s);
    }
    ball(ivory,x,y+.601*s,z+.222*s,s*.111,s*.083,s*.076);
    ball(black,x,y+.63*s,z+.293*s,.039*s);
    bow(x,y+.453*s,z+.159*s,s*.103);
  }
  function toy(x,y,z,h,variant){
    if(variant===0)soldier(x,y,z,h*.95);
    else if(variant===1)teddy(x,y,z,h*.91);
    else if(variant===2){
      barrel(gold,x,y+h*.34,z,h*.045,h*.617);
      part(cone,red,x,y+h*.245,z,h*.24,h*.355,h*.24,PI);
      barrel(brass,x,y+h*.412,z,h*.248,h*.056);
      part(cone,blue,x,y+h*.524,z,h*.225,h*.177,h*.225);
      ball(gold,x,y+h*.694,z,h*.074);
    } else {
      present(x,y,z,h*.482,h*.36,h*.444,pick(colors),r()*.32-.16);
      present(x,y+h*.374,z,h*.311,h*.269,h*.31,pick(colors),r()*.52-.26);
    }
  }
  function shelves(x,z,yaw){
    at(x,0,z,yaw,()=>{
      box(chest,0,1.53,0,4.38,3.04,.14);
      for(let j=-2;j<3;j++)panel(j*.835,.527,.414,.796,.805,chest,w);
      box(dark,0,.525,.26,4.33,1,.43);
      for(let h of [.135,.991,1.935,2.88]){
        box(w,0,h,.243,4.48,.141,.744);
        box(brass,0,h+.024,.627,4.42,.03,.027);
      }
      for(let j=-2;j<=2;j++)box(w,j*1.073,1.993,.23,.089,1.91,.625);
      for(let j=0;j<16;j++)toy(-1.868+(j%8)*.534,1.065+Math.floor(j/8)*.937,.325,.701+r()*.135,Math.floor(r()*4));
      garland(0,3.181,.52,4.59,.233);
      for(let k=0;k<7;k++)present(-1.76+.612*k,2.963,.191,.501,.31+.225*r(),.476,pick(colors),r()*.4-.2);
    });
  }
  for(let s of [-1,1]){
    for(let z of [2.75,8.25]){
      shelves(8.67*s,z,-half*s);block(8.571*s,z,1.379,4.52);
    }
    if(s===1){shelves(8.67,-8.22,-half);block(8.571,-8.22,1.379,4.52)}
    shelves(5.77*s,10.64,PI);block(5.77*s,10.56,4.54,1.369);
  }
  // Gear-driven packing line on the east wall and a quieter clock on the west.
  for(let s of [-1,1]){
    at(8.51*s,0,-2.75,-s*half,()=>{
      box(deep,0,1.85,.014,4.436,3.67,.295);
      for(let j of [-1,1]){
        box(chest,2.16*j,2,.129,.238,4.03,.523);
        barrel(brass,2.16*j,2,.435,.098,3.8);
      }
      box(chest,0,3.814,.127,4.62,.309,.73);
      box(gold,0,3.867,.493,4.61,.064,.059);
      wheel(-.647,2.38,.317,1.198,32,.42,brass);
      wheel(1.002,1.857,.304,.608,16,-.84,copper);
      wheel(1.29,2.979,.301,.589,16,.84,brass);
      box(w,0,.636,.37,4.576,1.272,.979);
      for(let d=0;d<4;d++){
        panel((d-1.5)*1.101,.652,.885,1.051,1.072,chest,w);
        ball(brass,(d-1.5)*1.101,.893,.985,.078);
      }
      box(brass,0,1.317,.432,4.432,.125,1.049);
      for(let j=0;j<19;j++)barrel(iron,(j-9)*.214,1.374,.742,.098,.537,half);
      for(let j=0;j<4;j++)moving(0,1.488,.763,0,()=>{
        present(0,0,0,.446,.29,.38,colors[j],.09);
      },(o,t)=>{
        const a=(j+t*.49)%4;
        o.position.z=-2.75+s*(a-2);
        o.scale.setScalar(min(1,a*4,(4-a)*4));
      });
    });
    block(8.23*s,-2.75,1.72,4.69);
    soft(8*s,-2.75,3.55,6);
  }

  // The hearth behind the visitor.
  box(dark,0,4.77,11.12,18.24,10,.41);
  at(0,0,10.68,PI,()=>{
    for(let j=-8;j<=8;j++)box(w,j,4.237,0,.113,8.45,.23);
    box(chest,0,4.6,.316,4.768,9.2,.602);
    box(black,0,1.23,.694,3.4,2.45,.21);
    for(let s of [-1,1]){
      box(w,s*1.91,1.21,.801,.782,2.418,.925);
      barrel(brass,s*1.91,1.31,1.247,.164,2.33);
      for(let y of [.28,2.273])barrel(dark,s*1.91,y,1.243,.255,.342);
    }
    box(chest,0,.122,1.166,4.81,.244,1.45);
    box(w,0,2.419,.825,5.271,.32,1.37);
    box(brass,0,2.411,1.511,5.325,.054,.042);
    garland(0,2.732,1.439,5.51,.418);
    for(let i=0;i<12;i++)barrel(iron,(i-5.5)*.234,.483,1.6,.021,.51);
    for(let j=0;j<4;j++)barrel(dark,.091,.361+j*.042,1.007+j*.058,.116,2.313,0,0,half);
    for(let i=0;i<15;i++){
      const px=(i-7)*.167;
      moving(px,.49,1.226+r()*.249,0,()=>{
        part(cone,fire,0,.396,0,.23,.792,.183);
        part(sphere,warm,0,.159,.105,.109,.28,.077);
      },(o,t)=>{o.scale.y=1.01+.332*sin(i+t*5)+.173*cos(t*7+i*5);o.rotation.z=.165*sin(t*3.19+i)});
    }
    for(let j of [-2,-1,1,2]){
      const q=j*.94;
      barrel(red,q,1.875,1.573,.143,.581);
      barrel(ivory,q,2.161,1.573,.154,.132);
      ball(red,q+.121,1.585,1.575,.226,.153,.157);
      ball(ivory,q+.283,1.585,1.571,.117,.115,.138);
    }
    clock(0,4.614,.864,1.497);
    for(let j of [-1,1]){soldier(j*1.782,2.585,1.025,1.487);lamp(3.291*j,3.72,1.094,.246)}
  });
  block(0,9.941,5.31,2.211);
  const hearth=lightSource(0xff8135,18,0,1.545,8.956,6.44);
  tick.push(t=>hearth.intensity=19+2.2*sin(4.321*t)+1.2*sin(7.9*t));

  // The assembly bench and four clear collection plinths.
  soft(0,1,6.363,3.902);
  block(0,1,3.44,1.64);
  at(0,0,1,0,()=>{
    box(w,0,.842,0,3.4,.156,1.6);
    box(brass,0,.812,0,3.422,.036,1.617);
    box(chest,0,.612,0,3.15,.34,1.357);
    box(w,0,.179,0,3.07,.107,1.314);
    for(const side of [-1,1]){
      for(let k=-1;k<=1;k++){
        const px=k*.963;
        box(light,px,.604,.687*side,.918,.229,.038);
        box(w,px,.604,.711*side,.866,.175,.031);
        ball(brass,px,.61,.757*side,.054);
      }
      for(let sign of [-1,1]){
        const px=side*1.469,pz=sign*.584;
        barrel(chest,px,.394,pz,.103,.786);
        for(let y of [.118,.443,.701])barrel(brass,px,y,pz,.129,.069);
        ball(w,px,.281,pz,.141);
        soft(px,pz,.46,.48);
      }
    }
    // Jointed task light and stacked tins, away from the interactive surface.
    const px=1.417;
    barrel(brass,px,.961,-.451,.193,.079);
    strut(copper,[px,1,-.45],[1.567,1.698,-.55],.054);
    strut(brass,[1.567,1.698,-.55],[1.109,1.93,-.355],.051);
    for(const [x,y,z] of [[px,1,-.45],[1.567,1.698,-.55],[1.109,1.93,-.355]])ball(brass,x,y,z,.065);
    part(taper,copper,1.083,1.815,-.334,.224,.201,.224,-.18,.1,-.25);
    bulb(1.044,1.683,-.318,.113);
    teddy(-1.347,.924,-.338,.788);
    soft(-1.347,-.338,.927,.83,.923);
    soft(px,-.451,.758,.734,.922);
    for(let k=0;k<3;k++){
      const x=-1.494+.165*k,z=.291-.065*k;
      barrel(colors[k],x,1.031,z,.072,.208);
      barrel(brass,x,1.149,z,.073,.033);
      soft(x,z,.311,.288,.922);
    }
    barrel(copper,1.434,1.066,.283,.105,.279);
    soft(1.434,.283,.47,.47,.922);
    for(let j=0;j<9;j++){
      const a=j*TAU/9;
      strut(j%2?light:red,[1.434,1.008,.283],[1.434+cos(a)*.143,1.377+r()*.211,.283+sin(a)*.133],.021);
    }
  });
  const lathe=new T.CylinderGeometry(1,1,1,36);
  const round=(m,x,y,z,d,h)=>part(lathe,m,x,y,z,d,h,d);
  for(const x of [-5,5])for(const z of [-4.4,5.2]){
    block(x,z,1.3,1.3);soft(x,z,2.636,2.636);soft(x,z,1.967,1.967);
    round(chest,x,.129,z,.497,.226);
    round(brass,x,.254,z,.396,.073);
    round(w,x,.471,z,.268,.521);
    for(let j=0;j<12;j++)barrel(brass,x+.269*sin(TAU*j/12),.51,z+.269*cos(TAU*j/12),.031,.501);
    round(w,x,.769,z,.636,.163);
    round(light,x,.861,z,.647,.038);
    round(brass,x,.82,z,.657,.049);
    round(honey,x,.742,z,.641,.022);
  }
  lightSource(0xffb654,3.826,1.023,1.62,.734,2.673);

  // An elevated circular railway. Its locomotive and carriages follow the
  // same curve independently, so even a close view keeps their axles aligned.
  const radius=7.276,trackY=4.684;
  function railPos(a,y,d=0){return [sin(a)*(radius+d),y,cos(a)*(radius+d)]}
  for(let q of [-1,1]){
    for(let j=0;j<2;j++){
      const mat=j?brass:iron;
      const path=new T.TorusGeometry(radius+.184*q,j?.037:.078,7,112);
      part(path,mat,0,trackY-.317+j*.34,0,1,1,1,half);
    }
  }
  for(let i=0;i<144;i++){
    const a=i*TAU/144,b=(i+1)*TAU/144;
    box(w,...railPos(a,trackY-.089),.145,.139,.758,0,a);
    strut(copper,railPos(a,trackY-(i%2?.313:.098),-.257),railPos(b,trackY-(i%2?.098:.313),-.257),.042);
    if(i%4===0)bulb(...railPos(a,trackY-.152,-.349),.041,honey);
    if(i%12===0){
      barrel(brass,...railPos(a,6.78,.49),.035,4.795);
      box(iron,...railPos(a,trackY-.397),.122,.116,1.156,0,a);
      lamp(...railPos(a,3.581),.196,trackY-.39);
    }
  }
  for(let j=0;j<6;j++){
    moving(0,trackY,0,0,()=>{
      box(iron,0,.24,0,1.41,.104,.493);
      box(red,0,.309,0,1.441,.078,.567);
      for(const x of [-.465,0,.465])for(let s of [-1,1]){
        barrel(black,x,.156,s*.181,.141,.089,half);
        barrel(brass,x,.155,s*.245,.101,.031,half);
      }
      if(j){
        box(j%2?green:red,0,.572,0,1.294,.53,.465);
        for(let k=0;k<5;k++)box(warm,(k-2)*.245,.628,0,.181,.26,.483);
        box(iron,0,.879,0,1.391,.089,.568);
        box(gold,0,.462,0,1.315,.037,.5);
      } else{
        barrel(black,.139,.52,0,.207,1.046,0,0,half);
        for(let x of [-.153,.186,.53])barrel(brass,x,.52,0,.214,.059,0,0,half);
        box(red,-.432,.619,0,.48,.582,.468);box(honey,-.428,.718,0,.296,.251,.483);
        box(brass,-.429,.932,0,.588,.064,.57);
        barrel(copper,.44,.785,0,.101,.363);
        barrel(brass,.44,.967,0,.134,.068);
        bulb(.66,.53,0,.129);
      }
    },(o,t)=>{const angle=PI-.95+t*.337-j*.221;o.rotation.y=angle;o.position.set(...railPos(angle,trackY+.018))});
  }

  // A parcel of steam starts with the engine's velocity, drifts up, then
  // disperses. The vapor is a separate batch so the engine never drags it.
  const steamMat=new T.MeshBasicMaterial({map:glowMap,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,opacity:.23});
  const steam=new T.InstancedMesh(quad,steamMat,32);
  steam.frustumCulled=false;scene.add(steam);
  tick.push(t=>{
    for(let j=0;j<32;j++){
      const age=(j/32+t*.72)%1;
      const theta=PI-.891+(t-age*1.09)*.337;
      helper.position.set(...railPos(theta,trackY+1.04+age*1.53,age*.17*sin(j*2)));
      helper.rotation.set(0,theta+j%2*half,0);
      helper.scale.setScalar(.201+age*1.19);
      helper.updateMatrix();steam.setMatrixAt(j,helper.matrix);
      steam.setColorAt(j,new T.Color(.82,.74,.62).multiplyScalar(1-age));
    }
    steam.instanceMatrix.needsUpdate=steam.instanceColor.needsUpdate=true;
  });

  for(let d of [-1,1])for(let z of [-5.5,0,5.5])lamp(d*3.62,4.183,z,.216,8.49);
  lamp(0,5.295,0,.32,8.45);
  scene.add(new T.HemisphereLight(0xffdfda,0xe7a376,.61));
  const moon=new T.DirectionalLight(0x87beff,1.75);
  moon.position.set(8,11,-8);moon.castShadow=true;
  Object.assign(moon.shadow.camera,{left:-14,right:14,bottom:-14,top:14,near:.4,far:39});
  moon.shadow.camera.updateProjectionMatrix();moon.shadow.bias=-.0005;moon.shadow.normalBias=.032;
  moon.shadow.mapSize.set(1024,1024);scene.add(moon);
  lightSource(0xffb75d,49,-3.62,3.91,-5.5,10);
  lightSource(0xffbe79,42,3.62,3.91,-5.5,11);
  lightSource(0xffc272,53,-3.62,3.89,5.5,10);
  lightSource(0xffb65f,42,3.62,3.89,5.5,11);
  lightSource(0xffc675,28,0,4.91,0,9);
  for(const {geo,mat,mount:parent,items} of pools.values()){
    const mesh=new T.InstancedMesh(geo,mat,items.length);
    items.forEach(([transform,color],i)=>{mesh.setMatrixAt(i,transform);mesh.setColorAt(i,color)});
    mesh.receiveShadow=!!mat.isMeshStandardMaterial;
    mesh.castShadow=mesh.receiveShadow&&parent===scene&&[cube,tube,lathe,cone,taper].includes(geo);
    parent.add(mesh);
  }
  pools.clear();
  return {
    start:[0,8.5,0],obstacles,bounds:[-8.6,-8.9,8.6,10.07],
    update(t,dt){for(const fn of tick)fn(t,dt)},openDoors
  };
};
