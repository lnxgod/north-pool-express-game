// The card is a player-paced or automatic trip independent of story saves.
window.createChristmasCard=function({s,pad,env,props,fade,sound,release,goHome,burst,instruments,autoplay,josh=false,saveHighScore}){
  const $=id=>document.getElementById(id),game=$('game'),extra=$('cardExtra');
  const touch=matchMedia('(pointer:coarse)').matches;
  const set=(id,str)=>{if($(id).textContent!==str)$(id).textContent=str};
  const neutral={keys:new Set(),x:0,y:0,active:false};
  const kit={flight:0,cars:[],engine:{lights:1,logo:1}};
  let aisle=null,selectedReply=0,whistles=0,lastWhistle=-4,winTime=0,winLabel='',signalMatches=0,signalMisses=0;
  const parts=[-1,-1,-1,-1],spotted=new Map(),clues=new Set(),history=[];
  const names=window.animalNames;
  let guest=0,guestStep=0,chatAt=0,autoSeen=0,answerLength=0;
  let perfect=0,cocoa='',signal='',travelTime=0,inRange=0,escape=false,flight=null;
  let report=null,autoAt=0,autoPunch=false,ringAt=-1,autoPour=false,help=null;
  let allAuto=autoplay,manualTrip=!autoplay,bonusScore=0,reflection=null;
  const watching=()=>autoplay;
  // Josh's three trials use the same physics as the card. A retry restores
  // the entry ledger, including animal bonuses, without replaying earlier rooms.
  const trials={
    line:{n:1,title:'Midnight deliveries',text:'Land all 3 gifts. Stay in the speed band for 80% of the run.',
      tip:touch?'Tap Toss when it turns green. Use Steam and Brake to hold 86–94 km/h.':'Press ← or → when Toss turns green. Tap ↑ or ↓ to hold 86–94 km/h.'},
    lake:{n:2,title:'Run the ice',text:'Catch all 3 rails without a rescue. Stay on speed for 80% of the crossing.',
      tip:touch?'Drag into green. Watch the speed band. Hold Steam as the ice breaks behind you.':'Steer into green with ← →. Adjust speed with ↑ ↓. Hold ↑ when the ice breaks behind you.'},
    flight:{n:3,title:'Thread the stars',text:'Fly through all 5 rings in a row. They’re smaller and come faster.',
      tip:touch?'Drag in both directions. Aim for the compass star and let the sleigh drift into place.':'Use ↑ ↓ to climb and dive, ← → to steer. Release a little early to coast into the ring.'}
  };
  let checkpoint=null,gate=null,retries=0,retrying=false,attempt=1,deliveries=[],delivered=0;
  let sectionTime=0,sectionGreen=0;
  const accuracy=()=>sectionTime?Math.round(100*sectionGreen/sectionTime):null;
  function holdTrial(reason=''){
    const trial=trials[stage];
    $('winNotice')?.remove();winTime=0;winLabel='';
    gate={reason,stage,attempt,trial:trial.n};
    release();pad.keys.clear();score.engine(null);score.speak(null);
    const shell=document.createElement('div');
    shell.id='trial';shell.setAttribute('role','dialog');shell.setAttribute('aria-labelledby','trialTitle');
    shell.innerHTML='<div class="trialCard"><div class="trialBand">Josh Mode &nbsp; · &nbsp; '+trial.n+' of 3</div>'+
      '<h2 id="trialTitle">'+trial.title+'</h2>'+
      (reason?'<strong>'+reason+'</strong>':'')+'<p>'+trial.text+'</p><p>'+trial.tip+'</p>'+
      '<button id="trialGo">'+(reason?'Retry · Attempt '+(attempt+1):'Start challenge')+(touch?'':' <kbd>Space</kbd>')+'</button>'+
      '<button id="trialExit">Main menu</button></div>';
    extra.append(shell);
    $('trialGo').onclick=runTrial;
    $('trialExit').onclick=goHome;
    shell.onkeydown=e=>{if(e.key==='Tab'){e.preventDefault();$(e.target.id==='trialGo'?'trialExit':'trialGo').focus()}};
    $('trialGo').focus({preventScroll:true});
  }
  function runTrial(){
    if(!gate||changing)return;
    const retry=!!gate.reason;
    release();pad.keys.clear();
    gate=null;$('trial').remove();
    if(retry){
      retries++;attempt++;retrying=true;
      ({points,bonusScore,whistles,inRange,travelTime,passes,assists,escape,delivered}=checkpoint);
      spotted.clear();for(const [id,kind] of checkpoint.spotted)spotted.set(id,kind);
      bonusTime=0;flight=null;ring=false;
      next(stage);
    }else sound(stage==='line'?'whistle':'page');
  }
  function startTrial(){
    sectionTime=sectionGreen=0;
    if(retrying){retrying=false;sound(stage==='line'?'whistle':'page');return}
    attempt=1;
    checkpoint={points,bonusScore,whistles,inRange,travelTime,passes,assists,escape,delivered,spotted:[...spotted]};
    holdTrial();
  }

  // Metre-based windows stay attached to the platforms at any frame rate.
  const openDistance=josh?54:92,closeDistance=josh?15:8;
  function giftState(metres){
    const next=deliveries.find(g=>!g.missed&&g.launched<0);
    if(!next)return null;
    const left=next.at-metres;
    return {side:next.side,left,ready:left<=openDistance&&left>=closeDistance};
  }
  function toss(side){
    if(gate||changing||stage!=='line')return;
    const d=scene.state().metres,g=giftState(d);
    if(!g?.ready)return;
    if(g.side!==side){
      if(josh)holdTrial('Wrong side! Watch for the arrow.');
      return;
    }
    deliveries.find(item=>!item.missed&&item.launched<0).launched=d;
    delivered++;points+=150;
    $('tossGift').hidden=true;
    sound(delivered===3?'gold':'chime');
    win(delivered===3?'All gifts delivered!  +150':'Gift '+delivered+' of 3  ·  +150',.62);
  }
  function updateDelivery(r){
    const btn=$('tossGift'),g=giftState(r.metres);
    if(!g||g.left>openDistance+37){btn.hidden=true;return}
    if(g.left<closeDistance){
      btn.hidden=true;
      if(josh)holdTrial('Missed gift '+(delivered+1)+' of 3');
      else deliveries.find(item=>!item.missed&&item.launched<0).missed=true;
      return;
    }
    deliveries.find(item=>!item.missed&&item.launched<0).ready=g.ready;
    const left=g.side<0,label=g.ready?'Toss gift':'Get ready';
    btn.hidden=autoplay;btn.disabled=!g.ready;
    btn.classList.toggle('left',left);
    set('tossLabel',left?'←  '+label:label+'  →');
    const fraction=(g.left-closeDistance)/(openDistance-closeDistance);
    btn.lastChild.style.transform='scaleX('+Math.min(1,fraction)+')';
    if(autoplay&&fraction<.7)toss(g.side);
  }

  function mode(enabled){
    if(josh)return;
    hideHelp();autoplay=enabled;aisle?.reset();if(enabled)manualTrip=false;
    if(!enabled){allAuto=false;autoPunch=autoPour=false;scene?.takeOver?.()}
    release();pad.keys.clear();autoAt=t;
    game.classList.toggle('watchMode',enabled);
    $('watching').hidden=!enabled||stage==='thanks';
  }
  function assist(label,fn){
    if(autoplay||help)return;
    help=document.createElement('button');help.id='crewAssist';help.textContent=label;
    help.onclick=()=>{if(!changing){hideHelp();fn()}};
    extra.hidden=false;extra.append(help);
  }
  function hideHelp(){help?.remove();help=null}
  let stage='',t=0,elapsed=0,scene=null,tool=null,puzzle=null,finished=false,changing=false;
  let points=0,passes=0,lastHit=-1,bonus='',bonusTime=0,misses=0,assists=0;
  let ring=false,fluid=null,answer='',latched=false,lastView='chase';
  const driving=()=>stage==='line'||stage==='lake';
  function reset(){
    hideHelp();autoAt=0;aisle?.close();aisle=null;winTime=0;winLabel='';$('winNotice')?.remove();
    reflection?.dispose();reflection=null;
    delete game.dataset.chase;
    $('parts').className='';
    release();pad.keys.clear();
    scene?.dispose();scene=null;tool=null;fluid=null;
    puzzle?.dispose();puzzle=null;
    props.scene(null);s.model=null;s.motion=null;s.fluid=null;
    s.count=s.progress=0;s.active=false;
    extra.replaceChildren();extra.hidden=true;extra.className='';
    for(const id of ['ride','models','meter','parts','gates','walk','racing','spot','results','driving','pilot'])$(id).hidden=true;
    $('world').hidden=false;$('captions').hidden=false;
    $('driving').className='';
    game.classList.remove('braking','crossing','danger','aligned','focus','servicing');
    score.speak(null);score.engine(null);sound('stopPour');
    $('action').hidden=true;
    for(const id of ['line','speaker','hint','narrator'])set(id,'');
  }
  function next(id){
    if(changing)return;
    changing=true;
    fade(()=>enter(id),.19,id==='home');
  }
  function say(line,label='',hint='',speaker=''){
    set('line',line);set('hint',hint);set('speaker',speaker);
    $('action').hidden=!label;set('action',label);
  }
  function view(item){
    scene=item;$('ride').hidden=false;$('world').hidden=true;
    return item;
  }
  function prop(id){
    s.model=id;props.scene(id);$('models').hidden=false;game.classList.add('focus');
  }
  const coach=id=>view(createExplore($('ride'),id,sound,()=>{}));
  function introduce(title,art,chapter){
    set('number',josh?'Josh Mode · Hard':'Game Changers AI');set('chapter',title);s.art=art;
    if(chapter)score.scene(chapter);
  }
  function vehicle(kind,options){
    return view(createRide($('ride'),kind,()=>finished=true,sound,undefined,options));
  }
  function enter(id){
    reset();stage=id;changing=false;t=0;finished=false;
    history.push({stage,at:+elapsed.toFixed(2)});
    s.time=0;s.phase=id;game.dataset.card=id;
    game.dataset.scene=id==='line'?'line':id==='lake'?'ice':'card';
    game.dataset.phase=driving()?'steer':id;
    $('story').hidden=false;$('menu').hidden=false;
    game.classList.toggle('watchMode',autoplay);
    $('watching').hidden=!autoplay||stage==='thanks';
    if(id==='intro'){
      introduce('Christmas Eve','bed','sleep');score.speak('bedtime');
      say('Grandpa built me a little train. This Christmas, I wanted to build one for my sister.','Listen for the train');
    }else if(id==='arrival'){
      introduce('The midnight train','arrival','train');vehicle('arrival');
      say('A whistle in the snow!','All aboard');
    }else if(id==='ticket'){
      introduce('Tickets, please','coach','ticket');coach('ticket').portrait('june');
      score.speak('welcome');say('“A toymaker! Just who we need. Let’s see your ticket.”','Show ticket','','Captain June');
    }else if(id==='punch'){
      introduce('Tickets, please','coach');prop('ticket');
      tool=createPendulum('punch',0);s.motion=tool.state;
      say('Punch three stars.','','Tap on green or press Space');
    }else if(id==='cocoa'){
      introduce('The cocoa car','coach','cocoa');coach('cocoa');
      score.soundtrack('cocoa');browse();
    }else if(id==='pour'){
      introduce('The cocoa car','cooks');prop('cocoa');fluid=createCocoaPhysics();
      s.fluid=fluid.state();$('meter').hidden=false;
      say('A cup for '+cardGuests[guest].name+'.','','Hold the cup or Space. Let go just before gold.');
    }else if(driving()){
      latched=false;score.soundtrack(null);introduce('Midnight service','hero','ice');
      game.classList.add('crossing');
      $('driving').hidden=$('pilot').hidden=false;
      if(id==='line')deliveries=[178,338,493].map((at,i)=>({at,side:i===1?1:-1,launched:-1}));
      vehicle(id==='line'?'line':'ice',{card:true,deliveries,enter:id==='lake',entrySpeed:12.4,view:lastView});
      extra.hidden=false;extra.innerHTML='<button id="findFriend" aria-label="Whistle to spot an animal" title="Whistle to spot an animal (Space)"><kbd>Space</kbd> Whistle</button><span id="friends"></span><div id="clueNote"></div><div id="chaseNote" hidden></div>';
      lastWhistle=-4;
      $('findFriend').onclick=()=>{if(!autoplay&&!changing)whistle()};
      if(id==='line'){
        extra.insertAdjacentHTML('beforeend','<button id="tossGift" hidden><span id="tossLabel"></span><i></i></button>');
        $('tossGift').onclick=()=>{if(!autoplay)toss(giftState(scene.state().metres)?.side)};
        if(!josh)sound('whistle');
      }
      // Browsers may suppress click events for the second finger while
      // the player keeps the first finger on Steam or Brake.
      for(const button of extra.querySelectorAll('button')){
        button.onpointerdown=e=>{
          if(e.pointerType==='touch'&&!e.isPrimary){e.preventDefault();button.click()}
        };
      }
      readDrive(scene.state());
    }else if(id==='ornaments'){
      introduce('Relight the signal','arrival','ticket');
      $('captions').hidden=true;extra.hidden=false;
      puzzle=createCardMatch(extra,sound,()=>finished=true,watching);
    }else if(id==='workshop'){
      introduce('The North Pool toy shop','workshop','workshop');score.speak('village');
      extra.hidden=false;$('captions').hidden=true;
      view(createToyRoom($('ride'),extra,parts,sound,()=>finished=true,kit));
    }else if(id==='santa'){
      introduce('A gift from Santa','workshop','gift');coach('gift');
      say('A lantern glowed behind the workshop doors.');
    }else if(id==='bell'){
      introduce('A wish for home','workshop');prop('gift');
      tool=createBellSwing();s.motion=tool.state;score.speak('ring');
      say('“Give it a ring and think of home.”','',touch?'Drag the bell sideways and release.':'Hold Space or pull the bell sideways, then release.','Santa');
    }else if(id==='flight'){
      introduce('Home through the stars','pool','flight');
      vehicle('flight',{card:true,josh});
      extra.hidden=false;
      extra.innerHTML='<div id="flightCount"><span></span><div>'+Array(5).fill('<i></i>').join('')+'</div></div>';
      say('Fly through the gold rings.','',touch?'Drag up, down and sideways to fly':'↑ ↓ Climb and dive   ·   ← → Steer');
    }else if(id==='home'){
      introduce('Christmas morning','morning','morning');view(createCardToy($('ride'),parts,true,kit));
      score.speak('againHome');
      say('My sister ran in with her little engine. “Can we play together?”','',touch?'Press and hold to run your toy.':'Hold Space to play  ·  Release to coast  ·  Enter for report');
      choices(['Hold to play'],()=>{});
      const btn=$('parts').firstElementChild;
      btn.id='toyPower';btn.onpointerdown=e=>{e.preventDefault();btn.setPointerCapture(e.pointerId);pad.thrust=true};
      btn.onlostpointercapture=btn.onpointerup=btn.onpointercancel=()=>pad.thrust=false;
    }else if(id==='thanks'){
      introduce('Merry Christmas','family','end');
      score.soundtrack('credits');$('captions').hidden=true;
      extra.hidden=false;extra.className='thanks';report=summary();
      if(manualTrip)report.best=saveHighScore?.(josh,report.total);
      reflection=createFinale(extra,{report,exit:goHome,sound,save:()=>saveSouvenir('journey',{card:true,spotted:spotted.size},env.art.hero)});
      burst();
    }
    if(josh&&trials[id])startTrial();
  }
  function choices(options,click){
    const row=$('parts');row.hidden=false;row.replaceChildren();selectedReply=0;
    options.forEach((title,i)=>{
      const b=document.createElement('button');b.textContent=title;
      b.onclick=()=>{if(!changing&&!autoplay)click(i)};
      if(stage==='cocoa'&&!i&&!touch)b.className='answerPicked';row.append(b);
    });
    if(stage==='cocoa')row.append(createPourButton(()=>{if(!changing&&!autoplay)next('pour')}));
  }
  function browse(){
    guestStep=0;chatAt=t;scene.guestView(false);
    $('parts').hidden=true;$('parts').replaceChildren();
    say('');set('chapter','The cocoa car');
    aisle=createCocoaWalk(extra,scene,clues,meet,()=>next('pour'),watching);
  }
  function meet(index){
    aisle?.close();aisle=null;guest=index;guestStep=1;chatAt=t;
    const g=cardGuests[guest];
    scene.guestView(true,guest);sound('page');
    $('parts').className='';
    say('What would you like to ask '+g.name+'?','',touch?'':'← → Choose  ·  Space to select');
    choices(['Get an animal clue','What’s North Pool like?','Keep exploring'],i=>i===2?browse():reply(i));
  }
  function reply(n){
    const g=cardGuests[guest];
    answer=n===0?g.clue:g.place;guestStep=2;chatAt=t;
    answerLength=scene.speakGuest(n===0?'clue':'place');
    if(n===0&&!clues.has(g.kind)){clues.add(g.kind);win('Clue found  ·  '+names[g.kind],.26);}
    say('“'+answer+'”','',clues.size?'Animal clues  ·  '+[...clues].map(k=>names[k]).join('  ·  '):'Animal spotting is an optional bonus.',g.name);
    choices([n===0?'Ask about North Pool':'Get an animal clue','Keep exploring'],i=>i===0?reply(1-n):browse());
    sound('page');
  }
  function summary(){
    const found=new Set(spotted.values());
    const sought=[...clues].map(k=>({name:names[k],found:found.has(k)})),matched=sought.filter(x=>x.found).length;
    const speed=Math.round(100*inRange/Math.max(1,travelTime));
    const toy=parts.reduce((n,v)=>3*n+v,0)+1;
    const trip=Math.round(elapsed+.82+.39*(history.length-1));
    return {josh,retries,delivered,watched:allAuto,whistles,signalMatches,signalMisses,flightKit:kit.flight,engine:{...kit.engine},cars:kit.cars.map(c=>({...c})),build:parts.slice(),punches:perfect,cocoa,signal,speed,escape:escape?'Beat the crack':'Crew boost',assists,
      hits:flight.hits,attempts:flight.attempts,sought,matched,others:[...spotted.values()].filter(k=>!clues.has(k)).length,
      species:[...found].map(k=>names[k]),animals:spotted.size,bonus:bonusScore,model:toy,parts:parts.map((n,i)=>toyPartNames[i][n]),
      total:points+bonusScore+flight.score+50*perfect+(signal==='First try'?150:signal==='Solo'?100:0)+(cocoa==='Gold pour'?100:0)+(escape?200:0),
      duration:Math.floor(trip/60)+'m '+(trip%60)+'s'};
  }
  function win(label,height=.3){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    winLabel=label;winTime=1.35;
    let notice=$('winNotice');
    if(!notice){
      notice=document.createElement('div');notice.id='winNotice';notice.setAttribute('role','status');
      $('story').append(notice);
    }
    notice.textContent='✦  '+label+'  ✦';
    notice.style.top=height*100+'%';
    burst(innerWidth*.5,innerHeight*height);
  }
  function whistle(){
    if(gate||!driving()||t-lastWhistle<.37)return;
    if(t-lastWhistle>.98)sound('shortWhistle');
    scene.blowWhistle?.()
    lastWhistle=t;whistles++;
    spot();
  }
  function spot(px,py){
    if(!driving())return false;
    const targets=wildlifeTargets().filter(a=>!spotted.has(a.id));
    const range=a=>Math.hypot(a.x-px,a.y-py);
    const wanted=a=>Number(clues.has(a.kind)&&![...spotted.values()].includes(a.kind));
    const best=px==null?targets.sort((a,b)=>wanted(b)-wanted(a)||a.depth-b.depth)[0]:
      targets.filter(a=>range(a)<Math.max(33,a.radius*1.8)).sort((a,b)=>range(a)-range(b))[0];
    if(!best){
      if(px==null&&!autoplay){bonus='Keep watching the banks';bonusTime=1.5}
      return false;
    }
    const first=clues.has(best.kind)&&![...spotted.values()].includes(best.kind);
    const award=first?250:100;
    spotted.set(best.id,best.kind);bonusScore+=award;
    window.scareAnimal?.(best.id);
    bonus=(first?'✓ ':'')+names[best.kind]+' +'+award;
    bonusTime=1.9;burst(best.x,best.y);sound(first?'gold':'chime');
    return true;
  }
  function readDrive(r,dt=0){
    instruments.update(r);score.engine(r);lastView=r.view;
    const line=r.mainline,parking=r.remaining<=r.stoppingDistance+1&&(line||r.leg===3);
    const under=r.speed<r.targetMin,over=r.speed>r.targetMax;
    const advice=parking?'Arriving':under?'Speed up':over?'Slow down':'On speed';
    set('goalSpeed',r.speed+' km/h  ·  '+(parking?'Brake':r.targetMin+'–'+r.targetMax));
    set('goalCue',advice);
    $('pilot').classList.toggle('ok',parking||!over&&!under);
    $('driving').classList.remove('through');
    $('crossed').style.width=r.progress*100+'%';
    set('milepost',line?'Mountain railway':'Frozen lake');
    set('chapter',line?(r.grade>=5?'Uphill to Pine Ridge':r.grade<=-4?'Downhill run':'The winter line'):r.leg===3?'North Pool':'Crossing '+(r.leg+1)+' of 3');
    set('icePoints',(points+r.score+bonusScore).toLocaleString('en-US')+' pts');
    const measuring=!parking&&t>(josh&&line?5.6:3);
    if(measuring){
      travelTime+=dt;
      if(!over&&!under){
        const before=Math.floor(inRange/4);
        inRange+=dt;if(Math.floor(inRange/4)>before)points+=25;
      }
    }
    if(josh){
      if(measuring){
        sectionTime+=dt;if(!over&&!under)sectionGreen+=dt;
      }
      set('milepost',(line?'Gifts '+delivered+'/3':'Rails '+r.leg+'/3')+'   ·   On speed '+(accuracy()??'–')+'% / 80%');
    }
    if(line){
      updateDelivery(r);if(gate)return;
      set('heading','Signal  ·  '+Math.round(r.remaining)+' m');
      const gift=giftState(r.metres);
      set('hint',parking?'Easing into the signal box':
        !gift?'Signal ahead  ·  The lights need fixing':
        gift.left<=openDistance+37?(gift.ready?(touch?'Tap Toss gift now!':gift.side<0?'← Toss to the left':'Toss to the right →'):
          (touch?'Tap Toss gift when it turns green':'Wait for green, then press '+(gift.side<0?'←':'→'))):
        t<6?(touch?'Hold Steam to speed up':'↑ Steam  ·  ↓ Brake'):
        r.grade>=5?(touch?'Climbing! Tap Steam':'Climbing! Tap ↑ for steam'):
        r.grade<=-4?(touch?'Descending! Tap Brake if needed':'Descending! Tap ↓ to brake'):
        touch?'Whistle when you spot an animal':'Space whistles to spot an animal');
    }else{
      const chase=$('chaseNote');chase.hidden=!r.chase;
      if(r.chase){
        game.dataset.chase='yes';set('chaseNote',r.chaseHelp?'Crew boost!':'Ice breaking  ·  '+Math.ceil(r.chaseGap)+' m behind');
        set('hint',r.chaseHelp?'Steer to the rails':touch?'Hold Steam to outrun the crack!':'Hold ↑ to outrun the crack!');
      }else{
        delete game.dataset.chase;
        if(r.assisting)set('hint','The crew is helping you back on track');
        else if(parking)set('hint','North Pool  ·  Arriving at the platform');
        else if(!r.rail)set('hint',r.aligned?'Green! Hold your line':(r.offset<0?'← Steer left':'Steer right →'));
        else if(r.leg===2)set('hint',touch?'Get ready to hold Steam!':'Get ready to hold ↑!');
        else if(r.leg<3)set('hint',r.recovered?'Back on the rails!':touch?'Drag toward the green zone':'← → Steer into green');
        else set('hint',r.escaped?'You outran the crack!':'Back on the rails!');
      }
    }
    if(autoplay)set('hint',line?'Next stop  ·  Signal house':r.chase?'Full steam across the breaking ice!':r.leg===3?'North Pool Station':'Crossing the frozen lake');
    const outstanding=[...clues].filter(k=>![...spotted.values()].includes(k));
    set('clueNote',outstanding.length?'Find '+outstanding.slice(0,2).map(k=>names[k]).join(' · ')+(outstanding.length>2?' +'+(outstanding.length-2):''):clues.size?'✓ All clues found':'');
    set('friends',bonusTime>0?bonus:spotted.size?'Spotted  ·  '+spotted.size:'');
    const nearby=wildlifeTargets().find(a=>!spotted.has(a.id));
    $('findFriend').classList.toggle('nearby',!!nearby);
    if(autoplay&&nearby&&bonusTime<-.6)whistle();
  }
  function punch(helped=false){
    if(!tool||s.count>=3||t-lastHit<.22)return;
    if(!helped){
      const result=tool.press();
      if(!result)return;
      if(result==='miss'){misses++;set('hint','Watch the ring turn green');return}
      perfect++;
    }
    const target=props.targets()[s.count];
    if(target)burst(target.x,target.y);
    lastHit=t;sound('punch');s.count++;
    if(s.count===3){
      hideHelp();s.motion=null;tool=null;score.speak('punched');win(perfect===3?'Three perfect punches!':'Ticket punched!',.25);
      game.classList.remove('aligned');say('Three little stars. The wheels began to turn.','Meet the passengers');
    }else{tool=createPendulum('punch',s.count);s.motion=tool.state}
  }
  function action(){
    if(gate){runTrial();return}
    if(changing||autoplay&&stage!=='thanks')return;
    if(stage==='intro')next('arrival');
    else if(stage==='arrival')next('ticket');
    else if(stage==='ticket')next('punch');
    else if(stage==='punch')s.count===3?next('cocoa'):punch();
    else if(stage==='cocoa'){
      if(aisle)aisle.talk();
      else $('parts').children[selectedReply]?.click();
    }
    else if(stage==='pour'&&cocoa)next('line');
    else if(stage==='santa'&&latched)next('bell');
    else if(stage==='bell'&&ringAt>=0)next('flight');
    else if(stage==='home'&&t>3.9)next('thanks');
    else if(stage==='thanks')goHome();
  }
  function key(code){
    if(changing)return;
    if(gate){if(code==='Space'||code==='Enter')runTrial();return}
    if(stage==='line'&&!autoplay){
      if(code==='ArrowLeft'||code==='KeyA')return toss(-1);
      if(code==='ArrowRight'||code==='KeyD')return toss(1);
    }
    if(stage==='ornaments'&&!autoplay){puzzle.press(code);return}
    if(stage==='workshop'&&!autoplay){scene.key(code);return}
    if(driving()&&code==='KeyC')scene.toggleView();
    if(autoplay&&stage!=='thanks')return;
    if(stage==='thanks'){
      if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(code))reflection?.key(code,true);
      return;
    }
    if(driving()&&['Space','KeyH','KeyQ'].includes(code)){whistle();return}
    if(stage==='cocoa'){
      if(code==='KeyX'||(aisle&&code==='Enter')){next('pour');return}
      if(aisle){
        if(code==='Space'||code==='KeyE')aisle.talk();
        return;
      }
      const row=$('parts').children;
      if(code.startsWith('Arrow')){
        const dir=['ArrowLeft','ArrowUp'].includes(code)?-1:1;
        selectedReply=(selectedReply+dir+row.length)%row.length;
        Array.from(row).forEach((b,i)=>b.classList.toggle('answerPicked',i===selectedReply));
        row[selectedReply]?.focus({preventScroll:true});return;
      }
    }
    if(stage==='home'&&code==='Space')return;
    if(['Space','Enter'].includes(code))action();
    if(stage==='cocoa'&&/^Digit[1-5]$/.test(code))$('parts').children[Number(code.slice(-1))-1]?.click();
  }
  function tap(x,y){
    if(gate||autoplay)return true;
    if(driving()&&spot(x,y))return true;
    if(stage==='workshop')return scene.tap(x,y);
    if(stage==='punch')punch();
    if(stage==='bell'&&ringAt<0)tool.grab(pad.x);
    return false;
  }
  function ringBell(){
    if(ringAt>=0)return;
    hideHelp();ringAt=t;sound('bell');win('Homeward bound!',.25);score.speak('ringAgain');
    say('“It knows the way home! Hold tight!”','Fly the sleigh','','Santa');
  }
  function driveDemo(){
    if(!driving()&&stage!=='flight')return neutral;
    const r=scene.state();
    const drive=driving()?{thrust:!!r.chase||r.speed<r.targetSpeed-1,brake:!r.chase&&r.speed>r.targetSpeed+1}:{};
    return {...neutral,active:r.targetX!=null&&!r.rail,x:r.targetX??0,y:r.targetY??0,...drive};
  }
  function update(dt){
    if(gate||changing)return;
    t+=dt;s.time=t;if(stage!=='thanks')elapsed+=dt;
    const wait=t-autoAt;
    if(winTime>0){
      winTime=Math.max(0,winTime-dt);const label=$('winNotice');
      if(winTime&&label){label.style.opacity=Math.min(1,winTime*3.3);label.style.transform='translate(-50%,'+(-30+(winTime-1.35)*30)+'%)'}
      else{winLabel='';label?.remove()}
    }
    if(scene){
      if(stage==='workshop'&&autoplay)scene.autoplay(dt);
      const input=autoplay?driveDemo():['ticket','cocoa','santa'].includes(stage)?neutral:pad;
      scene.update(dt,aisle?aisle.input(pad.keys,pad.sticks):stage==='home'?{...input,autoplay}:input);
      aisle?.update();
    }
    if(stage==='intro'&&autoplay&&t>5.5)next('arrival');
    if(stage==='arrival'&&(finished||t>=6.1))next('ticket');
    if(stage==='ticket'&&autoplay&&t>4.2)next('punch');
    if(stage==='punch'){
      if(tool){
        tool.step(dt,pad);
        game.classList.toggle('aligned',tool.state.aligned);
        set('hint',(tool.state.aligned?'Punch now!':touch?'Tap on green':'Press Space on green')+'  ·  '+s.count+' / 3');
        if(!autoPunch&&(misses>=2||t>9))assist('Help me punch',()=>{autoPunch=true});
        if((autoPunch||autoplay&&wait>1.25)&&tool.state.aligned)punch(autoPunch);
      }else if(autoplay&&t-lastHit>4.2)next('cocoa');
    }
    if(stage==='cocoa'&&autoplay){
      if(guestStep===0&&t-chatAt>2.1)meet(autoSeen?1:0);
      else if(guestStep===1&&t-chatAt>1.65)reply(0);
      else if(guestStep===2&&t-chatAt>Math.max(4.25,answerLength+.42)){
        if(autoSeen++===0)browse();else next('pour');
      }
    }
    if(stage==='pour'){
      if(!cocoa){
        const active=(autoplay||autoPour)?wait>.55&&s.progress<.72:pad.active||pad.keys.has('Space')||pad.keys.has('Enter');
        if(active!==s.active){sound(active?'pour':'stopPour');s.active=active}
        s.fluid=fluid.update(dt,active,pad);s.progress=s.fluid.fill;
        $('meter').firstElementChild.style.width=s.progress*100+'%';
        if(s.progress>.68)set('hint','Let go to finish pouring');
        else if(s.fluid.spill)set('hint','A little spill! Release and try again.');
        if(t>8&&!autoPour)assist('Help me pour',()=>{autoPour=true;autoAt=t});
        if((s.fluid.settled&&s.progress>.73)||((autoplay||autoPour)&&wait>6.5)){
          hideHelp();cocoa=autoPour?'With help':s.progress>=.74&&s.progress<=.91&&!s.fluid.spill?'Gold pour':'Cup filled';
          sound('stopPour');s.active=false;sound(cocoa==='Gold pour'?'gold':'chime');chatAt=t;
          win(cocoa==='Gold pour'?'Golden cocoa!':'Cocoa served!',.23);
          say(cocoa==='Gold pour'?'Right in the gold!':'One warm cup of cocoa.','Drive the train');
        }
      }else if(autoplay&&t-chatAt>1.35)next('line');
    }
    if(driving()){
      const r=scene.state();
      pad.whistle=false;bonusTime-=dt;
      readDrive(r,dt);
      if(gate)return;
      if(josh&&r.rescues){holdTrial(r.chaseHelp?'The crack caught you!':'The crew had to rescue you.');return}
      if(josh&&(r.stage==='puzzle'||finished)&&accuracy()<80){
        holdTrial('On speed for '+accuracy()+'% of the run');return;
      }
      if(stage==='lake'&&r.leg>passes){
        passes=r.leg;win(r.escaped?'You beat the ice!':r.leg===3?'North Pool ahead!':'Back on the rails!',.3);
      }
      if(stage==='line'&&r.stage==='puzzle'){next('ornaments');return}
      if(stage==='lake'){
        assists=r.rescues;
        if(!r.rail&&!ring){ring=true;score.speak('trackEnds')}
        if(finished){points+=r.score;passes=r.leg;escape=!!r.escaped;next('workshop')}
      }
    }
    if(puzzle){
      puzzle.update(dt);
      const r=puzzle.state();
      signalMatches=r.matches;signalMisses=r.misses;
      if(!r.solved&&!r.busy&&!r.helping&&(r.misses>=2||t>10))assist('Ask the crew',()=>puzzle.help());
      if(r.solved||r.busy||r.helping)hideHelp();
      if(finished){signal=r.assisted?'With help':!r.misses?'First try':'Solo';latched=false;next('lake')}
    }
    if(stage==='workshop'&&finished){latched=false;next('santa')}
    if(stage==='santa'){
      if(t>2.5&&!latched){
        latched=true;score.speak('offer');
        say('“Ho, ho, ho! You made something for your sister! Now I’ve made something for you.”','Take the bell','','Santa');
      }
      if(t>=4.7&&t-dt<4.7)scene.portrait('santa');
      if(autoplay&&t>=11.15)next('bell');
    }
    if(stage==='bell'){
      const press=t>=3.65&&t<4.5;
      const result=tool.step(dt,autoplay?{...neutral,keys:press?new Set(['Space']):neutral.keys}:pad);
      if(ringAt<0){
        if(tool.state.pull>.7)set('hint','Let go to ring!');
        if(result==='ring'||autoplay&&t>=5.1)ringBell();
        else if(t>8)assist('Ring for me',ringBell);
      }else if(autoplay&&t-ringAt>4.05)next('flight');
    }
    if(stage==='flight'){
      flight=scene.state();
      const bar=$('flightCount'),n=flight.attempts;
      bar.firstChild.textContent=flight.hits+' / 5 rings';
      if(n&&!bar.lastChild.children[n-1].className){
        bar.lastChild.children[n-1].className=flight.result==='miss'?'miss':'hit';
        if(flight.result!=='miss')win(flight.hits===5?'All five rings!':flight.hits+' of 5 rings!',.30);
      }
      if(josh&&flight.misses){holdTrial('Missed ring '+n+' of 5');return}
      if(finished){latched=false;next('home')}
    }
    if(stage==='home'){
      const r=scene.state();
      if(r.active&&!latched){
        latched=true;if(parts[1]===1)sound('motor');else if(parts[1]===2)sound('whoosh');
      }
      if(parts[1]===0)score.engine({rail:true,velocity:r.speed*5,throttle:r.active?.7:.1,stage:'drive'});
      if(r.flying)set('hint','Up over the quilt!');
      else if(t>5)set('hint','');
      if(!autoplay&&t>4){
        $('action').hidden=false;set('action','See trip report');
      }
      if(autoplay&&t>13.6)next('thanks');
    }
    reflection?.update(dt);
  }
  function draw(dt){
    if(reflection){reflection.draw();return}
    if(scene)scene.draw();else env.draw(s,elapsed+t);
    if(s.model)props.update(dt,{...s,t,x:pad.x,y:pad.y});
  }
  function dispose(){
    reset();score.soundtrack(null);delete game.dataset.card;
    game.classList.remove('watchMode');$('watching').hidden=true;
  }
  enter('intro');
  return {action,key,hard:()=>josh,
    inputMode:()=>gate?'trial':aisle?'aisle':stage==='workshop'?extra.firstElementChild?.dataset.mode:'',
    leaveGuest:()=>{if(stage==='cocoa'&&!aisle)browse()},clearPick:()=>puzzle?.clear(),voiceKey:()=>scene?.voiceKey?.(),keyUp:code=>reflection?.key(code,false),tap,update,draw,dispose,watching,mode,resize:()=>{scene?.resize?.();reflection?.resize()},
    state:()=>({stage,josh,retries,attempt,gate,accuracy:accuracy(),delivered,gift:stage==='line'?giftState(scene.state().metres):null,elapsed,winLabel,whistles,flightKit:kit.flight,engine:kit.engine,cars:kit.cars,aisle:aisle?.selected(),signalMatches,stageTime:t,autoplay,history,parts:parts.slice(),toyStep:parts.filter(v=>v>=0).length,
      spotted:[...spotted.keys()],clues:[...clues],guest:cardGuests[guest].name,bonus:bonusScore,points,passes,assists,answer,
      vehicle:scene?.state?.(),flight,report,credits:reflection?.state?.(),
      targets:driving()?wildlifeTargets():[],puzzle:puzzle?.state()})};
};
