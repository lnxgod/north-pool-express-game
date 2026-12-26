// Three swaps relight the signal. The crew can finish the remaining lamps.
(() => {
  'use strict';
  const pieces=['Bauble','Star','Candy cane','Tree','Gift'];
  // Each piece is a little enamel casting with its own brass edge and
  // lamp reflection. Reuse the five drawings across all sixteen cells.
  const art=`
  <svg aria-hidden="true" class="cm-dies" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="cm-gold" x2=".37" y2="1">
        <stop stop-color="#fffcc5"/><stop offset=".25" stop-color="#ffd368"/>
        <stop offset=".59" stop-color="#c67c1a"/><stop offset=".81" stop-color="#ffe692"/>
        <stop offset="1" stop-color="#99501a"/>
      </linearGradient>
      <linearGradient id="cm-cream" x2=".25" y2="1">
        <stop stop-color="#fff"/><stop offset=".55" stop-color="#fff5d4"/><stop offset="1" stop-color="#dab575"/>
      </linearGradient>
      <linearGradient id="cm-red" x2=".32" y2="1">
        <stop stop-color="#ff8761"/><stop offset=".32" stop-color="#ef322b"/>
        <stop offset=".71" stop-color="#bc0d22"/><stop offset="1" stop-color="#730a2d"/>
      </linearGradient>
      <linearGradient id="cm-mint" x2=".67" y2="1">
        <stop stop-color="#93ffd4"/><stop offset=".44" stop-color="#27c996"/>
        <stop offset=".73" stop-color="#008562"/><stop offset="1" stop-color="#034833"/>
      </linearGradient>
      <linearGradient id="cm-blue" x2=".15" y2="1">
        <stop stop-color="#99e7ff"/><stop offset=".17" stop-color="#50c1fc"/>
        <stop offset=".58" stop-color="#3582e6"/><stop offset="1" stop-color="#213d8c"/>
      </linearGradient>
      <radialGradient id="cm-ruby" cx=".3" cy=".21" r=".82">
        <stop stop-color="#ffb372"/><stop offset=".23" stop-color="#ff4643"/>
        <stop offset=".61" stop-color="#d91932"/><stop offset=".87" stop-color="#870b2a"/>
        <stop offset="1" stop-color="#420d26"/>
      </radialGradient>
      <path id="cm-snow-arm" d="M0 0V-23 M-6 -16L0 -10L6 -16"/>
      <symbol viewBox="0 0 100 100" id="cm-charm0">
        <g transform="rotate(-12 50 50)" stroke-linejoin="round">
          <circle cx="50" cy="10" r="6" fill="none" stroke="url(#cm-gold)" stroke-width="3"/>
          <rect x="39" y="14" width="22" height="14" rx="3" fill="url(#cm-gold)" stroke="#ffeca3" stroke-width="1.4"/>
          <path d="M43 16v7m5-7v7m5-7v7m5-7v7" stroke="#9c451b" fill="none" stroke-width="2"/>
          <circle cx="50" cy="57" r="36" fill="url(#cm-ruby)" stroke="url(#cm-gold)" stroke-width="2.6"/>
          <path d="M18 59Q47 69 83 56L82 68Q54 81 20 68Z" fill="#ff7458" opacity=".2"/>
          <g transform="translate(50 57)" stroke="#ffeec0" fill="none" stroke-linecap="round" stroke-width="3.25">
            <use href="#cm-snow-arm"/><use href="#cm-snow-arm" transform="rotate(60)"/>
            <use href="#cm-snow-arm" transform="rotate(120)"/><use href="#cm-snow-arm" transform="rotate(180)"/>
            <use href="#cm-snow-arm" transform="rotate(240)"/><use href="#cm-snow-arm" transform="rotate(300)"/>
            <circle r="4.3" fill="#d82b32" stroke="#fff9d1" stroke-width="2"/>
          </g>
          <ellipse cx="34" cy="35" rx="10" ry="4.8" transform="rotate(-26 34 35)" fill="#fffcdf" opacity=".74"/>
          <path d="M76 67Q73 78 60 81" stroke="#ff866f" fill="none" stroke-width="2.4" stroke-linecap="round"/>
        </g>
      </symbol>
      <symbol viewBox="0 0 100 100" id="cm-charm1">
        <g stroke-linejoin="round" transform="rotate(6 50 50)">
          <path d="M50 6L63 35L94 39L71 61L76 91L50 76L23 91L29 60L6 38L37 35Z"
            stroke="url(#cm-gold)" stroke-width="5" fill="#efac31"/>
          <path d="M50 6L50 53L37 35Z M50 53L29 60L6 38Z M50 53L23 91L50 76Z M50 53L76 91L71 61Z M50 53L94 39L63 35Z" fill="#fff1a1"/>
          <path d="M50 53L94 39L71 61Z M50 53L50 76L76 91Z M50 53L23 91L29 60Z" fill="#e48520"/>
          <path d="M50 6L50 53L63 35Z M50 53L6 38L37 35Z" fill="#ffcf47"/>
          <path d="M50 22L54 47L74 46L56 54L62 71L50 60L38 71L44 54L25 46L46 47Z" fill="#fff6a7"/>
          <circle cx="50" cy="53" r="8" fill="url(#cm-ruby)" stroke="#fffad7" stroke-width="2.1"/>
        </g>
      </symbol>
      <symbol viewBox="0 0 100 100" id="cm-charm2">
        <g transform="rotate(30 50 50)" fill="none" stroke-linecap="round">
          <path d="M39 95V30A18 18 0 1 1 75 30V33" stroke="#a15c32" stroke-width="21"/>
          <path d="M39 95V30A18 18 0 1 1 75 30V33" stroke="url(#cm-cream)" stroke-width="18"/>
          <path d="M30 93L48 82V72L30 83Z M30 71L48 60V50L30 61Z M30 49L48 38V29L30 39Z M31 24L49 25L55 20L40 9Q34 13 31 24 M53 3L59 21L66 26L67 5Q61 2 53 3 M77 12L67 28L66 36L84 25Q83 17 77 12" fill="url(#cm-red)"/>
          <path d="M34 92V30A23 23 0 0 1 58 7" stroke="#fff" stroke-width="2.6" opacity=".66"/>
        </g>
        <g stroke-linejoin="round" stroke="url(#cm-gold)" stroke-width="1.6">
          <path d="M43 56Q24 61 17 45Q38 34 43 56 M43 56Q53 36 67 47Q60 63 43 56" fill="url(#cm-mint)"/>
          <circle cx="43" cy="55" r="6.4" fill="url(#cm-ruby)"/>
        </g>
      </symbol>
      <symbol viewBox="0 0 100 100" id="cm-charm3">
        <g fill="url(#cm-mint)" stroke="url(#cm-gold)" stroke-width="2.1" stroke-linejoin="round">
          <rect x="42" y="65" width="16" height="29" rx="2" fill="url(#cm-gold)"/>
          <path d="M50 29L90 80Q70 89 50 84Q30 89 10 80Z"/>
          <path d="M50 20L83 61Q70 69 50 65Q30 69 17 61Z"/>
          <path d="M50 9L75 42Q63 48 50 45Q37 48 25 42Z"/>
          <path d="M50 3L54 11L63 12L56 18L58 27L50 23L42 27L44 18L37 12L46 11Z" fill="#ffef8e" stroke-width="1.5"/>
          <path d="M34 45Q51 64 74 55M27 64Q45 82 76 71" fill="none" stroke="#ffe19a" stroke-width="1.9"/>
          <g stroke="#fff4bc" stroke-width="1.5" fill="url(#cm-ruby)">
            <circle cx="46" cy="37" r="4.1"/><circle cx="58" cy="56" r="4.8"/>
            <circle cx="33" cy="69" r="4.1"/><circle cx="66" cy="74" r="4"/>
          </g>
        </g>
      </symbol>
      <symbol viewBox="0 0 100 100" id="cm-charm4">
        <g transform="rotate(-7 50 50)" stroke-linejoin="round" stroke="url(#cm-gold)" stroke-width="2">
          <rect x="17" y="41" width="66" height="49" rx="4" fill="url(#cm-blue)"/>
          <path d="M42 41H59V90H42Z" fill="url(#cm-gold)"/>
          <path d="M18 50H82V60H18Z" fill="#172450" opacity=".45" stroke="none"/>
          <rect x="12" y="32" width="76" height="21" rx="4" fill="url(#cm-blue)"/>
          <path d="M41 32H60V53H41Z" fill="url(#cm-gold)"/>
          <path d="M50 31Q30 -8 20 19Q17 34 50 31Q69 -5 78 18Q84 34 50 31Z" fill="url(#cm-gold)" stroke="#fff2a7"/>
          <path d="M44 28Q21 10 27 23Q29 27 44 28M56 28Q76 9 72 23Q69 28 56 28" stroke="none" fill="#944114"/>
          <path d="M47 29L30 42L32 35L24 35L42 27M56 29L73 42L71 35L79 35L59 27" fill="#ffdb67"/>
          <circle cx="50" cy="28" r="9" fill="url(#cm-ruby)"/>
          <path d="M30 62L32 68L38 70L32 72L30 78L28 72L22 70L28 68ZM71 67L73 72L78 74L73 76L71 81L69 76L64 74L69 72Z" fill="#fff7dd" stroke="none"/>
        </g>
      </symbol>
    </defs>
  </svg>`;

  const point=i=>({row:Math.floor(i/4),col:i%4});
  const adjacent=(a,b)=>Math.abs(point(a).row-point(b).row)+Math.abs(a%4-b%4)===1;
  function findLine(board){
    const result=new Set();
    for(let i=0;i<16;i++){
      for(const step of [1,4]){
        if(step===1?i%4>1:i>7)continue;
        if(board[i]===board[i+step]&&board[i]===board[i+2*step]){
          result.add(i);result.add(i+step);result.add(i+2*step);
        }
      }
    }
    return Array.from(result);
  }
  const opening=[4,2,3,2, 1,4,1,3, 0,1,3,0, 2,0,0,4];
  function solutions(board){
    const options=[];
    for(let i=0;i<16;i++)for(const j of [i+1,i+4]){
      if(j>=16||!adjacent(i,j)||board[i]===board[j])continue;
      [board[i],board[j]]=[board[j],board[i]];
      if(findLine(board).length)options.push([i,j]);
      [board[i],board[j]]=[board[j],board[i]];
    }
    return options;
  }
  // A matched group clears in one move. Fall into empty slots from above,
  // then deal a board with no free triples and at least one legal next swap.
  function refill(board,cleared,turn){
    const fall=Array(16).fill(0),empty=[];
    for(let col=0;col<4;col++){
      let count=0;
      for(let i=12+col;i>=0;i-=4){
        if(cleared.includes(i))count++;
        else if(count){board[i+4*count]=board[i];fall[i+4*count]=count}
      }
      for(let r=0;r<count;r++){empty.push(r*4+col);fall[r*4+col]=count}
    }
    // Use the board as the seed so a replay takes the same route.
    let seed=board.reduce((n,b)=>((n*31+b)>>>0),turn);
    for(let attempt=0;attempt<40;attempt++){
      for(const i of empty){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        board[i]=Math.floor(5*seed/4294967296);
      }
      if(findLine(board).length)continue;
      const options=solutions(board);
      if(options.length)return {fall,pair:options[seed%options.length]};
    }
    // Gravity can make a triple in a lower row. If so redeal the whole
    // tray with a fresh palette, preserving lit lamps and score.
    opening.forEach((symbol,i)=>{board[i]=(symbol+turn)%5});
    return {fall:fall.fill(4),pair:[5,9]};
  }

  // Coordinates are relative to the ornament tray. Each burst has gold
  // tracer tails, colored embers and a few glints with longer lifetimes.
  function fireworks(canvas){
    const ctx=canvas.getContext('2d'),tau=2*Math.PI;
    const sparks=['#ff8c74','#ffdf72','#ff91bf','#77ffd4','#8fd6ff'];
    function burst(x,y,time,radius,color,count){
      if(time<0||time>=1)return;
      ctx.strokeStyle=color;
      ctx.globalAlpha=(1-time)**2*.65;
      ctx.beginPath();ctx.arc(x,y,radius*(1-(1-time)**3)*.87,0,tau);ctx.lineWidth=.007;ctx.stroke();
      for(let i=0;i<count;i++){
        const p=time*(1+(i%7)*.068);
        if(p>1)continue;
        const angle=i*2.4+x+y,reach=radius*(.7+.3*Math.cos(i)*Math.cos(i));
        const dx=reach*Math.cos(angle),dy=reach*Math.sin(angle);
        const head=1-(1-p)**2,tail=1-(1-Math.max(0,p-.17))**2;
        const u=x+dx*head,v=y+dy*head+reach*.32*p*p;
        ctx.globalAlpha=Math.min(1,1.4*(1-p));
        ctx.strokeStyle=i%3===1?'#ffd078':color;
        ctx.lineWidth=.002+(1-p)*.005;
        ctx.beginPath();ctx.moveTo(x+dx*tail,y+dy*tail+reach*.25*p*p);ctx.lineTo(u,v);ctx.stroke();
        const size=.006*(2-p)*(1+.5*Math.sin(i*4+16*p));
        ctx.fillStyle=i%3===0?'#fffedf':color;
        ctx.fillRect(u-size/2,v-size/2,size,size);
        if(i%4===0){
          ctx.fillRect(u-size*1.8,v-size*.16,size*3.6,size*.32);
          ctx.fillRect(u-size*.16,v-size*2.2,size*.32,size*4.4);
        }
      }
    }
    let last=-1;
    function draw(age,delays,board,final){
      if(age>=last&&age-last<1/40)return;
      last=age;
      const width=Math.round(Math.min(canvas.clientWidth*devicePixelRatio,1350));
      if(canvas.width!==width)canvas.width=canvas.height=width;
      const unit=width/2;
      ctx.setTransform(unit,0,0,unit,unit,unit);
      ctx.clearRect(-1,-1,2,2);
      ctx.globalCompositeOperation='lighter';
      delays.forEach((d,i)=>{
        if(d!==null)burst((i%4-1.5)*.226,(Math.floor(i/4)-1.5)*.226,
          (age-d)/.57,.177,sparks[board[i]],16);
      });
      if(final){
        for(const [x,y,t,r,c] of [[-.47,-.31,.63,.4,1],[.5,.18,.84,.41,3],
          [-.4,.36,1.07,.33,2],[.37,-.43,1.24,.32,0],[-.27,-.31,1.42,.31,4]]){
          burst(x,y,(age-t)/1.1,r,sparks[c],48);
        }
      }
    }
    return {draw,clear(){ctx.clearRect(-1,-1,2,2);last=-1}};
  }

  // Brass badge revealed when the final ornaments pop.
  const badge=`<svg class="cm-badge" viewBox="0 0 300 300" aria-hidden="true">
    <circle cx="150" cy="150" r="137" fill="#072c36" stroke="url(#cm-gold)" stroke-width="8"/>
    <circle cx="150" cy="150" r="127" fill="none" stroke="#ffdc8c" stroke-width="3" stroke-dasharray="2 9.08"/>
    <circle cx="150" cy="150" r="120" fill="#063b42" stroke="#ffe295" stroke-width="3"/>
    <use href="#cm-charm1" x="106" y="38" width="88" height="88" transform="rotate(-6 150 82)"/>
    <use href="#cm-charm1" x="58" y="75" width="51" height="51" transform="rotate(-22 84 100)"/>
    <use href="#cm-charm1" x="191" y="75" width="51" height="51" transform="rotate(10 216 100)"/>
    <path d="M73 136H227L251 159 227 182H73L49 159Z" fill="#052933" stroke="url(#cm-gold)" stroke-width="3"/>
    <text x="150" y="168" fill="#fff2c7" font-family="Cinzel,serif" font-size="26" text-anchor="middle">Line clear</text>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M126 213 144 230 176 198" stroke="#91ffd2" stroke-width="10"/>
      <path d="M88 212H111M98 222H114M189 212H212M186 222H202" stroke="#f8c87b" stroke-width="4"/>
    </g>
  </svg>`;
  window.createCardMatch=function(host,sound,finish,watching=()=>false){
    const board=opening.slice();
    let suggested=[5,9];
    const root=document.createElement('section');
    root.className='cm-signal';
    root.setAttribute('aria-label','Train signal puzzle');
    root.innerHTML=art+`
      <div class="cm-console">
        <div class="cm-heading">
          <div class="cm-kicker">
            <div class="cm-lamps" aria-hidden="true">
              <span class="cm-lens"></span><span class="cm-lens"></span><span class="cm-lens"></span>
            </div>
            <span class="cm-light"></span>
          </div>
          <h2>Relight the signal</h2>
          <p>Line up three alike to light each lamp.</p>
        </div>
        <div class="cm-tray">
          <i></i><i></i><i></i><i></i>
          <div class="cm-grid" role="group" aria-label="Four rows of ornaments"></div>
          ${badge}
          <canvas class="cm-sparks" aria-hidden="true"></canvas>
        </div>
        <div class="cm-feedback"><div role="status" aria-live="polite"></div></div>
      </div>`;
    const grid=root.querySelector('.cm-grid');
    const note=root.querySelector('[role=status]');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const touch=matchMedia('(pointer:coarse)').matches;
    const cells=board.map((item,i)=>{
      const button=document.createElement('button'),{row,col}=point(i);
      button.dataset.row=row;button.dataset.col=col;
      button.type='button';button.tabIndex=i===5?0:-1;
      button.innerHTML='<svg viewBox="0 0 100 100" aria-hidden="true"><use href="#cm-charm'+item+'"/></svg>';
      grid.appendChild(button);
      return button;
    });
    const arrow=document.createElement('div');
    arrow.className='cm-arrow';
    arrow.innerHTML='<svg viewBox="0 0 24 32" aria-hidden="true"><path d="M5 11 12 4 19 11M12 5V27M5 21 12 28 19 21" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.7"/></svg>';
    grid.appendChild(arrow);
    host.appendChild(root);
    const lamps=root.querySelectorAll('.cm-lens'),counter=root.querySelector('.cm-light');
    const seal=root.querySelector('.cm-badge'),fx=reduced?null:fireworks(root.querySelector('.cm-sparks'));
    const icons=cells.map(c=>c.querySelector('svg'));
    let elapsed=0,solvedAt=null,assisted=false,done=false,disposed=false;
    let selected=-1,cursor=5,drag=null,moves=0,matched=[],matches=0,misses=0;
    let auto=watching(),crew=false,idle=0,anim=null;
    const blocked=()=>disposed||done||!!document.querySelector('dialog[open]');
    const playing=()=>!anim&&!crew&&!watching()&&!blocked();
    const hint=()=>!anim&&(auto||crew?idle>.68:idle>=(misses>=2?.4:matches?2.8:4));
    function message(){
      if(solvedAt!==null)return 'The line is clear. Next stop, the lake!';
      if(anim)return anim.reject?'Try three in a row or column.':matches===1?'One lit! Two more to go.':'Just one lamp left!';
      if(auto||crew)return 'The crew is lighting the signal.';
      if(hint())return 'Swap the two glowing pieces.';
      if(selected>=0)return 'Choose a piece right beside it.';
      if(document.documentElement.classList.contains('xbox'))return 'D-pad to move  ·  A to swap neighbors';
      return touch?'Drag or tap two neighbors.':'Swap neighbors with arrows and Space, or drag.';
    }
    function paint(){
      counter.textContent=matches+' of 3 lit';
      lamps.forEach((lamp,i)=>lamp.classList.toggle('cm-lit',i<matches));
      for(const [i,cell] of cells.entries()){
        const {row,col}=point(i);
        cell.querySelector('use').setAttribute('href','#cm-charm'+board[i]);
        cell.setAttribute('aria-label',pieces[board[i]]+', row '+(row+1)+', column '+(col+1));
        cell.classList.toggle('cm-pick',i===selected);
        cell.classList.toggle('cm-win',matched.includes(i));
        cell.classList.toggle('cm-suggest',suggested.includes(i));
        cell.setAttribute('aria-pressed',String(i===selected));
      }
      const [a,b]=suggested.map(point);
      arrow.style.left=50+(a.col+b.col-3)*12.66+'%';
      arrow.style.top=50+(a.row+b.row-3)*12.66+'%';
      arrow.classList.toggle('cm-side',a.row===b.row);
      tell();
    }
    function tell(){
      const text=message();
      if(note.textContent!==text)note.textContent=text;
      root.classList.toggle('cm-hint',hint());
    }
    function moveTo(i,focus=false){
      cells[cursor].tabIndex=-1;cursor=i;cells[cursor].tabIndex=0;
      if(focus)cells[i].focus({preventScroll:true});
    }
    function resetDrag(){
      if(!drag)return;
      const {id,i}=drag;
      drag=null;
      if(cells[i].hasPointerCapture(id))cells[i].releasePointerCapture(id);
      cells[i].classList.remove('cm-drag');
      cells[i].querySelector('svg').style.removeProperty('transform');
    }
    function swap(a,b,help=false,dragged=false){
      resetDrag();
      selected=-1;
      idle=0;
      if(!help)moves++;
      [board[a],board[b]]=[board[b],board[a]];
      matched=findLine(board);
      const reject=!matched.length;
      if(reject){
        [board[a],board[b]]=[board[b],board[a]];
        misses++;
        sound('click');
      }else{
        assisted ||= help;
        matches++;
        if(matches===3){
          solvedAt=elapsed;
          root.classList.add('cm-clear');
          root.querySelector('h2').textContent='All aboard!';
          root.querySelector('.cm-heading p').textContent=assisted?'All three lamps are green!':'You lit all three lamps!';
        }
      }
      // The winning ripple radiates from the matching line, regardless
      // of where the player made it. Each cell bursts in its own color.
      const delays=board.map((_,i)=>{
        if(matched.includes(i))return .215;
        if(matches!==3)return null;
        const distance=Math.min(...matched.map(j=>Math.hypot(i%4-j%4,(i>>2)-(j>>2))));
        return .285+.132*distance;
      });
      anim={a,b,age:0,reject,dragged,delays,original:board.slice(),fall:null};
      paint();
      animate(0);
    }
    const unit=n=>Math.min(1,Math.max(0,n));
    function animate(dt){
      const {a,b,reject,dragged,delays,original}=anim;
      const age=anim.age+=dt,final=matches===3;
      const slide=reject?.34:.2;
      if(!reduced&&anim.age-dt<=slide){
        // Rejected swaps spring back. A dragged piece is already over
        // its destination when released. Positions follow the game clock.
        const u=unit(age/slide);
        for(const i of [a,b]){
          const offset=dragged&&i===(reject?a:b)?(reject?1-u:0):reject?Math.sin(Math.PI*u):1-u;
          const travel=(i===a?1:-1)*offset*120.98;
          icons[i].style.transform=u===1?'':'translate('+travel*(b%4-a%4)+'%,'+travel*((b>>2)-(a>>2))+'%)';
        }
      }
      if(reject){if(age>=slide)anim=null;return}
      if(age>=.2&&!anim.rang){
        anim.rang=true;
        sound(['chime','gold','finish'][matches-1]);
      }
      if(fx&&age>=.2)fx.draw(age,delays,original,final);
      if(final||!anim.fall){
        delays.forEach((d,i)=>{
          if(d===null||age<d)return;
          const p=unit((age-d)/.22);
          if(!reduced)icons[i].style.transform='scale('+(1+.35*Math.sin(p*Math.PI)-p*p)+') rotate('+22*p+'deg)';
          icons[i].style.opacity=reduced?(p===1?'0':'1'):1-p*p;
        });
      }
      if(final){
        // Hold on the brass signal badge before the lake transition.
        if(age>.76){
          const u=unit((age-.76)/.4);
          seal.style.opacity=reduced?1:unit(u*2);
          grid.style.opacity=reduced?0:1-u;
          if(!reduced)seal.style.transform='scale('+(1-(1-u)**3+.125*Math.sin(Math.PI*u))+')';
        }
        if(age>=2.62){done=true;finish()}
        return;
      }
      if(age<.46)return;
      if(!anim.fall){
        const next=refill(board,matched,matches);
        anim.fall=next.fall;
        suggested=next.pair;
        for(const i of matched){icons[i].style.transform='';icons[i].style.opacity=''}
        matched=[];paint();
      }
      if(!reduced)anim.fall.forEach((count,i)=>{
        if(!count)return;
        const u=unit((age-.46-(i%4)*.03)/.38);
        const drop=u<.8?count*(1-(u/.8)**2):.074*Math.sin((u-.8)*Math.PI*5);
        icons[i].style.transform=u===1?'':'translateY('+(-120.98*drop)+'%)';
      });
      if(age>=.94){
        fx?.clear();anim=null;
      }
    }
    function select(i){
      if(!playing())return;
      moveTo(i);
      if(selected>=0&&adjacent(selected,i)){swap(selected,i);return}
      selected=i===selected?-1:i;
      paint();sound('click');
    }
    function key(event){
      if(blocked()||event.ctrlKey||event.altKey||event.metaKey)return;
      const code=event.code||event.key;
      const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4}[code];
      if(!d&&code!=='Enter'&&code!=='Space'&&code!==' ')return;
      if(['Space','Enter',' '].includes(code)&&event.target.closest?.('button')&&!root.contains(event.target))return;
      event.preventDefault();event.stopImmediatePropagation();
      if(event.type==='keyup'||!playing())return;
      press(code,event.repeat);
    }
    function press(code,repeat=false){
      if(!playing())return;
      const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4}[code];
      if(d){
        const next=cursor+d;
        if(next>=0&&next<16&&adjacent(cursor,next))moveTo(next,true);
        else moveTo(cursor,true);
      }else if(!repeat){
        moveTo(cursor,true);select(cursor);
      }
    }
    window.addEventListener('keydown',key,true);
    window.addEventListener('keyup',key,true);
    cells.forEach((cell,i)=>{
      cell.addEventListener('focus',()=>moveTo(i));
      cell.addEventListener('click',e=>{
        e.preventDefault();e.stopPropagation();
        if(!e.detail)select(i); // Assistive technology or scripted activation.
      });
      cell.addEventListener('pointerdown',e=>{
        e.stopPropagation();
        if(!playing()||drag||e.button!==0)return;
        e.preventDefault();
        cell.setPointerCapture(e.pointerId);
        drag={i,id:e.pointerId,x:e.clientX,y:e.clientY,size:cell.offsetWidth};
        cell.classList.add('cm-drag');
      });
      cell.addEventListener('pointermove',e=>{
        if(drag?.id!==e.pointerId||drag.i!==i)return;
        e.stopPropagation();
        const x=e.clientX-drag.x,y=e.clientY-drag.y;
        const limit=n=>Math.max(-drag.size,Math.min(drag.size,n));
        cell.querySelector('svg').style.transform='translate('+limit(x)+'px,'+limit(y)+'px)';
      });
      cell.addEventListener('pointerup',e=>{
        if(drag?.id!==e.pointerId||drag.i!==i)return;
        e.stopPropagation();
        const x=e.clientX-drag.x,y=e.clientY-drag.y,size=drag.size;
        resetDrag();
        if(!playing())return;
        if(Math.max(Math.abs(x),Math.abs(y))<size*.28){select(i);return}
        const to=i+(Math.abs(x)>Math.abs(y)?Math.sign(x):4*Math.sign(y));
        if(to>=0&&to<16&&adjacent(i,to)){moveTo(to);swap(i,to,false,true)}
      });
      const cancel=e=>{if(drag?.id===e.pointerId)resetDrag()};
      cell.addEventListener('pointercancel',cancel);
      cell.addEventListener('lostpointercapture',cancel);
    });
    paint();
    function update(dt){
      if(blocked()){resetDrag();return}
      elapsed+=dt;
      if(auto!==watching()){
        resetDrag();auto=watching();selected=-1;idle=0;crew=false;
        paint();
      }
      if(anim)animate(dt);
      else if(!drag){
        idle+=dt;
        if(auto||crew){
          const delay=crew?1.06:matches?2:2.45;
          if(idle>=delay)swap(...suggested,true);
          else if(idle>=delay-.48&&selected<0){selected=suggested[0];paint()}
        }
      }
      tell();
    }
    function help(){
      if(blocked()||solvedAt!==null)return;
      resetDrag();selected=-1;idle=0;crew=true;paint();
    }
    function dispose(){
      disposed=true;resetDrag();
      window.removeEventListener('keydown',key,true);
      window.removeEventListener('keyup',key,true);
      root.remove();
    }
    function state(){
      return {
        stage:done?'finished':solvedAt!==null?'solved':anim?'refilling':'playing',
        solved:solvedAt!==null,assisted,helping:crew,elapsed,moves,matches,misses,busy:!!anim&&!done,hinted:hint(),message:message(),
        selected:selected<0?null:point(selected),cursor:point(cursor),
        suggested:suggested.map(point),matched:matched.map(point),
        cells:Array.from({length:4},(_,i)=>board.slice(i*4,i*4+4).map(k=>pieces[k]))
      };
    }
    return {update,dispose,state,help,press,clear(){if(playing()){selected=-1;paint()}}};
  };
})();
