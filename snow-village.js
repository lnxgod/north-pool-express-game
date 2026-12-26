// North Pool Express • Christmas Eve at the crossing
window.buildSnowVillage = function buildSnowVillage(T, scene, morning = false) {
  const group = new T.Group(); group.name='Frostbridge';scene.add(group);
  const {sin,cos,PI,abs,min,max,sqrt,atan2,hypot}=Math, half=PI*.5,turn=2*PI;
  const v=(...p)=>new T.Vector3(...p),col=(c,k=1)=>new T.Color(c).multiplyScalar(k);
  const obstacles=[],bounds=[-14,-21.4,14,5],points={switch:[-4,1.08,-16.8]};
  const block=(x,z,w,d)=>obstacles.push([x-w*.5,z-d*.5,x+w*.5,z+d*.5]);
  let seed=90812;
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const pick=a=>a[Math.floor(rnd()*a.length)];
  function texture(w,h,draw){
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    draw(canvas.getContext('2d'),w,h);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return map;
  }
  const softTex=texture(128,128,g=>{
    const a=g.createRadialGradient(64,64,0,64,64,64);
    for(const [u,c] of [[0,'ff'],[.22,'c2'],[.6,'30'],[1,'00']])a.addColorStop(u,'#ffffff'+c);
    g.fillStyle=a;g.fillRect(0,0,128,128);
  });
  const finish=texture(512,256,(g,w,h)=>{
    g.fillStyle='#e3e3e3';g.fillRect(0,0,w,h);
    for(let j=0;j<1900;j++){
      const y=rnd()*h,x=rnd()*w;
      g.strokeStyle=rnd()<.55?'#230b0418':'#ffffff85';
      g.lineWidth=.2+rnd()**2*1.6;
      g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+45,y+sin(y)*3,x+84,y+2);g.stroke();
    }
  });
  function basic(options={}){return new T.MeshBasicMaterial(options)}
  function lit(options={}){return new T.MeshStandardMaterial({roughness:.75,envMapIntensity:.157,...options})}
  const paint=lit(),planks=lit({map:finish,bumpMap:finish,bumpScale:.009,roughness:.5}),
    metal=lit({roughness:.287,metalness:.77,envMapIntensity:.83}),
    flat=basic(),shadow=basic({map:softTex,transparent:true,depthWrite:false}),
    glare=basic({map:softTex,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
  const tint=(m,c,k)=>({m,c:col(c,k)}),dye=c=>tint(paint,c),wood=c=>tint(planks,c),
    glow=(c,k=1)=>tint(flat,c,k);
  const snow=dye(0xe0efff),edge=dye(0xbacfe5),spruce=dye(0x104338),
    evergreen=dye(0x153c3b),red=dye(0xd61523),claret=wood(0x9c2733),walnut=wood(0x613126),
    honey=wood(0xab6239),oak=wood(0x7c4833),ivory=dye(0xffe5af),bronze=tint(metal,0xeb984a),
    gold=tint(metal,0xffcd68),iron=tint(metal,0x34374b),ink=dye(0x161d2b),dark=wood(0x282435),
    warmth=morning?.58:1,warm=glow(0xffac57,2.05*warmth),litPane=glow(0xffbd7a,1.54*warmth),
    hot=glow(0xffcd89,4.8*warmth),amber=tint(glare,0xff922c,.47*warmth),shade=tint(shadow,0x0c1329);
  const cube=new T.BoxGeometry(),face=new T.PlaneGeometry(),sphere=new T.SphereGeometry(1,12,8),
    small=new T.SphereGeometry(1,7,5),pip=new T.IcosahedronGeometry(1,0),
    cylinder=new T.CylinderGeometry(1,1,1,12),cone=new T.ConeGeometry(1,1,9),
    collar=new T.CylinderGeometry(.63,1,1,12),hoop=new T.TorusGeometry(1,.065,6,32);
  const pools=new Map(),tmp=new T.Object3D(),world=new T.Matrix4();
  let basis=new T.Matrix4(),parent=group;
  function instance(g,m,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
    tmp.position.set(x,y,z);tmp.scale.set(sx,sy,sz);
    if(rx?.isQuaternion)tmp.quaternion.copy(rx);else tmp.rotation.set(rx,ry,rz,'YXZ');
    tmp.updateMatrix();world.multiplyMatrices(basis,tmp.matrix);
    const key=g.id+':'+m.m.id+':'+parent.id;
    if(!pools.has(key))pools.set(key,{parent,g,m:m.m,data:[]});
    pools.get(key).data.push([world.clone(),m.c]);
  }
  function at(x,y,z,a,fn){
    const prev=basis;
    basis=prev.clone().multiply(new T.Matrix4().makeRotationY(a).setPosition(x,y,z));
    fn();basis=prev;
  }
  function moveable(x,y,z,fn){
    const old=parent,prev=basis,obj=new T.Group();parent.add(obj);
    basis.clone().multiply(new T.Matrix4().makeTranslation(x,y,z)).decompose(obj.position,obj.quaternion,obj.scale);
    parent=obj;basis=new T.Matrix4();fn();basis=prev;parent=old;return obj;
  }
  const box=(...a)=>instance(cube,...a),pole=(m,x,y,z,d,h,...a)=>instance(cylinder,m,x,y,z,d,h,d,...a),
    ball=(m,x,y,z,d,h=d,e=d)=>instance(d<.05?pip:d<.26?small:sphere,m,x,y,z,d,h,e),
    ring=(m,x,y,z,d,rx=0)=>instance(hoop,m,x,y,z,d,d,d,rx),
    patch=(x,z,w,d,m=shade,y=.008)=>instance(face,m,x,y,z,w,d,1,-half);
  function beam(m,a,b,d,e=d){
    const dir=v(...b).sub(v(...a));
    box(m,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,d,dir.length(),e,
       new T.Quaternion().setFromUnitVectors(v(0,1,0),dir.normalize()));
  }
  function light(c,k,x,y,z,limit){
    const l=new T.PointLight(c,k*warmth,limit,1.86);l.position.set(x,y,z);group.add(l);return l;
  }
  function halo(x,y,z,d,m=amber){
    instance(face,m,x,y,z,d,d,1);instance(face,m,x,y,z,d,d,1,0,half);
  }
  function bow(x,y,z,s){
    for(let d of [-1,1]){
      instance(small,red,x+d*s*.55,y+s*.11,z,s*.607,s*.413,s*.202,0,0,d*.27);
      box(red,x+d*s*.32,y-s*.676,z,s*.392,s*1.35,s*.115,0,0,d*.36);
    }
    ball(red,x,y,z,s*.282);
    ball(gold,x,y,z+s*.239,s*.119);
  }
  function swag(x,y,z,width,sag){
    const n=Math.round(width/.155);
    for(let i=0;i<=n;i++){
      const u=i/n,a=x+(u-.5)*width,b=y-sag*sin(u*PI);
      instance(small,i%2?spruce:evergreen,a,b,z,.181,.084,.121,0,0,.53*cos(i*4));
      if(i%3===0)ball(i%2?red:bronze,a,b-.068,z+.057,.058);
      if(i%2)ball(hot,a,b-.016,z+.125,.026);
      if(!(i%4))ball(snow,a,b+.061,z,.178,.04,.085);
    }
    bow(x,y-sag,z+.132,.202);
  }

  // A continuous sky sphere. A lunar disc, glowing haze, clouds and star
  // fields are evaluated in view direction so the sky has no parallax.
  const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
    uniforms:{clock:{value:0},sunrise:{value:morning?1:0}},
    vertexShader:`varying vec3 dir;
      void main(){dir=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
    fragmentShader:`
      varying vec3 dir;uniform float clock,sunrise;
      float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1139,.1379));a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);}
      float n(vec2 p){
        vec2 k=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(k),hash(k+vec2(1,0)),f.x),mix(hash(k+vec2(0,1)),hash(k+1.),f.x),f.y);
      }
      float cloud(vec2 p){return n(p)*.57+n(p*2.3)*.25+n(p*5.5)*.13+n(p*12.)*.05;}
      float stars(vec2 p,float seed){
        vec2 u=floor(p); float s=hash(u+seed); vec2 f=fract(p)-vec2(.25+hash(u+.41)*.5,.25+hash(u+.05)*.5);
        return smoothstep(.75,1.,s)*exp(-length(f)*18.)*(.76+.22*sin(s*85.+clock*1.48));}
      void main(){
        vec3 ray=normalize(dir);
        float h=max(0.,ray.y),a=atan(ray.x,-ray.z);
        vec2 u=vec2(a,h*1.14);
        vec3 sky=mix(vec3(.103,.193,.37),vec3(.002,.009,.04),1.-exp(-h*6.));
        vec3 dawn=mix(vec3(1.8,.65,.33),vec3(.17,.53,.92),smoothstep(.035,.56,h));
        sky=mix(sky,dawn,sunrise);
        sky+=vec3(.72,.89,1.16)*(stars(u*105.,.81)+stars(u*60.,.93)*1.41)*(1.-sunrise)*smoothstep(.04,.28,h);
        vec3 axis=normalize(vec3(.303,.391,-1.));
        float m=length(axis-ray);
        vec3 moon=mix(vec3(.63,.82,1.),vec3(1.,.77,.47),sunrise);
        sky+=moon*(.058*exp(-m*4.)+.39*exp(-m*17.)+1.4*exp(-m*56.));
        sky+=moon*(1.-smoothstep(.042,.0435,m))*(1.44-.63*cloud(u*126.)+sunrise*4.);
        vec2 layer=u*vec2(4.,15.)+clock*.003;
        float fog=smoothstep(.35,.81,cloud(layer))*(1.-smoothstep(.09,.58,h))*.67;
        sky+=mix(vec3(.085,.137,.231),vec3(.73,.525,.41),sunrise)*fog;
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`});
  const dome=new T.Mesh(new T.SphereGeometry(1,24,16),skyMat);
  dome.frustumCulled=false;dome.renderOrder=-50;group.add(dome);

  // Three receding ranges with eroded ridges and snow lines.
  function ridge(layer){
    const p=[],colors=[],indices=[],cols=148,rows=16;
    const near=layer*11+48;
    for(let i=0;i<=cols;i++){
      const x=(i/cols-.5)*190;
      const height=9+layer*3.6+sin(x*.192+layer*3)*3.1+cos(x*.428-layer*5)*1.43+rnd()*1.21;
      for(let j=0;j<=rows;j++){
        const t=j/rows,f=t*t,y=(height+1)*t-1+(rnd()-.5)*.92;
        const z=-near-10*t+(sin(x*.427+t*2)+sin(.83*x+layer*6))*(.42+1.1*t)+rnd()*.74;
        p.push(x,y,z);
        const c=col(morning?0x917a8a:0x142848,1+.19*layer);
        const cap=max(0,min(1,(f+sin(x*.91)*.16+rnd()*.16-.45)*1.83));
        c.lerp(col(morning?0xffd2ba:0x7797bc),cap*(.34+.19*layer));
        c.multiplyScalar(.72+.44*rnd()+.12*cos(x*1.37+t*4));colors.push(c.r,c.g,c.b);
        if(i&&j){const id=i*(rows+1)+j;indices.push(id-rows-2,id-1,id,id-rows-2,id,id-rows-1)}
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);group.add(new T.Mesh(geo,basic({side:T.DoubleSide,vertexColors:true})));
  }
  for(let j=0;j<3;j++)ridge(j);
  box(edge,0,-.4,-45,148,.689,27.8);
  box(edge,0,-.374,-7.32,146,.681,28.1);
  // Frost runs below the crossing and wooden sleepers, clear of the rails.
  box(edge,0,-.39,-26.28,146,.64,9.82);
  box(edge,0,-.411,25.66,146,.704,38.0);
  // Rough snow and slushy paving. Packed areas catch the lanterns.
  const powder=texture(512,512,(g,w,h)=>{
    const data=g.createImageData(w,h);
    for(let i=0;i<w*h;i++){
      const x=i%w,y=i/w|0;
      const a=202+48*rnd()+8*sin(x*.16+y*.08)+9*cos(y*.13+sin(.041*x)*2.5);
      data.data.set([a,a,a,255],i*4);
    }
    g.putImageData(data,0,0);
  });
  const road=texture(512,512,(g,w,h)=>{
    g.fillStyle='#5b7190';g.fillRect(0,0,w,h);
    for(let y=0;y<16;y++)for(let x=-1;x<8;x++){
      const a=111+rnd()*57;
      g.fillStyle='rgb('+a+','+(a+17)+','+(a+40)+')';
      g.beginPath();g.roundRect(x*64+(y%2)*32+1,y*32+1,62,30,3+rnd()*3);g.fill();
    }
    for(let j=0;j<6650;j++){
      g.fillStyle=j%7?'#eefaff11':'#c2dfff5e';
      g.beginPath();g.arc(rnd()*w,rnd()*h,.35+rnd()**4*6.8,0,turn);g.fill();
    }
  });
  const frost=tint(lit({map:powder,bumpMap:powder,bumpScale:.021,roughness:.79}),0xd5e9fe);
  const pavers=tint(lit({map:road,bumpMap:road,bumpScale:.025,roughness:.245}),0xcdd6eb);
  for(let i=-4;i<=4;i++)for(let j=0;j<7;j++){
    const x=i*6,z=-18.4+j*6;
    instance(face,frost,x,-.01,z,6,6,1,-half);
  }
  for(let i=0;i<5;i++)instance(face,pavers,0,-.004,-19.67+i*3.46,3.72,3.46,1,-half);
  for(const s of [-1,1]){
    for(let k=0;k<4;k++)instance(face,pavers,s*(3.66+k*3.6),-.004,-18.7,3.15,3.6,1,-half,half);
    for(let k=0;k<20;k++){
      const x=s*(2.08+rnd()*.31),z=-16.35+k*.52;
      if(s<0&&z> -15.25&&z< -11.61||s>0&&z> -11.46&&z< -8.48)continue;
      ball(frost,x,-.066,z,.469+rnd()*.21,.19+rnd()*.178,.39+rnd()*.352);
      if(!(k%2))ball(snow,x-.257*s,-.038,z+.19,.213,.128,.283);
    }
    for(let k=0;k<25;k++)ball(frost,s*(2.17+k*.521),-.145,-20.695,.541,.249+rnd()*.132,.399);
  }
  // Gabled houses. The front faces local +Z. Side walls have their own
  // recessed bays so the village reads from both the train and the porch.
  const gableShape=new T.Shape();gableShape.moveTo(-.5,0);gableShape.lineTo(.5,0);gableShape.lineTo(0,1);gableShape.closePath();
  const gable=new T.ShapeGeometry(gableShape),cerulean=wood(0x346977),siding=[claret,cerulean,wood(0x94715c),oak,wood(0x446565)];
  const chimneys=[];
  function windowAt(x,y,z,w,h,fancy){
    const glass=pick([litPane,warm,warm,glow(0xe8944a,.97*warmth)]);
    box(ink,x,y,z,w+.21,h+.19,.12);
    box(glass,x,y,z+.07,w,h,.04);
    for(const s of [-1,1]){
      box(honey,x+s*(w+.09)*.5,y,z+.132,.099,h+.23,.105);
      box(honey,x,y+s*(h+.095)*.5,z+.13,w+.22,.098,.133);
      if(fancy){
        box(claret,x+s*(w*.5+.234),y,z+.015,.211,h+.12,.087);
        box(ink,x+w*s*.28,y,z+.134,.029,h,.063);
      }
    }
    box(edge,x,y+h*.5+.156,z+.115,w+.37,.116,.27);
    box(walnut,x,y-h*.5-.119,z+.148,w+.389,.086,.265);
    box(walnut,x,y,z+.149,.049,h,.081);
    box(walnut,x,y+h*.105,z+.149,w,.054,.081);
    instance(face,amber,x,y,z+.205,w*1.95,h*1.73,1);
    if(fancy)swag(x,y-h*.5-.068,z+.242,w+.26,.128);
  }
  function roof(w,h,d,rise,m=walnut,detail=true){
    const pitch=atan2(rise,w*.5),l=hypot(rise,w*.5);
    for(let s of [-1,1]){
      instance(gable,m,0,h,s*(d*.5+.002),w,rise,1,0,s<0?PI:0);
      box(dark,s*w*.25,h+rise*.5,0,l+.61,.181,d+.85,0,0,-pitch*s);
      box(snow,s*w*.25,h+rise*.5+.112,0,l+.609,.182,d+.8,0,0,-pitch*s);
      box(honey,s*w*.25,h+rise*.5,d*.5+.407,l+.734,.22,.133,0,0,-pitch*s);
      if(detail){
        for(let j=0;j<=13;j++){
          const u=j/13,px=s*(u*w*.54),py=h+rise*(1-1.08*u);
          ball(j%4?hot:warm,px,py-.088,d*.5+.501,.034);
          if(j>7){
            const len=.085+.292*rnd();
            instance(cone,edge,px,py-.13-len*.5,d*.5+.468,.044,len,.044,PI);
          }
          ball(snow,s*(w*.5+.206),h+.015,d*(u-.5),.235,.122,.437);
        }
      }
    }
    box(snow,0,h+rise+.149,0,.243,.181,d+.801);
  }
  function chimney(x,y,z){
    box(walnut,x,y-1.291,z,.689,2.582,.837);
    box(dark,x,y-.128,z,.852,.248,1.007);
    box(snow,x,y+.042,z,.874,.149,1.021);
    pole(iron,x,y+.133,z,.227,.271);
    chimneys.push(v(x,y+.25,z).applyMatrix4(basis));
  }
  function wreath(x,y,z,size){
    ring(evergreen,x,y,z,size);
    for(let i=0;i<18;i++){
      const a=i*turn/18,px=x+size*sin(a),py=y+size*cos(a);
      ball(i%2?spruce:evergreen,px,py,z,size*.299,size*.29,size*.194);
      if(i%2)ball(i%3?hot:red,px,py,z+size*.182,size*.104);
    }
    bow(x,y-size*.95,z+.079,size*.64);
  }
  function cabin(x,z,yaw,w,d,h,fancy){
    const wall=pick(siding),top=2.21+rnd()*.58;
    at(x,0,z,yaw,()=>{
      box(wall,0,h*.5,0,w,h,d);
      box(dark,0,.236,0,w+.16,.482,d+.16);
      const levels=h>4.35?[1.54,h-1.28]:[1.578];
      for(const sign of [-1,1]){
        box(walnut,sign*(w*.5-.016),h*.5,0,.171,h,d+.18);
        box(honey,sign*(w*.5-.088),h*.5,d*.5+.04,.209,h,.152);
        for(const y of levels){
          windowAt(sign*w*.317,y,d*.5+.071,1.03,1.301,fancy);
          if(fancy)at(sign*(w*.5+.068),y,0,sign*half,()=>{
            for(let j of [-1,1])windowAt(j*d*.239,0,0,.828,1.14,false);
          });
        }
        if(fancy){
          for(let j=0;j<6;j++)ball(frost,sign*(1.2+.344*j),-.16,d*.5+.202,.489,.411+rnd()*.221,.458);
        }
      }
      box(ink,0,1.188,d*.5+.093,1.332,2.376,.193);
      box(claret,0,1.102,d*.5+.212,1.089,2.204,.109);
      box(warm,0,1.812,d*.5+.275,.693,.412,.051);
      box(ink,0,1.809,d*.5+.301,.041,.44,.036);
      ball(gold,.397,.937,d*.5+.311,.076);
      if(fancy){
        wreath(0,1.305,d*.5+.317,.291);
        box(honey,0,2.491,d*.5+.468,1.821,.177,1.333,.13);
        box(snow,0,2.611,d*.5+.465,1.846,.149,1.332,.13);
        for(let j=0;j<3;j++)box(edge,0,.052+j*.068,d*.5+.886-j*.287,1.739-j*.129,.129+j*.081,.381);
        for(let y=.638;y<h;y+=.23)box(wall,0,y,d*.5+.016,w-.26,.211,.051);
      }
      if(levels.length>1)windowAt(0,h-1.31,d*.5+.071,.893,1.128,false);
      roof(w,h,d,top,wall,fancy);
      windowAt(0,h+.68,d*.5+.028,.934,.942,false);
      if(fancy)chimney(w*.288,h+top+.489,-.42);
      else box(ink,w*.283,h+top-.697,0,.47,2.12,.659);
    });
  }
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const z=-13.19+7.24*i,w=5.9+rnd()*.44,h=(s===1)===(i===0)?5.41:3.186;
      cabin(12.53*s,z,-s*half,w,4.835,h,true);
      block(12.245*s,z,5.76,w+.264);
      patch(9.911*s,z,4.591,w+1.828);
    }
    for(let k=0;k<4;k++)cabin(s*(19.6+rnd()*4),5.38-k*6.373,-s*half,5.385,4.34,3.331+1.68*rnd(),false);
  }
  for(let j=-4;j<=4;j++)cabin(j*7.788,16+rnd()*3.51,PI,6.09,4.53,3.235+rnd()*2.88,false);
  for(let j=-5;j<=5;j++){
    if(j===-1||j===-2)continue;
    cabin(j*7.76,-37.8-rnd()*2.671,0,6.48,5.927,3.653+rnd()*2.46,false);
  }
  const dial=texture(384,384,(g,w,h)=>{
    const back=g.createRadialGradient(192,192,5,192,192,190);
    back.addColorStop(0,'#ffebad');back.addColorStop(.78,'#ffba68');back.addColorStop(1,'#b14e18');
    g.fillStyle=back;g.fillRect(0,0,w,h);g.save();g.translate(192,192);
    g.strokeStyle=g.fillStyle='#2c130d';g.font='bold 34px Georgia';g.textAlign='center';g.textBaseline='middle';
    for(let i=0;i<60;i++){
      g.fillRect(-1.75,-174,3,i%5?9:18);
      if(!(i%5))g.fillText(['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][i/5],0,-129);
      g.rotate(PI/30);
    }
    for(let r of [94,100,177]){g.beginPath();g.arc(0,0,r,0,turn);g.lineWidth=3;g.stroke()}
    g.beginPath();g.arc(0,0,12,0,turn);g.fill();
    for(let a of [0,-.20]){
      g.rotate(a);g.fillRect(-4,-152,8,176);g.rotate(-a);
    }g.restore();
  });
  const dialMat=tint(basic({map:dial}),0xffffff,2.18);
  // The station tower sits well beyond the railway's far rail.
  at(-10.4,0,-36.61,0,()=>{
    box(oak,0,5.96,0,4.51,11.92,4.51);
    for(let h of [4.83,7.75,11.86]){
      box(walnut,0,h,0,5.057,.339,5.057);
      box(snow,0,h+.193,0,5.116,.157,5.119);
    }
    for(let j=0;j<4;j++)at(0,0,0,half*j,()=>{
      for(let s of [-1,1]){
        box(honey,s*1.946,6.01,2.298,.298,11.683,.204);
        windowAt(s*.631,6.282,2.341,.83,1.912,false);
      }
      instance(new T.CircleGeometry(1,48),dialMat,0,9.93,2.278,1.462,1.462,1);
      ring(bronze,0,9.93,2.309,1.452);
      swag(0,11.81,2.672,4.591,.324);
    });
    const cap=new T.ConeGeometry(1,1,4);
    instance(cap,cerulean,0,14.143,0,3.546,4.364,3.546,0,PI/4);
    instance(cap,snow,0,14.268,0,3.536,4.353,3.536,0,PI/4);
    pole(gold,0,16.37,0,.041,1.313);ball(hot,0,16.81,0,.18);
    for(let j of [-1,1]){
      box(walnut,j*4.441,2.39,0,4.45,4.78,4.5);
      for(let k=0;k<3;k++)windowAt(j*(3.09+k*1.261),2.69,2.3,.88,2.57,false);
      at(j*4.441,0,0,0,()=>roof(4.419,4.746,5.001,1.652));
    }
    box(walnut,0,3.251,2.971,14.237,.272,3.082,.179);
    box(snow,0,3.386,2.971,14.274,.198,3.135,.179);
    for(let j=-3;j<=3;j++){
      pole(iron,j*2.279,1.503,4.161,.082,3.018);
      if(j<3)swag((j+.5)*2.279,2.944,4.262,2.279,.29);
    }
  });

  function lantern(x,y,z,s){
    instance(collar,iron,x,y+.483*s,z,.466*s,.271*s,.466*s);
    instance(collar,snow,x,y+.548*s,z,.436*s,.211*s,.436*s);
    ball(gold,x,y+.701*s,z,.078*s);
    instance(collar,hot,x,y,z,.281*s,.665*s,.281*s,PI);
    for(let j=0;j<6;j++){
      const a=turn*j/6;
      beam(iron,[x+.184*s*sin(a),y-.337*s,z+.184*s*cos(a)],[x+.298*s*sin(a),y+.337*s,z+.298*s*cos(a)],.034*s);
    }
    for(let d of [-1,1])pole(bronze,x,y+d*.335*s,z,(.263+d*.052)*s,.083*s);
    halo(x,y,z,2.85*s);
  }
  function streetLamp(x,z,live=true){
    block(x,z,.504,.504);patch(x,z,1.741,1.738);
    pole(iron,x,1.46,z,.081,2.914);pole(iron,x,.366,z,.147,.73);
    for(let [y,d] of [[.092,.261],[.227,.203],[.692,.19],[.841,.144],[1.989,.132],[2.474,.124],[2.61,.194]]){
      pole(y===.092?iron:bronze,x,y,z,d,.078);
    }
    instance(collar,iron,x,.766,z,.178,.2,.178);
    lantern(x,3.029,z,1);
    for(let rot of [0,PI])at(x,2.488,z,rot,()=>bow(0,0,.124,.292));
    if(live)light(0xffb958,14.61,x,2.838,z,8.19);
    patch(x,z,6.44,6.44,tint(glare,0xff9e46,.152*warmth));
  }
  function fence(x,z,width,a=0){
    at(x,0,z,a,()=>{
      for(let s of [-1,1]){
        box(walnut,0,.592+s*.279,0,width,.103,.091);
        box(snow,0,.648+s*.279,0,width,.054,.145);
      }
      const count=Math.ceil(width/.271);
      for(let j=0;j<=count;j++){
        const px=(j/count-.5)*width;
        if(j===0||j===count||j===Math.floor(count*.5)){
          box(oak,px,.596,0,.201,1.192,.217);
          box(walnut,px,1.203,0,.275,.128,.296);
          ball(snow,px,1.299,0,.184,.114,.187);
        }else{
          box(honey,px,.509,.068,.143,1.018,.082);
          ball(snow,px,1.025,.062,.092,.065,.098);
        }
      }
      for(let j=0;j<width/.56;j++)ball(frost,-width*.5+j*.56,-.113,0,.549,.342+rnd()*.178,.428);
    });
    block(x,z,abs(cos(a))*width+.221,abs(sin(a))*width+.221);
  }
  // This skin is hollow. Bedroom walls, window planes, door hinge and
  // threshold remain entirely inside the game's existing room volume.
  at(0,0,.25,PI,()=>{
    roof(9.27,3.886,8.729,2.53,cerulean,true);
    chimney(2.764,6.228,-1.746);
    for(let s of [-1,1]){
      box(cerulean,s*2.748,1.95,4.358,3.632,3.9,.149);
      box(cerulean,s*4.611,1.95,0,.132,3.9,8.657);
      for(let i=0;i<17;i++){
        const y=.141+.223*i;
        box(cerulean,s*2.748,y,4.448,3.63,.215,.051);
        box(cerulean,s*4.688,y,0,.057,.212,8.676);
      }
      box(honey,s*4.519,1.97,4.403,.249,3.94,.267);
      box(walnut,s*.924,1.29,4.428,.18,2.58,.177);
      box(iron,s*1.229,1.987,4.609,.121,.079,.467);
      lantern(s*1.229,2.157,4.841,.603);
      windowAt(s*3.174,1.925,4.491,1.631,1.803,true);
      box(walnut,s*1.881,1.422,6.013,.141,2.844,.148);
      for(let y of [.18,.34,2.524])box(honey,s*1.881,y,6.013,.224,.101,.233);
      beam(honey,[1.881*s,2.161,6.013],[1.881*s,2.921,5.323],.102);
      for(let k=0;k<5;k++)ball(frost,s*(2.162+k*.552),-.02,4.667,.582,.24+rnd()*.127,.577);
      block(s*1.881,-5.763,.24,.24);
    }
    box(cerulean,0,3.227,4.362,1.866,1.385,.123);
    box(walnut,0,2.565,4.411,1.987,.123,.228);
    box(cerulean,0,1.95,-4.354,9.314,3.9,.139);
    box(walnut,0,3.048,5.309,4.68,.224,2.446,.167);
    box(snow,0,3.192,5.287,4.707,.163,2.446,.167);
    for(let j=0;j<10;j++)box(oak,0,-.044,4.389+.201*j,4.107,.088,.194);
    swag(0,2.814,6.478,4.282,.143);
    wreath(0,4.938,4.542,.661);
  });
  for(const [x,z,w] of [[-4.752,-2.645,1.93],[-4.752,3.12,1.9],[4.752,1.245,2.99]]){
    at(x,0,z,x<0?-half:half,()=>windowAt(0,2.06,0,w,2.12,false));
  }
  for(const s of [-1,1]){
    streetLamp(2.56*s,-8.042);
    streetLamp(2.77*s,-16.445);
    streetLamp(9.736*s,-17.161,false);
    fence(s*5.721,-6.472,6.118);
    fence(s*8.655,-2.97,6.338,half);
    fence(s*9.741,-20.677,7.221);
  }
  light(0xffbb6a,7.942,0,2.192,-5.186,5.48);

  // A wind-combed patch of spruce with drooping snow on each whorl.
  function pine(x,z,h,festive=false){
    const radius=h*.241;
    block(x,z,radius*1.376,radius*1.376);
    patch(x,z,radius*3.21,radius*3.21);
    pole(walnut,x,h*.229,z,h*.032,h*.454);
    for(let j=0;j<8;j++){
      const u=j/8,y=(u*.803+.115)*h,w=radius*(1-.934*u),count=Math.round(19-u*11);
      instance(cone,j%2?spruce:evergreen,x,y+h*.115,z,w,.342*h,w);
      instance(cone,edge,x,y+h*.148,z,w*.872,.304*h,w*.872);
      for(let i=0;i<count;i++){
        const a=i*turn/count+j*1.649,rad=w*(.77+.27*rnd()),px=x+rad*.774*sin(a),pz=z+rad*.774*cos(a);
        instance(cone,i%2?spruce:evergreen,px,y,pz,.204*rad,.638*rad,.208*rad,-.891,a);
        instance(small,snow,px,y+h*.019,pz,.185*rad,.095*rad,.383*rad,.391,a+.121*Math.sin(j*i));
        if(festive&&i%2===0){
          const tx=x+rad*sin(a),tz=z+rad*cos(a);
          ball(pick([red,red,bronze,gold]),tx,y-.033,tz,.077+rnd()*.066);
        }
      }
    }
    if(festive){
      for(let j=0;j<221;j++){
        const f=j/221,u=f*turn*9.3,d=radius*(1.099-.992*f);
        const px=x+d*sin(u),py=h*(.132+.779*f)+.079*sin(4*u),pz=z+d*cos(u);
        ball(j%7?hot:warm,px,py,pz,.034+rnd()*.018);
        if(j%5===0)halo(px,py,pz,.536);
      }
      for(let j=0;j<5;j++){
        const a=j*turn/5;
        instance(cone,hot,x+.203*sin(a),h+.221*cos(a),z,.135,.493,.11,0,0,-a);
      }
      halo(x,h,z,2.09);
    }
  }
  pine(5.96,-14.38,6.721,true);
  pine(-7.044,-8.663,4.575);
  pine(7.462,-7.784,4.038);
  pine(-7.253,-15.495,5.94,true);
  for(let s of [-1,1]){
    pine(s*7.008,-1.905,5.25);
    pine(s*7.317,3.794,6.228);
  }
  function forest(x,z,h){
    const w=h*.232;
    for(let j=0;j<4;j++){
      const y=j*h*.194,d=(1-.165*j)*w;
      instance(cone,evergreen,x,y+h*.118,z,d,.471*h,d);
      instance(cone,edge,x,y+h*.177,z,d*.836,.425*h,d*.836);
    }
  }
  for(let j=0;j<231;j++){
    const x=(rnd()-.5)*97;
    if(j<129)forest(x,-42-rnd()*5.374,3.02+rnd()*9.62);
    else if(j<190)forest(x,9.311+rnd()*15.13,3.74+rnd()*10.44);
    else forest((j%2?1:-1)*(17.3+rnd()*12.64),7-rnd()*25.32,4.02+rnd()*8.294);
  }
  // A pair of snowy waiting benches and a hand-knit scarf.
  function bench(x,z){
    at(x,0,z,PI,()=>{
      patch(0,0,3.07,1.521);
      for(let j=0;j<4;j++){
        box(oak,0,.438,-.281+j*.159,2.179,.094,.149);
        box(honey,0,.539+j*.154,-.331,.174+2,.125,.083,-.15);
      }
      for(let s of [-1,1]){
        for(let d of [-1,1])pole(iron,s*.878,.248,d*.207,.044,.496);
        box(iron,s*.937,.659,-.345,.069,.921,.064);
        box(iron,s*.938,.731,0,.078,.057,.703);
        pole(iron,s*.939,.547,.288,.04,.417);
        ball(gold,s*.94,.755,.29,.066);
      }
      box(snow,0,1.086,-.341,2.273,.076,.142);
      ball(frost,.587,.5,.007,.554,.076,.302);
    });
    block(x,z,2.26,.973);
  }
  bench(-6.621,-17.538);bench(8.025,-16.85);
  at(6.31,0,-8.24,-.612,()=>{
    patch(0,0,2.673,2.36);
    ball(frost,0,.5,0,.631,.661,.616);
    ball(snow,0,1.206,0,.491,.486,.491);
    ball(snow,0,1.881,0,.371);
    pole(red,0,1.562,0,.387,.15);box(red,.188,1.279,.428,.174,.59,.078,0,.352,.153);
    for(let k=0;k<3;k++)ball(ink,-.049,1.025+.173*k,.481,.035);
    for(let s of [-1,1]){
      ball(ink,s*.133,1.954,.349,.048);
      beam(walnut,[s*.332,1.267,0],[s*.959,1.764,.193],.047);
    }
    instance(cone,dye(0xfb7225),0,1.842,.472,.076,.319,.072,half);
    pole(ink,0,2.168,0,.477,.085);pole(ink,0,2.38,0,.299,.392);
    pole(red,0,2.252,0,.307,.102);ball(snow,0,2.583,0,.319,.064,.319);
  });
  block(6.31,-8.24,1.279,1.221);
  // A working railway semaphore. The control box and arm pivot separately.
  let arm,lever,signal,knob;
  const stopColor=col(0xff2010,4.9),goColor=col(0x37ff79,4.7);
  const lensMat=basic({color:stopColor});
  const signalLight=light(0xff3923,2.11,-3.75,3.15,-16.201,4.5);
  const haloSignal=basic({color:0xff381d,map:softTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.76});
  at(-4,0,-16.8,.502,()=>{
    patch(0,0,1.447,1.51);
    pole(iron,0,.194,0,.321,.359);
    pole(bronze,0,.413,0,.243,.091);
    pole(iron,0,2.243,0,.146,3.738);
    for(let h of [.54,1.48,2.675,3.78,4.033])pole(gold,0,h,0,.179,.058);
    for(let j=0;j<4;j++)pole(j%2?red:ivory,0,1.675+j*.239,0,.151,.231);
    ball(snow,0,4.077,0,.178,.087,.178);
    const enamel=tint(lit({metalness:.28,roughness:.32,envMapIntensity:.62}),0xcd2330);
    box(enamel,0,1.08,.132,.781,.788,.382);
    box(bronze,0,1.088,.336,.683,.623,.052);
    box(iron,0,1.088,.373,.602,.556,.042);
    box(enamel,0,1.518,.126,.893,.099,.488);
    box(snow,0,1.586,.126,.89,.054,.509);
    for(let s of [-1,1]){
      for(let j of [-1,1])ball(gold,s*.311,1.087+j*.278,.374,.026);
      pole(bronze,s*.15,1.018,.415,.102,.072,0,0,half);
      box(gold,s*.138,1.251,.397,.138,.034,.021);
    }
    lever=moveable(0,1.018,.415,()=>{
      for(let s of [-1,1])pole(gold,s*.113,.216,0,.024,.433);
      pole(honey,0,.421,0,.061,.415,0,0,half);
      for(let s of [-1,1])ball(bronze,s*.211,.42,0,.061);
    });
    lever.rotation.x=2.09;
    arm=moveable(0,3.579,.114,()=>{
      box(enamel,-.806,0,0,2.029,.296,.123);
      box(ivory,-1.528,0,.002,.212,.298,.13);
      for(let side of [-1,1])box(gold,-.849,side*.146,0,1.994,.021,.136);
      pole(iron,-.054,0,.055,.232,.189,half);
      pole(bronze,0,0,.176,.166,.125,half);
      ball(gold,0,0,.268,.081);
    });
    box(iron,0,3.035,.102,.68,.649,.302);
    pole(bronze,0,3.038,.265,.295,.195,half);
    pole(ink,0,3.038,.381,.256,.093,half);
    signal=new T.Mesh(sphere,lensMat);signal.scale.set(.22,.22,.097);
    signal.position.copy(v(0,3.038,.441).applyMatrix4(basis));group.add(signal);
    knob=new T.Mesh(face,haloSignal);knob.scale.set(1.648,1.648,1);
    knob.position.copy(v(0,3.038,.55).applyMatrix4(basis));knob.rotation.y=.502;group.add(knob);
  });
  block(-3.944,-16.695,.882,.84);
  const doorway=new T.Mesh(face,basic({color:0xffac58,side:T.DoubleSide}));
  doorway.position.set(0,1.256,-4.213);doorway.scale.set(1.768,2.515,1);doorway.visible=false;group.add(doorway);

  // Snow outside the house. Animate it on the GPU to avoid thousands of CPU
  // updates and uploads per frame. Depth testing keeps flakes behind walls.
  const flakes=new T.BufferGeometry(),coords=new Float32Array(5700*3);
  for(let i=0;i<coords.length;i+=3){
    coords[i]=(rnd()-.5)*49;coords[i+1]=rnd()*15;coords[i+2]=-41+rnd()*49;
  }
  flakes.setAttribute('position',new T.BufferAttribute(coords,3));
  const frostMat=new T.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{clock:skyMat.uniforms.clock},
    vertexShader:`
    uniform float clock;varying float weight;
    void main(){
      vec3 p=position;
      float k=fract(sin(p.x*54.42+p.z*42.23)*402.23);
      p.y=mod(p.y-clock*(.72+k*.75),15.);
      p.x+=sin(clock*.84+p.z+p.y*.19)*.58;
      p.z+=sin(p.x*3.+p.y*.25+clock*.71)*.26;
      vec4 eye=modelViewMatrix*vec4(p,1.);
      weight=(.35+.51*k)*smoothstep(.4,1.7,-eye.z);
      if(abs(p.x)<4.78&&p.z>=-4.22&&p.z<4.82)weight=0.;
      gl_PointSize=clamp((12.+25.*k)/max(.05,-eye.z),1.8,35.);
      gl_Position=projectionMatrix*eye;
    }`,
    fragmentShader:`
    varying float weight;
    void main(){
      vec2 p=gl_PointCoord-.5;
      float f=1.-smoothstep(.01,.5,length(p));
      gl_FragColor=vec4(vec3(.883,.924,1.),weight*f);
      #include <colorspace_fragment>
    }`});
  const flakesMesh=new T.Points(flakes,frostMat);flakesMesh.frustumCulled=false;group.add(flakesMesh);
  // Smoke over the eaves, pale against the dark night.
  const smoke=new T.InstancedMesh(face,basic({map:softTex,color:0xbfd1ec,opacity:.137,
    blending:T.AdditiveBlending,side:T.DoubleSide,transparent:true,depthWrite:false}),chimneys.length*20);
  smoke.frustumCulled=false;group.add(smoke);
  const gray=col(0xffffff);
  const moon=new T.DirectionalLight(morning?0xffccac:0xaccaff,morning?2.28:.92);
  moon.position.set(8,21,-29);moon.target.position.set(0,0,-10);moon.castShadow=true;
  Object.assign(moon.shadow.camera,{left:-19,right:19,top:17,bottom:-17,near:.2,far:63});
  moon.shadow.camera.updateProjectionMatrix();moon.shadow.bias=-.000317;moon.shadow.normalBias=.023;moon.shadow.mapSize.set(1024,1024);
  group.add(moon,moon.target,new T.HemisphereLight(morning?0xffe4da:0x83affc,morning?0xe3bc9f:0x596980,morning?1.54:.876));
  for(const {parent:root,g,m,data} of pools.values()){
    const mesh=new T.InstancedMesh(g,m,data.length);
    data.forEach(([pose,c],idx)=>{mesh.setMatrixAt(idx,pose);mesh.setColorAt(idx,c)});
    mesh.receiveShadow=!!m.isMeshStandardMaterial;
    mesh.castShadow=mesh.receiveShadow&&(g===cube||g===cone||g===cylinder);
    root.add(mesh);
  }
  pools.clear();
  let current=false,progress=0;
  function update(t,dt,status={}){
    skyMat.uniforms.clock.value=t;
    doorway.visible=!!status.roomHidden;
    const clear=!!status.green;
    progress=max(0,min(1,progress+(clear?1:-1)*dt/.82));
    const n=progress*progress*(3-2*progress);
    lever.rotation.x=2.09-n*1.58;arm.rotation.z=-n*.82;
    if(clear!==current){
      current=clear;
      lensMat.color.copy(clear?goColor:stopColor);
      signalLight.color.set(clear?0x32ff88:0xff2918);
      haloSignal.color.copy(signalLight.color);
    }
    signalLight.intensity=warmth*(2.39+.219*sin(t*3.29));
    haloSignal.opacity=.81+.164*sin(t*3.29);
    chimneys.forEach((pos,j)=>{
      for(let i=0;i<20;i++){
        const k=(i/20+t*.243+j*.17)%1;
        tmp.position.copy(pos);tmp.position.y+=k*2.743;tmp.position.x+=1.748*k*k+.22*sin(i+3*k);
        tmp.position.z+=.27*cos(i*3+k);
        tmp.rotation.set(0,i*half,0);tmp.scale.setScalar(.656+k*1.63);tmp.updateMatrix();
        smoke.setMatrixAt(i+j*20,tmp.matrix);smoke.setColorAt(i+j*20,gray.setScalar(1-k));
      }
    });
    smoke.instanceMatrix.needsUpdate=smoke.instanceColor.needsUpdate=true;
  }
  update(0,0);
  return {group,bounds,obstacles,points,update};
};
