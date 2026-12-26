// Interactive keepsakes. This renderer shares one transparent canvas across chapters.
(function () {
  'use strict';
  const T = window.THREE;
  const { PI, sin, cos, pow, exp, max, min, abs } = Math;
  const TAU = PI * 2;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const clamp = n => max(0, min(1, n));
  const ease = n => clamp(n) ** 2 * (3 - 2 * clamp(n));

  // A procedural high dynamic range light probe. Mullioned windows, a cool
  // winter sky, a dark floor and warm lamps are all visible in polished brass.
  function makeProbe() {
    const w = 512, h = 256;
    const data = new Uint16Array(w * h * 4);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const u = i / w, v = j / h, p = 4 * (j * w + i);
      let warm = 0, cool = 0;
      function windowPane(x, y, width, height, strength) {
        const a = (u - x) / width, b = (v - y) / height;
        if (abs(a) > 1 || abs(b) > 1) return 0;
        return strength * (abs(a) < 0.04 || abs(b - 0.2) < 0.04 ? 0.03 : 1);
      }
      cool += windowPane(.38,.65,.067,.19,3.1) + windowPane(.94,.64,.024,.16,7);
      warm += windowPane(.62,.64,.051,.22,3) + windowPane(.13,.6,.073,.18,2);
      for (let n = 0; n < 9; n++) {
        const d = ((u - (n + .5) / 9) * 190) ** 2 + ((v - .46 - .045 * sin(n * 5)) * 58) ** 2;
        warm += 9 / (1 + d * d);
      }
      const sky = .075 + .44 * ease((v - .52) * 5);
      const base = .16 * (1 - ease((v - .22) * 5)) + .15 * exp(-((v - .36) ** 2) * 480);
      const hf = T.DataUtils.toHalfFloat;
      data[p] = hf(base * 1.3 + sky * .8 + warm + cool * .65);
      data[p+1] = hf(base + sky + warm * .7 + cool * .88);
      data[p+2] = hf(base * .6 + sky * 1.28 + warm * .35 + cool * 1.2);
      data[p+3] = hf(1);
    }
    const tex = new T.DataTexture(data, w, h, T.RGBAFormat, T.HalfFloatType);
    tex.mapping = T.EquirectangularReflectionMapping;
    tex.needsUpdate = true;
    return tex;
  }
  window.makeProbe = makeProbe;

  function texture(w,h,draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'),w,h);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }
  // Shared, seeded finish for brushed metal. Red is the height of the
  // surface, green controls roughness. A scored line scatters more light.
  function agedFinish() {
    let seed=1924;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const tex=texture(512,512,(ctx,w,h)=>{
      const img=ctx.createImageData(w,h);
      for(let y=0;y<h;y++) {
        const striation=12*(rand()-.5);
        for(let x=0;x<w;x++) {
          const i=(y*w+x)*4, g=rand()-.5;
          const cloud=sin(x*.039+sin(y*.146))+cos(y*.061+cos(x*.088));
          img.data.set([133+striation+30*g+6*cloud,148+74*g+14*cloud,0,255],i);
        }
      }
      ctx.putImageData(img,0,0);
      for(let i=0;i<530;i++){
        const x=w*rand(), y=h*rand(), a=TAU*rand(), l=2+rand()**3*48;
        ctx.strokeStyle=i%2?'rgba(65,246,0,.7)':'rgba(48,206,0,.56)';
        ctx.lineWidth=.32+rand()*.84;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+l*sin(a),y+l*cos(a));ctx.stroke();
      }
    });
    tex.colorSpace=T.NoColorSpace;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    return tex;
  }
  function temper(root) {
    const tex=agedFinish(), seen=new Set();
    root.traverse(o=>{
      const m=o.material;
      if(!m||!m.isMeshStandardMaterial||seen.has(m)||m.metalness<.22)return;
      seen.add(m);
      m.bumpMap=m.roughnessMap=tex;
      m.bumpScale=m.metalness>.8?.010:.004;
      m.roughness*=1.76;
      m.envMapIntensity=1.13;
    });
  }

  // Project the soft outer shadow and contact patch onto the support plane.
  function contact(p,w,d,x,y,z,strength) {
    const map=texture(128,128,c=>{
      const g=c.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,'#ffffff');
      g.addColorStop(.46,'#ffffffc0');
      g.addColorStop(.79,'#ffffff30');
      g.addColorStop(1,'#ffffff00');
      c.fillStyle=g;c.fillRect(0,0,128,128);
    });
    const mat=new T.MeshBasicMaterial({map,color:0x150906,opacity:strength,depthWrite:false,transparent:true});
    const disc=mesh(p,new T.PlaneGeometry(w,d),mat,x,y,z);
    disc.rotation.x=-PI/2;
    return disc;
  }
  function star(ctx,x,y,r,points=5,inner=.47) {
    ctx.beginPath();
    for(let j=0;j<points*2;j++) {
      const a = j * PI / points, d = r * (j % 2 ? inner : 1);
      ctx.lineTo(x + sin(a)*d, y - cos(a)*d);
    }
    ctx.closePath();
  }
  function circle(ctx,x,y,r,fill=true) {
    ctx.beginPath(); ctx.arc(x,y,r,0,TAU);
    if (fill) ctx.fill(); else ctx.stroke();
  }
  const standard = (color,metalness=0,roughness=.5,opts={}) =>
    new T.MeshStandardMaterial({color,metalness,roughness,...opts});
  const add = (parent,o,x=0,y=0,z=0) => {
    parent.add(o); o.position.set(x,y,z); return o;
  };
  const group = (p,...xyz) => add(p,new T.Group(),...xyz);
  const mesh = (p,g,m,...xyz) => add(p,new T.Mesh(g,m),...xyz);
  const box = (p,m,w,h,d,...xyz) => mesh(p,new T.BoxGeometry(w,h,d),m,...xyz);
  const sphere = (p,m,r,...xyz) => {
    const segments=r<.065?10:r<.25?20:56;
    return mesh(p,new T.SphereGeometry(r,segments,segments*.75|0),m,...xyz);
  };
  const cylinder = (p,m,r,h,x,y,z,top=r) => mesh(p,new T.CylinderGeometry(top,r,h,64),m,x,y,z);
  function torus(p,m,r,t,x=0,y=0,z=0,vertical=false) {
    const o = mesh(p,new T.TorusGeometry(r,t,t<.028?7:10,r<.5?44:80),m,x,y,z);
    if (!vertical) o.rotation.x = PI/2;
    return o;
  }
  function lathe(p,m,profile,...xyz) {
    return mesh(p,new T.LatheGeometry(profile.map(([x,y]) => new T.Vector2(x,y)),96),m,...xyz);
  }
  function pipe(p,m,r,points) {
    const curve = new T.CatmullRomCurve3(points.map(a=>V(...a)));
    return mesh(p,new T.TubeGeometry(curve,36,r,12),m);
  }
  function flatGlow(p,color,w,h,opacity,x,y,z,hard=false) {
    const tex = texture(128,128,ctx => {
      const g = ctx.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,'white'); g.addColorStop(hard?.6:.28,'rgba(255,255,255,.45)');
      g.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0,0,128,128);
    });
    const mat = new T.SpriteMaterial({color,map:tex,transparent:true,opacity,depthWrite:false});
    const o = add(p,new T.Sprite(mat),x,y,z);
    o.scale.set(w,h,1);
    return o;
  }

  // The ticket is engraved on a lightly bowed sheet, with real alpha cutouts.
  const seals = [500,1024,1548], lineY = 745;
  // Hidden in the in-game ticket only. Each row of the punch die is a
  // five-bit mask, leftmost pin first.
  const dies={
    H:[17,17,17,31,17,17,17], A:[14,17,17,31,17,17,17],
    T:[31,4,4,4,4,4,4], Z:[31,1,2,4,8,16,31],
    E:[31,16,16,30,16,16,31], R:[30,17,17,30,20,18,17],
    F:[31,16,16,30,16,16,16], M:[17,27,21,21,17,17,17],
    I:[31,4,4,4,4,4,31], L:[16,16,16,16,16,16,31],
    Y:[17,17,10,4,4,4,4], 2:[14,17,1,2,4,8,31],
    0:[14,17,17,17,17,17,14], 6:[14,16,16,30,17,17,14]
  };
  const family='HATZER FAMILY 2026'.split(' ');
  const dieWidth=family.reduce((w,word)=>w+word.length*6+3,-4);
  function familyPunch(cx,cy,pitch,step){
    let x=-(dieWidth-1)/2;
    return family.map(word=>{
      const holes=[];
      for(let i=0;i<word.length;i++,x+=6){
        dies[word[i]].forEach((mask,row)=>{
          for(let col=0;col<5;col++)if(mask&(16>>col)){
            holes.push({x:cx+(x+col)*pitch,y:cy+(row-3)*step,letter:i});
          }
        });
      }
      x+=3;
      return holes;
    });
  }
  const ticketHoles=familyPunch(1024,482,16.2,18);
  function perforate(c,hole){
    c.save();
    c.fillStyle='#fff5ca';circle(c,hole.x,hole.y+1.5,8.2);
    c.fillStyle='#75411e';circle(c,hole.x,hole.y-.7,7.8);
    c.globalCompositeOperation='destination-out';circle(c,hole.x,hole.y,6.8);
    c.restore();
  }
  function printTicket(c, count) {
    c.clearRect(0,0,2048,1024);
    const ink='#0b3e45', gold='#ad792b', ox='#8e4328';
    const paper=c.createLinearGradient(0,0,2048,780);
    ['#d79b55','#f1d39b','#ffedc6','#f8e0ac','#e4ba77'].forEach((s,i)=>paper.addColorStop(i/4,s));
    c.fillStyle=paper; c.fillRect(0,0,2048,1024);
    let seed=194;
    for(let i=0;i<58000;i++) {
      seed = Math.imul(1664525,seed)+1013904223 | 0;
      c.fillStyle=i%2?'#9a62221b':'#fffedb2a';
      c.fillRect(seed & 2047,(seed>>>13)&1023,2+(i%4),1+(i%3));
    }
    const line=(x,y,X,Y) => {c.beginPath(); c.moveTo(x,y);c.lineTo(X,Y);c.stroke()};
    const txt=(msg,x,y,font,color=ink,maxWidth=2048) => {
      c.fillStyle=color; c.font=font; c.textAlign='center'; c.textBaseline='middle'; c.fillText(msg,x,y,maxWidth);
    };
    // Guilloche security engraving.
    c.save();
    c.globalAlpha=.15; c.strokeStyle=gold; c.lineWidth=1.4;
    for(let i=0;i<80;i++) {
      c.beginPath();
      for(let j=0;j<=440;j++) c.lineTo(65+j*4.4,72+i*11+17*sin(j*.26+i*.44)+10*cos(j*.39-i*.4));
      c.stroke();
    }
    c.restore();
    for (const [d,l,col] of [[24,8,gold],[39,3,ink],[55,13,ink],[70,5,gold],[82,2,gold]]) {
      c.strokeStyle=col; c.lineWidth=l; c.strokeRect(d,d,2048-2*d,1024-2*d);
    }
    for (const x of [0,2048]) for(const y of [0,1024]) {
      c.save(); c.translate(x,y); c.scale(x?-1:1,y?-1:1);
      c.fillStyle=ink; c.fillRect(42,42,112,112);
      c.strokeStyle=gold; c.lineWidth=6; c.strokeRect(52,52,92,92);
      c.fillStyle='#f9d98b'; star(c,98,98,45,8,.37);c.fill();
      for(let i=0;i<2;i++) {
        c.beginPath();c.moveTo(152,131); c.bezierCurveTo(280,22,310,180,208,135);
        c.bezierCurveTo(168,107,255,79,246,122); c.stroke();
        c.transform(0,1,1,0,0,0);
      }
      c.restore();
    }
    for(const x of [149,1899]) {
      c.save();c.translate(x,512);c.rotate(x===149?-PI/2:PI/2);
      txt(x===149?'ADMIT ONE':'No.  024  127',0,0,'bold 48px "Courier New", monospace',ox);
      c.restore();
    }

    // Locomotive cameo, flanked by engraved wings.
    c.save();c.translate(1024,184);c.scale(.84,.8);
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);c.fillStyle=ink;
      for(let i=0;i<4;i++) {
        c.beginPath();c.moveTo(97,-33+i*23);c.lineTo(589-98*i,-33+i*23);
        c.lineTo(510-98*i,-19+i*23);c.lineTo(97,-19+i*23);c.closePath();c.fill();
      }
      c.fillStyle=gold;
      for(let i=0;i<3;i++){star(c,144+56*i,-72,22-i*4,4);c.fill()}
      c.restore();
    }
    c.fillStyle=ink;circle(c,0,0,113);
    c.strokeStyle='#f2c374';c.lineWidth=5;circle(c,0,0,100,false);
    c.fillStyle='#f7d893';
    c.fillRect(-75,22,148,8); c.fillRect(-67,-15,87,34); c.fillRect(24,-44,44,63);
    c.fillRect(18,-53,55,7); c.fillRect(-53,-39,16,27); c.fillRect(-59,-45,28,7);
    c.fillStyle=ink;c.fillRect(32,-37,24,26);
    c.fillStyle='#f7d893';
    for(const x of [-52,-18,16,50]) circle(c,x,47,13);
    for(let i=0;i<4;i++) circle(c,-42+i*13,-56-4*i,3+2*i);
    c.restore();
    txt('NORTH POOL EXPRESS',1024,336,'bold 90px Georgia, serif',ink,1440);
    c.strokeStyle=gold;c.lineWidth=3;
    for(const y of [397,567]){
      line(245,y,1803,y);
      for(const x of [220,1828]) {c.fillStyle=gold;star(c,x,y,13,4);c.fill()}
    }
    if(!count)txt('N O R T H B O U N D   •   N O R T H  P O O L',1024,483,'bold 45px Georgia, serif',ox,1300);
    for(let word=0;word<count-1;word++)for(const hole of ticketHoles[word])perforate(c,hole);
    seals.forEach((x,i)=>{
      const y=lineY;
      c.fillStyle=ink;circle(c,x,y,138);
      c.strokeStyle=gold;c.lineWidth=6;circle(c,x,y,144,false);
      c.strokeStyle='#e8bb6e';c.lineWidth=4;circle(c,x,y,128,false);
      c.save();c.translate(x,y);
      for(let j=0;j<48;j++){c.rotate(PI/24);line(0,102,0,j%4===0?121:113)}
      c.restore();
      const g=c.createLinearGradient(x-85,y-85,x+85,y+85);
      ['#b57620','#f6ce7c','#fff4c7','#cd8521'].forEach((s,j)=>g.addColorStop(j/3,s));
      c.fillStyle=g;circle(c,x,y,94);
      c.strokeStyle=gold;c.lineWidth=3;circle(c,x,y,85,false);
      star(c,x,y,72,5,.48); c.fillStyle=ink;c.fill();
      if(i<count) {
        c.save(); c.globalCompositeOperation='destination-out';star(c,x,y,82,5,.5);c.fill();c.restore();
        c.strokeStyle='#69441b'; c.lineWidth=5; c.stroke();
      } else {
        txt(['I','II','III'][i],x,y+3,'bold 39px Georgia, serif','#ffe4a4');
      }
    });
    for(const x of [762,1286]) {
      c.fillStyle=gold;star(c,x,lineY,22,4);c.fill();line(x-83,lineY,x-35,lineY);line(x+35,lineY,x+83,lineY);
    }
    c.save();c.globalCompositeOperation='destination-out';
    for(const x of [0,2048]) {
      for(const y of [0,512,1024]) circle(c,x,y,y===512?62:55);
      for(let y=25;y<1024;y+=29)circle(c,x,y,8);
    }
    c.restore();
  }

  function ticket(root) {
    const page=texture(2048,1024,c=>printTicket(c,0));
    const g=new T.PlaneGeometry(5,2.5,44,1);
    const pos=g.attributes.position;
    for(let i=0;i<pos.count;i++) pos.setZ(i,-.021*pos.getX(i)**2);
    g.computeVertexNormals();
    const paper=standard(0xffffff,.04,.76,{map:page,alphaTest:.46});
    mesh(root,g,paper);
    mesh(root,g,new T.MeshBasicMaterial({color:0x603619,map:page,alphaTest:.4}),0,-.019,-.01);
    const position=i=> { const x=(seals[i]-1024)*5/2048; return V(x,(512-lineY)*5/2048,-.021*x*x+.012) };
    const glint=torus(root,standard(0xffe78b,.4,.23,{emissive:0xffb11d,emissiveIntensity:.55}),.294,.015,0,0,0,true);
    const cutout=new T.Shape();
    for(let i=0;i<10;i++){
      const d=i%2?.093:.191;
      cutout[i?'lineTo':'moveTo'](d*sin(i*PI/5),d*cos(i*PI/5));
    }
    cutout.closePath();
    const confetti=mesh(root,new T.ExtrudeGeometry(cutout,{depth:.012,bevelEnabled:false}),standard(0xffc855,.67,.26));
    const punch=group(root),pin=group(punch);
    const steel=standard(0x1b2c3e,.77,.24),brass=standard(0xeaad4b,.82,.28),rubber=standard(0x832526,.36,.46);
    const light=new T.MeshBasicMaterial({color:0xfd9b30});
    // Hollow spring-loaded punch head. The open center frames the ticket.
    cylinder(punch,steel,.041,8,0,4.19,0);
    cylinder(punch,rubber,.103,.68,0,.952,0);
    for(const y of [.684,.749,1.19,1.28,1.42])cylinder(punch,brass,.119,.036,0,y,0);
    for(let i=0;i<8;i++)torus(punch,brass,.065,.012,0,.312+i*.038,0);
    torus(pin,steel,.276,.048,0,0,0,true);
    torus(pin,brass,.297,.024,0,0,.041,true);
    torus(pin,light,.228,.035,0,0,.066,true);
    cylinder(punch,light,.121,.084,0,.939,0);
    for(let i=0;i<6;i++)sphere(pin,brass,.029,.277*sin(i*PI/3),.277*cos(i*PI/3),.062);
    // As each die bites, the punched discs leave the corresponding holes
    // in the paper and spin briefly toward the camera.
    const scraps=new T.InstancedMesh(new T.CylinderGeometry(.017,.017,.004,10),
      standard(0xffca60,.64,.26),max(...ticketHoles.map(w=>w.length)));
    root.add(scraps);
    scraps.frustumCulled=false;scraps.visible=false;
    const chip=new T.Object3D();
    const interval=.055;
    let prev=0,age=2,printed=0;
    function imprint(count){
      const row=ticketHoles[count-1],c=page.image.getContext('2d');
      const start=printed;
      let n=0;
      for(let i=0;i<row.length;i++){
        const hole=row[i],q=age-hole.letter*interval;
        if(q<0)break;
        if(i>=printed){perforate(c,hole);printed++}
        if(q>.61)continue;
        const x=(hole.x-1024)*5/2048,y=(512-hole.y)*5/2048;
        chip.position.set(x+q*.85*sin(i*17),y+q*(.78+1.18*sin(i*1.6))-5.2*q*q,
          -.021*x*x+.03+q*(2.25+.54*cos(i)));
        chip.rotation.set(PI/2+q*(6+sin(i)*8),q*9,i+q*7);
        chip.scale.setScalar(1-ease((q-.32)/.29));
        chip.updateMatrix();scraps.setMatrixAt(n++,chip.matrix);
      }
      if(printed>start)page.needsUpdate=true;
      scraps.visible=n>0;scraps.count=n;
      if(n)scraps.instanceMatrix.needsUpdate=true;
    }
    return {
      width:5.16,
      points:seals.map((_,i)=>position(i)),
      update(dt,{t,count,x,y,motion}) {
        punch.visible=!!motion&&count<3;
        if(punch.visible){
          const a=motion.angle;
          punch.position.copy(position(count));
          punch.position.add(V(motion.x,.021+motion.height,.126+motion.pressed*.012));
          punch.rotation.z=a;
          pin.position.z=-.092*motion.pressed;
          light.color.setHex(motion.aligned?0x39ff9d:0xf49536);
        }
        if(count!==prev) {
          printTicket(page.image.getContext('2d'),count);
          page.needsUpdate=true;prev=count;age=0;printed=0;
        }
        age+=dt;
        if(count&&(scraps.visible||printed<ticketHoles[count-1].length))imprint(count);
        const hit=max(0,1-age*1.89);
        root.position.y=.02+.045*sin(t*1.75)-.055*sin(clamp(hit*2-1)*PI);
        confetti.visible=hit>0&&count>0;
        if(confetti.visible){
          const q=1-hit;
          confetti.position.copy(position(count-1));
          confetti.position.add(V(.15*q,.57*q-1.91*q*q,.057+.86*q));
          confetti.rotation.set(q*4,q*6.85,q);
          confetti.scale.setScalar(1-ease(q*1.7-.7));
        }
        root.rotation.set(-.04+y*.065, x*.10+.035*sin(t*.82),.032+.016*sin(t*1.42));
        glint.visible=count<3;
        if(glint.visible){
          glint.position.copy(position(count));
          glint.scale.setScalar(1.012+.025*sin(t*4));
          glint.material.emissiveIntensity=1.2+1.2*sin(t*4);
        }
      }
    };
  }

  function porcelainBand() {
    return texture(2048,192,(c,w,h)=>{
      c.fillStyle='#0d4652';c.fillRect(0,0,w,h);
      c.strokeStyle='#eec166';c.lineWidth=5;
      for(const y of [10,25,167,182]){
        c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();
      }
      for(let x=0;x<w;x+=128) {
        c.save();c.translate(x+64,96);
        c.fillStyle='#fde5a5';
        if(x%256===0){
          for(let i=0;i<6;i++){
            c.rotate(PI/3);
            c.beginPath();c.moveTo(0,0);c.lineTo(0,54);
            c.moveTo(-15,43);c.lineTo(0,27);c.lineTo(15,43);
            c.moveTo(-9,20);c.lineTo(0,12);c.lineTo(9,20);c.stroke();
          }
        } else {
          star(c,0,0,44,8,.35);c.fill();
        }
        for(const y of [-32,0,32])circle(c,63,y,y===0?6:3);
        c.restore();
      }
    });
  }
  function cocoa(root) {
    const cup=group(root,-.09,.08,0);
    const china=new T.MeshPhysicalMaterial({color:0xf3dfc6,roughness:.216,clearcoat:.92,
      clearcoatRoughness:.069,envMapIntensity:1.22});
    const gold=standard(0xffcb66,.87,.2);
    const dark=standard(0x0b424b,.21,.21);
    const band=standard(0xffffff,.14,.21,{map:porcelainBand()});
    const plate=lathe(cup,china.clone(),[[0,-.95],[.84,-.95],[1.38,-.83],[1.53,-.735],[1.53,-.69],[1.47,-.675],[1.26,-.73],[1.04,-.78],[.78,-.826],[.66,-.83],[0,-.83]]);
    // Bake soft contact occlusion into the china beneath the cup.
    const points=plate.geometry.attributes.position;
    const shades=new Float32Array(points.count*3);
    for(let i=0;i<points.count;i++){
      const d=Math.hypot(points.getX(i),points.getZ(i));
      const shade=.068+.932*ease((d-.58)*1.28);
      shades.set([shade,shade*.96,shade*.9],3*i);
    }
    plate.material.vertexColors=true;
    plate.geometry.setAttribute('color',new T.BufferAttribute(shades,3));
    torus(cup,gold,1.51,.023,0,-.69,0);
    torus(cup,gold,1.31,.012,0,-.709,0);
    torus(cup,dark,1.4,.042,0,-.719,0);
    // Porcelain body with foot, curved side, handle, lip and a hollow interior.
    const bowl=lathe(cup,china.clone(),[[0,-.83],[.55,-.83],[.61,-.76],[.51,-.67],[.56,-.6],[.73,-.48],[.86,-.27],[.927,0],[.96,.25],[.977,.53],[1,.615],[1,.65],[.96,.668],[.931,.634],[.88,.25],[.85,0],[.795,-.245],[.68,-.43],[.5,-.53],[0,-.54]]);
    // The inside picks up cocoa-colored bounce light, the outside reflects
    // the passenger car and its burgundy banquettes under pale blue windows.
    const wall=bowl.geometry.attributes.position, tint=new Float32Array(wall.count*3);
    for(let i=0;i<wall.count;i++){
      const y=wall.getY(i), x=wall.getX(i);
      const shadow=i%20>12?.22+.78*ease((y+.04)*1.48):.21+.79*ease((y+.82)*1.2);
      const blue=ease(.3-x*.5);
      tint.set([shadow*(1-.18*blue),shadow*(.78+.22*blue),shadow*(.62+.58*blue)],i*3);
    }
    bowl.material.vertexColors=true;
    bowl.geometry.setAttribute('color',new T.BufferAttribute(tint,3));
    lathe(cup,band,[[.937,.041],[.976,.355]]);
    torus(cup,gold,.94,.017,0,.045,0);
    torus(cup,gold,.973,.017,0,.352,0);
    torus(cup,gold,.997,.024,0,.652,0);
    torus(cup,gold,.982,.009,0,.562,0);
    torus(cup,gold,.914,.012,0,.50,0);
    torus(cup,gold,.60,.017,0,-.76,0);
    torus(cup,gold,.767,.009,0,-.443,0);
    torus(cup,gold,.743,.015,0,-.471,0);
    torus(cup,dark,.53,.036,0,-.66,0);
    const handle=[[.94,.39,0],[1.27,.548,0],[1.484,.445,0],[1.496,.195,0],[1.205,-.187,0],[.817,-.365,0]];
    pipe(cup,china,.087,handle);
    pipe(cup,gold,.023,handle.map(([x,y])=>[x,y,.084]));
    for(const point of [handle[0],handle[5]]) sphere(cup,gold,.11,...point);
    for(let i=0;i<28;i++) {
      const a=i*TAU/28;
      const bead=sphere(cup,gold,.016,.931*sin(a),-.02,.931*cos(a));
      bead.scale.y=2;
    }
    const chocolate=standard(0x59230e,0,.16);
    const caramels=standard(0xb26332,0,.23);
    const vanilla=standard(0xffffff,0,.73,{map:texture(256,128,(c,w,h)=>{
      const tone=c.createLinearGradient(0,0,0,h);
      ['#ecb676','#fff1de','#fcdfbf','#e29856','#914717','#56250b'].forEach((s,i)=>tone.addColorStop(i/5,s));
      c.fillStyle=tone;c.fillRect(0,0,w,h);
      c.fillStyle='#70230770';
      for(let i=0;i<113;i++)circle(c,(i*599)%w,6+24*abs(sin(i*141)),.6+.6*cos(i*47));
    })});
    const filling=group(cup);
    const foam=texture(512,512,(c,w,h)=>{
      const g=c.createRadialGradient(256,256,0,256,256,256);
      g.addColorStop(0,'#5b2210');g.addColorStop(.52,'#713519');g.addColorStop(.86,'#612a10');
      g.addColorStop(.95,'#ad5a2c');g.addColorStop(1,'#874020');
      c.fillStyle=g;c.fillRect(0,0,w,h);
      // Swirls of milk and foam hugging the meniscus.
      for(let i=0;i<840;i++){
        const a=i*1.873, r=248-18*(1+cos(i*42))*(.6+.4*sin(7*a));
        c.fillStyle=i%4===0?'#4b1a0b99':'#f3c18499';
        circle(c,256+r*cos(a),256+r*sin(a),1.8+1.3*cos(i*7));
      }
      c.lineWidth=2;c.strokeStyle='#e6a96144';
      for(let j=0;j<12;j++) {
        c.beginPath();
        for(let i=0;i<50;i++){
          const a=j*1.73+i*.024,r=214-76*sin(j*1.37)**2-i*.72+4*sin(a*7);
          c.lineTo(256+r*cos(a),256+r*sin(a));
        }
        c.stroke();
      }
    });
    const liquid=standard(0xffffff,0,.186,{map:foam,envMapIntensity:.84});
    const surface=mesh(filling,new T.RingGeometry(0,.884,64,24),liquid);
    surface.rotation.x=-PI/2;
    const heights=surface.geometry.attributes.position;
    const rim=torus(filling,caramels,.861,.011);
    const bubbles=[];
    for(let i=0;i<44;i++){
      const a=i*TAU/44+.028*sin(i*72), r=.806+.053*sin(i*17);
      const b=sphere(filling,i%4?caramels:chocolate,.019+.011*cos(i*33),sin(a)*r,.008,cos(a)*r);
      b.scale.y=.66; bubbles.push(b);
    }
    const sweets=[];
    for(let i=0;i<5;i++){
      const a=i*TAU/5,r=.38+.15*sin(i*2);
      const marshmallow=lathe(filling,vanilla,[[0,-.13],[.12,-.13],[.147,-.1],[.15,.084],[.145,.123],[.126,.14],[0,.143]],r*cos(a),0,r*sin(a));
      marshmallow.rotation.set(.38*sin(i*3.1),a,-.43*cos(i*5.7));
      sweets.push(marshmallow);
    }
    const stream=group(cup);
    const pour=mesh(stream,new T.CylinderGeometry(.162,.085,6,20,72,true),chocolate);
    const jet=pour.geometry.attributes.position, base=jet.array.slice();
    const droplets=[];
    for(let i=0;i<12;i++) droplets.push(sphere(stream,i%4?chocolate:caramels,.019+.008*cos(i*3.8)));
    // A crest breaks into drops that land and flatten on the saucer.
    const spray=group(cup), drops=[];
    for(let i=0;i<21;i++) drops.push(sphere(spray,i%4?chocolate:caramels,.033+.015*cos(17*i)));
    function animateSpill(remaining,side){
      spray.visible=remaining>0;
      if(!spray.visible)return;
      const elapsed=(1-remaining)*.93;
      drops.forEach((drop,i)=>{
        const age=elapsed-.132*(.5+.5*sin(51*i));
        drop.visible=age>=0;
        if(!drop.visible)return;
        const heading=.31+.92*sin(14.43*i), speed=1.76+1.38*cos(i*8.19);
        const radius=1.205+.122*sin(i*2.2), plateY=-.772+.24*(radius-1.04);
        const landing=(speed+Math.sqrt(speed*speed+24*(.661-plateY)))/12;
        const q=min(1,age/landing), r=.923+q*(radius-.923);
        const squash=ease((age-landing)*18), fade=ease(remaining*5);
        drop.position.set(side*r*cos(heading),max(plateY,.661+age*(speed-6*age)),r*sin(heading));
        const w=fade*(1+1.72*squash);
        drop.scale.set(w,fade*(1-squash*.85)*(1+.87*q),w);
      });
    }
    let wave=0,reveal=0;
    function animatePour(t,dt,strength,hit,angular) {
      const thickness=Math.sqrt(strength);
      wave+=(thickness-wave)*(1-exp(-dt*(thickness>wave?22:6)));
      // The stream narrows as it accelerates and transfers energy to radial
      // ripples which decay after the player releases the control.
      stream.visible=strength>0;
      if(stream.visible){
        const arc=.016+.076*ease((root.scale.x-.7)/.3);
        const length=ease(strength*5.8);
        for(let i=0;i<jet.count;i++){
          const h=(base[3*i+1]+3)*length-.09, phase=h*9+t*27, a=(i%21)*PI*.1;
          const size=thickness*(1+.064*sin(phase)+.082*cos(2*a+t*7+h*3)+.029*sin(5*a-phase));
          const x=-arc*h*h+.027*sin(h*4+t*7)+.015*cos(t*11);
          jet.setXYZ(i,x+size*base[3*i],h,size*base[3*i+2]+.019*sin(phase*.43));
        }
        jet.needsUpdate=true;pour.geometry.computeVertexNormals();
        droplets.forEach((drop,i)=>{
          const q=(i*.297+t*(2.98+.61*sin(i*61)))%1, a=i*2.4+t*.62, d=.104+q*(.28+.112*sin(i*22));
          drop.position.set(d*cos(a),q*(1-q)*(.49+.26*cos(i*63))*wave,d*sin(a));
          drop.scale.set(.86*wave,(1+abs(2*q-1))*wave,.86*wave);
        });
      }
      for(let i=0;i<heights.count;i++){
        const r=Math.floor(i/65)/24,a=(i%65)*TAU/64+surface.rotation.z;
        const x=cos(a)*r, z=sin(a)*r, d=Math.sqrt((x-hit)**2+z*z);
        const outward=sin(24*d-15*t+.34*cos(a*3-t))*(1-r)*.039;
        const edgeLift=.013*pow(r,12);
        const impact=.045*exp(-(((d-.16)/.081)**2))*(1+.6*sin(6*a-16*t));
        const slosh=(.009+.023*abs(angular))*sin(9*r+3*t+cos(a*2))*sin(PI*r);
        heights.setZ(i,edgeLift+slosh+wave*(impact+outward*d/(d+.06)));
      }
      heights.needsUpdate=true;
      surface.geometry.computeVertexNormals();
    }
    contact(cup,4.72,3.4,.14,-.97,-.11,.76);
    contact(cup,3.17,2.34,0,-.958,0,.85);
    // Thin, backlit curls rising above a softer cloud of vapor.
    const wispMap=texture(96,128,(ctx,w,h)=>{
      const data=ctx.createImageData(w,h);
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const x=i/w-.5,y=j/h;
        data.data.set([255,242,214,255*exp(-21*x*x)*sin(PI*y)**1.5],4*(j*w+i));
      }
      ctx.putImageData(data,0,0);
    });
    const mist=new T.MeshBasicMaterial({map:wispMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});
    const wisps=[0,1,2].map(i=>mesh(cup,new T.PlaneGeometry(.2,1.7,1,36),mist,(i-1)*.31,.5,.08));
    const steam = [];
    const puff=flatGlow(cup,0xfff5e6,.8,.9,.1,0,0,0);
    for(let i=0;i<17;i++){
      const sprite=add(cup,new T.Sprite(puff.material.clone()));
      steam.push(sprite);
    }
    steam.push(puff);
    return {
      width:3.4,
      update(dt,{t,x,y,progress,active,fluid}) {
        const angle=fluid?.angle||0,sway=fluid?.sway||0,angular=fluid?.angular||0;
        // Let the falling crest and the last marshmallow finish their motion
        // after the meter resets on a spill or fills at the end of a pour.
        reveal=progress===1?min(1,reveal+dt*2.3):0;
        const level=progress===1 && fluid
          ? fluid.fill+(1-fluid.fill)*ease(reveal)
          : max(progress,.979*ease(((fluid?.splash||0)-.62)/.38));
        cup.position.x=-.09+sway;
        cup.rotation.z=fluid?.roll||0;
        root.rotation.set(.431+.045*y+.067*wave,.13*x+.04*sin(t*.93),-.025*x);
        root.position.y=-.12+.023*sin(t*1.62)+.05*wave;
        filling.position.y=-.21+level*.734;
        // A tilted section through the flared cup is an offset ellipse.
        filling.rotation.z=angle;
        filling.scale.x=1/cos(angle);
        filling.position.x=.127*sin(angle);
        const r=.932+.11*level;
        surface.scale.set(r,r,1); rim.scale.set(r,r,r);
        for(let i=0;i<bubbles.length;i++){
          const a=i*TAU/44+.038*sin(i*72)+t*.13,d=r*(.805+.053*sin(i*17));
          bubbles[i].position.set(sin(a)*d,.002+.009*sin(t*3+i),cos(a)*d);
        }
        const hit=-.56*sway;
        stream.position.set(hit,filling.position.y+angle*hit,0);
        surface.rotation.z=t*.104;
        animatePour(t,dt,progress<1?(fluid?.flow??Number(active)):0,hit,angular);
        animateSpill(fluid?.splash||0,fluid?.splashSide||1);
        for(let i=0;i<sweets.length;i++){
          const pulse=ease((level-.443-i*.113)*10);
          sweets[i].visible=pulse>0;
          const a=i*TAU/5+.156*t+.1*sin(t+i),d=.47+.083*sin(i*2+1.51*t);
          sweets[i].position.set(d*cos(a)-.17*angle,.008+.017*sin(t*3.23+i)-.26*(1-pulse),d*sin(a));
          sweets[i].rotation.x=.398*sin(t*1.5+i*2.5)+.198*angular;
          sweets[i].rotation.z=-.32*cos(i*5.7+1.23*t)-.18*angular;
        }
        for(let i=0;i<steam.length;i++){
          const q=(i/steam.length+t*.39)%1,f=steam[i];
          f.position.set(.4*cos(i*14.21+q*3.6)+.084*sin(14*q+t),.57+q*1.83,.12*cos(i*23));
          f.scale.set(.44+q*.7,.76+q*.86,1);
          f.material.opacity=.13*ease(progress*3)*sin(q*PI);
        }
        mist.opacity=.107*ease(progress*3);
        for(let i=0;i<wisps.length;i++){
          const pos=wisps[i].geometry.attributes.position;
          for(let j=0;j<pos.count;j++) {
            const u=1-Math.floor(j/2)/36, a=10*u-3*t+i*4;
            const wobble=.12*sin(a)+.051*cos(a*1.46+t);
            const edge=(j%2-.5)*(.093+.39*u+.031*cos(a*1.3));
            pos.setXYZ(j,edge+wobble*u*1.5,1.74*u,.1*cos(a+.3));
          }
          pos.needsUpdate=true;
        }
      }
    };
  }

  function shellPattern() {
    return texture(2048,1024,(c,w,h)=>{
      const shade=c.createLinearGradient(0,0,0,h);
      ['#9d682f','#ffe694','#fbc55e','#a15e28','#ffe598','#c78a32','#ffdc81'].forEach((s,i)=>shade.addColorStop(i/6,s));
      c.fillStyle=shade;c.fillRect(0,0,w,h);
      c.strokeStyle='#89501c';c.lineWidth=3;
      for(const y of [268,280,462,474,553,563]){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}
      for(let i=0;i<16;i++){
        const x=i*128;
        c.save();c.translate(x,370);
        c.fillStyle='#854819';star(c,0,0,i%2===0?76:37,8,.31);c.fill();
        c.fillStyle='#ffe59a';star(c,0,0,i%2===0?64:27,8,.28);c.fill();
        c.fillStyle='#955216';circle(c,64,0,8);circle(c,0,0,9);
        c.restore();
      }
      for(let x=0;x<=w;x+=512){
        c.fillStyle='#502609';circle(c,x,640,58);
        c.strokeStyle='#ffde90';c.lineWidth=6;circle(c,x,640,60,false);
        c.fillRect(x-18,650,36,390);
        c.save();c.globalCompositeOperation='destination-out';
        circle(c,x,640,48);c.fillRect(x-12,650,24,400);c.restore();
      }
      for(let x=256;x<=w;x+=512) {
        c.strokeStyle='#9e5b1f'; c.lineWidth=3;star(c,x,705,78,8,.38);c.stroke();
        c.save();c.globalCompositeOperation='destination-out';star(c,x,705,69,8,.38);c.fill();c.restore();
      }
    });
  }

  // Width, roll and the ripples of the two ribbon tails vary along their length.
  function ribbon(p,cloth,side,loop) {
    const g=new T.PlaneGeometry(1,1,12,60), pos=g.attributes.position, uv=g.attributes.uv;
    const tail=new T.CatmullRomCurve3([[.02,0,.03],[.54,-.26,.078],[1.06,-.65,-.04],[1.19,-1.21,.18],[1.45,-1.59,.03]].map(a=>V(...a)));
    for(let i=0;i<pos.count;i++) {
      const q=1-uv.getY(i), u=uv.getX(i)*2-1;
      if(loop) {
        const a=TAU*q,b=sin(a/2);
        const d=(.095+.16*b)*u;
        pos.setXYZ(i,side*(.46*(1-cos(a))+.23*b*d),.24*b+.052*sin(a)+d,.38*sin(a)*b+.081*u*u+.058*b*sin(u*PI)+.16);
      } else {
        const t=q-(1-abs(u))*.092*pow(q,6), v=tail.getPoint(t), tangent=tail.getTangent(t);
        const w=(.116+.095*sin(t*2.3))*u, a=sin(t*TAU)*1.21;
        pos.setXYZ(i,side*(v.x-w*tangent.y*cos(a)),v.y+w*tangent.x*cos(a),v.z+w*sin(a)+.033*cos(u*4+t*7));
      }
    }
    g.computeVertexNormals();
    return mesh(p,g,cloth);
  }

  function bell(root) {
    const brass=standard(0xffc459,.9,.19);
    const globe=standard(0xffffff,.84,.176,{map:shellPattern(),alphaTest:.5});
    const inside=standard(0x1e0c04,.35,.56);
    const body=group(root,0,-.34,0);
    sphere(body,globe,.944);
    sphere(body,inside,.913);
    torus(body,brass,.951,.047);
    torus(body,brass,.944,.014,0,.062);
    torus(body,brass,.944,.014,0,-.062);
    torus(body,brass,.694,.012,0,.64);
    lathe(body,brass,[[.278,.893],[.264,.942],[.188,.982],[.123,1.011],[0,1.011]]);
    torus(body,brass,.188,.053,0,1.084,0,true);
    const silk=texture(128,128,(c,w,h)=>{
      c.fillStyle='#96142b';c.fillRect(0,0,w,h);
      c.fillStyle='#ffcd72';c.fillRect(3,0,4,h);c.fillRect(121,0,4,h);
      c.fillStyle='#ffffff12';
      for(let i=0;i<128;i+=3)c.fillRect(0,i,w,.5);
    });
    const cloth=standard(0xffffff,.18,.38,{map:silk,side:T.DoubleSide});
    const bow=group(root,0,.881,.026);
    const tails=[];
    for(const side of [-1,1]){
      ribbon(bow,cloth,side,true).rotation.z=side*.033;
      tails.push(ribbon(bow,cloth,side,false));
    }
    const knot=standard(0x9b1124,.2,.45);
    const center=sphere(bow,knot,.196,0,.028,.19);
    center.scale.x=.85;
    torus(bow,brass,.185,.011,-.05,.028,.19,true).rotation.y=PI/2;
    torus(bow,brass,.185,.011,.05,.028,.19,true).rotation.y=PI/2;
    const glow=flatGlow(root,0xffad47,3.95,3.95,.29,0,0,-1.1);
    glow.material.blending=T.AdditiveBlending;
    const flare=texture(128,128,c=>{
      c.fillStyle='#fff2b6';star(c,64,64,64,4,.082);c.fill();
      c.fillStyle='#fffae0';star(c,64,64,27,8,.24);c.fill();
    });
    const sparks=[];
    for(let i=0;i<23;i++) {
      const m=new T.SpriteMaterial({map:flare,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
      sparks.push(add(root,new T.Sprite(m)));
    }
    let swing=0,ringTime=0;
    return {
      width:3.65,
      update(dt,{t,x,y,active,motion}){
        if(active) swing=1;
        if(motion)swing=Math.max(swing,motion.impact);
        swing*=exp(-dt*3.2);
        ringTime+=dt;
        const a=sin(t*1.85)*.072+sin(ringTime*21)*swing*.38;
        root.rotation.set(-.139+.075*y+.031*cos(t*1.6),.29+sin(t*.85)*.135+x*.28,a+.065*x);
        root.position.set(.23*a,.067*sin(t*1.68),0);
        if(motion){
          const theta=motion.angle+.047*swing*sin(ringTime*27);
          root.rotation.z=theta;
          root.position.set(.92*sin(theta),.92*(1-cos(theta))-.032,0);
          body.rotation.y=motion.inner*.31;
        }
        body.rotation.z=a*.45;
        body.position.x=a*.5;
        tails[0].rotation.z=.038*sin(t*2.31)+a*.15;
        tails[1].rotation.z=.06*cos(t*2.74)+a*.15;
        glow.material.opacity=.235+.15*swing;
        sparks.forEach((f,i)=>{
          const q=(t*.282+i/23)%1, angle=i*8.3+t*.52;
          f.position.set((.71+q)*sin(angle),2.71*(q-.5),.99*cos(angle));
          f.scale.setScalar((.14+.12*swing)*sin(q*PI)*(.68+.35*sin(t*6+i)));
          f.material.opacity=sin(q*PI);
        });
      }
    };
  }

  function workshop(root) {
    const red=standard(0x96182b,.41,.26), black=standard(0x141c23,.48,.3);
    const paint=standard(0x075361,.32,.23), brass=standard(0xf4bd61,.87,.22);
    const steel=standard(0xa5acb1,.78,.31);
    const glass=standard(0xffc55e,.05,.23,{emissive:0xffa029,emissiveIntensity:.92});
    const chassis=group(root), boiler=group(root), cab=group(root);
    const parts=[chassis,boiler,cab];
    contact(chassis,5.32,2.42,.2,-1.085,-.24,.79);
    contact(chassis,4.28,1.86,0,-1.081,0,.82);
    box(chassis,black,3.57,.16,1,0,-.306,0);
    box(chassis,red,3.75,.11,1.074,0,-.231,0);
    box(chassis,brass,3.81,.035,1.086,0,-.17,0);
    const wheels=[],rods=[];
    for(const side of [-1,1]){
      for(const x of [-1.32,-.448,.427,1.30]){
        contact(chassis,.65,.419,x,-1.08,side*.51,.99);
        const rim=group(chassis,x,-.668,side*.51);
        rim.rotation.x=side===1?0:PI;
        wheels.push(rim);
        torus(rim,black,.345,.065,0,0,0,true);
        torus(rim,brass,.358,.019,0,0,.059,true);
        torus(rim,red,.295,.023,0,0,.032,true);
        for(let j=0;j<6;j++) box(rim,red,.604,.052,.065,0,0,.02).rotation.z=j*PI/6;
        cylinder(rim,brass,.104,.118,0,0,.059).rotation.x=PI/2;
        cylinder(rim,black,.053,.03,0,0,.128).rotation.x=PI/2;
        sphere(rim,brass,.047,0,-.19,.186);
      }
      const rod=box(chassis,steel,2.74,.057,.044,0,-.858,side*.66);
      rods.push(rod);
      cylinder(chassis,brass,.095,.241,-1.826,-.299,.346*side).rotation.z=PI/2;
      sphere(chassis,black,.108,-1.989,-.299,.346*side).scale.x=.41;
      box(boiler,brass,2.28,.043,.05,-.49,.301,side*.551);
      for (const x of [-1.55,-.83,-.11,.563]) {
        box(boiler,brass,.041,.045,.164,x,.301,side*.478);
        sphere(boiler,brass,.052,x,.301,side*.556);
      }
      box(cab,black,1.26,.9,.033,1.182,.36,.475*side);
      box(cab,red,1.183,.822,.043,1.182,.36,.498*side);
      box(cab,brass,1.164,.038,.045,1.182,.066,.518*side);
      box(cab,brass,1.164,.038,.045,1.182,.712,.518*side);
      box(cab,brass,.047,.319,.262,.573,.583,.267*side);
      box(cab,glass,.049,.249,.194,.553,.583,.267*side);
      box(cab,brass,.034,.259,.022,.522,.583,.267*side);
      box(cab,brass,.034,.025,.194,.522,.583,.267*side);
      for(const x of [.93,1.434]) {
        box(cab,brass,.37,.518,.056,x,.396,.516*side);
        box(cab,glass,.314,.449,.067,x,.396,.529*side);
        box(cab,brass,.312,.031,.07,x,.42,.547*side);
        box(cab,brass,.029,.44,.07,x,.42,.547*side);
      }
    }
    for(let i=-4;i<=4;i++) box(chassis,red,.053,.521,.052,-1.873,-.555,i*.112).rotation.z=-.465;
    box(chassis,brass,.096,.068,1.04,-1.98,-.775,0);
    cylinder(boiler,paint,.441,2.263,-.483,.257,0).rotation.z=PI/2;
    const plaque=texture(512,160,c=>{
      c.fillStyle='#561821';c.fillRect(0,0,512,160);
      c.strokeStyle='#ebc47c';c.lineWidth=8;c.strokeRect(9,9,494,142);
      c.fillStyle='#ffd889';c.font='bold 98px Georgia, serif';c.textAlign='center';
      c.fillText('N.P.E.',256,116);
      for(const x of [60,452]){star(c,x,80,27,8,.38);c.fill()}
    });
    const plaqueMat=standard(0xffffff,.26,.35,{map:plaque});
    mesh(boiler,new T.PlaneGeometry(.601,.178),plaqueMat,-.42,.075,.433).rotation.x=.39;
    box(boiler,black,1.94,.135,.59,-.486,-.109,0);
    box(boiler,brass,1.94,.042,.626,-.486,-.14,0);
    for(let i=0;i<6;i++) {
      const a=PI*(i+1)/8;
      for(const x of [-1.52,-.704,.463])sphere(boiler,brass,.018,x,.257+.44*cos(a),.44*sin(a));
    }
    for(const x of [-1.608,-1.443,-.766,-.077,.584]) {
      torus(boiler,brass,.451,.028,x,.257,0,true).rotation.y=PI/2;
    }
    cylinder(boiler,black,.443,.140,-1.636,.257,0).rotation.z=PI/2;
    torus(boiler,brass,.379,.018,-1.712,.257,0,true).rotation.y=PI/2;
    for(let j=0;j<16;j++)sphere(boiler,brass,.021,-1.714,.257+.338*cos(j*PI/8),.338*sin(j*PI/8));
    const starShape=new T.Shape();
    for(let i=0;i<16;i++){
      const d=i%2?.073:i%4?.213:.306;
      starShape[i?'lineTo':'moveTo'](d*sin(i*PI/8),d*cos(i*PI/8));
    }
    starShape.closePath();
    mesh(boiler,new T.ExtrudeGeometry(starShape,{depth:.032,bevelThickness:.012,bevelSize:.011,bevelSegments:2}),brass,-1.708,.257,0).rotation.y=-PI/2;
    lathe(boiler,black,[[.19,.626],[.157,.714],[.13,.75],[.134,.897],[.228,1.103],[.23,1.137],[.184,1.14],[.085,.829],[0,.824]],-1.19,0,0);
    torus(boiler,brass,.223,.024,-1.19,1.122);
    torus(boiler,brass,.136,.017,-1.19,.89);
    for(const x of [-.486,.204]) {
      cylinder(boiler,paint,.168,.21,x,.747,0);
      sphere(boiler,paint,.168,x,.855,0).scale.y=.6;
      torus(boiler,brass,.17,.024,x,.721,0);
      torus(boiler,brass,.17,.018,x,.863,0);
      sphere(boiler,brass,.048,x,.977,0);
    }
    cylinder(boiler,brass,.119,.222,-1.62,.755,0).rotation.z=PI/2;
    sphere(boiler,glass,.093,-1.736,.755,0).scale.x=.51;
    const lamp=flatGlow(boiler,0xffb535,.82,.82,.68,-1.816,.755,.005);
    lamp.material.blending=T.AdditiveBlending;
    box(cab,paint,1.194,.974,.961,1.183,.32,0);
    box(cab,black,1.381,.101,1.221,1.183,.88,0);
    box(cab,brass,1.384,.038,1.229,1.183,.806,0);
    for(const side of [-1,1]) {
      box(cab,paint,1.378,.08,.631,1.183,.969,.283*side).rotation.x=.2*side;
      box(cab,brass,.05,.224,.061,.584,.607,.438*side);
    }

    const sling=group(root),thread=standard(0xb66e2e,.89,.39);
    const rail=group(root);
    const indicator=new T.MeshBasicMaterial({color:0xffae3d});
    for(let side of [-1,1]){
      const rope=cylinder(sling,thread,.019,8,.29*side,3.94,0);
      rope.rotation.z=side*.081;
      torus(sling,thread,.071,.019,.606*side,0,0,true);
      box(rail,indicator,.063,.147,.14,.35*side,-1.203,.77);
    }
    box(sling,thread,1.226,.038,.05,0,0,0);
    box(rail,black,2.84,.095,.16,0,-1.246,.77);
    box(rail,indicator,.705,.093,.171,0,-1.226,.77);
    const marker=group(rail);
    box(marker,brass,.115,.202,.183,0,-1.197,.77);
    box(marker,new T.MeshBasicMaterial({color:0xfffdec}),.071,.203,.196,0,-1.214,.77);
    let age=0,last=-1,assembled=[0,0,0];
    return {
      width:5.1,
      update(dt,{t,x,y,count,motion}) {
        if(count!==last){age=0;last=count}
        age+=dt;
        const rolling=count===3 ? max(0,age-.3)*3 : .1*t;
        for(const wheel of wheels) wheel.rotation.z=rolling;
        for(const rod of rods) {
          rod.position.x=.19*sin(rolling);rod.position.y=-.668-.19*cos(rolling);
        }
        for(let i=0;i<3;i++) {
          const q=clamp(assembled[i]+(count>i?1:-1)*dt*2.48);
          assembled[i]=q;
          const gap=(1-ease(q))-.056*sin(q*PI*3);
          parts[i].position.y=gap*([-.424,.362,.657][i]+.034*sin(t*2.5+i));
          parts[i].position.x=gap*[0,-.293,.341][i];
          parts[i].rotation.z=.034*gap*sin(t*2.33+i*2);
        }
        rail.visible=!!motion&&count<3;sling.visible=rail.visible&&motion.mode==='hanging';
        if(rail.visible){
          for(let i=0;i<3;i++){
            const part=parts[i];
            part.visible=i<=count;
            if(i===count){
              const a=motion.angle*.124;
              part.rotation.z=a;
              part.position.set(motion.x,motion.height-a*[0,-.47,1.18][i],0);
              sling.position.set(motion.x+[0,-.47,1.18][i],motion.height+[-.066,1.1,1.14][i],0);
              sling.rotation.z=a;
            }else{part.position.set(0,0,0);part.rotation.z=0}
          }
          marker.position.x=motion.mode==='hanging'?motion.land:motion.x;
          indicator.color.setHex(motion.aligned?0x46ff99:0xe9863e);
          root.rotation.set(.134,.132+.013*sin(t),0);
          root.position.y=-.112;
          return;
        }
        if(count===3){for(let i=0;i<3;i++){parts[i].visible=true;assembled[i]=1}}
        root.rotation.set(.176+.085*y,.504+.287*x+.12*sin(t*.89),-.028);
        root.position.y=-.067+.032*sin(t*1.62);
      }
    };
  }

  // The same detailed pieces appear at scale on the workshop plinths.
  window.worldKeepsake=function(id) {
    const g=new T.Group();
    if(id==='ticket'){
      ticket(g);g.children.splice(2);g.scale.setScalar(.084);
      g.children[0].material.side=T.DoubleSide;
      g.children[0].material.emissive.setHex(0x5c2e00);
      g.rotation.x=-.62;
    }else if(id==='bell'){
      bell(g);g.scale.setScalar(.13);
    }else{
      workshop(g);g.scale.setScalar(.18);
    }
    return g;
  }
  window.createProps=function(canvas) {
    const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
    renderer.setClearColor(0,0);
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    const scene=new T.Scene(), root=group(scene);
    scene.environment=makeProbe();
    const camera=new T.PerspectiveCamera(31.28,1,.1,50);
    camera.position.z=10;
    camera.updateMatrixWorld();
    const key=add(scene,new T.DirectionalLight(0xffdfbc,2.42),-4,6,4.1);
    key.castShadow=true;
    key.shadow.mapSize.set(1024,1024);
    key.shadow.camera=new T.OrthographicCamera(-3,3,3,-3,1,14);
    key.shadow.bias=-.0003;
    key.shadow.normalBias=.009;
    add(scene,new T.DirectionalLight(0xbfdfff,2.2),4,2,-2);
    add(scene,new T.HemisphereLight(0xffeed5,0x83604b,.27));
    let model=null,kind=null,width,height;
    function resize(){
      width=window.innerWidth;height=window.innerHeight;
      renderer.setPixelRatio(min(2,window.devicePixelRatio||1,Math.sqrt(3300000/(width*height))));
      renderer.setSize(width,height,false);
      camera.aspect=width/height;
      camera.updateProjectionMatrix();
      if(model)root.scale.setScalar(min(1,camera.aspect*5.6*.919/model.width));
    }
    function clear(){
      const assets=new Set();
      root.traverse(o=>{
        if(o.isInstancedMesh)assets.add(o);
        if(o.isMesh)assets.add(o.geometry);
        if(o.material){
          assets.add(o.material);
          if(o.material.map)assets.add(o.material.map);
          if(o.material.roughnessMap)assets.add(o.material.roughnessMap);
        }
      });
      assets.forEach(asset=>asset.dispose());
      root.clear();
      root.rotation.set(0,0,0);root.position.set(0,0,0);
      model=null;
    }
    function setScene(next){
      if(next===kind)return;
      clear();kind=next;
      const factory={ticket,cocoa,workshop,gift:bell,morning:bell}[kind];
      if(factory){
        model=factory(root);
        if(kind!=='ticket')temper(root);
        if(kind!=='ticket')root.traverse(o=>{
          if(o.isMesh&&!o.material.transparent)o.castShadow=o.receiveShadow=true;
        });
      } else renderer.clear();
      resize();
    }
    function update(dt,state){
      if(!model)return;
      if(kind==='workshop'){
        const active=state.phase==='build';
        const limit=active?6.61:5.1;
        root.scale.setScalar(min(active?.838:1,camera.aspect*5.6*.919/limit));
      }
      if(kind==='morning'||kind==='gift')root.scale.setScalar(min(1,camera.aspect*5.6*.919/4.32));
      model.update(dt,state);
      renderer.render(scene,camera);
    }
    function targets(){
      if(!model?.points)return [];
      return model.points.map(p=>{
        const v=root.localToWorld(p.clone()).project(camera);
        const edge=root.localToWorld(p.clone().add(V(.343,0,0))).project(camera);
        return {x:(v.x+1)*width/2,y:(1-v.y)*height/2,r:abs(edge.x-v.x)*width/2};
      });
    }
    function dispose(){
      clear();
      scene.environment.dispose();
      key.shadow.dispose();
      renderer.dispose();
    }
    resize();
    return {scene:setScene,update,resize,targets,dispose};
  };
})();
