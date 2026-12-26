// Wildlife and wind shared by the mountain railway and the lake crossing.
(() => {
'use strict';
window.animalNames={penguin:'Penguin',bear:'Polar bear',fox:'Fox',owl:'Snowy owl',reindeer:'Reindeer'};

// Bend each crown in world space. The two intersecting silhouettes and the
// solid branches of a spruce use exactly the same phase and stay together.
window.createWinterWind=function(T){
  const time={value:0};
  function bend(material,base=.5){
    material.customProgramCacheKey=()=>'spruce-wind-'+base;
    material.onBeforeCompile=shader=>{
      shader.uniforms.spruceTime=time;
      const project=T.ShaderChunk.project_vertex.replace('mvPosition = instanceMatrix * mvPosition;',`
        mvPosition = instanceMatrix * mvPosition;
        float top = clamp(position.y + ${base.toFixed(3)}, 0., 1.);
        float phase = dot(instanceMatrix[3].xz,vec2(.073,.12));
        float gust = .027*sin(spruceTime*1.57+phase)+.009*sin(spruceTime*2.83+phase*2.5);
        mvPosition.xz += vec2(1.,.28)*length(instanceMatrix[1].xyz)*top*top*gust;
      `);
      shader.vertexShader='uniform float spruceTime;\n'+shader.vertexShader.replace('#include <project_vertex>',project);
    };
    return material;
  }
  return {bend,update:t=>time.value=t};
};

// Only store the current camera and points in its moving world. The HUD can
// pick animated heads and bodies on the same frame as the train is drawn.
let currentCamera;
const points=[];
// Whistle at a family once. The chicks and cubs follow a fraction later.
window.scareAnimal=function(id){
  const seen=points.find(p=>p.id===id);
  if(!seen||seen.family.fledAt!=null)return false;
  seen.family.fledAt=seen.time;
  return true;
};
window.wildlifeTargets=function(camera=currentCamera){
  const out=[];
  if(!camera||!points.length)return out;
  camera.updateMatrixWorld();
  const p=camera.position.clone();
  for(const a of points){
    if(a.family.fledAt!=null)continue;
    p.set(a.x,a.y,a.z).applyMatrix4(camera.matrixWorldInverse);
    const depth=-p.z;
    if(depth<.5||depth>62)continue;
    p.applyMatrix4(camera.projectionMatrix);
    if(Math.abs(p.x)>1||Math.abs(p.y)>1)continue;
    const radius=.5*innerHeight*camera.projectionMatrix.elements[5]*a.r/depth;
    out.push({kind:a.kind,id:a.id,x:(p.x+1)*innerWidth*.5,y:(1-p.y)*innerHeight*.5,depth,radius});
  }
  return out;
};

window.buildLineWildlife=function(T,glow,route,camera,ground){
  const {sin,cos,min,max,abs,PI}=Math;
  const lake=!!route.rails;
  const groups=[],root=new T.Group();
  // Offsets along and across the shoulder, plus adult / youngster scale.
  const layouts={
    penguin:[[0,0,1.27],[-1.37,-.46,.95],[1.48,.78,1.04],[.48,-1.94,.79]],
    bear:[[0,0,1.19],[-1.75,1.38,.69],[1.99,-1.29,.63]],
    fox:[[0,0,1.31],[-1.56,1.32,.91],[1.65,-1.05,.78]],
    owl:[[0,0,1.14],[2.26,3.28,.72]],
    reindeer:[[0,0,1.12],[-1.67,1.63,.79],[2.05,-1.98,.93]]
  };
  function family(s,x,kind,side=Math.sign(x),alongBank=false){
    const id=(lake?'lake':'line')+'-'+s;
    const animals=layouts[kind].map(([dx,dz,size],i)=>{
      // On the last sheet, walk single file along the shore so the inner
      // cub never stands on a slab that can lift under the train's wheels.
      const at=s+dz*(alongBank?2.3:1),offset=x+side*dx*(alongBank?.31:1);
      return {s:at,x:offset+(lake?0:route.x(at)),y:lake?.035:ground(at,offset),
        heading:lake?0:-route.turn(at),
        phase:s*.59+i*1.84,side,size,i};
    });
    groups.push({id,s,kind,animals});
  }
  if(lake&&route.stop===990){
    // A second chance to spot each species. Stay clear of every open
    // water cut and the full steering range along the slippery stretches.
    for(const [s,x,kind,side] of [
      [11,5.8,'bear'],[67,-5.6,'reindeer'],[153,11.8,'fox'],[226,-9.1,'owl'],
      [331,.95,'penguin',1],[365,-10.8,'fox'],[443,11.4,'reindeer'],[523,-11.6,'bear'],
      [625,.67,'owl',-1],[660,10.7,'penguin'],[741,-11.94,'fox'],[824,11.99,'bear'],
      [914,-5.8,'reindeer'],[969,5.7,'penguin']
    ])family(s,x,kind,side,s>route.rails[2].end&&s<route.rails[3].start);
  }else if(lake){
    route.rails.forEach(({start,end,x},i)=>{
      // Keep the entire family on solid ice beside the rails, clear of
      // landing lights, the broken rail ends and the changing safe path.
      const last=i===route.rails.length-1;
      const a=i?min(start+46,end-23):28,b=last?route.stop-29:end-20;
      const side=x>0?1:-1;
      family(a,x+side*(i?5.75:6.9),i%2?'bear':'penguin',side);
      if(!last||b>a+16)family(max(a+8,b),x-side*(side===1?6.4:5.8),['bear','fox','owl','reindeer'][i],-side);
    });
  }else{
    // The family ride reaches the signal after 590 m. Each species greets
    // the train on both sides, leaving gaps for telegraph poles and lights.
    for(const [s,x,kind] of [
      [7,-5.7,'penguin'],[50,5.7,'fox'],[98,5.8,'bear'],[148,-4.36,'owl'],
      [196,5.7,'reindeer'],[246,-5.8,'penguin'],[283,-5.75,'fox'],[345,-5.9,'bear'],
      [393,4.25,'owl'],[447,-5.92,'reindeer'],[492,5.7,'penguin'],[535,-5.77,'fox']
    ])family(s,x,kind);
    // Negative chainages in these lists indicate the left shoulder.
    for(const s of [702,1021,-1479,1671,2065,-2176,-2477,-2787,2910,
      -3376,-3580,-3904,4244,-4497,4690,-4777,5002,-5298])family(abs(s),s<0?-6.57:5.73,'penguin');
    for(const s of [-748,1156,-1592,-1687,2122,-2374,2682,-2840,2961,-3496,
      3733,-4149,4413,4731,-4809,5146,-5362])family(abs(s),s<0?-6.47:5.93,'bear');
  }

  // Reuse two silhouettes for all the articulated animals. The tapered one
  // gives the fox its pointed ears and the owls their flight feathers.
  const mobile=innerWidth<760;
  const fur=new T.MeshLambertMaterial({color:new T.Color(2.65,2.33,2.04)});
  const bodies=new T.InstancedMesh(new T.SphereGeometry(1,mobile?9:12,mobile?6:9),fur,512);
  const tip=new T.SphereGeometry(1,9,8),vertices=tip.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const w=.8-.59*vertices.getY(i);
    vertices.setXYZ(i,vertices.getX(i)*w,vertices.getY(i),vertices.getZ(i)*w);
  }
  tip.computeVertexNormals();
  const tips=new T.InstancedMesh(tip,fur,112);
  const shadows=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    color:0x08182d,transparent:true,map:glow,depthWrite:false,opacity:.96
  }),24);
  for(const m of [bodies,tips,shadows]){
    m.frustumCulled=false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if(m!==shadows)m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(m.count*3),3).setUsage(T.DynamicDrawUsage);
    root.add(m);
  }
  const pose=new T.Matrix4(),head=new T.Matrix4(),joint=new T.Matrix4(),part=new T.Object3D(),tint=new T.Color();
  const ink=0x101621,night=0x1a283b,snow=0xfff8e6,milk=0xffe8bd,black=0x090710;
  const orange=0xff8b0b,scarlet=0xe31d16,gold=0xffca47;
  const signs=[-1,1];
  function shape(parent,c,x,y,z,sx,sy,sz,rx=0,rz=0,batch=bodies){
    part.position.set(x,y,z);part.scale.set(sx,sy,sz);part.rotation.set(rx,0,rz);
    part.updateMatrix();part.matrix.premultiply(parent);
    batch.setMatrixAt(batch.count,part.matrix);
    batch.setColorAt(batch.count++,tint.setHex(c));
  }
  function frame(matrix,x,y,z,k,pitch,yaw,tilt){
    part.position.set(x,y,z);part.scale.setScalar(k);
    part.rotation.set(pitch,yaw,tilt,'YXZ');part.updateMatrix();matrix.copy(part.matrix);
  }
  function shadow(a,w,l){
    part.position.set(a.x,a.y+.034,-a.s);part.scale.set(w*a.size,l*a.size,1);
    part.rotation.set(-PI/2,0,0);part.updateMatrix();
    shadows.setMatrixAt(shadows.count++,part.matrix);
  }
  function gaze(j,x,y,z,scale=1){
    shape(head,black,j*x,y,z,.063*scale,.075*scale,.048*scale);
    shape(head,snow,j*x-.014*scale,y+.029*scale,z+.042*scale,.02*scale,.021*scale,.013*scale);
  }
  function penguin(a,t,turn,near){
    const step=sin(t*5.2+a.phase),wave=sin(t*4.7+a.phase*3);
    const hop=max(0,cos(t*2.04+a.phase)*2.45-1.45);
    const chick=a.i===3,coat=chick?0x778598:night;
    frame(pose,a.x,a.y+.19*hop,-a.s+.16*wave,a.size,.035*wave,turn*.65,.105*step);
    shape(pose,coat,0,.72,0,.414,.71,.39);
    shape(pose,snow,0,.665,.134,.365,.584,.322);
    for(const j of signs){
      const theta=.73+.47*wave+(j===a.side&&a.i===0?.86:0);
      shape(pose,night,j*(.313+.272*sin(theta)),.98-.263*cos(theta),0,.11,.425,.159,0,j*theta);
      shape(pose,orange,j*.174,.083+max(0,j*step)*.11,.12,.162,.078,.254);
    }
    frame(head,0,1.29,.03,1,-.28-.115*step,.16*a.side+.25*wave,0);head.premultiply(pose);
    shape(head,ink,0,0,0,.351,.347,.34);
    for(const j of signs){
      shape(head,snow,j*.114,-.031,.178,.169,.20,.158);
      if(near){
        shape(head,black,j*.128,.044,.322,.049,.062,.038);
        shape(head,snow,j*.13,.068,.355,.015,.019,.009);
      }
    }
    shape(head,orange,0,-.04,.36,.106,.06,.168);
    if(a.i===0||a.i===2){
      const scarf=a.i===0?scarlet:gold;
      shape(pose,scarf,0,1.058,.02,.365,.104,.376);
      shape(pose,scarf,.158,.894,.368,.089,.245,.052,0,.31+.12*step);
    }
    shadow(a,4.5,3.9);
  }
  function bear(a,t,turn,near){
    const cub=a.i>0,step=sin(t*(cub?5.6:2.65)+a.phase);
    const sniff=sin(2.23*t+a.phase)*.5+.5;
    const y=a.y+.045*abs(step);
    frame(pose,a.x,y,-a.s+.14*step,a.size,0,turn-.44*a.side+.085*step,.03*step);
    shape(pose,snow,0,.99,-.11,.612,.629,1.174);
    shape(pose,snow,0,1.13,.51,.546,.622,.612);
    shape(pose,snow,0,1.34+.09*sniff,.78,.465,.507,.62,-.44);
    shape(pose,milk,0,1.06,-1.21,.132,.152,.207,-.33);
    for(const j of signs)for(const front of signs){
      const p=front*j*step,rise=max(0,p)*.12,z=front*.669+p*.116;
      shape(pose,snow,j*.35,.638+rise,z,.252,.647,.302,p*.18);
      shape(pose,milk,j*.35,.156+rise,z+.06,.236,.164,.342);
    }
    frame(head,0,1.49+.23*sniff,1.14,1.01+(cub?.125:0),-.046-.39*sniff,
      .65*a.side+.20*step,-.079*step);head.premultiply(pose);
    shape(head,snow,0,0,0,.45,.442,.467);
    shape(head,milk,0,-.101,.334,.306,.236,.365);
    shape(head,black,0,-.043,.649,.149,.102,.111);
    for(const j of signs){
      shape(head,snow,j*.31,.321,.012,.136,.16,.12);
      if(near){
        shape(head,0x836b61,j*.31,.329,.098,.071,.094,.047);
        shape(head,ink,j*.223,.069,.392,.052,.056,.046);
        shape(head,snow,j*.219,.09,.434,.018,.016,.012);
      }
    }
    if(!cub){
      shape(pose,scarlet,0,1.396+.09*sniff,.86,.532,.148,.591,.61);
      shape(pose,scarlet,.409*a.side,1.13,1.125,.11,.326,.101,-.44,-.26*a.side+.09*step);
      shape(pose,gold,.31*a.side,.90,1.244,.12,.067,.112,-.44,-.26*a.side);
    }
    shadow(a,7.4,8.7);
  }
  function fox(a,t,turn,near){
    const red=a.i===1?0xee7c2a:0xeb5717,russet=0x9f311d,boot=0x421f24;
    const beat=t*4.25+a.phase,swish=sin(beat*.84),step=sin(beat);
    const hop=max(0,cos(beat)-.31)/.69;
    frame(pose,a.x,a.y+.36*hop,-a.s+.12*step,a.size,-.09*step,turn*.73-.73*a.side,.045*step);
    // Tail turns independently about its root, with a bobbing white tip.
    frame(joint,0,.65,-.45,1,.45+.31*swish,-.48*a.side+.3*step,0);joint.premultiply(pose);
    shape(joint,russet,0,0,-.24,.164,.175,.35);
    shape(joint,red,0,.05,-.58,.244,.271,.485,.15);
    shape(joint,snow,0,.15,-1.015,.229,.372,.235,-1.21,0,tips);
    shape(pose,red,0,.651,0,.365,.393,.722);
    shape(pose,snow,0,.574,.405,.281,.34,.354);
    shape(pose,red,0,.88,.378,.382,.43,.435,-.41);
    shape(pose,snow,0,.8,.66,.315,.401,.242,-.35);
    for(const j of signs)for(const k of signs){
      const gait=(j*step*.11-.38*hop)*k;
      shape(pose,red,j*.228,.458,k*.373,.127,.252,.153,gait);
      shape(pose,boot,j*.22,.233,k*.386+gait*.45,.096,.241,.096,-gait);
      shape(pose,boot,j*.22,.076,k*.386+.058+gait*.52,.106,.077,.151);
    }
    frame(head,0,1.209,.578,1,-.29+.1*step,.74*a.side+.12*swish,.1*step);head.premultiply(pose);
    shape(head,red,0,0,0,.445,.394,.385);
    for(const j of signs){
      const tilt=-j*(.365+.094*swish);
      shape(head,boot,j*.287,.376,.001,.221,.372,.137,.02,tilt,tips);
      if(near)shape(head,0xffac74,j*.278,.366,.058,.149,.257,.104,.02,tilt,tips);
      shape(head,snow,j*.243,-.129,.121,.187,.274,.196,-.31,-j*1.47,tips);
      if(near)gaze(j,.196,.052,.337);
    }
    shape(head,snow,0,-.123,.298,.236,.169,.265);
    shape(head,red,0,-.041,.357,.15,.122,.17);
    shape(head,black,0,-.062,.535,.107,.069,.069);
    shadow(a,5.1,6.4);
  }
  function owl(a,t,turn,near){
    const plumage=0xd0e3ef,bar=0x60687c;
    const beat=t*4.5+a.phase,flap=.79*sin(beat),glide=sin(t*1.61+a.phase);
    frame(pose,a.x+.93*glide,a.y+4.53+.5*glide+.22*cos(beat)+a.i*.96,
      -a.s+1.19*cos(t*1.61+a.phase),a.size,-.17,turn*.46,.25*glide);
    shape(pose,snow,0,0,0,.385,.45,.62);
    for(let i=-1;i<=1;i++)shape(pose,plumage,i*.153,-.171,-.716,.159,.088,.402,-.35);
    for(const j of signs){
      frame(joint,j*.247,.107,0,1,0,0,j*flap);joint.premultiply(pose);
      shape(joint,plumage,j*.64,0,0,.827,.16,.46);
      shape(joint,snow,j*.521,.023,.1,.682,.137,.38);
      for(let i=0;i<6;i++){
        const curl=j*(1.535+.042*i+.46*cos(beat));
        shape(joint,i===0||i===3?0x9daec6:snow,j*(1.45-i*.084),-.083,.234-i*.147,
          .159,.815-.044*i,.133,.025,-curl,tips);
      }
      if(near)for(let i=0;i<3;i++)shape(joint,bar,j*(.64+i*.185),.11,-.248,.055,.036,.126);
      shape(pose,bar,j*.209,-.27,.32,.083,.046,.073);
    }
    frame(head,0,.318,.342,1,-.08-.1*glide,turn*.39,-.17*glide);head.premultiply(pose);
    shape(head,snow,0,0,0,.436,.411,.392);
    for(const j of signs){
      shape(head,0x95a0af,j*.167,.009,.31,.206,.208,.115);
      shape(head,ink,j*.165,-.01,.38,.134,.133,.081);
      shape(head,gold,j*.165,-.01,.412,.118,.116,.073);
      gaze(j,.165,-.01,.476,1.04);
      shape(head,snow,j*.172,.144,.352,.217,.079,.131,0,j*.16);
    }
    shape(head,black,0,-.118,.418,.081,.146,.087,.16,PI,tips);
    shadow(a,6.2,3.6);
  }
  function reindeer(a,t,turn,near){
    const buck=a.i===0,brown=buck?0x955036:0xbc6a39,hoof=0x3c2323;
    const nod=sin(t*2.51+a.phase),step=sin(t*3.47+a.phase);
    frame(pose,a.x,a.y+.019*abs(step),-a.s,a.size,0,turn*.7-.63*a.side,.015*step);
    shape(pose,brown,0,1.028,0,.414,.471,.895);
    shape(pose,milk,0,.891,.047,.369,.319,.73);
    shape(pose,snow,0,1.24,-.855,.119,.126,.212,.535);
    for(const j of signs)for(const k of signs){
      const lift=max(0,step*j*k);
      const stride=.14*lift;
      shape(pose,brown,j*.236,.812,k*.543,.155,.383,.231);
      shape(pose,hoof,j*.236,.405+stride,k*.547+stride,.081,.396,.096,-stride);
      shape(pose,hoof,j*.236,.089+stride,k*.547+.056+stride,.108,.098,.165);
    }
    shape(pose,brown,0,1.463,.59,.32,.65,.34,.473);
    shape(pose,milk,0,1.44,.788,.264,.537,.269,.482);
    shape(pose,scarlet,0,1.683,.742,.347,.104,.372,.482);
    shape(pose,gold,0,1.455,1.08,.126,.129,.134);
    if(near)shape(pose,hoof,0,1.399,1.185,.041,.039,.025);
    frame(head,0,2.012+.059*nod,.862,1,-.275+.105*nod,.67*a.side+.142*step,.041*nod);head.premultiply(pose);
    shape(head,brown,0,0,0,.353,.361,.397);
    shape(head,milk,0,-.123,.363,.268,.205,.315);
    shape(head,hoof,0,-.027,.586,.163,.109,.105);
    for(const j of signs){
      const tilt=-j*(1.063+.17*nod);
      shape(head,brown,j*.366,.172,-.011,.141,.31,.107,.05,tilt,tips);
      if(near){
        shape(head,0xeeab8a,j*.36,.18,.055,.081,.188,.064,.05,tilt,tips);
        gaze(j,.203,.055,.31);
      }
      if(buck){
        shape(head,milk,j*.294,.487,0,.061,.373,.067,-.14,-j*.44);
        shape(head,milk,j*.563,.847,-.06,.053,.33,.061,-.039,-j*.681);
        for(let i=0;i<3;i++)shape(head,milk,j*(.225+.172*i),.717+i*.172,-.028,.043,.201,.049,.113,j*.13);
      }
    }
    shadow(a,6.5,7.4);
  }
  const species={
    bear:[bear,.92,1.56],penguin:[penguin,.72,.96],fox:[fox,.72,1.11],
    owl:[owl,0,1.42],reindeer:[reindeer,1.12,1.58]
  };
  root.userData.update=(f,d,t)=>{
    currentCamera=camera;
    points.length=bodies.count=tips.count=shadows.count=0;
    const cx=lake?0:route.x(d),cy=lake?0:route.y(d);
    if(lake)root.position.z=d;
    for(const g of groups){
      const gap=g.s-d;
      if(gap< -29||gap>(mobile?67:88))continue;
      const [draw,height,radius]=species[g.kind];
      for(const a of g.animals){
        const turn=a.heading-a.side*(.27+.73*min(1,max(0,1-(a.s-d)/20)));
        if(g.fledAt!=null){
          const age=max(0,t-g.fledAt-a.i*.079),pivot=min(1,age/.34);
          const bird=g.kind==='owl',small=g.kind==='penguin';
          const run=min(1,age/(small?1.8:1.38)),stride=run*run*(3-2*run);
          const height=bird?age*6.4:.175*abs(sin(age*9))*sin(run*PI);
          // The animal models have different local forward axes.
          const outward={fox:3.09,penguin:2.43,bear:2.01,owl:3.35,reindeer:3.14}[g.kind]*a.side;
          const x=a.x+a.side*stride*(small?3.1:bird?11:lake?7:4.6);
          const y=lake||bird?a.y:ground(a.s,x-route.x(a.s));
          draw({...a,x,y:y+height},t+run*(small?1.9:3.3),turn+(outward-turn)*pivot,gap<36);
          continue;
        }
        draw(a,t,turn,gap<36);
        const h=head.elements;
        const p=pose.elements;
        points.push({id:g.id,kind:g.kind,family:g,time:t,x:.65*p[12]+.35*h[12]-cx,
          y:.65*(p[13]+height*a.size)+.35*h[13]-cy,
          z:d+.65*p[14]+.35*h[14],r:radius*a.size});
      }
    }
    root.visible=bodies.count>0;
    if(root.visible){
      bodies.instanceColor.needsUpdate=bodies.instanceMatrix.needsUpdate=shadows.instanceMatrix.needsUpdate=true;
      if(tips.count)tips.instanceColor.needsUpdate=tips.instanceMatrix.needsUpdate=true;
    }
  };
  return root;
};
})();
