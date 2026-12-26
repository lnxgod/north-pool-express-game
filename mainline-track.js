// The roadbed is sampled in route metres. Longitudinal members meet end
// to end in world space so the rail gauge is constant around bends.
window.buildLineTrack=function(T,glow,route){
  'use strict';
  const root=new T.Group(),pieces=[],tmp=new T.Object3D(),base=new T.Object3D();
  const box=new T.BoxGeometry(),plane=new T.PlaneGeometry(),cyl=new T.CylinderGeometry(1,1,1,12);
  const disk=new T.CylinderGeometry(1,1,1,32),cone=new T.ConeGeometry(1,1,12),ball=new T.IcosahedronGeometry(1,1);
  const matte=new T.MeshLambertMaterial(),metal=new T.MeshPhongMaterial({specular:0xabc8db,shininess:47});
  const emit=new T.MeshBasicMaterial(),aura=new T.MeshBasicMaterial({map:glow,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
  const gold=0xf6b253,amber=0xffab46,hot=new T.Color(5,2.5,.71),lamp=new T.Color(2.8,1.36,.41);
  const iron=0x12212a,steel=0x556b7c,teal=0x124143,snow=0xd0e6fb,oak=0x834b30,claret=0x8e2720;
  const sides=[-1,1],pi=Math.PI,q=pi/2,{cos,sin}=Math;
  const stops=route.stations.slice(0,4).map(station=>station.at);
  let rows,origin;
  const yaw=s=>-Math.atan((route.x(s+.5)-route.x(s-.5)));
  function anchor(s){
    base.position.set(route.x(s),route.y(s),-s);
    base.rotation.set(0,yaw(s),0);base.updateMatrix();
  }
  function section(a,b,draw){
    rows=new Map();origin=(a+b)/2;
    anchor(origin);draw();
    const g=new T.Group();
    for(const {geo,mat,matrices,colors} of rows.values()){
      const m=new T.InstancedMesh(geo,mat,matrices.length/16);
      m.instanceMatrix.array.set(matrices);
      m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(colors),3);
      g.add(m);
    }
    g.visible=false;root.add(g);pieces.push({g,a,b});rows=null;
    return g;
  }
  const tint=new T.Color();
  function put(geo,mat,c,x,y,z,w,h,l,rx=0,ry=0,rz=0,global=false){
    const id=geo.id*65536+mat.id;
    let set=rows.get(id);
    if(!set){set={geo,mat,matrices:[],colors:[]};rows.set(id,set)}
    tmp.position.set(x,y,z);tmp.scale.set(w,h,l);tmp.rotation.set(rx,ry,rz);
    tmp.updateMatrix();if(!global)tmp.matrix.premultiply(base.matrix);
    tmp.matrix.toArray(set.matrices,set.matrices.length);
    tint.set(c).toArray(set.colors,set.colors.length);
  }
  const block=(c,...p)=>put(box,matte,c,...p),trim=(c,...p)=>put(box,metal,c,...p);
  const lit=(c,...p)=>put(box,emit,c,...p);
  const post=(c,x,y,z,r,h)=>put(cyl,metal,c,x,y,z,r,h,r);
  const halo=(c,x,y,z,r,m=aura)=>put(plane,m,c,x,y,z,r,r,1);
  const pool=(c,x,y,z,w,l)=>put(plane,aura,c,x,y,z,w,l,1,-q);
  function link(c,a,b,w,h,mat=matte,world=false){
    const [x,y,z]=a,[u,v,r]=b;
    tmp.position.set(x,y,z);tmp.lookAt(u,v,r);
    const e=tmp.rotation;
    put(box,mat,c,(x+u)/2,(y+v)/2,(z+r)/2,w,h,Math.hypot(u-x,v-y,r-z)+.015,e.x,e.y,e.z,world);
  }
  function at(s,u,v){
    const a=yaw(s);
    return [route.x(s)+cos(a)*u,route.y(s)+v,-s-sin(a)*u];
  }
  function span(c,start,end,u,v,w,h,m=matte){
    link(c,at(end,u,v),at(start,u,v),w,h,m,true);
  }
  function star(x,y,z,r){
    for(let n=0;n<4;n++)lit(hot,x,y,z,r*.112,r*(n%2?1.24:2),.058,0,0,n*pi/4);
    halo(amber,x,y,z+.1,r*7);
  }
  function sconce(x,y,z,r=1){
    const h=.32*r;
    post(iron,x,y,z,h*.83,r);
    post(gold,x,y-.32*r,z,h,r*.11);
    put(cyl,emit,lamp,x,y,z,h,.57*r,h);
    put(cone,metal,teal,x,y+.46*r,z,h*1.57,r*.41,h*1.57);
    put(cone,matte,snow,x,y+.54*r,z,h*1.33,r*.32,h*1.33);
    halo(amber,x,y,z+h,6.8*r);pool(amber,x,.048,z,r*6,r*8);
  }
  function rail(a,b){
    for(let i=0;i<80;i++){
      const s=a+.4+i*.8;anchor(s);
      block(i%4?0x392523:0x573526,0,.053,0,3.18,.141,.29);
      for(const j of sides){
        const x=j*.91;
        trim(iron,x,.139,0,.37,.056,.277);
        trim(steel,x+j*.143,.185,0,.078,.089,.09);
        if(i%3)block(snow,j*1.365,.139,0,.395,.047,.22);
      }
      if(i%4===2)block(snow,.2*sin(s),.132,0,.88,.043,.236);
    }
    for(let s=a;s<b;s+=2){
      const bridge=s>=1700&&s<2010;
      span(bridge?0x3c302b:0x39404c,s,s+2,0,-.165,bridge?6.65:3.69,.397);
      for(const j of sides){
        const x=j*.91;
        span(steel,s,s+2,x,.183,.1,.117,metal);
        span(0xc3d6df,s,s+2,x,.237,.158,.046,metal);
        span(0x8ea6bd,s,s+2,x+.04*j,.262,.032,.005,emit);
        if(!bridge)span(0xabc5db,s,s+2,j*1.75,-.025,.44,.17);
      }
    }
    // Telegraph poles alternate with small marker lamps on open track.
    for(let s=a+8;s<b;s+=32){
      if((s>1650&&s<2050)||(s>2960&&s<3280)||s<37||stops.some(v=>Math.abs(v-s)<38))continue;
      anchor(s);
      const u=-4.8;
      block(oak,u,3.45,0,.22,7.24,.22);
      for(const y of [5.9,6.55]){
        block(oak,u,y,0,2.3,.154,.2);block(snow,u,y+.113,0,2.3,.08,.208);
        for(const j of sides)post(teal,u+j*.86,y+.15,0,.104,.286);
      }
      post(iron,3,.62,0,.073,1.54);sconce(3,1.52,0,.63);
    }
  }
  for(let a=-64;a<5520;a+=64)section(a,a+64,()=>rail(a,a+64));
  // Steel lattice bents, cross-bracing, suspended strings of lamps.
  for(let a=1700;a<2010;a+=62)section(a,a+62,()=>{
    for(let i=0;i<10;i++){
      const s=a+i*6.2,b=s+6.2;
      for(const j of sides){
        const x=j*3.06;
        span(claret,s,b,x,-.63,.37,.98,metal);
        for(const y of [.36,1.09,1.41])span(y>1.2?snow:iron,s,b,x,y,.12,.13);
        link(claret,at(s,x,.36),at(b,x,1.36),.1,.115,metal,true);
        link(claret,at(s,x,1.36),at(b,x,.36),.1,.115,metal,true);
        anchor(s);
        trim(claret,x,.77,0,.17,1.74,.23);
        if(i%2)continue;
        const h=j*3.43;
        link(iron,[x,-.19,0],[j*4.88,-32,0],.65,.7,metal);
        link(claret,[x,-1,0],[-x,-8,0],.45,.56,metal);
        trim(claret,h,4.45,0,.38,10.52,.42);
        trim(gold,h,3.05,0,.48,.146,.52);
        trim(gold,h,8.04,0,.48,.14,.52);
        link(claret,[x,7.03,0],[j*1.26,9.31,0],.33,.33);
        sconce(h,3.69,.327,.89);
        for(let k=0;k<8;k++){
          const f=k/8;
          anchor(s+f*12.4);
          const y=6.94-1.57*sin(f*pi);
          lit(k%2?lamp:hot,h,y,0,.12,.15,.12);halo(amber,h,y,.14,2.0);
        }
        for(const y of [8.57,9.47])span(claret,s,s+12.4,h,y,.33,.28,metal);
        for(const dir of sides)link(claret,at(s,h,dir>0?1.5:8.53),at(s+12.4,h,dir>0?8.53:1.5),.26,.29,metal,true);
      }
      if(i%2===0){
        anchor(s);
        // Generous headroom keeps the chase camera below the steel.
        for(const h of [11.95,12.58])trim(claret,0,h,0,7.21,.34,.41);
        for(const j of sides){
          trim(claret,3.43*j,10.72,0,.38,3.68,.42);
          link(claret,[3.43*j,9.18,0],[1.35*j,11.95,0],.4,.42,metal);
        }
        block(snow,0,12.85,0,7.21,.21,.47);star(0,11.74,.25,.61);
      }
    }
  });
  // Brick-lined bore with a raised stone arch. Build each ring in the
  // moving track's normal plane and stitch adjacent centres in world space.
  function arch(s,r,depth,face){
    anchor(s);
    for(let k=0;k<24;k++){
      const angle=(k+.5)*pi/24;
      const c=face?(k%2?0x958f89:0xaba79e):0x604b43;
      block(c,r*cos(angle),7.2+r*sin(angle),0,face?.85:.39,r*.128,depth,0,0,angle);
    }
    for(const side of sides)block(face?0x848487:0x4b4447,side*r,3.5,0,face?.86:.4,7.48,depth);
  }
  for(let a=2990;a<3260;a+=54)section(a,a+54,()=>{
    for(let j=0;j<6;j++){
      const s=a+j*9;
      anchor(s+4.5);
      for(const side of sides){
        block(0x261f25,side*7.23,3.5,0,.72,7.4,10.32);
        block(0x272229,side*4.2,-.15,0,5.0,.44,10.32);
      }
      for(let k=0;k<14;k++){
        const angle=(k+.5)*pi/14;
        block(0x2d2227,7.24*cos(angle),7.2+7.24*sin(angle),0,.76,1.75,10.32,0,0,angle);
      }
      arch(s,6.72,.42,false);
      for(const side of sides){
        const x=side*6.24;
        for(let i=0;i<4;i++)span(0x5f473a,s,s+9,x,.89+i*.32,.14,.114,metal);
        post(gold,x,3.43,0,.15,.27);sconce(x,4.1,0,.93);
        halo(amber,x,3.89,.28,8.82);
        pool(amber,x*.71,.154,.13,11.2,8.24);
        span(0x733b26,s,s+9,x*.37,.23,.046,.054,emit);
      }
    }
  });
  for(const a of [2990,3260])section(a-2,a+2,()=>{
    arch(a,6.85,2.05,true);
    for(const j of sides) {
      for(let k=0;k<15;k++)block(k%2?0x73767d:0x606976,7.83*j,.36+k*.72,0,1.698,.692,2.46);
      block(snow,7.83*j,10.91,0,1.91,.34,2.72);
      sconce(7.64*j,6.01,1.59,1.43);
      post(iron,7.64*j,5.32,1.57,.24,.44);
      for(let k=0;k<9;k++){
        const u=(k+.52)*pi/17;
        block(snow,7.26*cos(u)*j,7.31+7.28*sin(u),0,.42,1.42,2.3,0,0,u*j);
      }
    }
    star(0,13.69,1.31,1.06);
  });
  const signs=new Map();
  function sign(label,x,y,z,width,angle=0){
    if(!signs.has(label)){
      const c=document.createElement('canvas');c.width=1024;c.height=210;
      const g=c.getContext('2d');g.fillStyle='#08282b';g.fillRect(0,0,1024,210);
      g.strokeStyle='#e8b767';g.lineWidth=12;g.strokeRect(12,12,1000,186);
      g.lineWidth=3;g.strokeRect(26,26,972,158);
      g.fillStyle='#ffedd2';g.font='bold 113px Georgia,serif';g.textAlign='center';g.fillText(label,512,145,842);
      for(const x of [65,959]){
        g.save();g.translate(x,105);g.rotate(pi/4);g.fillRect(-13,-13,26,26);g.restore();
      }
      const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      signs.set(label,new T.MeshBasicMaterial({map}));
    }
    put(plane,signs.get(label),0xffffff,x,y,z,width,width*.205,1,0,angle);
  }
  function depot(name,wood,signal=false){
    const x=7.58,w=signal?2.49:3.06,len=signal?3.4:7.77,h=signal?8.25:6.03;
    block(0x432723,7,.47,0,9.1,1.34,33.12);
    block(snow,7,1.22,0,9.22,.189,33.21);
    trim(gold,2.36,1.06,0,.08,.12,33.17);
    for(let i=-16;i<=16;i++){
      trim(iron,2.43,.58,i,.17,1.49,.31);
      block(0xb1c4d1,3.37,1.32,i,1.669,.041,.88);
    }
    block(wood,x,(h+1.32)/2,0,w*2,h-1.31,len*2);
    for(let i=0;i<18;i++){
      block(wood,x,h+i*.13,0,w*2*(1-i/18),.146,len*2);
    }
    for(const s of sides){
      const a=Math.atan(2.34/w),r=Math.sqrt(w*w+2.34**2);
      block(claret,x+s*w*.56,h+1,0,r*1.24,.38,2*len+1.65,0,0,-s*a);
      block(snow,x+s*w*.56,h+1.29,0,r*1.26,.38,2*len+1.72,0,0,-s*a);
      for(let k=0;k<16;k++){
        const px=x+s*k*w*.075,y=h+2.23-k*.176;
        lit(hot,px,y,len+.89,.13,.123,.074);halo(amber,px,y,len+.94,1.51);
      }
      const b=x+s*w*.486;
      lit(lamp,b,h-2.73,len+.082,w*.69,2.02,.102);
      trim(iron,b,h-2.73,len+.16,.107,2.06,.061);
      trim(iron,b,h-2.56,len+.16,w*.69,.092,.061);
      block(snow,b,h-3.79,len+.14,w*.77,.1,.32);
      block(oak,x+s*w,h*.5+.65,len,.234,h-1.32,.24);
      halo(amber,b,h-2.73,len+.22,5.81);
      for(let j=0;j<4;j++){
        const xx=x-w-(.28+j*.13);
        if(!signal)block(oak,xx,2.13-j*.12,s*10,.14,.17,3.56);
      }
    }
    sign(name,x,h-.88,len+.16,2*w-.34);
    put(disk,metal,gold,x,h+.71,len+.16,.701,.132,.701,q);
    put(disk,emit,0xffdf9f,x,h+.71,len+.24,.618,.131,.618,q);
    for(let n=0;n<12;n++){
      const a=n*pi/6;block(iron,x+sin(a)*.521,h+.71+cos(a)*.521,len+.332,.04,.136,.043,0,0,-a);
    }
    block(iron,x-.115,h+.88,len+.382,.069,.429,.07,0,0,.53);
    block(iron,x,h+.93,len+.393,.069,.57,.066);
    for(let i=-Math.floor(len/2.18);i<=Math.floor(len/2.18);i++){
      const z=i*2.18,a=x-w-.06;
      lit(lamp,a,h-2.16,z,.122,2.337,1.588);
      trim(iron,a-.06,h-2.16,z,.09,2.35,.108);
      trim(iron,a-.06,h-2.08,z,.089,.121,1.614);
      block(snow,a-.1,h-3.4,z,.38,.119,1.92);
      pool(amber,a-.5,1.367,z,5.8,3.76);
    }
    block(0x983f33,3.66,4.99,0,2.71,.21,2*len+1.45,0,0,.17);
    block(snow,3.66,5.16,0,2.78,.19,2*len+1.49,0,0,.17);
    for(let j=-1;j<=1;j++){
      const z=j*len;
      post(teal,2.57,3.15,z,.121,3.65);
      for(const s of sides)link(oak,[2.57,3.68,z],[2.57,4.76,z+s*.96],.148,.148);
    }
    for(let j=-len;j<len;j+=.242){
      const y=4.55+.258*cos(j*1.58);
      lit(lamp,2.35,y,j,.129,.12,.115);halo(amber,2.35,y,j+.12,1.64);
    }
    sign(name,2.23,4.1,0,5.6,-q);
    block(claret,x+1,h+1.44,-2.1,.92,3.66,.97);
    block(snow,x+1,h+3.33,-2.1,1.32,.31,1.33);
    for(const j of sides){
      sconce(3.09,4.56,j*14.61,.9);post(iron,3.09,2.81,j*14.61,.116,3.05);
      for(let k=0;k<8;k++){
        const px=5.27+k%4,py=1.66+.11*sin(k),pz=j*(12.29+Math.floor(k/4));
        block([claret,teal,oak,0x315997][k%4],px,py,pz,.959,.77,.936);
        trim(gold,px,py,pz,.14,.81,.97);
        trim(gold,px,py,pz,.98,.81,.125);
      }
    }
  }
  section(-18,18,()=>depot('MIDNIGHT',teal));
  section(stops[0]-18,stops[0]+18,()=>depot('SIGNAL HOUSE',claret,true));
  section(2182,2218,()=>depot('PINE HOLLOW',teal));
  section(3584,3616,()=>{
    const x=7.24;
    for(const i of sides)for(const j of sides){
      const a=x+i*1.92,z=j*1.92;
      block(0x492920,a,3.56,z,.42,7.64,.42);
      trim(gold,a,6.23,z,.53,.32,.53);
      link(oak,[a,.32,z],[a,6.52,-z],.315,.322);
      link(oak,[a,.32,z],[2*x-a,6.52,z],.315,.322);
    }
    put(disk,matte,oak,x,9.1,0,3.03,4.37,3.03);
    for(let i=0;i<5;i++)put(disk,metal,i%2?iron:teal,x,7+i*1.054,0,3.127,.171,3.127);
    put(cone,metal,teal,x,12.29,0,3.49,2.41,3.49);
    put(cone,matte,snow,x,12.48,0,3.44,2.41,3.44);
    star(x,13.95,0,.72);
    for(let n=0;n<44;n++){
      const a=n*pi/22;
      const u=x+3.14*cos(a),z=3.14*sin(a);
      lit(hot,u,10.6,z,.12,.17,.13);halo(amber,u,10.61,z+.15,1.56);
    }
    sign('WATER',x,9,3.19,4.26);
    post(iron,3.1,3.1,0,.353,6.45);
    for(const y of [1.1,4.16,6.13])post(gold,3.1,y,0,.435,.238);
    put(cyl,metal,steel,4.17,6.5,0,.351,2.93,.351,0,0,q);
    put(cyl,metal,teal,3.09,5.71,2.37,.327,5.41,.327,q);
    for(let i=0;i<8;i++)put(cyl,metal,gold,3.09,5.71,i*.68,.356,.105,.356,q);
    post(iron,3.09,5.08,4.98,.344,1.54);
    sconce(3.1,6.95,.03,.84);
  });
  const sem=new T.MeshBasicMaterial({fog:false});
  const semHalo=aura.clone();semHalo.fog=false;
  section(4812,4828,()=>{
    post(iron,3.07,4.23,0,.161,8.7);
    for(let i=0;i<7;i++)post(i%2?claret:snow,3.07,.9+i*.72,0,.208,.713);
    block(iron,3.07,6.36,0,1.21,2.54,.68);
    block(snow,3.07,7.71,0,1.38,.18,.92);
    put(disk,metal,gold,3.07,6.39,.38,.551,.173,.551,q);
    put(disk,sem,0xffffff,3.07,6.39,.5,.427,.136,.427,q);
    halo(0xffffff,3.07,6.39,.65,9.71,semHalo);
    sign('JUNCTION',5.05,4.25,.089,4.17);
    post(iron,7.04,2.32,0,.143,4.73);
  });
  const blade=section(4819,4821,()=>{
    block(claret,4.79,7.09,0,3.54,.57,.3);
    block(snow,5.79,7.09,.17,.42,.56,.044);
  });
  const bank=section(4851,4869,()=>{
    for(let i=0;i<37;i++){
      const z=4.73*sin(i*47.21),x=3.46*cos(i*2.4);
      const r=1.32+.74*sin(i*346.8)+1.36*(1-Math.abs(x)/4);
      put(ball,matte,i%3?snow:0xadc4df,x,.19,z,r,r*1.14,r*1.13,0,i*8.2,.23);
    }
  });
  section(4820,4860,()=>{
    for(const j of sides)for(let i=0;i<12;i++){
      const s=4821+i*3;
      link(steel,at(s+3,.91*j-.082*(i+1)**2,.205),at(s,.91*j-.082*i*i,.205),.15,.091,metal,true);
    }
    anchor(4836);
    post(iron,2.72,.68,0,.09,1.64);
    trim(claret,2.72,1.51,0,.72,.72,.109,0,0,.785);
    trim(gold,2.72,1.59,0,.204,.113,.16);
  });
  const gates=stops.map(s=>{
    const glass=new T.MeshBasicMaterial({fog:false}),light=aura.clone();light.fog=false;
    const g=section(s-12,s+12,()=>{
      for(const k of sides){
        const x=k*2.06;
        trim(gold,x,.117,0,.18,.19,24);
        lit(lamp,x,.228,0,.087,.042,24);
        for(let i=-12;i<=12;i++){
          lit(hot,x,.259,i,.264,.049,.152);
          pool(amber,x,.286,i,2.45,2.32);
        }
        const z=12*k;
        lit(hot,0,.176,z,4.39,.062,.255);pool(amber,0,.199,z,7.53,2.46);
        const u=-2.74;
        post(teal,u,2.106,z,.154,4.49);
        for(const h of [.57,2.95,3.71,4.71])post(gold,u,h,z,h>3?.452:.223,.169);
        put(cyl,glass,0xffffff,u,4.21,z,.342,.824,.342);
        put(cone,matte,snow,u,4.999,z,.54,.531,.54);
        star(u,5.439,z,.472);
        halo(0xffffff,u,4.194,z+.42,10.47,light);
        pool(amber,u,.085,z,6.24,9.93);
      }
    });
    return {glass,light,g};
  });
  root.userData.update=(f,d,t)=>{
    root.position.set(-route.x(d),-route.y(d),d);
    for(const {g,a,b} of pieces)g.visible=a-d<205&&b-d> -30;
    const n=f.cleared||0;
    for(let i=0;i<gates.length;i++){
      const lamp=gates[i],on=n>i;
      lamp.glass.color.set(on?0x58ff8a:0xffb446).multiplyScalar(4.5);
      lamp.light.color.set(on?0x58ff8a:0xffaf36).multiplyScalar(1.27+.16*sin(6*t));
    }
    sem.color.set(n===4?0x23ff60:0xff3015).multiplyScalar(4);
    semHalo.color.set(n===4?0x23ff60:0xff2408).multiplyScalar(1.94+.35*sin(t*7));
    bank.visible=bank.visible&&n<4;
    blade.visible=blade.visible&&n<4;
  };
  root.userData.update({},0,0);
  return root;
};
