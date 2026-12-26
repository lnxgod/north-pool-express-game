// The four miniature tools on the clockmakers' work stands and a smaller
// pair on the assembly bench. The marks use the same image as the card.
window.createWorkshopTools=function(T,scene,benchOnly){
  'use strict';
  const half=Math.PI/2,root=new T.Group(),stamp=document.getElementById('gameMark');
  root.name='Tool collection';scene.add(root);
  const material=(metalness,roughness)=>new T.MeshStandardMaterial({metalness,roughness,envMapIntensity:.71});
  const enamel=material(.23,.29),metal=material(.78,.255),grip=material(.04,.51);
  const light=new T.MeshBasicMaterial(),filament=new T.MeshBasicMaterial();
  const logo=stamp?new T.Texture(stamp):null;
  const mark=new T.MeshBasicMaterial({map:logo,toneMapped:false});
  function load(){logo.needsUpdate=true}
  if(logo){
    logo.colorSpace=T.SRGBColorSpace;logo.anisotropy=4;
    if(stamp.complete&&stamp.naturalWidth)load();
    else stamp.addEventListener('load',load,{once:true});
  }
  const tone=(material,color)=>({material,color:new T.Color(color)});
  const gold=tone(metal,0xffc362),bright=tone(metal,0xffe092),iron=tone(metal,0x463644),
    chrome=tone(metal,0xd2e1ea),red=tone(enamel,0xc9192d),green=tone(enamel,0x00685e),
    ivory=tone(enamel,0xffe4ab),black=tone(grip,0x1a1920),walnut=tone(grip,0x76321e),
    amber=tone(filament,0xffa52b),cream=tone(light,0xffcd78),decal=tone(mark,0xffffff);
  cream.color.multiplyScalar(1.9);amber.color.multiplyScalar(2.45);
  // Broad bevels catch the window light. Reuse each primitive across
  // the whole room so the tiny rivets and bands add no extra draws.
  const rounded=()=>{
    const q=new T.Shape(),a=.44,b=.33;
    q.moveTo(-b,-a);q.lineTo(b,-a);q.quadraticCurveTo(a,-a,a,-b);
    q.lineTo(a,b);q.quadraticCurveTo(a,a,b,a);q.lineTo(-b,a);
    q.quadraticCurveTo(-a,a,-a,b);q.lineTo(-a,-b);q.quadraticCurveTo(-a,-a,-b,-a);
    const geometry=new T.ExtrudeGeometry(q,{depth:.88,bevelSegments:2,bevelThickness:.06,
      bevelSize:.06,bevelEnabled:true,curveSegments:4});
    return geometry.translate(0,0,-.44);
  };
  const casing=rounded(),cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,12,8),
    pipe=new T.CylinderGeometry(1,1,1,24),flare=new T.CylinderGeometry(.66,1,1,24),
    loop=new T.TorusGeometry(1,.087,8,36),plane=new T.PlaneGeometry();
  const frame=new T.Shape();
  frame.moveTo(-.39,-.5);frame.lineTo(.39,-.5);frame.quadraticCurveTo(.5,-.5,.5,-.39);
  frame.lineTo(.5,.39);frame.quadraticCurveTo(.5,.5,.39,.5);
  frame.lineTo(-.39,.5);frame.quadraticCurveTo(-.5,.5,-.5,.39);
  frame.lineTo(-.5,-.39);frame.quadraticCurveTo(-.5,-.5,-.39,-.5);
  const plaque=new T.ShapeGeometry(frame,4),uv=plaque.attributes.uv;
  for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)+.5,uv.getY(j)+.5);
  const set=new Map(),obj=new T.Object3D();
  let matrix=new T.Matrix4();
  const at=(x,y,z,rx,ry,rz,s,fn)=>{
    const from=matrix;
    obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz);obj.scale.setScalar(s);
    obj.updateMatrix();matrix=from.clone().multiply(obj.matrix);
    fn();matrix=from;
  };
  function part(geometry,finish,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const key=geometry.id+'-'+finish.material.id;
    if(!set.has(key))set.set(key,{geometry,material:finish.material,items:[]});
    obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(rx,ry,rz);
    obj.updateMatrix();set.get(key).items.push([matrix.clone().multiply(obj.matrix),finish.color]);
  }
  const box=(...args)=>part(cube,...args),shell=(...args)=>part(casing,...args),
    bolt=(m,x,y,z,r)=>part(sphere,m,x,y,z,r,r,r),
    tube=(m,x,y,z,r,len,rz=0)=>part(pipe,m,x,y,z,r,len,r,0,0,rz),
    wheel=(m,x,y,z,r,len)=>part(pipe,m,x,y,z,r,len,r,half),
    rim=(m,x,y,z,r)=>part(loop,m,x,y,z,r,r,r);
  const both=[-1,1];
  // Soft contact shadows under the feet, including where the tiny
  // spindle handles meet the tabletop.
  const c=document.createElement('canvas');c.width=c.height=64;
  const brush=c.getContext('2d'),g=brush.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'#0e0710db');g.addColorStop(.53,'#0e071080');g.addColorStop(1,'#0e071000');
  brush.fillStyle=g;brush.fillRect(0,0,64,64);
  const shade=tone(new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:new T.CanvasTexture(c)}),0xffffff);
  const shadow=(x,y,z,w,d)=>part(plane,shade,x,y,z,w,d,1,-half);
  // A metal bezel leaves the square artwork undistorted. The plaque
  // sits proud of the curved lacquer, clear of the instance behind it.
  function badge(x,y,z,size,yaw=0,roll=0){
    at(x,y,z,0,yaw,roll,size,()=>{
      shell(gold,0,0,0,1.154,1.154,.074);
      shell(black,0,0,.037,1.066,1.066,.028);
      if(logo)part(plaque,decal,0,0,.054,.978,.978,1);
      else{wheel(gold,0,0,.057,.34,.012);rim(bright,0,0,.064,.398)}
    });
  }
  function base(){
    tube(gold,0,.012,0,.497,.023);
    tube(green,0,.031,0,.479,.025);
    tube(iron,0,.047,0,.448,.017);
    for(let i=0;i<20;i++){
      const a=i*Math.PI/10;
      bolt(i%2?gold:cream,.46*Math.sin(a),.044,.46*Math.cos(a),.014);
    }
    shadow(0,.057,0,.91,.86);
  }
  function mallet(table=false){
    tube(walnut,0,.453,0,.088,.785);
    tube(green,0,.246,0,.099,.314);
    for(const h of [.091,.404,.689])tube(bright,0,h,0,.106,.044);
    for(let i=0;i<7;i++)tube(i===3?gold:iron,0,.14+.035*i,0,.101,.008);
    tube(red,0,.087,0,.116,.049);
    tube(gold,0,.042,0,.123,.043);
    if(!table){
      tube(iron,0,.029,0,.18,.058);
      tube(gold,0,.015,0,.199,.03);
    }
    shell(red,0,.862,0,.576,.413,.412);
    for(const s of both){
      for(const [x,r,w,m] of [[.252,.226,.069,gold],[.337,.193,.128,green],
        [.311,.194,.018,bright],[.364,.194,.018,bright],[.42,.21,.065,gold],
        [.454,.211,.013,bright],[.486,.187,.051,ivory]]){
        tube(m,s*x,.862,0,r,w,half);
      }
      badge(0,.862,s*.211,.315,s>0?0:Math.PI,table?-half:0);
    }
    tube(gold,0,1.07,0,.085,.049);
    tube(iron,0,1.105,0,.055,.027);
  }
  // A cordless drill on a little battery pack. The matching bench
  // driver uses the same motor and chuck without the upright handle.
  function drill(short=false){
    if(!short){
      shell(iron,.11,.05,0,.484,.104,.389);
      shell(red,.11,.131,0,.47,.124,.361);
      shell(gold,.11,.178,0,.402,.044,.326);
      for(let j=0;j<4;j++)box(j?gold:cream,.08+j*.05,.134,.183,.033,.028,.012);
      at(.093,.46,0,0,0,.127,1,()=>{
        shell(green,0,-.016,0,.222,.547,.257);
        shell(walnut,.041,-.028,0,.176,.398,.263);
        for(let j=0;j<5;j++)shell(iron,.045,-.161+j*.061,0,.152,.021,.268);
        shell(gold,0,.171,0,.27,.066,.265);
        shell(red,-.138,.096,0,.112,.148,.114,0,0,-.19);
      });
    }
    at(0,short?0:.778,0,0,0,0,1,()=>{
      shell(green,.13,0,0,.559,.428,.408);
      tube(gold,.384,0,0,.2,.056,half);
      tube(red,.452,0,0,.159,.109,half);
      tube(bright,.499,0,0,.141,.021,half);
      for(let j=0;j<3;j++)tube(iron,.422+.027*j,0,0,.161,.008,half);
      for(const s of both){
        badge(.134,0,.207*s,.327,s<0?Math.PI:0);
        for(let j=0;j<3;j++)box(iron,.345,.054*j-.054,.201*s,.046,.014,.009);
      }
      tube(gold,-.15,0,0,.215,.064,half);
      tube(iron,-.226,0,0,.156,.096,half);
      for(let i=0;i<22;i++){
        const a=2*Math.PI*i/22;
        box(chrome,-.225,.153*Math.cos(a),.153*Math.sin(a),.076,.014,.01,a);
      }
      part(flare,gold,-.314,0,0,.131,.1,.131,0,0,half);
      tube(iron,-.381,0,0,.071,.07,half);
      tube(chrome,-.486,0,0,.024,.168,half);
      tube(bright,-.427,0,0,.038,.027,half);
      part(flare,chrome,-.581,0,0,.028,.031,.028,0,0,half);
      shell(red,-.05,.225,0,.099,.045,.111);
    });
  }
  function lantern(){
    tube(iron,0,.044,0,.392,.09);
    tube(gold,0,.082,0,.398,.035);
    part(flare,red,0,.166,0,.378,.157,.378);
    for(const y of [.234,.736]){
      tube(gold,0,y,0,.342,.061);
      tube(iron,0,y,0,.346,.013);
    }
    tube(amber,0,.487,0,.265,.501);
    for(const s of both)for(const d of both){
      tube(iron,.224*s,.491,.224*d,.034,.483);
      for(const y of [.303,.667])tube(bright,.224*s,y,.224*d,.044,.065);
    }
    for(const s of both){
      badge(0,.486,.283*s,.284,s<0?Math.PI:0);
      at(.282*s,.486,0,0,half*s,0,1,()=>{
        rim(gold,0,0,0,.169);
        for(let i=0;i<3;i++)box(red,0,0,0,.027,.332,.018,0,0,i*Math.PI/3);
        bolt(cream,0,0,.021,.047);
      });
    }
    part(flare,red,0,.846,0,.358,.189,.358);
    tube(bright,0,.764,0,.373,.028);
    tube(gold,0,.924,0,.258,.036);
    tube(iron,0,.985,0,.16,.094);
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      box(cream,.159*Math.sin(a),.984,.159*Math.cos(a),.021,.054,.012,0,a);
    }
    tube(gold,0,1.038,0,.184,.042);
    rim(gold,0,1.13,0,.121);
    tube(iron,0,1.063,0,.074,.071);
  }
  function chest(){
    for(const s of both)for(const d of both)tube(iron,.31*s,.058,.146*d,.057,.114);
    shell(red,0,.324,0,.934,.506,.531);
    shell(gold,0,.121,0,.938,.062,.537);
    shell(iron,0,.551,0,.943,.056,.542);
    shell(gold,0,.552,0,.949,.019,.548);
    shell(red,0,.657,0,.933,.172,.53);
    for(const s of both){
      badge(0,.342,.271*s,.334,s<0?Math.PI:0);
      for(const d of both){
        shell(gold,.339*s,.341,.264*d,.105,.401,.018);
        shell(gold,.339*s,.65,.264*d,.105,.145,.019);
        shell(iron,.339*s,.539,.281*d,.109,.158,.037);
        shell(bright,.339*s,.549,.307*d,.067,.081,.032);
        for(const h of [.202,.366,.678])bolt(bright,.339*s,h,.28*d,.015);
      }
      tube(bright,.191*s,.754,0,.078,.038);
      tube(iron,.191*s,.821,0,.039,.134);
      bolt(gold,.191*s,.892,0,.061);
      tube(iron,.476*s,.42,0,.07,.041,half);
      bolt(gold,.498*s,.42,0,.032);
    }
    tube(walnut,0,.895,0,.053,.316,half);
    for(const s of both)tube(gold,.131*s,.895,0,.059,.034,half);
  }
  // Fronts face the central aisle. Keep the tool silhouettes inside
  // their plinths and clear of the signboards and floor choices.
  if(!benchOnly)for(const [x,z,angle,tool] of [[-5,5.2,-.18,mallet],[-5,-4.4,.16,drill],
    [5,-4.4,-.12,lantern],[5,5.2,.18,chest]]){
    at(x,.881,z,0,-Math.sign(x)*half+angle,0,1,()=>{
      base();at(0,.056,0,0,0,0,1,tool);
    });
  }
  // The whole center of the bench stays free for long trains.
  shadow(-1.161,.923,1.584,.721,.396);
  at(-.885,1.019,1.583,-half,0,half,.428,()=>mallet(true));
  shadow(1.208,.923,1.578,.925,.418);
  at(1.21,1.073,1.591,-half,0,0,.665,()=>drill(true));
  for(const {geometry,material,items} of set.values()){
    const mesh=new T.InstancedMesh(geometry,material,items.length);
    items.forEach(([m,color],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,color)});
    mesh.receiveShadow=mesh.castShadow=!!material.isMeshStandardMaterial;
    root.add(mesh);
  }
  set.clear();
  const still=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    update(t){filament.color.setScalar(still?1:.963+.052*Math.sin(2.3*t)+.034*Math.sin(5.66*t))},
    dispose(){
      stamp?.removeEventListener('load',load);
      root.removeFromParent();
      const resources=new Set([mark,logo,plaque]);
      for(const mesh of root.children){
        resources.add(mesh);resources.add(mesh.geometry);
        resources.add(mesh.material);resources.add(mesh.material.map);
      }
      for(const resource of resources)resource?.dispose();
      root.clear();
    }
  };
};
