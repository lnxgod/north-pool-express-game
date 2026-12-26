(() => {
  'use strict';
  const W=1600,H=1000,TAU=Math.PI*2;

  // Some browsers give images opened directly from disk an opaque origin.
  // Probe a single pixel on a throwaway surface before touching the ticket.
  function photograph(g,image) {
    if(!image?.naturalWidth)return false;
    try {
      const probe=document.createElement('canvas');
      probe.width=probe.height=1;
      const c=probe.getContext('2d');
      c.drawImage(image,0,0,1,1);
      c.getImageData(0,0,1,1);
      const k=Math.max(W/image.naturalWidth,H/image.naturalHeight);
      const w=k*image.naturalWidth,h=k*image.naturalHeight;
      g.drawImage(image,W-w,(H-h)*.5,w,h);
      return true;
    } catch {return false}
  }

  // Self-contained alternative for restricted file viewers.
  function night(g,flight) {
    let seed=2412;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const sky=g.createLinearGradient(0,0,0,800);
    sky.addColorStop(0,'#011026');
    sky.addColorStop(.56,flight?'#764f81':'#366692');
    sky.addColorStop(1,'#ffbc79');
    g.fillStyle=sky;g.fillRect(0,0,W,H);
    for(let i=0;i<540;i++){
      g.fillStyle='rgba(255,249,213,'+(.2+rand()*.8)+')';
      g.beginPath();g.arc(rand()*W,rand()*640,.4+rand()**5*2,0,TAU);g.fill();
    }
    g.shadowColor='#ffdc9c';g.shadowBlur=85;g.fillStyle='#fff6d6';
    g.beginPath();g.arc(1210,279,98,0,TAU);g.fill();g.fill();
    g.shadowBlur=0;
    if(flight){
      g.save();g.globalCompositeOperation='screen';
      for(let x=780;x<1600;x+=3){
        const wave=477+Math.sin(x*.012)*51+Math.sin(x*.021)*16;
        const color=g.createLinearGradient(0,wave-225,0,wave);
        color.addColorStop(0,'#0effc900');color.addColorStop(.87,'#1bffac');color.addColorStop(1,'#2deedf00');
        g.fillStyle=color;g.globalAlpha=.12+.24*rand();
        g.fillRect(x,wave-225,3,225);
      }
      g.restore();
    }
    for(let j=0;j<4;j++){
      g.fillStyle=['#7999bc','#41648b','#1a3965','#102647'][j];
      g.beginPath();g.moveTo(0,H);
      for(let x=0;x<=W;x+=4){
        const y=500+j*70+Math.cos(x*.014+j*11)*55+Math.cos(.035*x+j*3)*17+rand()*10;
        g.lineTo(x,y);
      }
      g.lineTo(W,H);g.fill();
      if(j>1)for(let x=660;x<W;x+=2+rand()*11){
        const y=500+j*70+Math.cos(x*.014+j*11)*55+Math.cos(.035*x+j*3)*17;
        const h=8+rand()*49*(j-1);
        g.beginPath();
        g.moveTo(x,y-h);
        for(const sign of [-1,1]){
          for(let k=0;k<=9;k++){
            const s=sign===-1?k:9-k;
            g.lineTo(x+sign*h*.015*(s+.4),y-h*(1.02-.108*s));
            g.lineTo(x+sign*h*.006*(s+.4),y-h*(1.08-.108*s));
          }
          g.lineTo(x,y+(sign===-1?22:-h));
        }
        g.fill();
      }
    }
    // Lamp-lit cabins below the trestle.
    g.save();g.shadowColor='#ffc665';g.shadowBlur=7;
    for(let x=900;x<1550;x+=8){
      const y=684+Math.sin(x*.025)*24+rand()*53;
      g.fillStyle=rand()>.25?'#ffc370':'#fffacd';
      g.fillRect(x,y,3,3);g.fillRect(x+6,y,3,3);
    }
    g.restore();
    // The last train across a high, arched stone viaduct.
    g.save();g.translate(1150,531);g.rotate(-.049);
    g.fillStyle='#050f22';
    g.translate(-510,0);
    for(let i=-3;i<=3;i++){
      g.fill(new Path2D('M-85 340V0H85V340H67V118A67 67 0 0 0 -67 118V340Z'));
      g.translate(170,0);
    }
    g.restore();
    g.save();g.translate(1150,531);g.rotate(-.049);
    g.fillStyle='#050f22';
    for(let k=-3;k<0;k++){
      g.save();g.translate(154*k+18,0);
      g.fillRect(0,-65,148,52);g.fillRect(-4,-72,156,8);g.fillRect(0,-19,148,14);
      g.fillStyle='#ffbc60';g.shadowColor='#ff9944';g.shadowBlur=11;
      for(let w=0;w<8;w++){
        g.fillRect(6+w*17,-54,11,23);
        g.fillRect(6+w*17,-54,11,8);
      }
      g.restore();
    }
    // A string of pale smoke curls up from the stack.
    for(let i=0;i<120;i++){
      const x=139-i*3+rand()*9,y=-109-11*Math.sqrt(i)+Math.cos(.11*i)*8-rand()*i*.39;
      const r=5+rand()*i*.38+i*.32;
      const steam=g.createRadialGradient(x,y,0,x,y,r);
      steam.addColorStop(0,'#e9fcff41');steam.addColorStop(.6,'#c8e4ff18');
      steam.addColorStop(1,'#dbefff00');g.fillStyle=steam;
      g.fillRect(x-r,y-r,r*2,r*2);
    }
    g.fillStyle='#040c1a';
    g.fill(new Path2D('M19 -15V-80H11V-90H86V-80H78V-68H153Q177 -68 177 -43V-25L194 -9H14V-16Z M132 -65L129 -99H126V-108H155V-99H151L149 -65Z M95 -65V-81H116V-65Z'));
    g.fillStyle='#ffd286';g.fillRect(30,-71,14,22);g.fillRect(49,-71,15,22);
    g.shadowColor='#ff9d3b';g.shadowBlur=20;
    g.fillStyle='#ffedb7';g.beginPath();g.arc(177,-50,7,0,TAU);g.fill();g.fill();
    g.shadowBlur=0;
    const light=g.createLinearGradient(177,0,427,0);
    light.addColorStop(0,'#fff0b393');light.addColorStop(1,'#ffe5cf00');
    g.fillStyle=light;g.fill(new Path2D('M177 -52L439 -123V-5L177 -45Z'));
    for(let x=34;x<158;x+=43){
      g.fillStyle='#030b1a';g.beginPath();g.arc(x,-22,20,0,TAU);g.fill();
      g.strokeStyle='#365a75';g.lineWidth=2;g.stroke();
    }
    g.fillStyle='#040913';g.fillRect(-540,-4,1040,11);
    g.restore();
    for(let i=0;i<430;i++){
      g.fillStyle='rgba(234,244,255,'+(.2+.55*rand())+')';
      g.beginPath();g.arc(740+rand()*840,rand()*805,.6+rand()**4*2,0,TAU);g.fill();
    }
  }

  function renderSouvenir(kind,r,hero) {
    const canvas=document.createElement('canvas');
    canvas.width=W;canvas.height=H;
    const g=canvas.getContext('2d'), flight=kind==='flight', cx=427;
    const fmt=x=>Math.round(x).toLocaleString('en-US');
    const brass='#ffd68e', pale='#fff0cb', ink='#291a10';
    const title='Cinzel, Georgia, serif', body='Garamond, Georgia, serif', sans='Manrope, Arial, sans-serif';
    const grad=(a,b,c,d,...stops)=>{
      const gradient=g.createLinearGradient(a,b,c,d);
      for(const [p,col] of stops)gradient.addColorStop(p,col);
      return gradient;
    };
    const gold=(y,height)=>grad(0,y,0,y+height,[0,'#fffada'],[.42,'#ffe5ab'],[.75,'#e6aa53'],[1,'#fff2bb']);
    function label(s,font,x,y,color,spacing=0,width=675){
      g.fillStyle=color;g.font=font;
      g.textAlign='center';g.letterSpacing=spacing+'px';
      g.fillText(s,x+spacing/2,y,width);
    }
    function line(d,color=brass,w=1.6) {
      g.lineWidth=w;g.strokeStyle=color;g.stroke(new Path2D(d));
    }
    function star(x,y,size,color) {
      g.save();g.translate(x,y);g.scale(size/20,size/20);
      g.fillStyle=color;
      g.fill(new Path2D('M0 -20 3.5 -6.5 12.5 -12.5 6.5 -3.5 20 0 6.5 3.5 12.5 12.5 3.5 6.5 0 20 -3.5 6.5 -12.5 12.5 -6.5 3.5 -20 0 -6.5 -3.5 -12.5 -12.5 -3.5 -6.5Z'));
      g.restore();
    }
    if(!photograph(g,hero))night(g,flight);
    g.fillStyle=grad(0,0,1040,0,[0,'#020a1af8'],[.55,'#05162cee'],[.70,'#03152cc9'],[.92,'#0717300c'],[1,'#09172b00']);
    g.fillRect(0,0,W,H);
    g.fillStyle=grad(0,0,0,H,[0,'#02071561'],[.19,'#02071500'],[.60,'#02071500'],[.9,'#020715d8']);
    g.fillRect(0,0,W,H);

    // Engine-turned brass counterfoil, stamped separately from the picture.
    g.fillStyle=grad(0,790,0,H,[0,'#ffdd91'],[.25,'#ffe5a5'],[.74,'#edc47b'],[1,'#bc8444']);
    g.fillRect(0,800,W,200);
    g.save();g.beginPath();g.rect(0,800,W,200);g.clip();
    g.lineWidth=1;g.strokeStyle='#7a3b001f';
    for(let i=0;i<42;i++){
      g.beginPath();
      for(let x=0;x<=W;x+=2)
        g.lineTo(x,892+67*Math.sin(x*.032+i*.15)+38*Math.sin(.021*x-i*.15));
      g.stroke();
    }
    g.restore();

    // Double border with recessed corners and a pair of ticket punches.
    for(const [b,w] of [[24,3],[34,1.3]]){
      const p=77;
      const d=new Path2D();
      d.moveTo(b,p);d.arc(b,b,p-b,Math.PI/2,0,true);
      d.arc(W-b,b,p-b,Math.PI,Math.PI/2,true);
      d.arc(W-b,H-b,p-b,-Math.PI/2,-Math.PI,true);
      d.arc(b,H-b,p-b,0,-Math.PI/2,true);
      d.closePath();
      g.lineWidth=w;g.strokeStyle=grad(0,796,0,804,[0,'#ffd688'],[1,'#855227']);g.stroke(d);
    }
    for(const x of [32,W-32]){
      star(x,32,16,pale);star(x,H-32,16,ink);
    }
    line('M24 789H1576',brass);
    g.setLineDash([7,8]);line('M30 812H1570','#82521e',2);g.setLineDash([]);
    for(const x of [0,W]){
      g.beginPath();g.arc(x,800,47,0,TAU);g.fillStyle='#030b17';g.fill();
      g.strokeStyle=brass;g.lineWidth=2;g.stroke();
    }

    // Winged compass of the North Pool Express.
    g.save();g.translate(cx,115);g.scale(1.23,1.23);
    g.fillStyle=gold(-32,64);
    for(let i=0;i<2;i++){
      g.fill(new Path2D('M-107 -13 -32 -10 -26 -4 -83 -8ZM-82 -4 -30 -3 -24 2 -63 0ZM-61 4 -26 4 -20 9 -45 8ZM-42 11 -21 11 -15 15 -30 15Z'));
      g.scale(-1,1);
    }
    g.beginPath();g.arc(0,0,22,0,TAU);
    g.strokeStyle=brass;g.lineWidth=1.3;g.stroke();
    star(0,0,33,pale);g.restore();
    label('NORTH POOL EXPRESS','44px '+title,cx,213,gold(175,39),2);
    if(kind==='journey')label('Christmas Eve Special','italic 64px '+body,cx,302,pale);
    else if(r.checkpoint?.run)label('Midnight service  ·  7.79 km','italic 50px '+body,cx,295,pale);
    else if(r.day)label('Ice Rush  ·  '+r.day,'italic 55px '+body,cx,295,pale);
    else label(flight?'A Flight Home':'Across the Ice','italic 67px '+body,cx,302,pale);
    line('M155 341H405 M449 341H699','#e0b270',1.2);
    star(cx,341,10,brass);
    g.shadowColor='#020712';g.shadowBlur=15;
    if(r.card){
      label('Merry','90px '+title,cx,473,gold(390,91),3);
      label('Christmas','81px '+title,cx,568,gold(487,85),1);
      for(let j=-2;j<=2;j++)star(cx+j*68,630,22-Math.abs(j)*4,brass);
      label('Thank you for riding with us','italic 44px '+body,cx,722,pale);
      label('Christmas 2026','italic 68px '+body,434,907,ink);
    }else if(kind==='journey'){
      label(r.score+' / 9','137px '+title,cx,482,gold(367,122),2);
      label('GOLD STARS','25px '+sans,cx,536,pale,7);
      g.shadowBlur=0;
      r.marks.forEach((rank,i)=>{
        const x=cx+(i-4)*68;
        g.strokeStyle='#ffdda888';g.lineWidth=1;
        g.beginPath();g.arc(x,617,26,0,TAU);g.stroke();
        if(rank)star(x,617,22,rank===2?brass:'#c8d4ef');
      });
      label(r.complete+' of 9 chapters completed','italic 42px '+body,cx,720,pale);
      label('One more ride together','italic 66px '+body,434,907,ink);
    }else{
      label(fmt(r.score),'158px '+title,cx,488,gold(374,120),1);
      g.shadowBlur=0;
      label('POINTS','25px '+sans,cx,539,pale,8);
      const n=r.needed||10, best=Math.max(r.score,r.best||0);
      for(let i=0;i<n;i++){
        const goldStar=r.stars?.[i]??i<r.gold;
        const color=i>=r.hits?'#50617b':goldStar?brass:'#d7eeff';
        g.shadowColor=goldStar?'#ed992f':'#8cbcf5';g.shadowBlur=i>=r.hits?0:14;
        star(cx+58*(i-(n-1)/2),620,25,color);
      }
      g.shadowBlur=0;
      label(r.gold+' / '+n+' GOLD','28px '+sans,cx-154,713,pale,2);
      star(cx-15,703,9,brass);
      label('BEST  '+fmt(best),'28px '+sans,cx+140,713,pale,2);
      label('Can you beat my run?','italic 70px '+body,434,907,ink);
    }
    star(855,887,28,'#854c19');
    label(r.card?'A CARD FROM':'A GAME BY','19px '+sans,1190,875,'#754115',6);
    label('Game Changers AI','42px '+sans,1190,927,ink);
    return canvas;
  }

  window.renderSouvenir=renderSouvenir;
  window.saveSouvenir=(kind,r,hero)=>{
    const card=renderSouvenir(kind,r,hero);
    const save=document.createElement('a');
    save.download=kind==='journey'?'North Pool Express - My ticket.png':'North Pool Express - '+(r.day?'Ice Rush '+r.day:kind==='flight'?'A Flight Home':r.checkpoint?.run?'Midnight Service':'Across the Ice')+' - '+r.score+'.png';
    save.href=card.toDataURL('image/png');
    document.body.append(save);
    save.click();save.remove();
  };
})();
