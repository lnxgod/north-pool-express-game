// Each of the nine brass rotors has two contacts. Current only passes
// through a joint if both neighboring contacts point at each other.
function createSignalBox(T,camera,sound){
  const mount=new T.Group(),plate=new T.Group();
  camera.add(mount);mount.add(plate);
  const mesh=(root,geometry,material,x=0,y=0,z=0)=>{
    const m=new T.Mesh(geometry,material);m.position.set(x,y,z);root.add(m);return m;
  };
  const metal=(color,metalness=.55,roughness=.4)=>new T.MeshStandardMaterial({color,metalness,roughness,envMapIntensity:1.1,fog:false});
  const brass=metal(0xe0a84e,.8,.31),rim=metal(0x92603a),enamel=metal(0x123841,.33),black=metal(0x091b21),red=metal(0x90251c),ceramic=metal(0xf6ddaa,.23);
  const box=(root,m,w,h,d,x,y,z)=>mesh(root,new T.BoxGeometry(w,h,d),m,x,y,z);
  const disc=(root,m,x,y,z,r,d=.025)=>{
    const o=mesh(root,new T.CylinderGeometry(r,r,d,44),m,x,y,z);o.rotation.x=Math.PI/2;return o;
  };
  const ring=(root,m,x,y,z,r,w)=>mesh(root,new T.TorusGeometry(r,w,8,48),m,x,y,z);
  const lamp=(color,level)=>new T.MeshStandardMaterial({color,roughness:.27,emissive:color,emissiveIntensity:level,fog:false});
  const hot=lamp(0xffab27,2.35),live=lamp(0x64ffab,1.8),cold=lamp(0xba3d1c,.61);
  const shade=mesh(mount,new T.PlaneGeometry(12,9),new T.MeshBasicMaterial({transparent:true,color:0x040817,opacity:.68,depthWrite:false,fog:false}),0,0,-.61);
  const hub=document.getElementById('rotors');
  hub.replaceChildren();
  box(plate,rim,3.88,3.33,.18,0,0,-.21);
  box(plate,brass,3.84,3.27,.1,0,0,-.107);
  box(plate,red,3.78,3.21,.075,0,0,-.046);
  box(plate,black,3.06,3.06,.036,0,0,.002);
  for(const x of [-1.774,1.774]){
    for(const y of [-1.46,-.81,.81,1.46]){
      disc(plate,brass,x,y,.02,.062);box(plate,black,.086,.013,.01,x,y,.038).rotation.z=x*2+y;
    }
    for(const y of [-.42,.42])for(let j=0;j<3;j++) box(plate,black,.22,.022,.012,x,y+j*Math.sign(y)*.064,.001);
    box(plate,brass,.39,.14,.071,x*.9,0,.07);
    disc(plate,black,x,0,.06,.155,.12);
    ring(plate,brass,x,0,.118,.149,.024);
  }
  disc(plate,hot,-1.774,0,.12,.111,.062);
  const output=disc(plate,cold,1.774,0,.12,.111,.062);
  // NESW bits. The healthy route loops around the two dark corner cells.
  const solution=[6,12,6,9,5,6,9,3,9],initial=[3,0,3,3,1,3,2,3,3];
  const rotate=m=>((m<<1)&15)|(m>>3);
  const buttons=[],tiles=[];
  for(let i=0;i<9;i++){
    const x=i%3-1,y=1-Math.floor(i/3),tile=new T.Group(),rotor=new T.Group();
    tile.position.set(x,y,.024);plate.add(tile);tile.add(rotor);
    box(tile,enamel,.974,.974,.057,0,0,0);
    for(const u of [-.408,.408])for(const v of [-.408,.408])disc(tile,rim,u,v,.037,.031);
    disc(tile,black,0,0,.044,.409);
    ring(tile,rim,0,0,.077,.387,.022);
    const select=ring(tile,hot,0,0,.093,.435,.018);
    disc(rotor,enamel,0,0,.084,.349,.04);
    const wires=[];
    for(let k=0;k<4;k++){
      if(!(solution[i]&(1<<k)))continue;
      const arm=new T.Group();rotor.add(arm);arm.rotation.z=-k*Math.PI/2;
      box(arm,brass,.159,.50,.053,0,.25,.128);
      wires.push(box(arm,ceramic,.066,.49,.021,0,.25,.161));
      for(const h of [.175,.392])box(arm,rim,.204,.031,.057,0,h,.124);
    }
    disc(rotor,rim,0,0,.16,.137,.073);ring(rotor,brass,0,0,.199,.11,.014);
    wires.push(disc(rotor,ceramic,0,0,.201,.088));
    const pos=-initial[i]*Math.PI/2;rotor.rotation.z=pos;
    const mask=(solution[i]<<initial[i]|solution[i]>>(4-initial[i]))&15;
    tiles.push({tile,rotor,select,wires,angle:pos,velocity:0,mask});
    const btn=document.createElement('button');btn.setAttribute('aria-label','Turn contact '+(i+1));
    btn.dataset.rotor=i;btn.onclick=()=>turn(i);hub.append(btn);buttons.push(btn);
  }
  const light=new T.PointLight(0xffe6b3,.087,.92);light.position.set(-.174,.22,-.13);mount.add(light);
  let moves=0,current=3,solved=false,age=0,settle=0,powered=[],idle=0;
  function power(){
    const linked=new Set(),stack=tiles[3].mask&8?[3]:[];
    while(stack.length){
      const i=stack.pop();
      if(linked.has(i))continue;
      linked.add(i);
      for(let j=0;j<4;j++){
        if(!(tiles[i].mask&(1<<j)))continue;
        const n=i+[-3,1,3,-1][j];
        if(n<0||n>8||Math.abs(i%3-n%3)>1)continue;
        if(tiles[n].mask&1<<((j+2)%4))stack.push(n);
      }
    }
    powered=Array.from(linked);
    solved=linked.has(5)&&!!(tiles[5].mask&2);
    output.material=solved?live:cold;
    for(let i=0;i<9;i++)for(const m of tiles[i].wires)m.material=linked.has(i)?(solved?live:hot):ceramic;
  }
  function turn(i){
    if(solved||!mount.visible)return;
    current=i;moves++;idle=0;
    tiles[i].angle-=Math.PI/2;
    tiles[i].mask=rotate(tiles[i].mask);
    const prev=powered.length;power();
    sound(solved?'repair':powered.length>prev?'chime':'crank');
  }
  function key(code){
    if(['Enter','KeyE','Space'].includes(code))turn(current);
    else if(/^Digit[1-9]$/.test(code))turn(Number(code.substring(5))-1);
    else if(code==='KeyA'||code==='ArrowLeft')current=(current+8)%9;
    else if(code==='KeyD'||code==='ArrowRight')current=(current+1)%9;
    else if(code==='KeyW'||code==='ArrowUp')current=(current+6)%9;
    else if(code==='KeyS'||code==='ArrowDown')current=(current+3)%9;
  }
  function show(value){
    hub.hidden=!value;mount.visible=value;
    if(value)power();
  }
  function update(dt){
    age+=dt;idle+=dt;
    const px=Math.min(innerWidth*.222,innerHeight*.174);
    const depth=.47,unit=2*Math.tan(camera.fov*Math.PI/360)*depth*px/innerHeight;
    plate.position.z=-depth;plate.scale.setScalar(unit);
    hub.style.width=hub.style.height=(px*3)+'px';
    const help=tiles.findIndex((t,i)=>i!==2&&i!==6&&t.mask!==solution[i]);
    for(const [i,o] of tiles.entries()){
      const d=o.angle-o.rotor.rotation.z;
      o.velocity+=(d*602-34*o.velocity)*dt;
      o.rotor.rotation.z+=dt*o.velocity;
      o.rotor.position.z=.067*Math.min(1,Math.abs(d));
      o.select.visible=!solved&&(idle>10?i===help&&Math.sin(age*6)>.01:current===i);
    }
    if(solved)settle+=dt;
    return settle>1.08;
  }
  show(false);
  return {show,key,update,state:()=>({solved,moves,current,powered,tiles:tiles.map(t=>t.mask)})};
}
