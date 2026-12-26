// Use the same landmark in the aisle and at each table. The button always
// goes directly to pouring, even when the player has not collected a clue.
window.createPourButton=function(pour){
  const button=document.createElement('button');
  button.className='pourNext';
  button.innerHTML='<svg viewBox="0 0 28 28" aria-hidden="true">'+
    '<path d="M4 11h15v6a7 7 0 0 1-7 7h-1a7 7 0 0 1-7-7zM19 12h2.5a3.5 3.5 0 1 1 0 7h-3M3 25h18"/>'+
    '<path d="M8 7c2-2-2-3 0-5M14 7c2-2-2-3 0-5"/></svg>'+
    '<span>Pour cocoa to continue</span><kbd class="pourPad" aria-hidden="true">X</kbd>'+
    '<kbd class="pourKey" aria-hidden="true">Enter</kbd>'+
    '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 8h13m-6-6 6 6-6 6"/></svg>';
  button.onclick=pour;
  return button;
};

// Seat labels follow the people. Walking back to the aisle keeps your place.
window.createCocoaWalk=function(host,scene,clues,meet,pour,watching){
  const byId=id=>document.getElementById(id);
  const group=document.createElement('div');
  group.className='cocoaWalk';
  group.innerHTML='<div class="seatMarks"></div><div class="walkControls">'+
    '<button aria-label="Look left" data-dir="ArrowLeft">‹</button>'+
    '<button aria-label="Walk forward" data-dir="ArrowUp">↑</button>'+
    '<button class="introduce"></button>'+
    '<button aria-label="Walk back" data-dir="ArrowDown">↓</button>'+
    '<button aria-label="Look right" data-dir="ArrowRight">›</button></div>';
  const leave=createPourButton(pour);
  leave.classList.add('leaveCar');
  group.querySelector('.walkControls').append(leave);
  host.replaceChildren(group);host.hidden=false;
  const talk=group.querySelector('.introduce');
  const near=group.querySelector('.seatMarks'),held=new Set();
  const labels=cardGuests.map((g,i)=>{
    const button=document.createElement('button');
    button.hidden=true;button.textContent=(clues.has(g.kind)?'✓ ':'')+g.name;
    button.onclick=()=>meet(i);near.append(button);return button;
  });
  let guest=0,drag=null,targets=[],current=-1;
  function reset(){held.clear();drag=null}
  for(const b of group.querySelectorAll('[data-dir]')){
    b.onpointerdown=e=>{
      e.preventDefault();b.setPointerCapture(e.pointerId);
      held.add(b.dataset.dir);
    };
    b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>held.delete(b.dataset.dir);
  }
  group.onpointerdown=e=>{
    if(e.target.closest('button'))return;
    e.stopPropagation();group.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,dx:0,dy:0,id:e.pointerId};
  };
  group.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    drag.dx=e.clientX-drag.x;drag.dy=drag.y-e.clientY;
  };
  group.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    if(Math.hypot(drag.dx,drag.dy)<10){
      const hit=targets.find(p=>p.visible&&p.depth<4.4&&
        Math.hypot(p.x-e.clientX,p.y-e.clientY)<Math.max(32,(p.y-p.top)*1.32));
      if(hit)meet(hit.index);
    }
    drag=null;
  };
  group.onpointercancel=group.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null};
  talk.onclick=()=>meet(guest);
  scene.openAisle();
  function input(keys,sticks){
    if(watching()){reset();return {keys:new Set()}}
    return {keys:held.size?new Set([...held,...keys]):keys,look:(drag?.dx||0)/85+(sticks?.rx||sticks?.x||0),walk:(drag?.dy||0)/68-(sticks?.y||0)};
  }
  function update(){
    if(watching())return;
    targets=scene.aisleTargets();
    // Only tag the nearest table. The distant rows stay uncluttered.
    const row=targets.find(p=>p.depth>.78);
    const depth=row?.depth??0;
    let cost=Infinity,selected=row?.index||0;
    for(const p of targets){
      const b=labels[p.index];
      b.hidden=p.depth!==depth||!p.visible;
      if(b.hidden)continue;
      const left=Math.min(innerWidth-48,Math.max(48,p.x));
      const top=Math.max(innerHeight*.21,p.top-15);
      b.style.left=left+'px';b.style.top=top+'px';
      const d=Math.abs(p.x-innerWidth/2)+(clues.has(cardGuests[p.index].kind)?22:0);
      if(d<cost-.25){cost=d;selected=p.index}
    }
    guest=selected;
    if(current!==guest){
      current=guest;
      labels.forEach((b,i)=>b.classList.toggle('ready',i===guest));
      talk.textContent='Talk to '+cardGuests[guest].name;
    }
    const s=byId('hint');
    const msg=matchMedia('(pointer:coarse)').matches?'Swipe to explore  ·  Tap a passenger to talk':'↑ ↓ Walk   ·   ← → Look   ·   Space to talk';
    if(msg!==s.textContent)s.textContent=msg;
  }
  return {input,update,reset,talk:()=>meet(guest),selected:()=>guest,
    close(){reset();group.remove()}};
};

