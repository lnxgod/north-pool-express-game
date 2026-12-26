// Browser Gamepad API, standard layout. Poll even when the simulation is paused.
// Keep controller holds separate from keyboard state and route presses only once.
window.createXboxController=function(config){
  'use strict';
  const {pad,context,pause,back,help,action,interact,finishPour,unlock}=config;
  const $=id=>document.getElementById(id);
  const directions=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
  const badge=$('padBadge'),root=document.documentElement;
  const held=pad.buttons;
  let port=null,active=false,previous=0,waiting=false,lastDirection=-1,repeat=0;
  let lastMode='',lastCard=null,focused=null,globe=new Set(),aMode='';
  let suspended=false,detached=false;
  const seen=new Map();
  function focus(b){
    focused?.classList.remove('pad-focus');
    focused=b;
    if(!b)return;
    b.classList.add('pad-focus');
    b.focus({preventScroll:true});
    if(b.closest('dialog,.winterFinale'))b.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function setActive(v){
    if(v===active)return;
    active=v;root.classList.toggle('xbox',v);
    if(!v){focus(null);restore()}
  }
  function clear(){
    held.clear();pad.sticks=null;
    for(const key of globe)lastCard?.keyUp(key);
    globe.clear();aMode='';lastDirection=-1;repeat=0;
  }
  function detach(){
    const playing=active;
    clear();port=null;previous=0;waiting=true;setActive(false);badge.hidden=true;
    if(playing)detached=true;
  }
  function suspend(){
    suspended=true;waiting=true;clear();
  }
  window.addEventListener('blur',suspend);
  window.addEventListener('focus',()=>{suspended=false});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();else suspended=false});
  window.addEventListener('gamepaddisconnected',e=>{if(e.gamepad.index===port)detach()});
  for(const event of ['keydown','pointerdown'])window.addEventListener(event,()=>setActive(false),true);
  function stick(g,index){
    const x=g.axes[index]||0,y=g.axes[index+1]||0,len=Math.hypot(x,y);
    const gain=len>.2?(Math.min(len,1)-.2)/(.8*len):0;
    return [x*gain,y*gain];
  }
  function buttons(g){
    let mask=0;
    for(let i=0;i<16;i++){
      const v=g.buttons[i];
      if(v&&(v.pressed||v.value>((i===6||i===7) ? .18 : .55)))mask|=1<<i;
    }
    return mask;
  }
  const visible=b=>b&&!b.disabled&&b.getClientRects().length>0;
  function menuItems(selector){
    return [...document.querySelectorAll(selector)].filter(visible);
  }
  // Select an actual visible button in the requested direction. Works across
  // different chapter-grid widths, hidden buttons and the scrolling pause menu.
  function navigate(items,dir,confirm,defaultButton=items[0]){
    if(!items.length)return;
    let current=items.includes(document.activeElement)?document.activeElement:defaultButton;
    if(dir>=0){
      const rect=current.getBoundingClientRect();
      const vertical=dir<2,sign=dir%2?1:-1;
      let best=Infinity,target=null;
      for(const b of items){
        if(b===current)continue;
        const r=b.getBoundingClientRect();
        const dx=r.left-rect.left+(r.width-rect.width)/2,dy=r.top-rect.top+(r.height-rect.height)/2;
        const ahead=sign*(vertical?dy:dx),cross=Math.abs(vertical?dx:dy);
        if(ahead<4||cross>ahead*2.6)continue;
        const aligned=vertical?r.left<rect.right&&r.right>rect.left:r.top<rect.bottom&&r.bottom>rect.top;
        const distance=ahead+cross*1.65+(aligned?0:10000);
        if(distance<best){best=distance;target=b}
      }
      if(!target&&!vertical){
        const i=items.indexOf(current);target=items[(i+sign+items.length)%items.length];
      }
      current=target||current;
    }
    if(focused!==current||document.activeElement!==current)focus(current);
    if(confirm)current.click();
  }
  // A presses the same buttons as a tap. Navigation stays discrete unless
  // the player holds RT to walk freely.
  let benchMode='',returned=false;
  function workshop(area,card,move,hit,down){
    const hud=document.querySelector('.toy-hunt');
    if(!hud||area==='finished')return;
    const get=sel=>hud.querySelector(sel);
    const choose=el=>{if(el!==focused)focus(el)};
    if(area!==benchMode){
      returned=benchMode==='trim';benchMode=area;choose(null);
    }
    const a=hit(0),b=hit(1),X=hit(2),Y=hit(3),lb=hit(4),rb=hit(5);
    const left=move===2,right=move===3,up=move===0,downward=move===1;
    if(area!=='search'||!down(7)){pad.sticks.x=0;pad.sticks.y=0}
    if(area==='search'){
      const middle=()=>get('.th-tag.highlight:not([hidden])');
      if(Y||lb||rb){
        card.key(Y?'KeyH':lb?'ArrowLeft':'ArrowRight');choose(null);return;
      }
      const onPlan=focused?.closest('.th-plans'),onStation=focused?.closest('.th-tray');
      if(b||down(7)||pad.sticks.rx||pad.sticks.ry)choose(middle());
      else if(up||downward){
        if(up&&!onStation)choose(onPlan?focused:get('.th-plans [aria-pressed=true]'));
        else if(downward&&!onPlan)choose(onStation?focused:get('.th-tray').children[Number(middle()?.dataset.slot)||0]);
        else choose(middle());
      }else if(left||right){
        if(onPlan||onStation)navigate([...(onPlan||onStation).children],move,false,focused);
        else {card.key(directions[move]);choose(null)}
      }else if(!onPlan&&!onStation)choose(middle());
      if(a){
        if(focused?.closest('.th-plans,.th-tray'))focused.click();
        else card.key('Space');
        choose(null);
      }
      return;
    }
    if(area==='preview'){
      if(b){card.key('Backspace');return}
      if(X){card.key('KeyC');return}
      const flight=get('.th-flight'),inFlight=focused?.parentNode===flight;
      if(up)choose(inFlight?focused:flight.querySelector('[aria-pressed=true]'));
      else if(downward&&inFlight)choose(get('.th-custom'));
      else if(!visible(focused)){
        const start=get(returned?'.th-confirm':'.th-custom');
        if(!visible(start))return;
        choose(start);
      }
      if(left||right)navigate([...focused.parentNode.children].filter(visible),move,false,focused);
      if(a&&visible(focused))focused.click();
      return;
    }
    if(area!=='trim')return;
    const paint=()=>get('[data-paint] button:nth-child(2)');
    if(b){card.key('Backspace');return}
    if(X&&!get('.ts-add').disabled){card.key('KeyC');choose(paint());return}
    if(Y)card.key('KeyL');
    if(rb)card.key('KeyG');
    if(lb)card.key('Delete');
    if(hit(6))card.key('BracketLeft');if(hit(7))card.key('BracketRight');
    if(!visible(focused))choose(visible(get('.ts-add'))?get('.ts-add'):paint());
    if(move>=0){
      const controls=menuItems('.ts-top button,.ts-options button:nth-child(2),.ts-foot button');
      // Respect the positions of controls on rotated phones as well as TVs.
      const rows=[];
      for(const item of controls){
        const r=item.getBoundingClientRect(),center=r.y+r.height/2;
        let row=rows.find(entry=>Math.abs(entry.y-center)<12);
        if(!row){row={y:center,items:[]};rows.push(row)}
        row.items.push(item);
      }
      rows.sort((a,b)=>a.y-b.y);
      const row=rows.findIndex(r=>r.items.includes(focused));
      if(row>=0){
        if(left||right){
          const items=rows[row].items,index=items.indexOf(focused);
          choose(items[(index+(left?-1:1)+items.length)%items.length]);
        }else{
          const next=rows[row+(up?-1:1)]?.items;
          if(next){
            const mid=el=>{const r=el.getBoundingClientRect();return r.x+r.width/2};
            const x=mid(focused);
            choose(next.reduce((p,q)=>Math.abs(mid(p)-x)<Math.abs(mid(q)-x)?p:q));
          }
        }
      }
    }
    if(a&&visible(focused)){
      const target=focused;
      target.click();
      if(target.closest('.ts-top')||(!visible(target)&&!target.matches('.ts-done')))choose(paint());
    }
  }
  function poll(dt){
    const c=context(),{s,transition,modal,card,walk,ride}=c;
    if(detached&&!transition){
      detached=false;
      if(!modal&&!$('story').hidden&&s.phase!=='thanks'&&!card?.watching())pause();
    }
    let devices;
    try{devices=navigator.getGamepads?.()}catch{devices=null}
    const supported=g=>g&&g.connected!==false&&g.mapping==='standard'&&g.buttons?.length>=16&&g.axes?.length>=2;
    let g=devices?.[port];
    if(port!=null&&!supported(g)){detach();if(!transition&&detached){detached=false;if(!modal&&!$('story').hidden&&s.phase!=='thanks'&&!card?.watching())pause()}return}
    if(!g&&devices){
      for(const candidate of devices)if(supported(candidate)){g=candidate;if(buttons(candidate))break}
      if(g){port=g.index;badge.hidden=false}
    }
    if(!g||suspended||document.hidden)return;
    const [x,y]=stick(g,0),[rx,ry]=stick(g,2);
    const mask=buttons(g),pressed=mask&~previous;
    previous=mask;
    if(waiting){
      if(!mask&&Math.hypot(x,y)<.2&&Math.hypot(rx,ry)<.2)waiting=false;
      return;
    }
    if(pressed||Math.hypot(x,y)>.09||Math.hypot(rx,ry)>.09){setActive(true);unlock()}
    const down=i=>!!(mask&1<<i),hit=i=>!!(pressed&1<<i);
    const a=hit(0),b=hit(1),X=hit(2),Y=hit(3),lb=hit(4),rb=hit(5);
    const {phase,id}=s;
    const area=card?.inputMode()||'';
    const mode=modal||id+'/'+phase+'/'+area;
    if(mode!==lastMode){
      clear();focus(null);lastMode=mode;
    }
    lastCard=card;
    held.clear();pad.sticks=null;
    if(transition){
      if(transition.rolling){if(down(7))held.add('KeyW');if(down(6))held.add('KeyS')}
      return;
    }
    if(!active&&!mask)return;
    if(hit(9)||hit(8)){
      clear();
      if(modal)back();
      else if(hit(8))help();
      else if(!$('story').hidden)pause();
      else if(id==='title')help();
      return;
    }
    if(a)aMode=mode;
    const use=down(0)&&aMode===mode;
    const hold=(key,value)=>{if(value)held.add(key)};
    const axes=Math.max(Math.abs(x),Math.abs(y))>.53?(Math.abs(x)>Math.abs(y)?x<0?2:3:y<0?0:1):-1;
    let d=[12,13,14,15].findIndex(i=>down(i));
    if(d===-1&&area!=='aisle'&&phase!=='thanks'&&!(area==='search'&&down(7)))d=axes;
    let move=-1;
    if(d!==lastDirection){move=d;lastDirection=d;repeat=.42}
    else if(d!==-1&&(repeat-=dt)<=0){move=d;repeat=.155}
    const arrow=directions[move];
    const direct=()=>{directions.forEach((code,i)=>hold(code,down(i+12)))};
    if(modal){
      if(b){back();return}
      if(modal==='controller'){
        if(a)back();
        else $('overlay').scrollTop+=(down(13)?1:down(12)?-1:y)*dt*640;
        return;
      }
      const options=menuItems('#panel button,#panel summary');
      navigate(options,move,a);
      return;
    }
    if(id==='title'){
      navigate(menuItems('#brand button'),move,a,$('openCard'));return;
    }
    if(id==='end'){
      navigate(menuItems('#ending button'),move,a,$('return'));return;
    }
    if(['victory','failed'].includes(phase)){
      navigate(menuItems('#results button'),move,a,$('onward'));return;
    }
    if(card?.watching()&&phase!=='thanks'){
      if(a)card.mode(false);
      return;
    }
    if(area==='trial'){navigate(menuItems('#trial button'),move,a);return}
    if(card&&phase==='thanks'){
      if(b){card.action();return}
      const items=menuItems('#cardExtra .finalActions button,#cardExtra .castList summary');
      if(move>=0||items.includes(focused))navigate(items,move,a);
      else if(X)$('creditDetails')?.click();
      const keys=new Set();
      if(use&&!items.includes(focused)||down(7))keys.add('Space');
      if(x<-.35)keys.add('ArrowLeft');if(x>.35)keys.add('ArrowRight');if(down(6))keys.add('ArrowDown');
      for(const k of globe)if(!keys.has(k))card.keyUp(k);
      for(const k of keys)if(!globe.has(k))card.key(k);
      globe=keys;
      const page=document.querySelector('#cardExtra .pages');
      if(page&&ry)page.scrollTop+=ry*dt*540;
      return;
    }
    pad.sticks={x,y,rx,ry};
    if(card){
      if(Y&&visible($('crewAssist'))){$('crewAssist').click();return}
      if(phase==='workshop'){
        workshop(area,card,move,hit,down);return;
      }
      if(phase==='cocoa'){
        if(X)card.key('KeyX');
        else if(area==='aisle'){direct();if(a)card.key('Space')}
        else if(b)card.leaveGuest();
        else {if(arrow)card.key(arrow);if(a)card.action()}
        return;
      }
      if(phase==='ornaments'){if(arrow)card.key(arrow);if(a)card.key('Space');if(b)card.clearPick();return}
      if(phase==='line'||phase==='lake'){
        hold('KeyW',down(7)||down(12));hold('KeyS',down(6)||down(13));
        if(Y)card.key('KeyC');
        if(a)card.key('Space');
        if(phase==='lake')direct();
        else if(lb||rb||hit(14)||hit(15))card.key(lb||hit(14)?'ArrowLeft':'ArrowRight');
        return;
      }
      if(phase==='home'){hold('Space',use||down(7));if(X)card.key('Enter');return}
      if(phase==='flight'){direct();return}
      if(phase==='pour'||phase==='bell'||phase==='punch'){hold('Space',use);direct()}
      if(a)card.action();
      return;
    }
    if(phase==='explore'){
      if(visible($('guestDialogue'))){
        pad.sticks=null;
        if(b||X)walk.key('KeyT');
        else navigate(menuItems('#guestDialogue button'),move,a);
        return;
      }
      if(!$('rotors').hidden&&$('rotors').childElementCount){
        if(arrow)walk.key(arrow);if(a)walk.key('Space');
        return;
      }
      direct();hold('ShiftLeft',down(10)||down(7));
      if(!$('throttle').hidden){
        hold('Space',use||down(7));hold('ArrowDown',down(6));return;
      }
      if(X)walk.key?.('KeyT');
      if(Y)walk.faceStar();
      if(a)interact();
      return;
    }
    if(phase==='ready'){
      if(a||hit(7))action();
      return;
    }
    if(phase==='steer'){
      direct();
      if(!s.day&&(id==='line'||id==='ice')){
        hold('KeyW',down(7));hold('KeyS',down(6));
        if(Y)ride.toggleView();
        if(id==='line'){
          if($('game').classList.contains('servicing'))hold('Space',use);
          else{
            if(a)pad.whistle=true;
            hold('KeyE',down(4));hold('KeyB',down(5));
          }
        }
      }else{
        hold('Space',down(7)||use);
        hold(id==='flight'?'ShiftLeft':'KeyS',down(6));
      }
      return;
    }
    if(phase==='build'){
      hold('ArrowDown',down(6)||down(13));
      navigate(menuItems('#parts button'),move,a);return;
    }
    if(['pour','ring','ringHome','punch'].includes(phase)){
      hold('Space',use);direct();
      if(phase==='pour'&&s.active&&!down(0)&&aMode===mode){finishPour();aMode=''}
    }
    if(a)action();
  }

  // Paint alternate text only while the controller is in use. The keyboard
  // and touch prompts are restored as soon as either device is used.
  function restore(){
    for(const [el,data] of seen)if(el.textContent===data.label)el.textContent=data.original;
    seen.clear();
  }
  function label(el,str){
    if(!el||!str)return;
    if(el.textContent===str)return;
    const old=seen.get(el);
    const original=old&&el.textContent===old.label?old.original:el.textContent;
    seen.set(el,{original,label:str});el.textContent=str;
  }
  function paint(){
    if(!active)return;
    const {s,card,modal}=context();
    if(modal)return;
    const {id,phase}=s;
    for(const [node] of seen)if(!node.isConnected)seen.delete(node);
    const hint=$('hint'),area=card?.inputMode();
    const guide=(txt)=>label(hint,txt);
    const kbd=(sel,str)=>label(document.querySelector(sel+' kbd'),str);
    if(id==='title'||id==='end')return;
    if(area==='trial'){
      kbd('#trialGo','A');
      const tips={
        line:'Toss with LB on the left or RB on the right when the sign turns green. Use RT and LT to hold 86–94 km/h.',
        lake:'Steer into green with the left stick. Use RT and LT for speed. Hold RT when the ice breaks behind you.',
        flight:'Use the left stick to steer, climb and dive. Release a little early to coast into the ring.'
      };
      label(document.querySelector('#trial p:last-of-type'),tips[phase]);return;
    }
    if(phase==='thanks'){
      const note=document.querySelector('.globeNote');
      if(note)label(note,'Hold RT to '+(note.textContent.includes('fly')?'fly':'race')+'  ·  Left stick spins');
      return;
    }
    if(card?.watching())return;
    if(phase==='workshop'){
      const msg=area==='search'?'D-pad or stick to choose  ·  A Select  ·  RT + stick to walk':
        area==='preview'?'D-pad or stick to choose  ·  A Select  ·  B Change parts':'';
      label(document.querySelector('.th-help'),msg);return;
    }
    if(phase==='cocoa'){
      if(area==='aisle')guide('Left stick walk  ·  Right stick look  ·  A Talk');
      else if(!hint.textContent.includes('clues'))guide('D-pad Choose   ·   A Select   ·   B Explore');
      return;
    }
    if(phase==='line'||phase==='lake'||phase==='steer'){
      kbd('#powerRail','RT');kbd('#stopRail','LT');kbd('#findFriend','A');
      kbd('#whistleKey','A');kbd('#sandKey','LB');kbd('#valveKey','RB');
      kbd('#fixLeft','←');kbd('#fixRight','→');
    }
    if(phase==='line'){
      const toss=$('tossGift');
      if(toss&&!toss.hidden){
        const side=toss.classList.contains('left')?'LB':'RB';
        label($('tossLabel'),side+'  ·  '+(toss.disabled?'Get ready':'Toss gift'));
        guide(toss.disabled?'Wait for green, then press '+side:'Press '+side+' to toss the gift');
      }else if(hint.textContent.includes('Climbing'))guide('Climbing! Tap RT for steam');
      else if(hint.textContent.includes('Descending'))guide('Descending! Tap LT to brake');
      else if(!/Signal|Easing/.test(hint.textContent))guide('RT Steam  ·  LT Brake  ·  A Whistle  ·  Y View');
    }else if(phase==='lake'){
      if(hint.textContent.includes('outrun'))guide('Hold RT to outrun the crack!');
      else if(hint.textContent.startsWith('Get ready to hold'))guide('Get ready to hold RT!');
      else if(/Steer into green|Drag toward/.test(hint.textContent))guide('Left stick to steer into green');
    }else if(phase==='flight')guide('Left stick to climb, dive and steer');
    else if(phase==='home')guide($('action').hidden?'Hold A to play  ·  Release to coast':'Hold A to play  ·  X for report');
    else if(phase==='explore'){
      const tip=$('walktip');
      if(!$('rotors').hidden&&$('rotors').childElementCount)label(tip,'D-pad Choose contact  ·  A Rotate');
      else if(!$('throttle').hidden)label(tip,'Hold RT to drive  ·  Release to coast  ·  LT Brake');
      else if(visible($('greetGuest')))label(tip,'X Talk to passenger  ·  A Interact');
      else if(/WASD|Drag|interact|Press E|press E|E to|W to walk|left stick/i.test(tip.textContent))
        label(tip,'Left stick walk  ·  Right stick look  ·  A Interact  ·  Y Track');
      kbd('#greetGuest','X');
    }else if(phase==='ready'){
      guide(id==='line'||id==='ice'&&!s.day?'A Start  ·  RT Steam  ·  LT Brake  ·  Y Camera':'A Start  ·  Left stick steer  ·  RT Boost  ·  LT Brake');
    }else if(phase==='build'&&/Choose the part/.test(hint.textContent))guide('D-pad to choose  ·  LT to steady  ·  A to fit on green');
    else if(phase==='punch'&&s.count<3)guide(($('game').classList.contains('aligned')?'Press A now!':'Press A on green')+'   ·   '+s.count+' / 3');
    else if(phase==='pour'&&/Space|Hold the cup/.test(hint.textContent))guide('Hold A to pour. Release just before gold.');
    else if(['ring','ringHome','bell'].includes(phase)&&/Space|swing sideways/i.test(hint.textContent))guide('Hold A, then let go to ring the bell');
    else if(phase==='steer'){
      const str=hint.textContent.replace(/Space to boost/,'RT to boost').replace(/Press H/,'Press A').replace(/Hold E/,'Hold LB').replace(/\bB to seal/,'RB to seal').replace('E for sand','LB for sand').replace(/\bW\b/g,'RT').replace(/\bS\b/g,'LT');
      guide(str);
    }
  }
  return {poll,paint,state:()=>({connected:port!=null,active})};
};

window.xboxGuide=function(){
  const rows=[
    ['Menus','D-pad or left stick moves. A selects. B goes back. Menu pauses. View opens this guide.'],
    ['Walking','Left stick moves, right stick looks. A interacts, X talks, Y tracks a bonus. Press the left stick to run.'],
    ['Cocoa & puzzles','A talks in the cocoa car. X goes to the pour. Hold A to pour or ring the bell. D-pad and A solve puzzles. Y calls the crew when offered.'],
    ['Locomotive','RT steam · LT brake · A whistle · Y camera. Steer with the left stick. LB and RB deliver gifts on the left and right.'],
    ['Full journey','LB sands the rails. Release RT and hold RB to seal a leak. Left stick adjusts repairs.'],
    ['Toy shop','Move with the D-pad or left stick. A selects a plan, fits a part or opens Paint & cars. Hold RT to walk. Right stick looks around.'],
    ['Paint & cars','Move to a button and press A. Select paint, type, lights or logo and press A to cycle. B returns to your train. Choose Wrap my toy when ready.'],
    ['Flight & ice','Left stick steers. Push up to climb and down to dive. In Full journey and Ice Rush use RT to boost and LT to brake.'],
    ['Christmas morning','Hold A to play, X for the report. Hold RT to run the globe toy. D-pad and A choose credits options. B returns home.']
  ];
  return '<dl class="padGuide">'+rows.map(([title,description])=>'<div><dt>'+title+'</dt><dd>'+description+'</dd></div>').join('')+'</dl><button class="option" data-do="guideBack">Back</button>';
};
