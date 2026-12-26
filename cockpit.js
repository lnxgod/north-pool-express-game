// The North Pool Express. Model coordinates are metres from the driving position.
// Procedural materials and turned profiles keep both vehicles self-contained.
(() => {
  'use strict';
  const {PI,sin,cos,abs,min,max,pow}=Math, TAU=2*PI, Q=PI/2;
  const clamp=(n,a=0,b=1)=>max(a,min(b,n));
  function random(seed) {
    return ()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  }

  function painted(T,w,h,draw,linear=false) {
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    draw(c.getContext('2d'),w,h);
    const map=new T.CanvasTexture(c);
    map.anisotropy=4;
    if(!linear)map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.RepeatWrapping;
    return map;
  }

  // A surface field encoded for the standard material. Red controls height,
  // green controls roughness. The coarser pattern is a faint tint in the enamel.
  function surface(T,type) {
    const rnd=random(2514);
    return painted(T,512,512,(g,w,h)=>{
      const pixels=g.createImageData(w,h), data=pixels.data;
      for(let j=0;j<h;j++){
        const stripe=(rnd()-.5)*11, v=TAU*j/h;
        for(let i=0;i<w;i++){
          const offset=4*(j*w+i), u=TAU*i/w;
          const grain=(rnd()-.5)+(rnd()-.5)*.47;
          const age=sin(9*u+sin(15*v))+cos(4*v+cos(u*5)+sin(v*9))+cos(u*18+cos(v*19));
          if(type==='walnut'){
            const curl=6*sin(u+v*2)+3*cos(9*v+sin(3*u))+sin(41*v+sin(6*u));
            const ring=sin(94*v+curl*3)+.53*sin(148*v+7*curl)+.22*sin(203*v+3*curl);
            data[offset]=110+14*ring+12*age+grain*15;
            data[offset+1]=43+7*ring+6*age+grain*10;
            data[offset+2]=17+3*ring+3*age+grain*8;
          } else if(type==='leather'){
            data[offset]=129+grain*115+9*age;
            data[offset+1]=170+56*grain+8*age;
            data[offset+2]=142;
          } else {
            const n=grain*36+age*9+stripe;
            data[offset]=174+n;
            data[offset+1]=168+grain*86+age*13+stripe;
            data[offset+2]=177+n;
          }
          data[offset+3]=255;
        }
      }
      g.putImageData(pixels,0,0);
      if(type==='metal') {
        for(let i=0;i<1350;i++) {
          const x=rnd()*w, y=rnd()*h;
          g.strokeStyle=rnd()<.44?'#6a614c':'#dee2e6';
          g.lineWidth=.24+rnd()*.8;
          g.beginPath();g.moveTo(x,y);g.lineTo(x+pow(rnd(),4)*52,y+rnd()*5-2.5);g.stroke();
        }
      }
    },type!=='walnut');
  }

  function face(T,compass) {
    return painted(T,512,512,(ctx,w,h)=>{
      const ink=compass?'#fcdf94':'#291c15', accent=compass?'#e49255':'#9e2516';
      const grad=ctx.createRadialGradient(190,116,29,256,256,255);
      grad.addColorStop(0,compass?'#1d4657':'#fff5da');
      grad.addColorStop(.73,compass?'#122639':'#edcf8d');
      grad.addColorStop(1,compass?'#040b16':'#79603a');
      ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
      ctx.translate(256,256);
      const ring=(r,lw,col=ink)=>{
        ctx.strokeStyle=col;ctx.lineWidth=lw;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.stroke();
      };
      const label=(x,y,t,size,color=ink)=>{
        ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;
        ctx.font='bold '+size+'px Georgia, serif';ctx.fillText(t,x,y);
      };
      ring(239,4);ring(232,1.4);ring(186,2.3);ring(99,1.5);
      const count=compass?96:60;
      for(let i=0;i<=(compass?count-1:count);i++) {
        const a=compass?i*TAU/count:(i/count-.5)*1.52*PI;
        ctx.save();ctx.rotate(a);
        const major=!(i%(compass?12:5));
        ctx.fillStyle=!compass && i>=50?accent:ink;
        ctx.fillRect(major?-3:-1.5,-224,major?6:3,major?34:17);
        ctx.translate(0,-156);ctx.rotate(-a);
        if(major){
          const text=compass?['N','NE','E','SE','S','SW','W','NW'][i/12]:String(i*4);
          label(0,0,text,compass?i%24?22:39:29,ctx.fillStyle);
        }
        ctx.restore();
      }
      if(compass){
        for(let j=0;j<16;j++) {
          ctx.save();ctx.rotate(j*PI/8);
          const r=j%2?62:119;
          for(const sign of [-1,1]){
            ctx.fillStyle=sign>0?'#9e743a':'#ffe891';
            ctx.beginPath();ctx.moveTo(0,-r);ctx.lineTo(19*sign,-22);ctx.lineTo(0,0);
            ctx.closePath();ctx.fill();
          }
          ctx.restore();
        }
      } else {
        ctx.save();ctx.strokeStyle=accent;ctx.lineWidth=14;
        ctx.beginPath();ctx.arc(0,0,215,.007*PI,.261*PI);ctx.stroke();ctx.restore();
        label(0,-62,'STEAM',28);
        label(0,61,'PSI',23);
        label(0,144,'N • P • E',25);
        label(0,174,'MADE IN THE NORTH',11);
        const r=random(347);
        for(let i=0;i<16000;i++) {
          ctx.fillStyle='rgba(70,31,19,.12)';ctx.fillRect((r()-.5)*w,(r()-.5)*h,r()*2,r()*2);
        }
      }
    });
  }

  // Static parts sharing a material are uploaded in a single indexed mesh.
  // Each moving needle and hanging fitting has its own local pivot.
  function workshop(T,rig) {
    const V=(x,y,z)=>new T.Vector3(x,y,z);
    const unit=new T.Object3D(), packets=new Map();
    const block= new T.BoxGeometry(1,1,1,3,3,3);
    const pos=block.getAttribute('position'), normals=block.getAttribute('normal');
    for(let i=0;i<pos.count;i++) {
      const p=V().fromBufferAttribute(pos,i), base=V();
      for(const key of ['x','y','z']) {
        base[key]=Math.sign(p[key])*.427;
        if(abs(p[key])<.37)p[key]=base[key];
      }
      p.sub(base).normalize();
      normals.setXYZ(i,p.x,p.y,p.z);
      base.addScaledVector(p,.073);pos.setXYZ(i,base.x,base.y,base.z);
    }
    const globe=new T.SphereGeometry(1,18,12), stud=new T.SphereGeometry(1,9,6);
    const pin=new T.CylinderGeometry(1,1,1,24), hex=new T.CylinderGeometry(1,1,1,6);
    const disk=new T.CircleGeometry(1,68);
    function put(geo,m,x=0,y=0,z=0,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0,shade=1) {
      unit.position.set(x,y,z);
      unit.rotation.set(rx,ry,rz);
      unit.scale.set(sx,sy,sz);
      unit.updateMatrix();
      if(!packets.has(m)) packets.set(m,[]);
      packets.get(m).push({geo,transform:unit.matrix.clone(),shade});
    }
    function flush(){
      for(const [mat,pieces] of packets){
        let nv=0,nt=0;
        for(const {geo} of pieces){
          nv+=geo.attributes.position.count;
          nt+=geo.index ? geo.index.count:geo.attributes.position.count;
        }
        const vertices=new Float32Array(nv*3), normals=new Float32Array(nv*3);
        const color=new Float32Array(nv*3), uv=new Float32Array(nv*2);
        const ix=nv>65535?new Uint32Array(nt):new Uint16Array(nt);
        const v=V(),n=V(),normal=new T.Matrix3();
        let vo=0,io=0;
        for(const {geo,transform,shade} of pieces){
          const a=geo.attributes;
          normal.getNormalMatrix(transform);
          for(let i=0;i<a.position.count;i++){
            const j=vo+i;
            v.fromBufferAttribute(a.position,i).applyMatrix4(transform);
            n.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal);
            v.toArray(vertices,j*3);n.toArray(normals,j*3);
            const value=shade*(.79+.21*n.y);
            for(let k=0;k<3;k++)color[j*3+k]=value*(a.color?a.color.array[i*3+k]:1);
            if(a.uv){uv[j*2]=a.uv.getX(i);uv[j*2+1]=a.uv.getY(i);}
          }
          if(geo.index) {
            for(const i of geo.index.array)ix[io++]=vo+i;
          } else for(let i=0;i<a.position.count;i++)ix[io++]=vo+i;
          vo+=a.position.count;
        }
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.BufferAttribute(vertices,3));
        geo.setAttribute('normal',new T.BufferAttribute(normals,3));
        geo.setAttribute('uv',new T.BufferAttribute(uv,2));
        geo.setAttribute('color',new T.BufferAttribute(color,3));
        geo.setIndex(new T.BufferAttribute(ix,1));
        mat.vertexColors=true;
        rig.add(new T.Mesh(geo,mat));
      }
      packets.clear();
    }
    const oval=(m,x,y,z,w,h=w,d=w,ang=0,shade=1)=>put(w<.075?stud:globe,m,x,y,z,w,h,d,0,0,ang,shade);
    const beam=(m,...args)=>put(block,m,...args);
    const shaft=(m,x,y,z,r,h,rx=0,rz=0)=>put(pin,m,x,y,z,r,h,r,rx,0,rz);
    const bolt=(m,x,y,z,r,h,rx=0,rz=0)=>put(hex,m,x,y,z,r,h,r,rx,0,rz);
    function turn(mat,x,y,z,path,rx=0,segments=48) {
      const geo=new T.LatheGeometry(path.map(p=>new T.Vector2(p[0],p[1])),segments);
      put(geo,mat,x,y,z,1,1,1,rx);
    }
    function ring(m,x,y,z,r,thick,rx=0,segments=48) {
      put(new T.TorusGeometry(r,thick,8,segments),m,x,y,z,1,1,1,rx);
    }
    function pipe(m,r,pts,segments=24,radial=8) {
      const path=new T.CatmullRomCurve3(pts.map(([x,y,z])=>V(x,y,z)));
      put(new T.TubeGeometry(path,segments,r,radial,false),m);
    }
    function panel(m,nx,ny,fn) {
      const p=[],c=[],uv=[],indices=[];
      for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++) {
        const u=i/nx,v=j/ny;
        const [x,y,z,shade=1,s=u,t=v]=fn(u,v);
        p.push(x,y,z);c.push(shade,shade,shade);uv.push(s,t);
        if(i<nx && j<ny) {
          const a=i+j*(nx+1), b=a+nx+1;
          indices.push(a,a+1,b,a+1,b+1,b);
        }
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setIndex(indices);geo.computeVertexNormals();put(geo,m);
    }
    return {shaft,put,flush,bolt,ring,turn,panel,pipe,beam,oval,disk};
  }

  window.buildCockpit=function buildCockpit(T,flying,glow){
    const rig=new T.Group(), rnd=random(17247);
    const {shaft,put,flush,bolt,ring,turn,panel,pipe,beam,oval,disk}=workshop(T,rig);
    const moves=[], wear=surface(T,'metal');
    const alloy=(color,metalness,roughness,envMapIntensity,bumpScale=.009)=>new T.MeshStandardMaterial({
      color,metalness,roughness,envMapIntensity,bumpScale,map:wear,roughnessMap:wear,bumpMap:wear
    });
    const gold=alloy(0xe8ac56,.89,.41,.84), brass=alloy(0xbc782e,.86,.54,.78);
    const bronze=alloy(0x784226,.81,.61,.61), copper=alloy(0xb66039,.87,.47,.66);
    const iron=alloy(0x191f26,.69,.66,.34), steel=alloy(0x8e9eac,.89,.43,.57);
    const ink=alloy(0x080d13,.6,.85,.13), teal=alloy(0x0e3643,.71,.56,.55,.018);
    const enamel=alloy(0x8e1716,.44,.47,.42);
    const snow=new T.MeshStandardMaterial({color:0xe1f2ff,metalness:0,roughness:.93,bumpMap:wear,bumpScale:.015,envMapIntensity:.45});
    const walnut=surface(T,'walnut');
    const oak=new T.MeshStandardMaterial({map:walnut,roughness:.32,metalness:.17,bumpMap:walnut,bumpScale:.014,envMapIntensity:.58});
    // Wind-packed powder softens exposed edges in irregular patches.
    const drift=(u,p)=>clamp(.36+.38*sin(23*u+p)+.29*cos(67*u+2*p)+.21*sin(93*u)+.09*sin(328*u));
    const fire=new T.MeshBasicMaterial({color:new T.Color(3.1,1.67,.55)});
    const lanternMap=painted(T,256,256,(g,w,h)=>{
      const lamp=g.createRadialGradient(128,130,24,128,130,160);
      lamp.addColorStop(0,'#fff3bb');lamp.addColorStop(.38,'#ffbd59');lamp.addColorStop(.70,'#ad4211');lamp.addColorStop(1,'#57280b');
      g.fillStyle=lamp;g.fillRect(0,0,w,h);
      for(let i=0;i<26;i++){
        g.fillStyle=i%2?'#fff9b649':'#fff1bd1c';g.fillRect(10*i,0,3,h);
      }
    });
    const glass=new T.MeshBasicMaterial({map:lanternMap,transparent:true,opacity:.62,depthWrite:false});
    function lantern(x,y,z,s){
      const spin=(m,path)=>turn(m,x,y,z,path.map(([r,h])=>[r*s,h*s]),0,32);
      spin(iron,[[.158,-.342],[.18,-.329],[.182,-.286],[.207,-.268],[.217,-.219],[.174,-.207],[.01,-.201]]);
      spin(brass,[[.194,.204],[.237,.218],[.237,.248],[.184,.258],[.12,.359],[.121,.382],[.026,.393]]);
      spin(iron,[[.14,.309],[.143,.363],[.15,.366],[.139,.385],[.06,.392]]);
      spin(glass,[[.116,-.225],[.164,-.196],[.184,-.116],[.161,.067],[.151,.19],[.175,.219]]);
      oval(fire,x,y-.022*s,z,.114*s,.194*s,.114*s);
      for(const h of [-.315,-.257,-.219,.225,.268,.377]) {
        const r=h<-.3 ? .176 : h>.33 ? .135 : h>.24 ? .202 : .214;
        ring(gold,x,y+h*s,z,r*s,.012*s,Q,32);
      }
      for(let j=0;j<8;j++) {
        const a=(j+.5)*TAU/8;
        const dx=sin(a)*s, dz=cos(a)*s;
        shaft(j%2 ? bronze : brass,x+.206*dx,y,z+.206*dz,.013*s,.46*s);
        oval(gold,x+.214*dx,y+.25*s,z+.214*dz,.014*s);
        oval(ink,x+.143*dx,y+.346*s,z+.143*dz,.022*s,.021*s,.022*s);
      }
      oval(gold,x,y+.412*s,z,.053*s,.064*s,.053*s);
      for(const h of [-.111,.079]) ring(bronze,x,y+h*s,z,.192*s,.008*s,Q,32);
      panel(snow,100,8,(u,v)=>{
        const a=u*TAU, r=.193-.07*v;
        const depth=drift(u,x)*sin(PI*v)*.057-.012;
        return [x+r*s*sin(a),y+s*(.244+v*.111+depth),z+r*s*cos(a),.74+.18*rnd()];
      });
      const flare=new T.Sprite(new T.SpriteMaterial({color:0xff9235,map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.66}));
      flare.position.set(x,y,z+.239*s);flare.scale.set(1.89*s,1.89*s,1);rig.add(flare);
      const bulb=new T.PointLight(0xffb460,2.7,4.8);
      bulb.position.set(x-Math.sign(x)*s*.26,y+.06,z+.09);rig.add(bulb);
      moves.push(t=>{bulb.intensity=(flying?1.67:2.2)*(.98+.053*sin(11*t+x)+.032*cos(28*t));});
    }

    function instrument(y,z,r,compass) {
      const tilt=-.37, C=cos(tilt),S=sin(tilt);
      const fascia=new T.MeshBasicMaterial({map:face(T,compass)});
      const cog=(m,rad,thick,h)=>ring(m,0,y-S*h,z+C*h,rad,thick,tilt,72);
      turn(iron,0,y,z,[[.004,-.17],[r*.83,-.17],[r*.97,-.13],[r,-.06],[r,.003],[r*.90,.028],[r*.02,.03]],Q+tilt,72);
      cog(bronze,r*.96,.033,-.016);
      cog(brass,r,.015,-.06);
      cog(gold,r*.941,.024,.027);
      cog(ink,r*.871,.018,.035);
      cog(brass,r*.859,.009,.049);
      put(disk,fascia,0,y-S*.047,z+C*.047,.85*r,.85*r,1,tilt);
      for(let k=0;k<12;k++){
        const a=k*TAU/12, x=r*.952*sin(a), dy=r*.952*cos(a);
        bolt(steel,x,y+C*dy-S*.051,z+S*dy+C*.051,.011,.01,Q+tilt);
      }
      const pivot=new T.Group(), vane=new T.Group();
      pivot.position.set(0,y-S*.059,z+C*.059);
      pivot.rotation.x=tilt;pivot.add(vane);rig.add(pivot);
      const needle=(m,scale,sign)=>{
        const path=new T.Shape();
        path.moveTo(0,.745*r*sign);
        path.lineTo(.056*r*scale,.044*sign);
        path.lineTo(.024*r*scale,-.124*r*sign);
        path.lineTo(-.024*r*scale,-.124*r*sign);
        path.lineTo(-.056*r*scale,.044*sign);
        path.closePath();
        const mat=m.clone();mat.side=T.DoubleSide;mat.vertexColors=false;
        vane.add(new T.Mesh(new T.ShapeGeometry(path),mat));
      };
      needle(compass ? enamel : ink,compass?1.66:1,1);
      if(compass)needle(gold,1.66,-1);
      else oval(ink,0,y-S*.076,z+C*.076,.031);
      oval(gold,0,y-S*.09,z+C*.09,.017);
      const glass=new T.Mesh(new T.SphereGeometry(1,48,24),new T.MeshStandardMaterial({
        color:0xc8dfed,transparent:true,opacity:.16,metalness:.96,roughness:.175,envMapIntensity:.65,depthWrite:false
      }));
      glass.scale.set(r*.85,r*.85,.061);glass.position.set(0,y-S*.077,z+C*.077);glass.rotation.x=tilt;
      rig.add(glass);
      moves.push((t,vx,drive)=>{
        if(!compass&&drive){
          vane.rotation.z=(.5-drive.steamPSI/240)*1.52*PI+.025*sin(t*19)*drive.throttle;
          return;
        }
        vane.rotation.z=compass ? .21*sin(t*.83)-vx*.47 : -.78-.36*sin(t*1.25)+.029*sin(21*t)-.12*abs(vx);
      });
    }

    if(!flying) {
      // Boiler cladding follows the barrel. Darkened laps and separate turned
      // straps cast narrow occlusion bands across the enamel.
      const axis=-2.18,R=1.24;
      for(let i=0;i<7;i++) {
        const z=-1.37-i*1.113;
        panel(i===6?iron:teal,66,27,(u,v)=>{
          const a=(u-.5)*2.17;
          const lap=clamp(min(v,1-v)*16);
          const soot=.30+.70*lap;
          const rad=R+.0025*sin(a*11+i)*sin(v*5);
          return [rad*sin(a),axis+rad*cos(a),z-1.113*v,soot*(.85+.12*cos(7*a)),u,v*.48];
        });
        turn(iron,0,axis,z,[[R-.03,-.079],[R+.019,-.076],[R+.034,-.056],[R+.034,.056],[R+.021,.072],[R-.05,.079]],Q,64);
        turn(brass,0,axis,z,[[R+.021,-.042],[R+.044,-.036],[R+.05,.023],[R+.037,.04],[R+.018,.042]],Q,64);
        for(const h of [-.036,.033])ring(gold,0,axis,z+h,R+.043,.008,0,64);
        for(let j=-7;j<=7;j++) {
          const a=j*.152;
          const nub=(m,h,r)=>bolt(m,(R+h)*sin(a),axis+(R+h)*cos(a),z-.098,r,h*1.76,0,-a);
          nub(iron,.008,.039);nub(brass,.016,.026);
        }
      }
      // Flared, iron-lined chimney. The exhaust is simulated by the scene.
      const stackZ=-8.07;
      turn(iron,0,0,stackZ,[[.66,-1.165],[.655,-1.012],[.48,-.93],[.411,-.86],[.334,-.76],[.316,-.15],[.33,-.08],[.372,-.018],[.422,.016],[.458,.133],[.466,.221],[.451,.291],[.429,.312],[.388,.314],[.367,.291],[.331,.15],[.28,-.46]]);
      turn(ink,0,0,stackZ,[[.32,.17],[.336,.303],[.402,.314],[.382,.342],[.32,.319],[.276,-.46]]);
      for(const [h,r,w] of [[-.931,.537,.042],[-.775,.345,.026],[-.105,.345,.021],[-.018,.392,.023],[.041,.457,.019],[.222,.473,.037],[.286,.468,.025]]) {
        ring(h<0?brass:gold,0,h,stackZ,r,w,Q);
      }
      for(let i=0;i<16;i++)oval(copper,.456*sin(i*TAU/16),.132,stackZ+.456*cos(i*TAU/16),.027);

      function dome(z,size) {
        const spin=(m,profile)=>turn(m,0,-.974,z,profile.map(([r,h])=>[r*size,h*size]));
        spin(ink,[[.667,-.143],[.612,.087],[.43,.136],[.062,.137]]);
        spin(teal,[[.62,-.07],[.60,.063],[.538,.087],[.494,.135],[.46,.229],[.46,.518],[.448,.596],[.403,.645],[.319,.701],[.20,.745],[.066,.767],[.005,.768]]);
        for(const [h,r,w] of [[.063,.57,.041],[.156,.50,.032],[.48,.467,.018],[.539,.46,.046],[.683,.339,.009]]){
          ring(h>.45?gold:brass,0,h*size-.974,z,r*size,w*size,Q);
        }
        for(let j=0;j<22;j++) {
          const a=j*TAU/22;
          oval(brass,.465*size*sin(a),-.974+.37*size,z+.465*size*cos(a),.022*size);
        }
        shaft(copper,0,-.974+.809*size,z,.118*size,.103*size);
        bolt(gold,0,-.974+.876*size,z,.08*size,.055*size);
      }
      dome(-6.08,.94);
      dome(-3.86,.86);
      beam(iron,0,-.941,-3.22,.637,.147,.472);
      beam(bronze,0,-.887,-3.165,.617,.057,.384);
      for(const side of [-1,1]){
        bolt(steel,side*.249,-.855,-3.036,.036,.037);
        pipe(brass,.022,[[side*.146,-.868,-3.212],[side*.208,-.914,-2.906],[side*.46,-.997,-2.918],[side*.57,-1.021,-3.206]]);
        beam(iron,side*.577,-1.019,-3.227,.106,.118,.174);
      }
      instrument(-.59,-3.32,.366,false);
      const mist=painted(T,128,128,(g,w,h)=>{
        for(let i=0;i<58;i++){
          const a=rnd()*TAU,r=rnd()*38;
          const x=64+r*sin(a),y=64+r*cos(a);
          const pl=g.createRadialGradient(x,y,0,x,y,6+rnd()*18);
          pl.addColorStop(0,'rgba(255,255,255,.37)');pl.addColorStop(1,'rgba(255,255,255,0)');
          g.fillStyle=pl;g.fillRect(0,0,w,h);
        }
      });

      // Two valve chests, copper injection pipes, articulated valve handles.
      for(const side of [-1,1]) {
        const x=side*.765;
        pipe(copper,.052,[[x,-1.41,-1.31],[x,-1.11,-2.43],[x,-1.08,-3.93],[x,-1.15,-5.15],[x,-1.15,-8.52]]);
        pipe(steel,.022,[[x*.77,-.969,-2.56],[x*.77,-.963,-5.34],[x*.77,-.953,-8.35]]);
        for(let k=0;k<6;k++){
          const z=-2.59-k*1.055;
          beam(iron,x,-1.171,z,.207,.145,.132);
          shaft(brass,x,-1.09,z,.075,.094,Q);
          bolt(gold,x,-1.09,z+.066,.073,.041,Q);
          shaft(ink,x,-1.09,z+.094,.054,.022,Q);
        }
        const px=side*.656;
        pipe(bronze,.067,[[.33*side,-.843,-3.725],[.54*side,-.84,-3.725],[px,-.733,-3.6],[px,-.734,-3.21]]);
        shaft(iron,px,-.89,-3.62,.122,.39);
        shaft(copper,px,-.749,-3.516,.13,.35,Q);
        for(let k=0;k<4;k++)ring(k%2?brass:bronze,px,-.753,-3.53+k*.059,.138,.017);
        bolt(gold,px,-.736,-3.286,.12,.145,Q);
        shaft(steel,px,-.735,-3.16,.047,.189,Q);
        const tilt=-.41;
        ring(bronze,px,-.732,-3.085,.196,.031,tilt);
        ring(enamel,px,-.732,-3.062,.194,.034,tilt);
        ring(brass,px,-.732,-3.078,.17,.009,tilt);
        for(let k=0;k<5;k++){
          const a=k*TAU/5;
          const pt=r=>[px+r*sin(a),-.733+cos(tilt)*r*cos(a),-3.056+sin(tilt)*r*cos(a)];
          pipe(brass,.018,[pt(.032),pt(.09),pt(.183)],4);
          oval(brass,...pt(.19),.029);
          const [vx,vy,vz]=pt(.19);
          bolt(gold,vx,vy+.01,vz+.029,.014,.014,Q+tilt);
        }
        bolt(ink,px,-.73,-3.051,.064,.073,Q+tilt);
        bolt(gold,px,-.72,-3.012,.042,.04,Q+tilt);

        // Textured gratings, stanchions and sheltered rail snow.
        const rail=1.543*side;
        beam(iron,side*1.439,-1.84,-5.14,.79,.095,8.35);
        beam(enamel,side*1.827,-1.86,-5.14,.083,.17,8.35);
        shaft(brass,side*1.87,-1.803,-5.14,.022,8.33,Q);
        for(let k=0;k<44;k++) {
          const z=-1.34-k*.178;
          beam(k%2?iron:teal,side*1.484,-1.78,z,.641,.054,.158);
          for(const r of [1.24,1.719])bolt(steel,side*r,-1.745,z,.018,.031);
        }
        pipe(brass,.048,[[rail,-1.36,-.83],[rail,-1.11,-1.92],[rail,-1.08,-4.36],[rail,-1.08,-8.22],[rail,-1.19,-8.91],[rail,-1.72,-9.02]],38,12);
        for(let k=0;k<6;k++) {
          const z=-2.12-1.204*k;
          shaft(iron,rail,-1.427,z,.037,.684);
          for(const h of [-1.676,-1.16,-1.617])shaft(brass,rail,h,z,.059,.047);
          oval(bronze,rail,-1.085,z,.078);
          shaft(gold,rail,-1.085,z,.062,.21,Q);
          bolt(steel,rail,-1.729,z,.089,.069);
        }
        panel(snow,8,134,(u,v)=>{
          const h=drift(v,side+.56)*.106*sin(PI*u)-.023-.017*rnd();
          return [side*1.618+(u-.5)*.407,-1.75+h,-2.43-6.19*v,.69+.31*rnd()];
        });
        panel(snow,5,167,(u,v)=>{
          const a=2.08*(u-.5), r=.043+drift(v,side)*.032*sin(PI*u)-.006*rnd();
          return [rail+r*sin(a),-1.08+r*cos(a),-3.36-5.06*v,.7+.29*rnd()];
        });
        lantern(rail,-.714,-3.167,.943);
        // A pressure relief jet on each cylinder bank is carried back by the air.
        const nozzle=1.233*side;
        pipe(copper,.056,[[side*.96,-1.33,-4.87],[nozzle,-1.25,-4.87],[nozzle,-.925,-4.87],[1.386*side,-.755,-4.87]]);
        bolt(gold,nozzle,-.986,-4.87,.086,.094);
        for(let j=0;j<16;j++) {
          const steam=new T.Sprite(new T.SpriteMaterial({map:mist,color:0xd9edff,transparent:true,depthWrite:false}));
          rig.add(steam);
          moves.push((t,vx,drive)=>{
            const age=(t*1.34+j/16)%1,w=.27+age*1.02;
            steam.position.set(side*(1.362+1.15*age),-.737+.54*age+.12*sin(t*7+age*6)*age,-4.87+age*2.21);
            steam.scale.set(w,w*.8,1);
            steam.material.rotation=j*3.57+age*1.4;
            steam.material.opacity=.38*(1-age)*pow(max(0,sin(t*3.1-age*2+side)),3)*(drive?.throttle??1);
          });
        }
      }
      // Twin tuned whistles on the steam manifold.
      for(const x of [.534,.685]) {
        const upper=x<.62 ? -.16:-.28;
        shaft(copper,x,-.739,-5.267,.044,.75);
        shaft(brass,x,upper-.197,-5.267,.075,.38);
        shaft(ink,x,upper-.268,-5.267,.079,.048);
        oval(gold,x,upper,-5.267,.077,.045,.077);
        bolt(bronze,x,upper-.41,-5.267,.099,.083);
      }
    } else {
      // The curved dashboard is laminated walnut with a recessed enamel band.
      // Its top rail rises into two carved scrolls, one beside each lamp.
      const leatherMap=surface(T,'leather');
      const leather=new T.MeshStandardMaterial({
        color:0x70131c,metalness:.05,roughness:.70,bumpScale:.013,roughnessMap:leatherMap,bumpMap:leatherMap,envMapIntensity:.35
      });
      const piping=alloy(0x541019,.24,.53,.46);
      const thread=new T.MeshStandardMaterial({color:0xc59360,metalness:.29,roughness:.65});
      const walnutEdge=new T.MeshStandardMaterial({map:walnut,color:0x944b2a,roughness:.36,metalness:.1,envMapIntensity:.37});
      const cove=(x,y=0,z=0)=>[x,-.621+.141*x*x+.04*cos(3.3*x)+y,-3.085+.287*x*x+z];
      const arc=(m,y,z,r,w=1.622)=>{
        const pts=Array.from({length:19},(_,i)=>cove(w*(i/9-1),y,z));
        pipe(m,r,pts,66,12);
      };
      panel(oak,92,24,(u,v)=>{
        const x=(2*u-1)*1.615;
        return [...cove(x,(v-1)*.94,-.043+.115*Math.cos((1-v)*2)),.45+.55*v,u,v*.71];
      });
      panel(walnutEdge,80,18,(u,v)=>{
        const x=(2*u-1)*1.611;
        return [...cove(x,(v-1)*.316,.092+.012*sin(PI*v)),.67+.28*sin(PI*v),u,v*.29];
      });
      arc(walnutEdge,.005,.012,.105);
      arc(oak,.03,.042,.084);
      arc(gold,.095,.068,.017);
      arc(brass,-.049,.119,.022);
      arc(ink,-.33,.063,.052);
      arc(gold,-.308,.107,.014);
      arc(bronze,-.293,.123,.014);
      // Button tufting. A continuous quilt rises between indented seams.
      const cushion=(x,v)=>{
        const a=x/.236+v*2, b=x/.236-v*2;
        const ripple=pow(abs(sin(PI*a)*sin(PI*b)),.43);
        return [...cove(x,-.342-.589*(1-v),.151+.069*ripple),.41+.59*ripple];
      };
      panel(leather,236,67,(u,v)=>{
        const x=(2*u-1)*1.562;
        return [...cushion(x,v),u*4,v];
      });
      // Under the padded rail, close the footwell for tall portrait cameras.
      panel(walnutEdge,72,14,(u,v)=>{
        const x=(2*u-1)*1.77;
        return [...cove(x,-.79-2.4*(1-v),.079+.86*(1-v)),.43+.42*v,u,v];
      });
      arc(piping,-.931,.177,.047,1.604);
      arc(gold,-1.002,.179,.016,1.615);
      arc(oak,-1.076,.184,.068,1.624);
      arc(brass,-1.15,.205,.011,1.624);
      for(let i=-9;i<=9;i++)oval(brass,...cove(i*.174,-1.075,.25),.016);
      arc(piping,-.338,.161,.036,1.57);
      arc(thread,-.351,.193,.004,1.57);
      for(let j=1;j<=3;j++) {
        for(let i=-6;i<=6;i++) {
          const x=.236*(i+.5*(j%2)), v=j*.25;
          const [px,py,pz]=cushion(x,v);
          oval(brass,px,py,pz+.015,.024,.024,.014);
        }
      }
      for(let j=-33;j<=33;j++){
        const x=j*.045;
        const [px,py,pz]=cushion(x,.944);
        beam(thread,px,py,pz+.009,.021,.004,.004,0,-.49*x,.31*x-.14*sin(3.3*x));
      }
      // Tapered gold leaf and vine appliqué follow the curved walnut surface.
      function leaf(points,radius,metal){
        const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
        const normal=new T.Vector3(0,0,1);
        panel(metal,13,5,(u,v)=>{
          const p=path.getPoint(u), tangent=path.getTangent(u);
          const sideways=normal.clone().cross(tangent).normalize();
          const w=sin(PI*u)*radius+.0007;
          p.addScaledVector(sideways,(2*v-1)*w);
          p.z+=w*.51*sin(v*PI);
          return [p.x,p.y,p.z,.86+.14*cos(3.8*v)];
        });
      }
      for(const s of [-1,1]) {
        const scroll=(points,mat=gold,r=.011)=>{
          const curve=points.map(([x,y])=>cove(s*x,y,.129));
          pipe(mat,r,curve,38,7);
          oval(brass,...curve[curve.length-1],r*1.63);
        };
        scroll([[.214,-.238],[.317,-.252],[.53,-.095],[.70,-.144],[.72,-.214],[.673,-.245],[.607,-.231],[.616,-.174],[.65,-.18]],gold,.013);
        scroll([[.369,-.21],[.54,-.257],[.684,-.118],[.834,-.098],[1.014,-.198],[1.152,-.255],[1.264,-.191],[1.232,-.127],[1.16,-.127],[1.156,-.163],[1.185,-.172]],brass,.012);
        scroll([[.714,-.193],[.827,-.238],[.938,-.184],[1.084,-.105],[1.274,-.138],[1.42,-.238],[1.491,-.207]]);
        for(const [x,y,dx,dy] of [[.31,-.2,.126,.11],[.435,-.19,.111,.023],[.474,-.186,.072,-.06],[.729,-.164,.132,.028],[.842,-.182,.11,-.076],[.956,-.156,.086,.074],[1.014,-.22,.134,.009],[1.28,-.177,.105,.072],[1.303,-.186,.13,-.075]]) {
          const pts=[cove(s*x,y,.136),cove(s*(x+.52*dx),y+dy*.61,.142),cove(s*(x+dx),y+dy,.137)];
          leaf(s>0?pts:pts.reverse(),.022,gold);
        }
        // Each scroll is a swept section with a convex ridge and inlaid brass.
        const line=[
          [1.28,-1.25,-.61],[1.45,-.85,-1.72],[1.493,-.769,-2.16],[1.517,-.623,-2.58],[1.432,-.233,-2.913],
          [1.248,-.166,-3.293],[1.066,-.245,-3.455],[1.021,-.424,-3.405],
          [1.128,-.509,-3.289],[1.226,-.446,-3.192],[1.192,-.35,-3.184],[1.14,-.356,-3.195]
        ];
        const path=new T.CatmullRomCurve3(line.map(([x,y,z])=>new T.Vector3(s*x,y,z)));
        const scrollPoint=(u,v)=>{
          const p=path.getPoint(u),t=path.getTangent(u);
          const inward=new T.Vector3(-s,0,0);
          const normal=t.clone().cross(inward).multiplyScalar(s).normalize();
          const cross=normal.clone().cross(t).normalize();
          const a=v*TAU;
          const width=.121-.063*u+.025*cos(3*PI*u);
          p.addScaledVector(normal,width*sin(a));
          p.addScaledVector(cross,width*.81*cos(a));
          return [p.x,p.y,p.z,.77+.17*cos(2*a),u*2,v];
        };
        panel(oak,112,22,(u,v)=>scrollPoint(u,1-v));
        for(const [v,r,m] of [[.0,.018,gold],[.18,.012,brass],[.265,.029,enamel],[.35,.014,gold],[.5,.017,gold]]) {
          const pts=Array.from({length:51},(_,i)=>scrollPoint(i/50,v).slice(0,3));
          pipe(m,r,pts,106,9);
        }
        oval(brass,s*1.14,-.356,-3.195,.057);
        oval(gold,s*1.14,-.356,-3.144,.033);
        const strut=[[1.57,-1.32,-1.12],[1.59,-.863,-2.09],[1.543,-.706,-2.66],[1.402,-.64,-3.08],[1.32,-.568,-3.11]].map(([x,y,z])=>[s*x,y,z]);
        pipe(enamel,.069,strut,45,12);
        pipe(gold,.018,strut.map(([x,y,z])=>[x-.048*s,y+.046,z]),46,9);
        for(let j=0;j<8;j++) {
          const u=.20+j*.046;
          const [x,y,z]=scrollPoint(u,s===1 ? .53 : .003);
          oval(gold,x,y,z,.014);
        }
        const lx=1.495*s;
        shaft(brass,lx,-.662,-2.186,.091,.316);
        turn(bronze,lx,-.626,-2.186,[[.08,-.094],[.147,-.081],[.192,-.032],[.191,.001],[.071,.025]],0,32);
        lantern(lx,-.393,-2.186,.644);
        panel(snow,84,7,(u,v)=>{
          const x=s*.77+(u-.5)*1.036, a=(v-.5)*1.9;
          const r=.064+sin(v*PI)*.035*drift(u,s)-.01*rnd();
          return [...cove(x,.036+r*cos(a),.046-r*sin(a)),.75+.22*rnd()];
        });
        // A pair of pendants sway from their own hooks as the sleigh banks.
        const hanger=new T.Group(), small=workshop(T,hanger);
        ring(brass,s*1.294,-.429,-2.355,.049,.009);
        for(const bow of [-1,1]){
          const x=s*1.294;
          pipe(enamel,.018,[[x,-.413,-2.318],[x+.089*bow,-.375,-2.302],[x+.091*bow,-.407,-2.298],[x,-.423,-2.318],[x+.067*bow,-.48,-2.352]],21);
        }
        oval(gold,s*1.294,-.417,-2.302,.032,.021,.021);
        hanger.position.set(s*1.294,-.462,-2.355);
        rig.add(hanger);
        small.ring(gold,0,-.019,0,.036,.008,0,19);
        small.turn(gold,0,-.17,0,[[.090,-.053],[.109,-.042],[.11,-.021],[.088,-.012],[.069,.026],[.066,.072],[.048,.104],[.022,.121],[.004,.121]],0,32);
        small.ring(ink,0,-.204,0,.104,.006,Q,32);
        small.oval(bronze,0,-.219,0,.025);
        for(let j=0;j<9;j++){
          const a=j*TAU/9;
          small.oval(bronze,.072*sin(a),-.151,.072*cos(a),.006);
        }
        small.flush();
        moves.push((t,vx)=>{hanger.rotation.z=.13*sin(t*5.5+s*1.1)-vx*.37;hanger.rotation.x=.12*cos(t*4.5);});
      }
      // The compass is gimballed inside a pierced brass cradle.
      for(const s of [-1,1]){
        const base=[[.064,-.928,-2.857],[.206,-.887,-2.825],[.325,-.761,-2.81],[.301,-.59,-2.838],[.232,-.507,-2.895]].map(([x,y,z])=>[s*x,y,z]);
        pipe(brass,.019,base,24);
        bolt(gold,s*.312,-.741,-2.808,.049,.062,0,Q);
      }
      ring(bronze,0,-.667,-2.831,.304,.029,-.37,64);
      instrument(-.669,-2.762,.283,true);
    }
    flush();
    rig.userData.animate=(time,velocity=0,drive)=>moves.forEach(fn=>fn(time,velocity,drive));
    rig.userData.animate(0,0);
    return rig;
  };
})();
