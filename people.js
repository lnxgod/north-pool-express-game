// Joint positions are in fractions of each actor's height above the soles.
// Meshy provided the closed 3D surfaces. The skeleton and animation run here.
function makeRailActor(who) {
  const T=THREE, data=window.meshCast[who], baker=who==='chef', santa=who==='santa';
  const [height,hip,shoulder,neck,arm,elbow,knee,spread]={
    june:[1.72,.49,.772,.825,.109,.606,.255,.069],
    santa:[1.96,.414,.735,.805,.161,.57,.20,.092],
    chef:[1.94,.416,.689,.754,.127,.54,.21,.079]
  }[who];
  const group=new T.Group(),geo=new T.BufferGeometry();
  const buf=(s,Type)=>new Type(Uint8Array.from(atob(s),b=>b.charCodeAt(0)).buffer);
  const pos=Float32Array.from(buf(data.p,Int16Array),(n,i)=>n/60000+(i%3===1?.5:0));
  const bones=[],points=[];
  function add(parent,x,y,z=0){
    let b=new T.Bone(),v=new T.Vector3(x,y,z),i=bones.push(b)-1;
    b.position.copy(v);points.push(v);
    if (parent>=0){b.position.sub(points[parent]);bones[parent].add(b)}
    return i;
  }
  const root=add(-1,0,hip),spine=add(root,0,hip+.056),chest=add(spine,0,shoulder-.09),head=add(chest,0,neck,-.01);
  const limbs=[-1,1].map(side=>{
    const upper=add(chest,arm*side,shoulder,-.006);
    const fore=add(upper,(santa?.245:baker?.176:.141)*side,elbow,-.012);
    const thigh=add(root,side*spread,hip,-.022),shin=add(thigh,side*spread,knee,-.028),foot=add(shin,side*spread,.06,-.04);
    return {upper,fore,thigh,shin,foot,side};
  });
  const indices=new Uint16Array(pos.length/3*4),weights=new Float32Array(indices.length);
  const smooth=(a,b,n)=>{const t=Math.max(0,Math.min(1,(n-a)/(b-a)));return t*t*(3-2*t)};
  for(let i=0;i<pos.length;i+=3){
    const {upper,fore,thigh,shin,foot}=limbs[pos[i]>0?1:0],x=Math.abs(pos[i]),y=pos[i+1],z=pos[i+2];
    const cut=santa?.191-.175*(y-.52):baker?.142-.17*(y-.50):.118-.103*(y-.54);
    const armWeight=smooth(cut-.014,cut+.015,x)*smooth(shoulder+.043,shoulder-.04,y)*smooth(santa?.285:baker?.29:.377,santa?.32:baker?.33:.425,y);
    const influences=[];
    function pair(a,b,f,amt){
      if(f<1)influences.push([a,amt*(1-f)]);
      if(f>0)influences.push([b,amt*f]);
    }
    pair(upper,fore,smooth(elbow+.05,elbow-.036,y),armWeight);
    const free=1-armWeight;
    if(y<hip+.012){
      // Let the coat follow both legs without tearing the hem down the middle.
      const cloth=santa&&y>.195&&(x>.14||Math.abs(z)>.107||x<.05)||baker&&y>.245;
      const leg=smooth(hip+.012,hip-.13,y)*(cloth?.18+.53*smooth(.018,.098,x):1);
      influences.push([root,free*(1-leg)]);
      if(y<.115)pair(shin,foot,smooth(.115,.036,y),free*leg);
      else pair(thigh,shin,smooth(knee+.067,knee-.065,y),free*leg);
    } else if(y<hip+.112)pair(root,spine,smooth(hip+.012,hip+.112,y),free);
    else if(y<shoulder-.015)pair(spine,chest,smooth(hip+.112,shoulder-.015,y),free);
    else pair(chest,head,smooth(neck-.045,neck+.035,y),free);
    influences.forEach(([b,w],j)=>{indices[4*i/3+j]=b;weights[4*i/3+j]=w});
  }
  for(const [name,a,n,norm] of [['position',pos,3],['normal',buf(data.n,Int8Array),3,true],['uv',buf(data.u,Uint16Array),2,true],['skinIndex',indices,4],['skinWeight',weights,4]])geo.setAttribute(name,new T.BufferAttribute(a,n,norm));
  geo.setIndex(new T.BufferAttribute(buf(data.i,Uint16Array),1));
  const maps=data.textures.map((d,i)=>{
    const map=new T.TextureLoader().load(d);
    map.flipY=false;map.anisotropy=4;if(!i)map.colorSpace=T.SRGBColorSpace;
    return map;
  });
  const material=new T.MeshStandardMaterial({map:maps[0],roughnessMap:maps[1],metalnessMap:maps[1],metalness:.82,
    normalMap:maps[2],normalScale:new T.Vector2(.81,-.81),side:T.DoubleSide,envMapIntensity:.46});
  // Facial landmarks in the model's bind pose. Open the jaw below the
  // lip seam and retain the painted texture as the surface moves.
  const [mouth,half,forehead,eyeX,eyeY,eyeWidth]={
    june:[.8565,.020,.049,.0225,.9018,.011],
    santa:[.7956,.022,.081,.0225,.846,.009],
    chef:[.7824,.019,.034,.021,.831,.009]
  }[who];
  const pose={value:new T.Vector2()};
  material.onBeforeCompile=shader=>{
    shader.uniforms.uPose=pose;
    const header='uniform vec2 uPose; varying vec3 vLips; varying vec3 vLids;\n';
    shader.vertexShader=header+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float front = smoothstep(${forehead-.012}, ${forehead+.003}, position.z);
      float lip = position.y-${mouth}+0.0012-pow(abs(position.x)*1.82,2.0);
      vLips = vec3(position.x/${half},lip,front);
      float jaw = front*uPose.x*(1.-smoothstep(.52,1.55,abs(vLips.x))) *
         smoothstep(-.039,-.011,lip)*(1.-smoothstep(-.0055,.004,lip));
      transformed.y-=jaw*.0065;
      transformed.z-=jaw*.0018;
      vLids=vec3((abs(position.x)-${eyeX})/${eyeWidth},(position.y-${eyeY})/.0051,front);
      transformed.y-=uPose.y*front*.0022*(1.-smoothstep(.22,1.55,length(vLids.xy-vec2(0.,.48))));
    `);
    shader.fragmentShader=header+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float oral=length(vec2(vLips.x, vLips.y/(.00035+.0024*uPose.x)));
      float opening=(1.-smoothstep(.46,.98,oral))*vLips.z*smoothstep(.02,.21,uPose.x);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.031,.005,.005),opening);
      float lid=(1.-smoothstep(.79,1.11,length(vLids.xy))) * uPose.y * vLids.z;
      vec3 skin=${santa?'vec3(.41,.205,.105)':baker?'vec3(.7,.366,.25)':'vec3(.153,.062,.029)'};
      diffuseColor.rgb=mix(diffuseColor.rgb,skin*mix(.23,1.,smoothstep(0.,.36,abs(vLids.y+.13))),lid);
    `);
  };
  const actor=new T.SkinnedMesh(geo,material);
  actor.add(bones[root]);actor.bind(new T.Skeleton(bones));
  actor.frustumCulled=false;actor.castShadow=actor.receiveShadow=true;
  actor.scale.setScalar(height);group.add(actor);
  const shadeCanvas=document.createElement('canvas');shadeCanvas.width=shadeCanvas.height=96;
  const ctx=shadeCanvas.getContext('2d'),gradient=ctx.createRadialGradient(48,48,0,48,48,48);
  gradient.addColorStop(0,'rgba(10,3,0,.86)');gradient.addColorStop(.44,'rgba(16,7,0,.52)');gradient.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);
  const shade=new T.Mesh(new T.PlaneGeometry(santa?1.68:1.25,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadeCanvas),transparent:true,depthWrite:false}));
  shade.rotation.x=-Math.PI/2;shade.position.y=.021;group.add(shade);
  let gait=0,motion=0,face=0;
  function update(t,dt,velocity,look,talk=0,greet=0) {
    const cycle=t+(baker?.27:santa?1.31:0);
    const blink=Math.min(Math.abs(cycle%4.7-2.17),Math.abs(cycle%9.4-4.93));
    pose.value.set(Math.min(1,talk*1.32),1-smooth(.031,.117,blink));
    gait+=Math.abs(velocity)*dt*(santa?7.85:6.67);
    motion+=(Math.min(1,Math.abs(velocity)/.80)-motion)*(1-Math.exp(-dt*12));
    face+=(Math.max(-.73,Math.min(.73,look))-face)*(1-Math.exp(-dt*6));
    const s=Math.sin(gait),c=Math.cos(gait),breath=Math.sin(2.8*t);
    bones[root].position.y=hip+(.005-.009*Math.cos(2*gait))*motion;
    bones[root].position.x=.014*s*motion;
    bones[root].rotation.set(.018*motion,.055*s*motion,.018*s*motion);
    bones[spine].rotation.set(.012*breath+.025*motion,-.035*s*motion,.009*Math.sin(1.8*t));
    bones[chest].rotation.set(-.008*breath,.24*face-.087*s*motion,0);
    bones[head].rotation.set(.021*breath+.027*talk+.039*greet,.74*face+.058*Math.sin(t*1.39),.035*Math.sin(t*1.78));
    for(const {upper,fore,thigh,shin,foot,side} of limbs){
      const f=s*side, raised=Math.max(0,c*side), step=motion*(santa?.26:.335);
      bones[thigh].rotation.x=-step*(f+.46*raised);
      bones[shin].rotation.x=step*(.04+raised*1.18);
      bones[foot].rotation.x=step*(.66*f-.32*raised);
      const reach=side<0?greet:.15*greet;
      bones[upper].rotation.set(.73*step*f-.24*reach,0,side*(.012+.018*breath+.155*reach));
      bones[fore].rotation.set(-.042-.06*motion-.48*reach-.05*talk,-.025*side,side*.026*reach);
    }
  }
  function grip(out){
    return bones[limbs[0].fore].localToWorld(out.set(-.027,-.218,.062));
  }
  return {group,update,height,grip};
}
