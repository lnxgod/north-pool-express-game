// Working faces of the three railway service assemblies. Coordinates are
// local to the front of the panel. The service simulation owns all values.
window.buildServiceTools=function buildServiceTools(T,glow) {
  'use strict';
  const {PI,sin,cos,max,min}=Math,Q=PI/2,TAU=2*PI;
  const root=new T.Group(),panels={},actions={};
  let seed=124;
  const rnd=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const canvas=(w,h,fn)=>{
    const c=document.createElement('canvas');c.width=w;c.height=h;
    fn(c.getContext('2d'),w,h);
    const t=new T.CanvasTexture(c);t.anisotropy=4;t.colorSpace=T.SRGBColorSpace;return t;
  };
  const patina=canvas(256,256,(g,w,h)=>{
    g.fillStyle='#faf9f7';g.fillRect(0,0,w,h);
    for(let i=0;i<4500;i++){
      g.fillStyle=i%3?'#64452226':'#25314320';
      g.fillRect(rnd()*w,rnd()*h,1+rnd()**3*14,rnd()+.4);
    }
    for(let i=0;i<165;i++){
      g.fillStyle='#63381714';g.beginPath();g.arc(rnd()*w,rnd()*h,1+rnd()**2*7,0,TAU);g.fill();
    }
  });
  patina.wrapS=patina.wrapT=T.RepeatWrapping;
  const material=(color,metalness=.72,roughness=.31)=>new T.MeshStandardMaterial({
    color,map:patina,metalness,roughness,envMapIntensity:1.05});
  const lit=(color)=>new T.MeshBasicMaterial({color});
  const brass=material(0xd69136),gold=material(0xfbc669,.83,.22),
    copper=material(0xbb612b,.73,.28),bronze=material(0x644025,.74,.42),
    black=material(0x0c1422,.42,.56),charcoal=material(0x243441,.64,.46),
    steel=material(0x9ab5c4,.82,.32),bright=material(0xd6f0ff,.88,.23),
    teal=material(0x105064,.39,.25),wine=material(0x641c20,.40,.27),
    rubber=material(0x141420,.04,.8),red=material(0xda361e,.34,.24),
    frost=material(0xd6efff,.1,.67),blueIce=material(0x8fc4e8,.34,.28),
    dark=lit(0x0c131c),hot=lit(new T.Color(3,1.58,.22)),ivory=lit(0xfff4cd);
  const v=(...a)=>new T.Vector3(...a);
  const box=new T.BoxGeometry(),knob=new T.SphereGeometry(1,18,12),
    cyl=new T.CylinderGeometry(1,1,1,48),pin=new T.CylinderGeometry(1,1,1,8),
    hex=new T.CylinderGeometry(1,1,1,6),chip=new T.IcosahedronGeometry(1,0),
    quad=new T.PlaneGeometry(),disk=new T.CircleGeometry(1,72),toruses=new Map();
  function group(p,x=0,y=0,z=0){
    const o=new T.Group();o.position.set(x,y,z);p.add(o);return o;
  }
  function piece(p,geo,m,x=0,y=0,z=0,a=1,b=1,c=1,rx=0,ry=0,rz=0){
    const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.scale.set(a,b,c);p.add(o);return o;
  }
  const bar=(p,m,x,y,z,a,b,c,rz=0)=>piece(p,box,m,x,y,z,a,b,c,0,0,rz);
  const beam=(p,m,x,y,z,r,h,rz=0)=>piece(p,r<.037?pin:cyl,m,x,y,z,r,h,r,0,0,rz);
  const button=(p,m,x,y,z,r,h)=>piece(p,cyl,m,x,y,z,r,h,r,Q);
  const ball=(p,m,x,y,z,r,yR=r,zR=r)=>piece(p,knob,m,x,y,z,r,yR,zR);
  function rim(p,m,x,y,z,r,width,rx=0){
    const key=Math.round(width/r*1000);
    if(!toruses.has(key))toruses.set(key,new T.TorusGeometry(1,key/1000,9,64));
    return piece(p,toruses.get(key),m,x,y,z,r,r,r,rx);
  }
  function plate(p,m,w,h,z,depth,cut=.10,b=.023){
    const s=new T.Shape(),x=w/2-b,y=h/2-b;
    s.moveTo(-x+cut,-y);s.lineTo(x-cut,-y);s.lineTo(x,-y+cut);s.lineTo(x,y-cut);
    s.lineTo(x-cut,y);s.lineTo(-x+cut,y);s.lineTo(-x,y-cut);s.lineTo(-x,-y+cut);s.closePath();
    return piece(p,new T.ExtrudeGeometry(s,{depth,bevelThickness:b,bevelSize:b,bevelSegments:3}),m,0,0,z-depth-b);
  }
  function tube(p,m,r,points){
    return piece(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>v(...a))),points.length*6,r,14),m);
  }
  function screw(p,x,y,z,r=.052,m=gold){
    button(p,black,x,y,z,r*1.3,.025);
    ball(p,m,x,y,z+.013,r,r,r*.39);
    bar(p,bronze,x,y,z+.013+r*.39,r*1.52,r*.26,.008,rnd()*PI);
  }
  function flange(p,x,y,z,r){
    piece(p,hex,steel,x,y,z,r,.088,r,Q);
    button(p,black,x,y,z+.046,r*.61,.013);
    button(p,gold,x,y,z+.058,r*.44,.029);
  }
  function ribs(p,x,y,z,m,n,step,wide){
    for(let i=0;i<n;i++)bar(p,m,x,y+(i-(n-1)/2)*step,z,wide,.017,.026);
  }
  // Batch identical fittings under a common parent, never across moving joints.
  function batch(p){
    const batches=new Map();
    for(const o of p.children){
      if(o.isGroup){batch(o);continue}
      if(!o.isMesh||o.userData.moving||o.material.transparent)continue;
      const key=o.geometry.id+':'+o.material.id;
      if(!batches.has(key))batches.set(key,[]);
      batches.get(key).push(o);
    }
    for(const items of batches.values()){
      if(items.length<2)continue;
      const inst=new T.InstancedMesh(items[0].geometry,items[0].material,items.length);
      items.forEach((o,i)=>{o.updateMatrix();inst.setMatrixAt(i,o.matrix);p.remove(o)});
      p.add(inst);
    }
  }
  const signs=[-1,1];
  function switchLamp(p,x,y,z,led,r=.115){
    button(p,black,x,y,z,r*1.55,.036);
    rim(p,brass,x,y,z+.022,r*1.23,r*.23);
    ball(p,led,x,y,z+.03,r,r,r*.48);
    ball(p,ivory,x-r*.3,y+r*.37,z+.03+r*.42,r*.26,r*.115,.012);
    const halo=piece(p,quad,new T.MeshBasicMaterial({color:0xffb329,map:glow,transparent:true,blending:T.AdditiveBlending,depthWrite:false}),x,y,z+.14,7*r,7*r,1);
    return halo;
  }
  function indicator(parent,x,y,z,size){
    const led=lit(0x83776a), edge=lit(0xe2b16d), cap=material(0xe33b18,.34,.23);
    const halo=switchLamp(parent,x,y,z,led,size);
    return {edge,led,cap,sync(active,locked,t){
      led.color.setHex(locked?0x36ffa6:active?0xffb72d:0x4d2922).multiplyScalar(locked||active?2.5:1);
      edge.color.setHex(locked?0x43ffb8:active?0xffc03d:0x775034).multiplyScalar(active?1.6+.34*sin(t*5):1);
      cap.color.setHex(locked?0x078a69:active?0xdf3119:0x922421);
      halo.material.opacity=active?.75+.21*sin(t*5):locked?.42:0;
      halo.material.color.setHex(locked?0x32ffcc:0xffc344);
    }};
  }
  function setup(kind){
    const p=panels[kind]=group(root);actions[kind]=[];p.visible=false;return p;
  }
  // Signal cabinet. A normalized phase moves clockwise from 7:30 to 4:30.
  function makeFuse(){
    const panel=setup('fuse'),theta=a=>(a-.5)*PI*1.5;
    const face=new T.MeshBasicMaterial({map:canvas(640,640,(g,w,h)=>{
      g.translate(w/2,h/2);
      const paper=g.createRadialGradient(-35,-18,34,0,0,320);
      paper.addColorStop(0,'#fff5d7');paper.addColorStop(.77,'#ecdeb7');paper.addColorStop(1,'#896146');
      g.fillStyle=paper;g.fillRect(-320,-320,640,640);
      for(let i=0;i<6200;i++){g.fillStyle='#442e2018';g.fillRect(rnd()*640-320,rnd()*640-320,2,2)}
      for(const radius of [298,289,185,174]){
        g.strokeStyle='#6b442c';g.lineWidth=radius===185?4:2;g.beginPath();g.arc(0,0,radius,0,TAU);g.stroke();
      }
      for(let i=0;i<=60;i++){
        const a=theta(i/60),main=i%5===0;
        g.save();g.rotate(a);g.fillStyle=main?'#0d2126':'#645546';
        g.fillRect(main?-4.5:-2.3,-281,main?9:4.6,main?58:29);g.restore();
      }
      g.fillStyle='#302b21';g.font='bold 46px Georgia';g.textAlign='center';g.textBaseline='middle';
      for(let j=0;j<=4;j++){
        const a=theta(j/4);
        g.fillText(String(j*25),sin(a)*214,-cos(a)*214+3);
      }
      g.fillStyle='#72432d';g.font='bold 28px Georgia';g.fillText('N  •  P  •  E',0,126);
      g.fillStyle='#92714c';
      g.beginPath();g.moveTo(-32,-110);g.lineTo(22,-161);g.lineTo(5,-121);g.lineTo(33,-121);g.lineTo(-21,-73);g.lineTo(-5,-110);g.fill();
    })});
    plate(panel,bronze,5.44,2.64,-.22,.26,.21,.055);
    plate(panel,gold,5.37,2.56,-.15,.06,.20);
    plate(panel,teal,5.28,2.48,-.11,.06,.18);
    plate(panel,brass,5.12,2.32,-.09,.016,.15,.007);
    plate(panel,teal,5.08,2.27,-.068,.015,.14,.007);
    for(const s of signs){
      for(const j of signs){
        const x=2.446*s,y=1.026*j;
        screw(panel,x,y,-.012,.056);
        bar(panel,gold,x-.23*s,y,-.02,.22,.018,.032);
        bar(panel,gold,x,y-.21*j,-.02,.018,.21,.032);
        bar(panel,brass,x-.14*s,y-.14*j,-.016,.1,.10,.042,.25*PI);
      }
      for(const j of [1,-1])screw(panel,.835*s,1.039*j,-.021,.046,steel);
      beam(panel,gold,s*.835,0,-.04,.013,1.73);
      for(const j of signs)ball(panel,brass,s*.835,.853*j,-.02,.057);
    }
    for(let i=0;i<3;i++){
      const p=group(panel,(i-1)*1.67);
      const status=indicator(p,0,.973,-.001,.09);
      const vents=group(p,0,-.975,-.01);
      plate(vents,black,1.04,.214,0,.035,.056,.01);
      for(let j=-4;j<=4;j++)bar(vents,j===0?gold:brass,j*.102,0,.022,.028,.138,.06,-.18);
      button(p,black,0,0,-.026,.815,.071);
      button(p,bronze,0,0,.065,.793,.15);
      for(const [r,z,m,b] of [[.77,.16,brass,.025],[.739,.156,status.edge,.022],[.682,.18,gold,.037],[.635,.178,bronze,.023]]){
        rim(p,m,0,0,z,r,b);
      }
      button(p,brass,0,0,.117,.752,.096);
      button(p,black,0,0,.145,.655,.071);
      piece(p,disk,face,0,0,.188,.617,.617,1);
      for(let j=0;j<8;j++)screw(p,sin(j*Q/2)*.766,cos(j*Q/2)*.766,.185,.024,bright);
      const goal=group(p);
      const wedge=piece(goal,new T.RingGeometry(.44,.65,20,1,Q-.28,.56),hot,0,0,.229);
      const inner=piece(goal,new T.RingGeometry(.47,.61,20,1,Q-.28,.56),lit(0xffb125),0,0,.233);
      const left=group(goal),right=group(goal);
      for(const side of [left,right]){
        bar(side,bronze,0,.534,.242,.028,.248,.009);
      }
      bar(goal,hot,0,.564,.246,.024,.217,.01);
      const arm=group(p,0,0,.27);
      const tip=new T.Shape();
      tip.moveTo(-.061,-.174);tip.lineTo(-.046,.26);tip.lineTo(0,.621);tip.lineTo(.046,.26);tip.lineTo(.061,-.174);tip.closePath();
      piece(arm,new T.ExtrudeGeometry(tip,{depth:.023,bevelSize:.005,bevelThickness:.006,bevelSegments:2}),status.cap);
      bar(arm,ivory,0,.251,.032,.012,.336,.012);
      button(arm,bronze,0,-.17,.01,.071,.027);
      button(p,bronze,0,0,.318,.104,.051);rim(p,gold,0,0,.34,.085,.016);
      screw(p,0,0,.349,.052,steel);
      actions.fuse.push((val,target,active,locked,span,t)=>{
        const a=PI*1.5*span;
        status.sync(active,locked,t);
        goal.rotation.z=-theta(target);arm.rotation.z=-theta(val);
        left.rotation.z=-a;right.rotation.z=a;
        for(const band of [wedge,inner])band.scale.x=Math.sin(a)/sin(.28);
      });
    }
  }
  // Boiler sight glasses. The water cylinder and its meniscus always share
  // the same level. Air bubbles rise only in the wetted part of the tube.
  function makeWater(){
    const panel=setup('water');
    const glass=new T.MeshStandardMaterial({color:0xc5ecff,metalness:.57,roughness:.19,envMapIntensity:.93,transparent:true,opacity:.22,depthWrite:false});
    const glint=new T.MeshBasicMaterial({color:0xeafcff,transparent:true,opacity:.49,depthWrite:false});
    plate(panel,bronze,5.28,2.51,-.25,.22,.24,.05);
    plate(panel,gold,5.21,2.43,-.20,.06,.19,.022);
    plate(panel,charcoal,5.11,2.33,-.17,.07,.19);
    const reservoir=group(panel,0,1.25,-.06);
    beam(reservoir,copper,0,0,0,.211,4.78,Q);
    for(const side of signs){
      ball(reservoir,brass,side*2.32,0,0,.24,.209,.209);
      for(const a of [.42,1.13,2.21])beam(reservoir,gold,side*a,0,0,.224,.092,Q);
      const x=side*2.419;
      tube(panel,copper,.084,[[x-.36*side,-1.26,.02],[x,-1.24,.02],[x+.119*side,-1,.02],[x+.119*side,.88,.02],[x,1.24,.02]]);
      for(const h of [-.86,-.74,.74,.86])beam(panel,gold,x+.119*side,h,.02,.109,.052);
    }
    beam(panel,copper,0,-1.26,.02,.104,4.26,Q);
    for(const j of signs){
      const x=.835*j;
      beam(panel,copper,x,0,.03,.13,2.52);
      for(const h of [-1.05,-.77,.77,1.05])beam(panel,gold,x,h,.03,.155,.075);
      for(const h of [-.9,.9])screw(panel,x,h,.16,.054,bright);
      beam(panel,charcoal,x,0,.03,.142,.65);
      for(let k=-2;k<=2;k++)beam(panel,brass,x,k*.129,.03,.148,.036);
    }
    for(let i=0;i<3;i++){
      const p=group(panel,(i-1)*1.67);
      const status=indicator(p,0,1.265,.242,.127);
      plate(p,rubber,1.12,1.92,-.083,.07,.12,.019);
      for(const side of signs){
        const x=side*.5;
        for(let n=0;n<21;n++){
          const w=n%5?.048:.135;
          bar(p,n%5?steel:gold,x-side*w/2,(n-10)*.084,-.049,w,n%5?.016:.026,.034);
        }
        beam(p,status.edge,side*.569,0,-.043,.017,1.84);
        beam(p,brass,side*.303,0,.211,.026,1.97);
        for(const y of [-.82,.82])beam(p,gold,side*.303,y,.211,.054,.12);
      }
      for(const s of signs){
        beam(p,copper,0,1.10*s,.026,.213,.44);
        beam(p,bronze,0,.944*s,.08,.368,.185);
        for(const y of [.87,1.029])beam(p,gold,0,y*s,.08,.39,.049);
        beam(p,brass,0,.951*s,.08,.377,.091);
        for(let j=-2;j<=2;j++)screw(p,sin(j*.5)*.375,.951*s,.08+cos(j*.5)*.375,.021,steel);
      }
      beam(p,glass,0,0,.107,.267,1.73);
      for(const side of signs)bar(p,glint,side*.186,0,.33,side<0?.022:.041,1.67,.011);
      const fluid=material(0x15cdfc,.32,.24);fluid.emissive.setHex(0x0468a5);
      const fill=beam(p,fluid,0,0,.10,.247,1);fill.userData.moving=true;
      const pool=group(p,0,0,.1);
      ball(pool,lit(0x89faff),0,0,0,.25,.029,.248);
      rim(pool,ivory,0,.003,0,.245,.009,Q);
      const bubbles=Array.from({length:7},(_,k)=>{
        const a=ball(p,glint,.133*sin(17*k),0,.341,.02);
        return a;
      });
      const targetRail=group(p,0,0,.458);
      const upper=bar(targetRail,hot,0,0,0,.78,.027,.015);
      const lower=bar(targetRail,hot,0,0,0,.78,.027,.015);
      upper.userData.moving=lower.userData.moving=true;
      const corners=signs.map(side=>{
        const h=bar(targetRail,hot,side*.375,0,0,.047,1,.013);
        h.userData.moving=true;
        bar(targetRail,hot,side*.439,0,0,.102,.103,.025,PI/4);
        return h;
      });
      button(p,bronze,0,-1.286,.236,.216,.30);
      const wheel=group(p,0,-1.29,.425);
      rim(wheel,bronze,0,0,-.07,.284,.064);rim(wheel,status.cap,0,0,0,.292,.061);
      rim(wheel,status.edge,0,0,.052,.293,.014);
      for(let j=0;j<6;j++){
        const a=j*TAU/6;
        beam(wheel,status.cap,.158*sin(a),.158*cos(a),0,.034,.247,-a);
        ball(wheel,status.cap,.3*sin(a),.3*cos(a),0,.062);
      }
      flange(wheel,0,0,.032,.11);
      bar(wheel,ivory,0,.299,.061,.035,.069,.021);
      actions.water.push((val,target,active,locked,span,t,motion)=>{
        status.sync(active,locked,t);
        const height=max(.001,1.68*val);
        fill.position.y=-.84+height/2;fill.scale.y=height;
        pool.position.y=-.84+height;
        pool.rotation.z=.032*sin(5*t+i)*(active?1:.24);
        fluid.color.setHex(locked?0x31ffa1:0x17beef);fluid.emissive.setHex(locked?0x007444:0x015386);
        targetRail.position.y=1.68*target-.84;
        upper.position.y=1.68*span;lower.position.y=-1.68*span;
        corners.forEach(c=>c.scale.y=3.36*span+.015);
        wheel.rotation.z=-val*TAU*1.6;
        bubbles.forEach((o,k)=>{
          const age=(t*(.32+.081*(k%3))+k*.373)%1;
          o.position.y=-.82+(height-.04)*age;
          o.scale.setScalar(height<.09?0:(.009+.018*sin(age*PI))*(active&&motion?1.15:.74));
        });
      });
    }
  }
  // Rail points. The steel bars slide through the guide blocks while
  // the front castings travel over a stationary toothed rack.
  function makePoints(){
    const panel=setup('points');
    plate(panel,black,5.44,3.01,-.22,.18,.21,.045);
    plate(panel,steel,5.39,2.95,-.17,.064,.20);
    plate(panel,wine,5.29,2.85,-.12,.046,.154,.025);
    for(const side of signs){
      const pipeY=1.337*side;
      beam(panel,brass,0,pipeY,-.066,.048,4.87,Q);
      for(const x of [-2.24,-.51,.51,2.24])beam(panel,steel,x,pipeY,-.066,.059,.104,Q);
      for(let j=0;j<15;j++){
        const x=(rnd()-.5)*4.8;
        piece(panel,chip,blueIce,x,1.45,.004,.163+rnd()*.159,.035+.064*rnd(),.136);
      }
    }
    for(let i=0;i<3;i++){
      const p=group(panel,0,(1-i)*.9);
      plate(p,bronze,5.11,.81,-.084,.04,.109);
      plate(p,charcoal,5.01,.737,-.04,.036,.088);
      plate(p,black,3.98,.525,.016,.046,.117);
      const status=indicator(p,-2.23,0,.044,.113);
      for(const side of signs){
        bar(p,bronze,0,side*.306,.032,3.92,.043,.057);
        bar(p,status.edge,0,side*.31,.061,3.87,.018,.019);
        for(let j=0;j<=32;j++){
          const y=.19*side;
          bar(p,j%8?steel:gold,(j-16)*.1075,y,.046,j%8?.018:.042,j%8?.065:.102,.021);
        }
        for(const j of signs)screw(p,j*2.326,side*.237,.017,.054,steel);
      }
      flange(p,2.222,0,.06,.164);
      beam(p,steel,0,0,.108,.09,3.94,Q);
      const piston=group(p,0,0,.121);
      const bellows=beam(p,bronze,0,0,.01,.114,1,Q);
      bellows.userData.moving=true;
      for(let k=0;k<9;k++)beam(piston,brass,-.26-.046*k,0,0,.138-.008*(k%2),.021,Q);
      for(const side of signs){
        bar(piston,bronze,side*.127,0,.058,.106,.3,.144);
        bar(piston,steel,side*.124,0,.137,.073,.24,.043);
      }
      button(piston,black,0,0,.181,.213,.083);
      rim(piston,gold,0,0,.227,.188,.026);
      button(piston,status.cap,0,0,.232,.164,.055);
      bar(piston,ivory,0,0,.269,.039,.264,.038);
      const targetRail=group(p,0,0,.422);
      const brackets=signs.map(s=>{
        const bracket=group(targetRail);
        for(const k of signs){
          bar(bracket,hot,0,k*.254,0,.042,.184,.035);
          bar(bracket,hot,-s*.061,k*.337,0,.156,.04,.036);
        }
        return bracket;
      });
      const snow=group(p);
      for(let j=0;j<32;j++){
        const x=(rnd()-.5)*3.77;
        const h=.044+rnd()*.078;
        piece(snow,chip,j%2?frost:blueIce,x,.28,.145,h*1.6,h*.7,h,0,0,rnd());
        if(j%3===0)piece(snow,new T.ConeGeometry(.035,h*1.2,5),blueIce,x,.267-h*.37,.148,1,1,1,0,0,PI);
      }
      actions.points.push((val,target,active,locked,span,t,motion)=>{
        status.sync(active,locked,t);
        const stroke=val*3.44;
        piston.position.x=stroke-1.72;
        bellows.position.x=-1.84+stroke/2;bellows.scale.y=.21+stroke;
        targetRail.position.x=target*3.44-1.72;
        brackets.forEach((o,k)=>o.position.x=signs[k]*span*3.44);
        snow.visible=!locked;snow.position.x=active?motion*.014*sin(t*48):0;
      });
    }
  }
  makeFuse();makeWater();makePoints();batch(root);
  root.userData.update=(r,t=0)=>{
    for(const k of Object.keys(panels))panels[k].visible=r.kind===k;
    if(!actions[r.kind])return;
    actions[r.kind].forEach((fn,i)=>{
      const locked=!!(r.done||r.locked[i]);
      fn(r.values[i],r.targets[i],r.selected===i&&!locked,locked,r.tolerance??.055,t,r.motion||0);
    });
  };
  return root;
};
