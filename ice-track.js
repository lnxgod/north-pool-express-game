// Track coordinates are railway chainages in meters. In the moving world the
// driver is always at z = 0, facing the decreasing Z axis.
window.buildIceTrack=function buildIceTrack(T,glow,route){
  'use strict';
  const track=new T.Group(), pieces=[], tmp=new T.Object3D();
  const box=new T.BoxGeometry(), plane=new T.PlaneGeometry();
  const tube=new T.CylinderGeometry(1,1,1,12),disc=new T.CylinderGeometry(1,1,1,40);
  const cone=new T.ConeGeometry(1,1,12), ball=new T.SphereGeometry(1,10,6);
  const matte=new T.MeshLambertMaterial();
  const polished=new T.MeshPhongMaterial({specular:0xe1ecff,shininess:44});
  const light=new T.MeshBasicMaterial({fog:false});
  const halo=new T.MeshBasicMaterial({map:glow,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false});
  const guide=light.clone(), glowGuide=halo.clone(), warning=light.clone(), warningGlow=halo.clone();
  const snow=0xb6d3ed, brass=0xf1ad42, black=0x101b24, steel=0x7896a7;
  const teal=0x10404a, red=0xc02f23, oak=0x442519, white=0xffffff, gold=0xffaf38;
  const sides=[-1,1],pi=Math.PI;
  const lamp=new T.Color(0xffc06c).multiplyScalar(2.5);
  const hot=new T.Color(0xffde95).multiplyScalar(4.5);
  let bucket;

  // Each stretch of ties, rail and fittings is culled as a single unit.
  // Instance colors keep the holiday trim and fittings in a few draw calls.
  function section(x,at,front,rear,paint){
    bucket=new Map();
    paint();
    const group=new T.Group();
    for(const {geo,mat,rows} of bucket.values()){
      const mesh=new T.InstancedMesh(geo,mat,rows.length);
      rows.forEach(({m,c},i)=>{
        mesh.setMatrixAt(i,m);
        mesh.setColorAt(i,c);
      });
      group.add(mesh);
    }
    group.position.x=x;
    pieces.push({group,at,front,rear});
    track.add(group);
  }
  function put(geo,mat,c,x,y,z,w,h,l,rx=0,ry=0,rz=0){
    const id=geo.id+'/'+mat.id;
    if(!bucket.has(id))bucket.set(id,{geo,mat,rows:[]});
    tmp.position.set(x,y,z);tmp.scale.set(w,h,l);
    tmp.rotation.set(rx,ry,rz);tmp.updateMatrix();
    bucket.get(id).rows.push({m:tmp.matrix.clone(),c:new T.Color(c)});
  }
  const wood=(c,...args)=>put(box,matte,c,...args);
  const trim=(c,...args)=>put(box,polished,c,...args);
  const lit=(c,...args)=>put(box,light,c,...args);
  const flare=(c,x,y,z,r,m=halo)=>put(plane,m,c,x,y,z,r,r,1);
  const wash=(c,x,y,z,w,l,m=halo)=>put(plane,m,c,x,y,z,w,l,1,-pi/2);
  const post=(c,x,y,z,r,h)=>put(tube,polished,c,x,y,z,r,h,r);
  const slope=(x1,h1,z1,x2,h2,z2,w,h,material,c)=>{
    const dx=x2-x1, dy=h2-h1, dz=z2-z1;
    tmp.position.set(x1,h1,z1);
    tmp.lookAt(x2,h2,z2);
    const {x,y,z}=tmp.rotation;
    put(box,material,c,(x1+x2)/2,(h1+h2)/2,(z1+z2)/2,w,h,Math.hypot(dx,dy,dz),x,y,z);
  };
  function star(x,y,z,r){
    for(let n=0;n<4;n++)lit(hot,x,y,z,r*.10,r*(n%2?1.18:2),.09,0,0,n*pi/4);
    flare(gold,x,y,z+.08,r*9);
  }

  function rails(length,offset,approach){
    const count=Math.ceil(length/.84), spacing=length/count;
    for(let i=0;i<count;i++){
      const z=-(i+.5)*spacing, j=offset-z;
      const rise=approach?Math.min(j/6,1):1;
      const y=.26*rise;
      const size=3.16+.07*Math.sin(28.16*j);
      wood(i%3?0x382a26:0x513426,0,y-.205,z,size,.141,.295);
      for(const sign of sides){
        const x=sign*.91;
        trim(black,x,y-.115,z,.43,.053,.304);
        for(const dx of [-.149,.149])trim(steel,x+dx,y-.076,z,.073,.08,.086);
        if((i+sign)%3)wood(snow,sign*1.34,y-.121,z,.42,.042,.215);
      }
      if(i%4===1)wood(snow,.21*Math.sin(i*13.5),y-.124,z,.74+.35*Math.cos(j),.039,.16);
    }
    for(let j=0;j<length;){
      const end=Math.min(length,j+10,approach&&offset+j<6?6-offset:Infinity);
      const y=v=>approach?.26*Math.min((offset+v)/6,1):.26;
      for(const sign of sides){
        const x=.91*sign;
        for(const [c,w,h,l] of [[black,.217,.04,.113],[steel,.082,.088,.073],[0xc6deee,.147,.046,.023]]){
          slope(x,y(end)-l,-end,x,y(j)-l,-j,w,h,polished,c);
        }
        slope(x+sign*.042,y(end)+.002,-end,x+sign*.042,y(j)+.002,-j,.026,.005,light,0x9bb4c7);
        trim(black,x+sign*.08,y(j)-.07,-j-.10,.072,.129,.366);
        for(const dz of [.026,.195])trim(brass,x+sign*.114,y(j)-.068,-j-dz,.058,.071,.074);
      }
      j=end;
    }
  }
  function smallLamp(x,z){
    post(black,x,.54,z,.095,1.22);
    post(brass,x,.93,z,.155,.145);
    wood(black,x,1.13,z,.50,.12,.50);
    lit(lamp,x,1.4,z,.35,.42,.35);
    wood(black,x,1.63,z,.56,.097,.56);
    wood(snow,x,1.71,z,.55,.081,.55);
    flare(gold,x,1.4,z+.19,4.2);
    wash(gold,x,.048,z,3.55,5.7);
  }
  // A torn railhead leads off the last intact cross ties and down into the
  // lake. Boards remain out of the line of sight as the engine comes off.
  function damage(){
    for(const sign of sides){
      const x=sign*.91, end=sign<0?3.95:2.84;
      for(const [z0,z1,h0,h1,dx] of [[0,-1.4,.26,.217,.092],[-1.4,-end,.217,-.53,.45]]){
        const x0=x+(z0?.092*sign:0),x1=x+dx*sign;
        slope(x1,h1-.078,z1,x0,h0-.078,z0,.087,.134,polished,steel);
        slope(x1,h1-.022,z1,x0,h0-.022,z0,.15,.05,polished,snow);
      }
      wood(oak,x*1.37,.014,-2.85+sign*.28,.31,.186,1.42,.13,sign*.73,.14);
      const p=sign*3.13;
      post(black,p,1.65,0,.123,3.48);
      for(let i=0;i<4;i++){
        post(red,p,.49+i*.55,0,.142,.28);
        post(snow,p,.76+i*.55,0,.142,.268);
      }
      post(brass,p,2.59,0,.294,.18);
      post(brass,p,3.40,0,.42,.18);
      put(cone,matte,snow,p,3.637,0,.40,.35,.40);
      put(tube,warning,white,p,3,0,.32,.64,.32);
      flare(white,p,3,.35,6.68,warningGlow);
      wash(white,p,.034,0,4.63,8,warningGlow);
      for(const dir of sides){
        wood(white,p,2,.13,.24,1.46,.07,0,0,dir*.77);
        wood(red,p,2,.19,.137,1.24,.05,0,0,dir*.77);
      }
    }
    wood(oak,.12,.026,-.68,3.33,.178,.28,-.02,.093,.022);
    wood(oak,-.041,-.056,-1.65,3.62,.163,.28,-.1,-.144,-.14);
  }
  // The two tapered guide rails collect the wheel flanges. Their lamps
  // share the simulation's signal for a viable approach.
  function landing(){
    for(const s of sides){
      const a=s*2.36,b=s*.975;
      slope(a,.016,.15,b,.235,-6.08,.43,.125,polished,brass);
      slope(a,.094,.15,b,.312,-6.08,.294,.038,polished,0xf9dfaa);
      slope(a,.118,.15,b,.336,-6.08,.116,.018,guide,white);
      for(let i=0;i<7;i++){
        const x=a+(b-a)*i/7;
        trim(black,x,.102+i*.031,-i*.87,.41,.031,.12,0,s*.225);
        wood(snow,x+s*.26,.059+i*.029,-i*.87,.23,.146,.55,0,s*.225);
      }
      for(const j of [0,1]){
        const x=s*(j?2.79:3.48), z=j?-8.42:0;
        const top=j?2.72:5.17;
        trim(teal,x,.43,z,.69,.82,.69);
        trim(brass,x,.86,z,.8,.13,.8);
        post(black,x,top/2,z,.22,top);
        for(let n=0;n<4;n++)post(brass,x,1+n*.32,z,.258,.078);
        post(brass,x,top-.06,z,.54,.27);
        post(teal,x,top-.19,z,.68,.126);
        put(tube,guide,white,x,top+.42,z,.42,.83,.42);
        for(const i of sides)post(brass,x+i*.33,top+.42,z+.26,.039,.93);
        post(brass,x,top+.893,z,.59,.137);
        put(cone,matte,snow,x,top+1.16,z,.67,.5,.67);
        flare(white,x,top+.47,z+.45,j?6.8:12,glowGuide);
        wash(white,x,.045,z,6,11,glowGuide);
        if(j)continue;
        star(x,top+1.8,.02,.52);
        // Inward-facing enamel chevrons with a lit rim.
        for(let n=0;n<2;n++){
          const q=x+s*n*.91;
          for(const i of sides){
            const r=s*i*.76;
            trim(teal,q,3.61+i*.43,.31,.54,1.72,.17,0,0,-r);
            put(box,guide,white,q,3.61+i*.43,.427,.31,1.39,.116,0,0,-r);
          }
        }
      }
    }
  }
  function signboard(){
    const c=document.createElement('canvas');c.width=1024;c.height=208;
    const g=c.getContext('2d');
    g.fillStyle='#08252b';g.fillRect(0,0,c.width,c.height);
    g.strokeStyle='#f6c170';g.lineWidth=12;g.strokeRect(12,12,1000,184);
    g.lineWidth=2;g.strokeRect(26,26,972,156);
    g.font='bold 111px Georgia, serif';g.textAlign='center';
    g.fillStyle='#fff2bf';g.fillText('NORTH POOL',512,140);
    for(const x of [72,952]){
      g.save();g.translate(x,104);g.rotate(pi*.25);g.fillRect(-17,-17,34,34);g.restore();
    }
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return new T.MeshBasicMaterial({map});
  }
  function fir(x,z,h){
    post(oak,x,h*.18,z,.21,h*.38);
    for(let i=0;i<5;i++){
      const y=h*(.28+.137*i),r=h*(.258-.034*i);
      put(cone,matte,0x104234,x,y,z,r,h*.349,r);
      put(cone,matte,0xcde8ff,x,y+.044*h,z,r*.91,h*.317,r*.91);
      for(let j=0;j<16;j++){
        const a=j*pi/8, px=x+.908*r*Math.cos(a),pz=z+.908*r*Math.sin(a),py=y-h*(.154-.021*Math.cos(a*4));
        const c=j%3?hot:0xf32119;
        lit(c,px,py,pz,.072,.072,.072);
        flare(j%3?gold:0xff2612,px,py,pz+.094,.86);
      }
    }
    star(x,h*1.065,z,h*.088);
  }
  function depot(){
    const title=signboard();
    // A snow-dusted raised platform, glowing windows and overhanging eaves.
    wood(0x352623,7.02,.31,0,9.26,1.83,33.24);
    wood(snow,7.02,1.271,0,9.31,.16,33.28);
    trim(brass,2.35,1.077,0,.108,.09,33.21);
    for(const s of sides){
      wood(0x734836,7.02,1.086,s*16.654,9.29,.267,.219);
      for(let i=0;i<=8;i++){
        const x=2.597+i*1.10;
        wood(oak,x,.83,s*16.78,.242,2.44,.32);
        wood(snow,x,2.08,s*16.78,.326,.113,.372);
        trim(brass,x,1.855,s*16.78,.259,.121,.348);
        if(i===8)continue;
        wood(teal,x+.55,1.856,s*16.78,1.168,.153,.166);
        wood(snow,x+.55,1.962,s*16.78,1.105,.066,.158);
        for(const sign of sides)wood(0x774535,x+.55,.54,s*16.748,1.267,.125,.096,0,0,sign*.696);
        lit(lamp,x+.55,1.133,s*16.801,.115,.09,.099);
        flare(gold,x+.55,1.173,s*16.89,1.256);
      }
    }
    for(let n=-12;n<=12;n++){
      wood(oak,2.32,.49,1.28*n,.251,1.386,.213);
      wood(0x9cb4d7,3.47,1.36,1.28*n,1.75,.039,1.21);
    }
    wood(teal,7.66,3.719,0,5.68,4.78,15.25);
    for(let n=0;n<20;n++){
      wood(0x24525a,7.66,1.54+n*.233,0,5.73,.19,15.34);
    }
    const beam=0x692b23;
    for(let i=0;i<20;i++){
      const depth=(19.8-i)*.28;
      wood(teal,7.66,6.12+i*.12,0,depth,.135,15.29);
    }
    wood(0x7b392c,9.28,7.63,-2.18,.862,3.12,.936);
    wood(beam,9.28,9.07,-2.18,1.212,.373,1.26);
    wood(snow,9.28,9.33,-2.18,1.27,.187,1.29);
    wood(black,9.28,9.44,-2.18,.742,.073,.74);
    for(const s of sides){
      const z=s*7.68;
      wood(beam,7.66+s*1.62,7.178,0,4.43,.31,17.24,0,0,-s*.69);
      wood(snow,7.66+s*1.62,7.43,0,4.47,.338,17.32,0,0,-s*.69);
      wood(brass,7.66+s*1.62,7.18,8.63,4.43,.098,.095,0,0,-s*.69);
      wood(beam,7.66,4.32,z,5.9,.17,.156);
      wood(beam,7.66,5.91,z,6.09,.19,.162);
      for(const q of sides){
        const px=7.66+q*1.58;
        wood(beam,px,3.093,z,1.87,2.212,.15);
        lit(lamp,px,3.124,z+s*.09,1.55,1.92,.087);
        wood(teal,px,3.124,z+s*.177,1.69,.093,.09);
        wood(teal,px,3.124,z+s*.179,.085,2.02,.092);
        wood(snow,px,2.049,z+s*.133,2.037,.146,.398);
        flare(gold,px,3.15,z+s*.23,5.5);
      }
      post(black,4.81,3.7,z,.15,4.94);
      put(plane,title,white,7.66,5.123,z+s*.15,5.362,1.113,1,0,s>0?0:pi);
      for(let i=0;i<17;i++){
        const x=7.66+s*(.11+i*.199),y=8.44-i*.168;
        lit(hot,x,y,8.69,.094,.109,.113);flare(gold,x,y,8.81,1.81);
      }
      // Station clock, set a few minutes before midnight.
      const face=(r,d,mat,c)=>put(disc,mat,c,7.66,6.934,z+s*d,r,.093,r,pi*.5);
      face(.97,.12,polished,brass);face(.874,.21,matte,teal);face(.811,.26,light,0xffdc9e);
      for(let n=0;n<12;n++){
        const a=pi*n/6;
        wood(black,7.66+.692*Math.sin(a),6.934+.692*Math.cos(a),z+s*.311,.054,n%3?.10:.179,.062,0,0,-a);
      }
      for(const [a,l] of [[.52,.62],[.045,.416]]){
        wood(black,7.66-l*.5*Math.sin(a),6.934+l*.5*Math.cos(a),z+s*.361,.082,l,.078,0,0,a);
      }
      face(.087,.414,polished,brass);
      for(const sx of sides){
        const x=7.66+2.70*sx;
        wood(beam,x,3.72,z,.275,4.68,.296);
        for(let i=0;i<7;i++)wood(brass,x,1.89+.60*i,z+.17,.175,.064,.074);
      }
      wood(beam,7.66,3.03,z,.349,3.49,.232);
      // Evergreen garlands and red bows on the big windows.
      for(let j=0;j<35;j++){
        const x=7.66+(j-17)*.158, y=4.21+.148*Math.cos(pi*j/8.5);
        put(ball,matte,0x0a4a36,x,y,z+s*.256,.218,.132,.122);
        if(j%3===0)put(ball,polished,j%2?brass:red,x,y,z+s*.337,.094,.094,.091);
      }
      for(const axis of sides){
        wood(red,7.66+.128*axis,4.204,z+.332,.416,.229,.153,0,0,axis*.53);
        wood(red,7.66+.096*axis,4.046,z+.306,.142,.517,.109,0,0,axis*.41);
      }

    }
    for(let n=-3;n<=3;n++){
      const z=2.14*n;
      wood(beam,4.745,3.18,z,.175,3.55,1.719);
      lit(lamp,4.656,3.343,z,.087,2.149,1.444);
      wood(teal,4.58,3.34,z,.103,2.27,.092);
      wood(teal,4.58,3.34,z,.107,.097,1.57);
      wood(snow,4.586,2.229,z,.35,.15,1.76);
      wash(gold,4.27,1.43,z,6.79,3.4);
    }
    wood(beam,3.64,5.06,0,2.86,.195,16.917,0,0,.24);
    wood(snow,3.64,5.24,0,2.89,.187,16.982,0,0,.24);
    wood(beam,2.36,4.624,0,.27,.295,16.957);
    for(let j=-2;j<=2;j++){
      const p=4.08*j;
      post(teal,2.67,3.003,p,.114,3.64);
      post(brass,2.67,1.714,p,.158,.71);
      for(const s of sides)wood(beam,2.64,4.207,p+.44*s,.146,.146,1.33,-s*.71);
    }
    put(plane,title,white,2.186,4.398,0,5.26,1.09,1,0,-pi/2);
    for(let n=-33;n<=33;n++){
      const z=.25*n,y=4.38+.194*Math.cos(.5*n);
      lit(n%2?lamp:hot,2.221,y,z,.098,.106,.092);
      flare(gold,2.221,y,z+.09,1.23);
    }
    for(const s of sides){
      fir(9.25,10.92*s,5.45);
      const z=12.09*s;
      for(let n=0;n<5;n++){
        wood(0x914629,5.065+.128*n,1.939,z,.11,.111,1.85);
        wood(0x914629,4.878,2.061+n*.137,z,.113,.087,1.83);
      }
      for(const a of sides){
        wood(teal,5.287,1.689,z+.774*a,.902,.622,.104);
        trim(brass,5.287,2.278,z+.774*a,.856,.098,.109);
      }
      for(let i=0;i<6;i++){
        const px=8.417+.942*(i%3),pz=s*(12.324+1.20*Math.floor(i/3)),h=.571+Math.sin(i*13.47)*.33;
        const c=[red,teal,0x31528a,0x84424a,0x17644b,red][i];
        wood(c,px,1.352+h*.5,pz,.883,h,.792);
        trim(brass,px,1.352+h*.5,pz,.147,h+.066,.806);
        trim(brass,px,1.352+h*.5,pz,.909,h+.071,.131);
        for(const a of sides)wood(brass,px+.076*a,1.405+h,pz,.177,.075,.086,0,0,a*.58);
      }
      // Stop limits on both sides are exactly ten meters from the target.
      const x=s*2.06;
      trim(brass,x,.108,0,.179,.105,20);
      lit(0xffb442,x,.178,0,.079,.046,20);
      for(let n=-10;n<=10;n++){
        lit(hot,x,.226,n,.18,.077,.175);
        wash(gold,x,.272,n,2.362,2.376);
      }
    }
    for(const z of [-10,10]){
      lit(hot,0,.152,z,4.21,.055,.211);
      wash(gold,0,.197,z,7.92,2.5);
      const x=-2.58;
      post(teal,x,1.979,z,.148,4.29);
      post(brass,x,3.43,z,.298,.22);
      put(tube,light,lamp,x,3.944,z,.396,.74,.396);
      put(cone,matte,snow,x,4.52,z,.586,.395,.586);
      star(x,5.02,z,.51);
      flare(gold,x,3.971,z+.43,8.93);
      wash(gold,x,.051,z,6.26,8.44);
    }
  }
  route.rails.forEach(({x,start,end},i)=>{
    for(let at=start;at<end;at+=75){
      const length=Math.min(75,end-at);
      section(x,at,length,0,()=>rails(length,at-start,i>0));
    }
    if(i>0)section(x,start,10,1,landing);
    if(i<route.rails.length-1)section(x,end,5,1,damage);
    section(x,start,end-start,0,()=>{
      for(let at=start+17;at<end-12;at+=24){
        if(Math.abs(route.stop-at)<21)continue;
        for(const side of sides)smallLamp(side*2.617,start-at);
      }
    });
  });
  section(route.rails.at(-1).x,route.stop,17,17,depot);

  track.userData.update=(f,d,t)=>{
    for(const {group,at,front,rear} of pieces){
      const z=d-at;
      group.visible=z+rear>=-175&&z-front<=25;
      if(group.visible)group.position.z=z;
    }
    const pulse=.87+.13*Math.sin(5*t),blink=.69+.31*Math.cos(t*7.32);
    guide.color.set(f.catchable?0x34ff75:0x47faff).multiplyScalar(2.32*pulse);
    glowGuide.color.set(f.catchable?0x19fa5c:0x1eedff).multiplyScalar(1.36*pulse);
    warning.color.set(0xff3015).multiplyScalar(blink*4.24);
    warningGlow.color.set(0xff2405).multiplyScalar(blink*2.3);
  };
  track.userData.update({},0,0);
  return track;
};
