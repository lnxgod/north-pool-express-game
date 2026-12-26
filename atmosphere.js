// Painted backdrops, drifting particles and the frost you can clear by hand.
function createAtmosphere(canvas) {
  const ctx = canvas.getContext('2d', {alpha:false});
  const art = {}, sin = Math.sin, cos = Math.cos, rand = Math.random;
  const clamp = a => Math.min(1, Math.max(0,a));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const flakes = Array.from({length:382},()=>[rand(),rand(),rand(),rand()]);
  let w,h,scale,rect, last, frost, visited;
  for (const id of ['hero','bed','arrival','keeper','coach','cooks','pool','workshop','santa','morning','family']) {
    const image = new Image();
    image.src = window.castArt?.[id] || 'art/'+id+'.webp';
    art[id] = image;
  }
  function resize(){
    w = innerWidth; h = innerHeight;
    scale = Math.min(devicePixelRatio,2,Math.sqrt(4e6/(w*h)));
    canvas.width = Math.round(w*scale);
    canvas.height = Math.round(h*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
    last = '';
  }
  function project(x,y){
    return [rect.x+rect.w*x,rect.y+rect.h*y];
  }
  function background(id,s){
    const img=art[id], wide=w/h>1.1, menu=id==='hero'||id==='family';
    let size = Math.max(w/(img.naturalWidth/img.naturalHeight), h*(menu&&!wide?(id==='family'?.61:.74):1));
    let focus = {hero:wide?.54:.86,family:wide?.6:.835,bed:.24,arrival:.65,keeper:.48,santa:.47,pool:.61}[id]??.5;
    if (id==='arrival' && s.phase==='board') focus=.75;
    let height=size, width=height*img.naturalWidth/img.naturalHeight;
    // Hold the engine and the title in opposite halves even on a square display.
    if(id==='hero'&&wide&&w/h<1.76) {
      width=(w+width)*.5;
      focus=.74;
    }
    const x=(w-width)*focus, y=(h-height)*(menu&&!wide?0:id==='morning'?.71:id==='santa'?.39:.48);
    rect={x,y,w:width,h:height};
    ctx.fillStyle='#061126';ctx.fillRect(0,0,w,h);
    ctx.drawImage(img,x,y,width,height);
    if(menu&&!wide){
      const grad=ctx.createLinearGradient(0,height*.55,0,height);
      grad.addColorStop(0,'#06112600');grad.addColorStop(1,'#061126');
      ctx.fillStyle=grad;ctx.fillRect(0,height*.55,w,height*.45+2);
    }
  }
  function glow(x,y,r,color,strength){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,'transparent');
    ctx.globalAlpha=clamp(strength);ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
    ctx.globalAlpha=1;
  }
  function drifting(t,snow){
    const l = snow ? flakes.length : 53;
    ctx.fillStyle=snow?'#f0f9ff':'#ffebba';
    for(let i=0;i<l;i++){
      const [u,v,z,a]=flakes[i];
      const near=z*z*z, speed=(.009+.065*near)*(snow?1:-.29);
      const x=((u+2+t*speed*(.15+a*.32)+sin(t*.67+a*96)*.018)%1.06-.03)*w;
      const y=(((v+t*speed)%1.1+1.1)%1.1-.05)*h;
      const r=(.48+near*near*2.45)*Math.min(1.4,h/745);
      const f=(.38+.22*sin(t*1.65+i))*(snow?1:.72);
      if(r>2.25) glow(x,y,3*r,'#fff',f*.75);
      else {
        ctx.globalAlpha=f;ctx.beginPath();ctx.arc(x,y,Math.max(.38,r),0,Math.PI*2);ctx.fill();
      }
      ctx.fillStyle=snow?'#f0f9ff':'#ffebba';
    }
    ctx.globalAlpha=1;
  }
  function haze(t,id){
    ctx.save();
    ctx.globalCompositeOperation='screen';
    const advance=id==='hero' ? 1:-1;
    for (let j=0;j<16;j++){
      const u=(j*.614+t*.042)%1;
      const [x,y]=project(.15+(advance===1?1-u:u)*.9,(id==='hero'?.77:.62)+.03*sin(j*5)-u*.13);
      ctx.save();ctx.translate(x,y);ctx.scale(1,.39+u*.21);
      glow(0,0,rect.h*(.12+.25*u),'#d9edff',.108*sin(Math.PI*u));
      ctx.restore();
    }
    if(id==='hero'){
      const [x,y]=project(.796,.17);
      glow(x,y,rect.h*.142,'#ffac50',.28+sin(t*2)*.05);
      for(let j=0;j<40;j++){
        const u=(t*(.12+j*.002)+.619*j)%1;
        const [a,b]=project(.75-u*(.1+.01*j),.12-u*.19+.058*sin(j*5+u*6));
        glow(a,b,2+j%4,'#ffae57',.92*sin(Math.PI*u));
      }
    }
    ctx.restore();
  }
  // An independent alpha mask keeps the glass interactive even with local file URLs.
  function resetGlass(){
    frost=document.createElement('canvas');frost.width=1024;frost.height=576;
    const c=frost.getContext('2d');
    c.filter='blur(12px)';
    c.drawImage(art.arrival,rect.x/w*1024-20,rect.y/h*576-20,rect.w/w*1024+40,rect.h/h*576+40);
    c.filter='none';
    const grad=c.createRadialGradient(520,290,30,520,290,545);
    grad.addColorStop(0,'#80bce65c');grad.addColorStop(.6,'#95bbdeaa');grad.addColorStop(1,'#dae9fafa');
    c.fillStyle=grad;c.fillRect(0,0,1024,576);
    for(let i=0;i<57000;i++){
      c.fillStyle='rgba(230,245,255,'+rand()*.25+')';
      c.fillRect(rand()*1024,rand()*576,rand()*2,rand()*2);
    }
    function branch(length,depth){
      c.beginPath();c.moveTo(0,0);c.lineTo(length,0);c.stroke();
      if(depth>0) for(let j=1;j<7;j++){
        c.save();c.translate(length*j/7,0);c.rotate((j%2?1:-1)*.87);branch(length*.36,depth-1);c.restore();
      }
    }
    for(let i=0;i<125;i++){
      c.save();c.translate(rand()*1024,rand()*576);c.scale(Math.sqrt(1.78*h/w),Math.sqrt(w/h/1.78));c.rotate(rand()*6);
      c.strokeStyle='rgba(242,250,255,'+(.1+rand()*.34)+')';
      const length=4+rand()**2*42;
      for(let j=0;j<6;j++){c.rotate(Math.PI/3);branch(length,2)}
      c.restore();
    }
    visited=new Set();
  }
  function wipe(px,py){
    if(!frost)return 0;
    const x=1024*px/w, y=576*py/h, c=frost.getContext('2d');
    const rx=1024*Math.min(.22,.16*h/w), ry=576*.16;
    c.save();c.globalCompositeOperation='destination-out';c.translate(x,y);c.scale(rx,ry);
    const g=c.createRadialGradient(0,0,.65,0,0,1.18);
    g.addColorStop(0,'#000');g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(-1.2,-1.2,2.4,2.4);c.restore();
    for(let a=0;a<32;a++)for(let b=0;b<18;b++){
      if(Math.hypot((a*32+16-x)/rx,(b*32+16-y)/ry)<.9)visited.add(a*18+b);
    }
    return clamp(visited.size/132);
  }
  // Local light cues are anchored to the projection, including when the viewport is cropped.
  function light(id,t,s){
    ctx.save();
    ctx.globalCompositeOperation='screen';
    const r=rect.h, pos=(x,y)=>project(x,y);
    if(id==='bed'||id==='morning'){
      ctx.save();
      ctx.beginPath();
      const outline=[[.36,.64],[.36,.21],[.49,0],[.59,0],[.74,.23],[.75,.62]];
      outline.forEach(([a,b],i)=>ctx[i?'lineTo':'moveTo'](...pos(a,b)));
      ctx.closePath(); ctx.clip();
      const [x,y]=pos(.36,.05);
      ctx.fillStyle='#e6f4ff';
      for(let i=0;i<130;i++){
        const [u,v,z]=flakes[i];
        const f=(t*.028*(.6+z)+v)%1;
        ctx.globalAlpha=(id==='bed'?.56:.3)*z;
        ctx.beginPath();ctx.arc(x+(u+.035*sin(t+v*67))*rect.w*.398,y+f*.63*r,.3+1.42*z,0,6.29);ctx.fill();
      }
      ctx.restore();
      if(id==='morning'){
        glow(...pos(.705,.347),r*.275,'#ffc155',.23+.04*sin(t*1.1));
      } else if (s.phase!=='dark'){
        glow(...pos(.22,.284),r*.24,'#ffac46',.14+.016*cos(t*3.1));
        for(const [a,b] of [[.804,.432],[.839,.36],[.872,.151],[.92,.45],[.934,.29],[.907,.36]]){
          glow(...pos(a,b),.042*r,'#ffb55a',.35+.31*sin(t*2.34+a*277));
        }
      }
    }
    if(id==='arrival'){
      glow(...pos(.79,.338),r*.18,'#ffb142',.18+sin(t*4)*.023);
      glow(...pos(.085,.231),r*.176,'#ffab38',.18+sin(t*2.2)*.03);
      glow(...pos(.321,.546),r*.1,'#eeb960',.3+.12*cos(t));
    }
    if(id==='keeper'||id==='cooks'||id==='coach'){
      // Passing pools of moonlight and track lights through the carriage windows.
      const pass=t*.61%1;
      const beam=sin(pass*Math.PI)**5;
      for(const sign of [-1,1]){
        glow(...pos(.5+sign*(.26+.3*pass),.38),r*.29,'#7cb7ff',beam*.26);
      }
      glow(...pos(.5,.085),r*.34,'#ff9e31',.14+.045*sin(t*3.12));
      if(id==='cooks'){
        for(let i=0;i<15;i++){
          const age=(t*.43+i/15)%1;
          const [x,y]=pos(.542+.025*cos(t*1.3+age*3+i*8),.62-.24*age);
          glow(x,y,r*(.046+.05*age),'#ffe6d5',.12*sin(age*Math.PI));
        }
      }
    }
    if(id==='pool'||id==='workshop'||id==='family'){
      const coord=id==='pool'?[.687,.238]:id==='family'?[.667,.22]:[.82,.32];
      glow(...pos(...coord),r*.15,'#ffa720',.23+.06*sin(2*t));
    }
    ctx.restore();
  }
  function draw(s,t){
    const id=s.art;
    if(!art[id]?.naturalWidth)return;
    if(reduce)t=0;
    background(id,s);
    const snow=['hero','arrival','pool'].includes(id);
    if(id==='hero'||id==='arrival')haze(t,id);
    light(id,t,s);
    if(!s.model)drifting(t,snow);
    if (id==='bed' && s.phase==='dark') {
      ctx.fillStyle='#061230e5';ctx.fillRect(0,0,w,h);
      const [x,y]=project(.59,.47);
      glow(x,y,h*.51,'#a0caff',.19);
      const wave=clamp((s.time-.27)/.83);
      ctx.save();ctx.globalCompositeOperation='screen';
      glow(x+(.39-wave*.8)*h,y,.41*h,'#ffcd87',.71*wave);
      ctx.restore();
    }
    if(s.phase==='frost'){
      if(!frost)resetGlass();
      ctx.globalAlpha=1-s.progress*.2;ctx.drawImage(frost,0,0,w,h);ctx.globalAlpha=1;
    } else if (frost){frost=null;visited=null}
    if (s.spot) {
      const point=project(...s.spot);
      const x=Math.min(w-28,Math.max(28,point[0])),y=Math.min(h*.71,Math.max(h*.2,point[1]));
      const key=x+','+y;
      if(last!==key){
        const marker=document.getElementById('spot');
        marker.style.left=x+'px';marker.style.top=y+'px';last=key;
      }
    }
  }
  resize();
  return {draw,resize,project,wipe,art};
}
