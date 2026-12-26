// First-person winter journeys. All textures and meshes are generated locally.
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = n => n * n * (3 - 2 * n);
  function randomStream(seed) {
    return () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  }

  function makeNoise(random) {
    const field = Float32Array.from({length: 65536}, () => random());
    const at = (x, y) => field[(x & 255) + ((y & 255) << 8)];
    return (x, y) => {
      const i = Math.floor(x), j = Math.floor(y), s = smooth(x - i), t = smooth(y - j);
      return mix(mix(at(i,j), at(i+1,j), s), mix(at(i,j+1), at(i+1,j+1), s), t);
    };
  }

  function texture(T, width, height, paint) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext('2d'), width, height);
    return new T.CanvasTexture(canvas);
  }

  function noiseTexture(T, rand) {
    const image = new T.DataTexture(Uint8Array.from({length: 256 ** 2}, () => rand() * 256), 256, 256, T.RedFormat);
    image.minFilter = image.magFilter = T.LinearFilter;
    image.wrapS = image.wrapT = T.RepeatWrapping;
    image.needsUpdate = true;
    return image;
  }

  function skyDome(T, flying, noise, clock) {
    // Atmospheric scattering is approximated in view space. The same dome
    // renders in the reflected camera below the lake.
    const material = new T.ShaderMaterial({
      uniforms: { noiseMap: {value: noise}, time: clock, flight: {value: +flying} },
      depthWrite: false,
      vertexShader: `
        varying vec3 dir;
        void main() {
          dir = vec3(position.x / projectionMatrix[0].x, position.y / projectionMatrix[1].y, -1.) * mat3(viewMatrix);
          gl_Position = vec4(position.xy, 1., 1.);
        }`,
      fragmentShader: `
        varying vec3 dir;
        uniform float time, flight;
        uniform sampler2D noiseMap;
        float noise(vec2 p) {return texture2D(noiseMap, p / 256.).r;}
        float clouds(vec2 p){
          return .50*noise(p) + .26*noise(p*2.13) + .15*noise(p*4.71) + .09*noise(p*9.35);
        }
        float stars(vec2 uv, float scale, float size) {
          vec2 q = uv*scale, i = floor(q);
          float a = noise(i+.5);
          vec2 p = fract(q) - .22 - .56*vec2(noise(i+1.5),noise(i+2.5));
          return smoothstep(.81,1.,a) * (1.+.24*cos(45.*a + 2.*time))
            * (1.-smoothstep(0.,size,length(p)) + .23*exp(-length(p)*23.));
        }
        void main(){
          vec3 d = normalize(dir);
          float h = max(0., d.y);
          vec2 p = vec2(atan(d.x,-d.z),asin(d.y));
          vec3 horizon = mix(vec3(.37,.60,.74),vec3(.94,.55,.40),flight);
          vec3 blue = mix(vec3(.054,.178,.31),vec3(.149,.115,.34),flight);
          vec3 sky = mix(blue,horizon,exp(-11.*h));
          sky = mix(sky,vec3(.013,.035,.119),smoothstep(.07,.74,h));
          sky += (stars(p,49.,.052)+stars(p,91.,.050)*.53)*smoothstep(.0,.29,h);

          // Fine curtains of moving polar light.
          float x = p.x + .02*sin(7.*p.x+time*.042);
          float wav = .21 + .074*sin(x*7.+time*.055)+.12*cos(x*3.5);
          float m = p.y - wav - .058*noise(vec2(x*10.+time*.065,1.));
          float ray = .50 + .30*noise(vec2(x*200.+time*.24,3.))+.20*noise(vec2(x*36.+time*.28,4.));
          vec3 hue = mix(vec3(.035,.70,.52), vec3(.31,.10,.67),smoothstep(0.,.22,m));
          sky += hue * ray * exp(-abs(m)*10.)*smoothstep(-.045,.025,m)
            * mix(.36,1.,flight) * (.68+.32*sin(14.*x+time*.072));
          float w = length(d.xy/-d.z - vec2(mix(-.314,.24,flight),mix(.321,.264,flight)));
          float moon = 1.-smoothstep(.041,.042,w);
          float glow = exp(-w*7.);
          sky += vec3(.28,.44,.57)*glow + vec3(.74,.81,.84)*exp(-w*42.);
          sky = mix(sky,vec3(1.,1.,.962) - .17 * max(0.,clouds(p*179.)-.45),moon);
          vec2 wind = p * vec2(5.,22.) + vec2(time*.024,0.);
          float fog = smoothstep(.37,.84,clouds(wind))*exp(-h*4.4);
          sky = mix(sky, vec3(.29,.42,.59)+.53*glow+.27*flight*vec3(1.,.36,.28), fog);
          gl_FragColor=vec4(pow(max(sky,vec3(0.)),vec3(2.2)),1.);
        }`
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(2,2), material);
    mesh.frustumCulled = false;
    mesh.renderOrder = -10;
    return mesh;
  }

  function grid(T, w, d, vertex) {
    const xyz = [], tris = [];
    for (let j = 0; j <= d; j++) {
      for (let i = 0; i <= w; i++) {
        xyz.push(...vertex(i/w, j/d));
        const a = j * (w+1) + i;
        if (i < w && j < d) tris.push(a, a+1, a+w+1, a+w+1, a+1, a+w+2);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(xyz,3));
    geo.setIndex(tris);
    geo.computeVertexNormals();
    return geo;
  }

  function mountains(T, flying, noise, noiseMap) {
    const peaks = grid(T, 360, 84, (u,v) => {
      const x = (u - .5) * 1000, z = -132 - v * 360;
      const edge = smooth(clamp((Math.abs(x)-15)/125,0,1));
      let ridge = 0;
      for (let i = 1; i <= 64; i *= 2) {
        const r = Math.abs(noise(45+i*(x+27*v)/95, 33+i*z/135) * 2 - 1);
        ridge += (1-r) ** 2 / i;
      }
      const height = (33 + 61 * ridge) * (flying ? .70 : 1.) * Math.min(1, v*1.8) * (.55 + .45*edge);
      return [x,height - 5,z];
    });
    return new T.Mesh(peaks, new T.ShaderMaterial({
      uniforms:{field:{value:noiseMap}, flight:{value:+flying}},
      vertexShader:`
        varying vec3 pos;
        varying vec3 n;
        void main() {
          n=normal;
          pos=position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec3 pos;
        varying vec3 n;
        uniform float flight;
        uniform sampler2D field;
        void main() {
          vec3 face=normalize(cross(dFdx(pos),dFdy(pos)));
          vec3 dir=normalize(vec3(mix(-.88,.88,flight),.20,-.32));
          vec3 norm=normalize(n*.65+face*.35);
          vec2 uv = (pos.xy + pos.z*.55) * vec2(.008,.005);
          float detail = .65*texture2D(field,uv).r+.35*texture2D(field,uv*3.5).r;
          float rock = .53*norm.y + detail*.37 + pos.y*.0021;
          float snow = smoothstep(.56,.72,rock);
          float light=max(dot(norm,dir),0.);
          vec3 shade = mix(vec3(.052,.107,.19),vec3(.128,.154,.266),flight);
          vec3 silver = mix(vec3(.78,.89,.97),vec3(1.,.712,.635),flight);
          vec3 col=mix(shade,silver, (.105+light*.82)*(.26+snow*.74));
          vec3 haze = mix(vec3(.255,.50,.67),vec3(.66,.40,.52),flight);
          float depth=clamp((-pos.z-190.)/300.,0.,1.);
          col=mix(col,haze,clamp(.05+.40*depth+.65*exp(-pos.y*.028),0.,1.));
          gl_FragColor=vec4(pow(max(col,vec3(0.)),vec3(2.2)),1.);
        }`
    }));
  }

  function paintFir(g, w, h, rand) {
    g.lineCap='round';
    g.fillStyle='#162133';
    g.fillRect(w*.486,h*.05,w*.026,h*.89);
    // Individual drooping boughs carry blue snow and fine moonlit edges.
    for (let i=0; i<106; i++) {
      const v=(106-i)/106, y0=h*(.012+v*.847);
      const side = i%2 ? -1 : 1;
      const span = side * w * (.015+.476*Math.pow(v,1.12)) * (.35+.65*rand());
      const dy = h*(.017+.07*v)*(.67+.54*rand());
      const snow=rand();
      for (let j=0; j<2; j++) {
        if (j && snow<.14) continue;
        g.strokeStyle = j ? (side===-1 ? '#8eb4da' : '#446287') : (i%3 ? '#0b2235':'#153046');
        g.globalAlpha = j ? snow*.61+.42 : 1;
        g.beginPath();
        for (let l=0;l<45;l++) {
          const t=rand(), x=w*.50+span*t;
          const y=y0+dy*(t+.24*Math.sin(3.1*t))-j*5;
          const sz=(.65+v)*(.53+rand())*(1.23-t);
          g.moveTo(x,y);
          g.lineTo(x+side*sz*(rand()*19+7),y+(j ? -2-rand()*6 : 7+rand()*12)*sz);
        }
        g.lineWidth=j ? 2 : 3;
        g.stroke();
        g.globalAlpha=1;
      }
    }
  }

  // Build one tile of extruded Voronoi cells. The seed row past either end
  // comes from the opposite edge, so every fracture meets across the seam.
  function plates(T,random) {
    const nx=18,nz=66,dx=2.7,dz=3,period=nz*dz;
    const seeds=Array.from({length:nz},(_,j)=>
      Array.from({length:nx},(_,i)=>[(i+.1+.8*random()-nx*.5)*dx,(j+.1+.8*random())*dz]));
    const pos=[], data=[], bevel=[], tris=[];
    function append(x,h,y,r,s) {
      pos.push(x,h,y); bevel.push(r,s);
    }
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
      const [cx,cy]=seeds[j][i],a=random(),b=random();
      let points=[[-6,-6],[6,-6],[6,6],[-6,6]];
      for(let y=j-2;y<=j+2;y++)for(let x=i-2;x<=i+2;x++){
        if(x<0||x>=nx||x===i&&y===j)continue;
        const [sx,sy]=seeds[(y+nz)%nz][x];
        const vx=sx-cx,vy=sy-cy+Math.floor(y/nz)*period;
        const length=(vx*vx+vy*vy)*.5;
        const clipped=[];
        let p=points[points.length-1], d=p[0]*vx+p[1]*vy-length;
        for(const q of points){
          const next=q[0]*vx+q[1]*vy-length;
          if((next>0)!==(d>0)){
            const t=d/(d-next);
            clipped.push([mix(p[0],q[0],t),mix(p[1],q[1],t)]);
          }
          if(next<=0)clipped.push(q);
          p=q;d=next;
        }
        points=clipped;
      }
      // Both sides of each cut sample the same broken edge, even where
      // the lake wraps. Split long edges twice to leave small wedge tips.
      const outline=[];
      function cleave(x,y,x1,y1,depth){
        const len=Math.hypot(x1-x,y1-y);
        if(!depth||len<.84){outline.push([x,y]);return}
        const mx=(x+x1)*.5,my=(y+y1)*.5;
        const u=cx+mx,v=TAU*(cy+my)/period;
        const chip=Math.min(len*.123,.239);
        const px=mx+chip*Math.sin(6.48*u+117*v);
        const py=my+chip*Math.cos(8.23*u-83*v);
        cleave(x,y,px,py,depth-1);
        cleave(px,py,x1,y1,depth-1);
      }
      for(let k=0;k<points.length;k++){
        cleave(...points[k],...points[(k+1)%points.length],2);
      }
      points=outline;
      const base=pos.length/3, n=points.length;
      append(0,0,0,0,0);
      data.push(cx,-cy,a,b);
      for(let k=0;k<n;k++){
        const [x,y]=points[k];
        // A fine frosted lip turns into clear, dark blue ice below the surface.
        append(.968*x,0,-.968*y,.968,0);
        append(x,-.026,-y,1,.08);
        append(x,-.12,-y,1,.31);
        const foot=.86+.11*Math.sin(6*x+7*y+b*13);
        append(foot*x,-.69-.21*a-.08*Math.cos(9*x-y),foot*-y,1,1);
        for(let m=0;m<4;m++)data.push(cx,-cy,a,b);
        const ix=base+1+4*k, next=base+1+4*((k+1)%n);
        tris.push(base,ix,next);
        for(let m=0;m<3;m++)tris.push(ix+m,ix+m+1,next+m,next+m,ix+m+1,next+m+1);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('seed',new T.Float32BufferAttribute(data,4));
    geo.setAttribute('bevel',new T.Float32BufferAttribute(bevel,2));
    geo.setIndex(tris);
    return {geo,period};
  }

  function iceSheet(T,mirror,noise,rand,clock,beacon,distance,story=false,tail=null) {
    const group=new T.Group();
    // The same seeded 36 m tile, with sub-millimetre-looking scratches
    // filtered by mipmaps in the distance. Keep the random stream stable.
    const detail=matchMedia('(pointer: coarse)').matches?1:2;
    const cracks=texture(T,1024*detail,1024*detail,(g,w,h)=>{
      g.scale(detail,detail);w/=detail;h/=detail;
      g.fillStyle='#000';g.fillRect(0,0,w,h);
      function branch(x,y,angle,len,width) {
        const steps=Math.ceil(len/10);
        for(let i=0;i<steps;i++){
          angle+=(rand()-.5)*.95;
          const nx=x+Math.cos(angle)*10, ny=y+Math.sin(angle)*10;
          g.beginPath();g.moveTo(x,y);g.lineTo(nx,ny);
          g.strokeStyle='rgba(255,255,255,' + (.30+.67*rand())*(1-i/steps) + ')';
          g.lineWidth=width;g.stroke();
          if(rand()<.10 && width>.5)branch(nx,ny,angle+(rand()<.5?1:-1),40+rand()*70,width*.52);
          x=nx;y=ny;
        }
      }
      for(let i=0;i<72;i++)branch(rand()*w,rand()*h,rand()*TAU,90+rand()*420,.4+rand()*1.9);
      // Entrained bubbles occur in irregular clusters where trapped air
      // froze at different depths. Use an independent seed for the new layer.
      const frost=randomStream(5713);
      for(let j=0;j<350;j++){
        const x=frost()*w,y=frost()*h;
        g.fillStyle='rgba(255,255,255,'+(.18+.51*frost())+')';
        g.beginPath();
        for(let k=0;k<19;k++){
          const px=x+34*(frost()-.5),py=y+12*(frost()-.5),r=.14+1.12*frost()**4;
          g.moveTo(px+r,py);g.arc(px,py,r,0,TAU);
        }
        g.fill();
      }
      if(!story)return;
      // Keep the old surface detail in red. Green and blue hold a second,
      // radial fracture pattern and its milky, crushed-ice halo. Both
      // layers stay registered to their own position on the moving lake.
      const radial=randomStream(241221);
      g.globalCompositeOperation='multiply';
      g.fillStyle='#f00';g.fillRect(0,0,w,h);
      g.globalCompositeOperation='lighter';
      function fissure(x,y,a,n,scale){
        const mid=a,line=new Path2D();
        line.moveTo(x,y);
        for(let j=0;j<n;j++){
          a+=.29*(mid-a)+(radial()-.5)*.95;
          const len=7+radial()*19;
          x+=len*Math.sin(a);y+=len*Math.cos(a);
          line.lineTo(x,y);
          if(scale>.46&&radial()<.19)fissure(x,y,a+(radial()<.5?-1:1)*(.45+radial()*.94),2+radial()*9,.45*scale);
        }
        // Separate the deep, shadowed slit from the sunlit rim so the
        // shader can open them in sequence when a pressure front arrives.
        g.lineWidth=12*scale;g.strokeStyle='#000063';g.stroke(line);
        g.lineWidth=5.3*scale;g.strokeStyle='#0000ab';g.stroke(line);
        g.lineWidth=2.4*scale;g.strokeStyle='#00ff00';g.stroke(line);
      }
      // Several contact points along the fault prevent a single, bright
      // star at the centre of every loaded patch.
      for(let i=0;i<20;i++){
        const t=i%4-1.5;
        fissure(w/2+t*23,h/2+Math.sin(t*4)*31,TAU*(i+radial()*.9)/20,18+radial()*17,.61+1.05*radial());
      }
    });
    cracks.wrapS=cracks.wrapT=T.RepeatWrapping;
    cracks.anisotropy=4;
    const {geo,period}=plates(T,randomStream(61826));
    const rear=new T.Vector3(0,400,4), amber=new T.Color(1,.43,.10);
    const uniforms={reflection:{value:mirror.texture},noiseMap:{value:noise},cracks:{value:cracks},
      time:clock,distance,period:{value:period},lamp:beacon,behind:{value:rear},impact:{value:0},tint:{value:amber}};
    uniforms.pointScale={value:1};
    const defines=story?{CROSSING:1}:{};
    if(tail)defines.COACHES=1;
    if(story){
      uniforms.holes={value:Array.from({length:7},()=>new T.Vector4())};
      uniforms.load={value:new Float32Array(7)};
      uniforms.engine={value:new T.Vector3()};
      uniforms.flex={value:0};
      uniforms.tailLamp={value:new T.Vector4()};
      uniforms.fracture={value:new T.Vector3()};
      uniforms.trackPath={value:new T.Vector3()};
    }
    // The crack travels independently of the train. Two leading arms
    // split the ice beside the boiler before the centre gives way.
    const chasingIce=`
      uniform vec3 fracture;
      uniform vec3 trackPath;
      float onTrack(float z){
        // Follow each coupler, keeping a solid strip of ice under the
        // coaches until they clear the last plate.
        return mix(engine.x,trackPath.x,smoothstep(0.,6.4,z))
          + (trackPath.y-trackPath.x)*smoothstep(6.4,13.,z)
          + (trackPath.z-trackPath.y)*smoothstep(13.,19.4,z);
      }
      float breakLine(float dx){
        return max(fracture.z,fracture.x+19.4-smoothstep(2.5,7.8,abs(dx))*(32.9+fracture.x*.79));
      }
    `;
    const ice=new T.Mesh(geo,new T.ShaderMaterial({
      uniforms,defines,side:T.DoubleSide,
      vertexShader:`
        attribute vec4 seed;
        attribute vec2 bevel;
        uniform vec3 lamp, behind;
        uniform float time, distance, period, impact;
        varying vec3 world;
        varying vec4 clip;
        varying vec4 phase;
        varying vec2 rim;
        varying vec2 origin;
        #ifdef CROSSING
          uniform vec4 holes[7];
          uniform float load[7];
          uniform vec3 engine;
          ${chasingIce}
          varying vec4 fault;
        #endif

        void main(){
          #ifdef CROSSING
          vec2 c=vec2(seed.x,mod(seed.y+distance-35.,period)-period+35.);
          vec2 q=position.xz;
          origin=c+q-vec2(0.,distance);
          float pressure=0.,split=0.,drop=0.;
          vec2 outward=vec2(0.);
          fault=vec4(2.,2.,0.,0.);
          // Sample a plate at its generator, not per corner. Each chunk
          // stays rigid, including the bevel and the submerged blue wall.
          for(int i=0;i<7;i++){
            if(load[i]<=.001)continue;
            vec2 diff=c-holes[i].xy;
            vec2 rel=diff*holes[i].zw;
            float radius=length(rel)+.16*(seed.w-.5);
            float s=load[i];
            float front=.21+1.32*smoothstep(.04,.65,s);
            float p=(1.-smoothstep(front*.65,front+.33,radius))*smoothstep(.025,.35,s);
            if(p>pressure){
              pressure=p;
              fault=vec4((diff+q)*holes[i].zw,s,front);
              if(holes[i].x<0.)fault.x=-fault.x;
            }
            float opened=smoothstep(.47,1.,s);
            float broken=smoothstep(.46,.76,s)*(1.-smoothstep(opened-.16,opened+.27,radius));
            if(broken>split){
              split=broken;
              drop=broken*smoothstep(.04,.82,opened+.53-radius);
              outward=diff/max(.01,length(diff));
            }
          }
          // Fracture first, then throw the fractured slab up on edge,
          // roll it away from the train and submerge its blue wall.
          float wave=0.;
          if(fracture.y>0.){
            float dx=c.x-onTrack(c.y);
            float passed=c.y-breakLine(dx)+(seed.z-.5)*3.65;
            float spread=fracture.y*(1.-smoothstep(7.75,9.6,abs(c.x)));
            float crush=spread*smoothstep(-15.,-.9,passed);
            float released=spread*smoothstep(-2.7,1.9,passed);
            if(crush>pressure){
              pressure=crush;
              fault=vec4((mod(c-vec2(0.,distance)+9.,18.)-9.+q)/11.7,crush,1.42);
            }
            if(released>split){
              wave=released;
              split=released;
              drop=released*smoothstep(.4,6.4+2.8*seed.w,passed);
              outward=normalize(vec2(.34*dx,1.));
            }
          }
          float swell=sin(time*3.66+seed.z*31.);
          float crest=split*(1.-drop);
          float yaw=(seed.w-.5)*split*.91;
          q=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*q;
          // The cracks open before the pieces are released. Keep the
          // surviving plates broad enough to read their cross section.
          float sc=1.-.015*pressure*pressure-.176*split;
          vec2 shift=outward*split*(.25+.44*seed.z);
          vec2 axle=(c-vec2(engine.x,0.))*vec2(.41,.18);
          float bend=exp(-dot(axle,axle))*(.047+.26*engine.y);
          float y=position.y-bend+.025*swell*pressure;
          if(wave>0.){
            // Rotate every vertex about the same axis to preserve the
            // thickness and bevel of each tumbling piece.
            float angle=(.89+1.56*seed.z)*wave;
            float along=dot(q,outward);
            float a=cos(angle),b=sin(angle);
            q+=outward*(along*(a-1.)+position.y*b);
            y+=position.y*(a-1.)-along*b+crest*(.79+1.37*seed.w);
            shift+=outward*.48*wave;
          }else if(split>0.){
            // Hinge towards the void, then roll and rock on the swell.
            // Rotate in the normal plane so a rising slab never stretches.
            float angle=crest*(.86+seed.z*1.08)+split*(.13+.11*swell);
            float along=dot(q,outward);
            float a=cos(angle),b=sin(angle);
            q+=outward*(along*(a-1.)+position.y*b);
            y+=position.y*(a-1.)-along*b+crest*(.64+1.04*seed.w+.12*swell);
          }
          y-=drop*(2.12+seed.z);
          #else
          vec2 c=vec2(seed.x,mod(seed.y+distance-15.,period)-period+15.);
          vec3 gate=abs(c.y-lamp.y)<abs(c.y-behind.y)?lamp:behind;
          float diff=abs(c.x-gate.x);
          float crossDist=abs(c.y-gate.y);
          float wave=1.-smoothstep(19.,45.,-gate.y);
          float edge=smoothstep(gate.z-.33,gate.z+.93,diff);
          float zone=1.-smoothstep(4.,14.+seed.w*4.,crossDist);
          float pressure=wave*(.68+.32*seed.z)*zone;
          float split=edge*pressure;
          float drop=split*smoothstep(.1,.77,seed.w);
          float swell=sin(3.8*time+seed.z*31.+seed.w*8.);
          vec2 q=position.xz;
          origin=c+q-vec2(0.,distance);
          float yaw=split*(seed.w-.5);
          q=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*q;
          vec2 shift=split*vec2(sign(c.x-gate.x)*(.42+seed.z*.93),1.23*(seed.w-.5));
          float sc=1.-split*(.35+.38*seed.z);
          float pitch=split*(.43*swell+.67*(seed.w-.5));
          float crest=sin(3.14159*pressure)*edge;
          float rideWave=exp(-.075*dot(c-vec2(cameraPosition.x,-4.),c-vec2(cameraPosition.x,-4.)));
          float y=position.y+crest*(.28+seed.z*.60)+split*.29*swell-drop*.97;
          y+=pitch*q.x+split*.44*q.y*cos(time*2.83+seed.w*19.);
          y-=rideWave*(.09+.29*impact);
          y+=.035*pressure*swell;
          #endif
          // Form a continuous sheet before pressure opens the bevels.
          y+=min(-position.y,.026)*(1.-smoothstep(.01,.5,pressure));
          world=vec3(c.x+q.x*sc+shift.x,y,c.y+q.y*sc+shift.y);
          phase=vec4(pressure,split,seed.z,drop);
          rim=bevel;
          clip=projectionMatrix*viewMatrix*vec4(world,1.);
          gl_Position=clip;
        }`,
      fragmentShader:`
        varying vec3 world;
        varying vec4 clip;
        varying vec4 phase;
        varying vec2 rim,origin;
        #ifdef CROSSING
          varying vec4 fault;
          uniform float flex;
          uniform vec4 tailLamp;
          uniform vec3 engine;
          #ifdef COACHES
            ${chasingIce}
          #endif
        #endif
        uniform sampler2D reflection,noiseMap,cracks;
        uniform float time;
        uniform vec3 lamp,tint;
        float nz(vec2 p){return texture2D(noiseMap,p).r;}
        void main(){
          vec2 q=origin;
          vec2 uv=clip.xy/clip.w*vec2(.5,-.5)+.5;
          vec3 V=normalize(cameraPosition-world);
          vec3 N=normalize(cross(dFdx(world),dFdy(world)));
          vec2 grain=vec2(nz(q*.045),nz(q.yx*.073+29.5))-.5;
          float rough=nz(q*vec2(.011,.049))*.58+nz(q*.145)*.42;
          float drift=nz(q*.0038)+nz(q*.023)*.36;
          float fissure=texture2D(cracks,q/36.).r;
          float frost=smoothstep(.71,1.16,drift+.21*(rough-.45));
          float range=1.-smoothstep(23.,88.,length(world-cameraPosition));
          vec2 grainUV=vec2(.004,.011)*grain*range;
          vec2 micro=vec2(nz(q*.009)-.5,nz(q.yx*.012)-.5)*.006;
          // Adjacent windows and sky reflected on polished ice. View-dependent
          // Fresnel keeps grazing reflections stronger than those underfoot.
          uv+=grainUV+micro+N.xz*.129;
          vec3 reflected=texture2D(reflection,clamp(uv,.003,.997)).rgb;
          float ndv=clamp(dot(N,V),0.,1.);
          float fresnel=.058+.942*pow(1.-ndv,4.1);
          vec3 base=mix(vec3(.033,.141,.207),vec3(.096,.276,.372),.53*drift+.09*phase.z*phase.x);
          vec3 col=mix(base,reflected,(.36+.45*fresnel)*(1.-.68*frost))+(rough-.45)*.086;
          // A second displaced branch is visible through the blue layer.
          // Parallax follows the camera, while the cracks stay fixed to ice.
          float vein=texture2D(cracks,(q-.17*V.xz)/36.).r;
          float lip=smoothstep(.942+rough*.033,.998,rim.x);
          float depth=smoothstep(.0,.79,rim.y);
          float broken=max(phase.y,phase.x*.64);
          float stress=clamp(phase.x*1.22,0.,1.);
          float chips=smoothstep(.54,.86,rough+.18*grain.x);
          vec3 scatter=vec3(.40,.75,.89);
          col+=scatter*((fissure*.63+vein*.27)*(.54+.46*range)+.066*drift);
          col=mix(col,vec3(.56,.733,.85),frost*(.14+.27*rough)*range);
          // Deep-cut side walls absorb red light, while internal fractures
          // and trapped snow near the bevel scatter light back at the camera.
          vec3 side=mix(vec3(.69,.913,.979),vec3(.014,.146,.262),depth);
          float strata=nz(vec2(.091*(q.x+q.y),rim.y*.14));
          side+=scatter*(.27*strata+.16*chips-.12)*(1.-depth);
          col=mix(col,side,lip*clamp(stress*(.29+rim.y*3.5),0.,1.));
          col+=scatter*broken*(.115+.20*rough+.28*chips)*(1.-rim.y);
          vec3 moonDir=normalize(vec3(-.314,.321,-1.));
          vec3 grainNormal=normalize(N+vec3(grainUV.x,0.,grainUV.y)*3.8);
          float spec=max(0.,dot(grainNormal,normalize(moonDir+V)));
          col+=vec3(.48,.72,.84)*(.3*pow(spec,72.)+.6*pow(spec,460.))*(1.-.77*frost);
          col+=vec3(.38,.69,.79)*pow(max(0.,dot(N,normalize(vec3(-.45,.49,.51)))),12.)*(.42+rough);
          #ifdef CROSSING
          float beam=exp(-pow(abs(world.x-engine.x)/max(.04,(-world.z-3.)*.26),2.))*exp(-abs(world.z+13.)*.087);
          #else
          float beam=exp(-pow(abs(world.x-cameraPosition.x)/max(.04,-world.z*.24),2.))*exp(-abs(world.z+11.)*.095);
          #endif
          col+=vec3(.59,.47,.28)*beam*(.41+.59*rough);
          #ifdef CROSSING
          // Fractures race out from the load, with their tips staggered by
          // buried imperfections. The narrow leading glint fades quickly.
          float radius=length(fault.xy)+.22*grain.x+.11*grain.y;
          vec2 cuts=texture2D(cracks,.5+fault.xy*.31).gb;
          float attack=1.-smoothstep(fault.w-.12,fault.w+.055,radius);
          float fracture=attack*min(1.,phase.x*1.86);
          float tip=fracture*smoothstep(fault.w-.46,fault.w-.085,radius);
          vec3 clearIce=vec3(.59,.855,.985);
          col=mix(col,col*.39+vec3(.014,.068,.14),fracture*(.52+.48*rough));
          vec2 under=texture2D(cracks,.5+fault.xy*.31-.004*V.xz).gb;
          col*=1.-fracture*.78*cuts.y;
          float rimLight=.55+.45*smoothstep(.02,.29,radius);
          col+=clearIce*rimLight*(fracture*(cuts.x*1.29+under.x*.28+fissure*.5)+tip*(cuts.x*1.15+cuts.y*.58));
          col+=clearIce*lip*phase.x*(.20+.39*rough+.19*chips)*(1.-rim.y);
          col+=vec3(.24,.51,.61)*phase.y*(1.-smoothstep(.0,.088,abs(world.y+.42)));
          // Hairline cracks stay fixed in the bed. The tips catch light
          // as the bow wave passes, then subside behind the last axle.
          vec2 axle=abs(world.xz-vec2(engine.x,0.));
          float delay=world.z+4.6-.96*axle.x+.91*grain.y;
          float pulse=smoothstep(-.25,.47,delay)*(1.-smoothstep(.53,7.2,delay));
          float loadLight=flex*pulse*(1.-smoothstep(3.,9.,axle.x))*(1.-phase.y);
          vec2 threads=texture2D(cracks,q*vec2(.033,.046)+vec2(.17,.68)).gb;
          col+=clearIce*loadLight*(.74*fissure+.91*threads.x+.17*threads.y);
          // Broad wheel shadow and the warm glow from the rear of the cab.
          float shade=1.-smoothstep(.2,2.2,length(max(axle-vec2(.83,4.9),vec2(0.))));
          col*=1.-.61*shade;
          vec2 glowOffset=vec2(axle.x-1.23,world.z-6.18);
          col+=vec3(.47,.156,.04)*exp(-length(glowOffset*vec2(1.84,.52)))*(1.-engine.z)*rough;
          // Project both tail lamps onto the mirror plane. Frost and
          // surface grain break up the streaks as the camera turns.
          vec2 reflectedLamp=world.xz-V.xz*tailLamp.y/max(.14,V.y)-tailLamp.xz;
          reflectedLamp.x=abs(reflectedLamp.x)-1.12;
          reflectedLamp+=grain*vec2(.24,.58);
          float glimmer=exp(-length(reflectedLamp*vec2(3.95,1.07)));
          col+=vec3(1.,.19,.043)*glimmer*tailLamp.w*(.47+.92*rough)*(1.-frost*.8)*(1.-phase.y);
          #ifdef COACHES
            // Passenger windows leave interrupted pools of warm light on
            // either side of the coach shadows, following the driver's turns.
            float shoulder=abs(world.x-onTrack(world.z));
            float carriage=smoothstep(4.9,7.,world.z)*(1.-smoothstep(18.4,20.6,world.z));
            col*=1.-.62*carriage*(1.-smoothstep(.69,2.35,shoulder));
            float windows=exp(-1.04*abs(shoulder-2.21))*carriage;
            col+=vec3(.44,.189,.046)*windows*(.65+.19*cos(5.69*world.z)+.43*rough);
            vec2 marker=vec2(shoulder-1.26,world.z-19.4);
            col+=vec3(.66,.12,.033)*exp(-length(marker*vec2(2.,.62)))*rough;
          #endif
          #else
          vec2 delta=vec2(abs(world.x-lamp.x)-lamp.z,world.z-lamp.y);
          float glow=exp(-length(delta*vec2(.84,.27)));
          float bridge=(1.-smoothstep(-.4,.8,delta.x))*exp(-.083*abs(delta.y));
          col+=tint*(glow*(.61+rough)+.27*bridge);
          col+=vec3(.31,.46,.48)*(1.-smoothstep(.0,.073,abs(world.y+.42)))*phase.y;
          #endif
          gl_FragColor=vec4(pow(max(col,vec3(.002)),vec3(2.2)),1.);
        }`
    }));
    ice.frustumCulled=false;
    const water=new T.Mesh(new T.PlaneGeometry(86,story?280:225,detail*54,detail*160),new T.ShaderMaterial({
      uniforms,defines,
      vertexShader:`
        varying vec3 world;
        varying vec4 clip;
        uniform float time,distance;
        #ifdef CROSSING
          uniform vec3 engine;
        #endif
        void main(){
          world=(modelMatrix*vec4(position,1.)).xyz;
          vec2 lake=world.xz-vec2(0.,distance);
          float surge=sin(dot(lake,vec2(.87,1.55))+time*4.17);
          float crosswave=sin(dot(lake,vec2(1.33,-.41))-time*3.68);
          world.y+=.047*surge+.027*crosswave;
          #ifdef CROSSING
            // The displacement wave travels away from the first axle.
            float r=length((world.xz-vec2(engine.x,0.))*vec2(1.,.72));
            float ring=r-16.*engine.z;
            world.y+=.26*exp(-.35*ring*ring)*sin(engine.z*3.14159);
          #endif
          clip=projectionMatrix*viewMatrix*vec4(world,1.);
          gl_Position=clip;
        }`,
      fragmentShader:`
        varying vec3 world;
        varying vec4 clip;
        uniform sampler2D reflection,noiseMap;
        uniform float time,distance;
        uniform vec3 lamp;
        #ifdef CROSSING
          uniform vec4 holes[7];
          uniform float load[7];
          uniform vec3 engine;
          ${chasingIce}
        #endif
        float noise(vec2 p){return texture2D(noiseMap,p).r;}
        void main(){
          vec2 uv=clip.xy/clip.w*vec2(.5,-.5)+.5;
          vec2 p=(world.xz-vec2(0.,distance))*vec2(.009,.026);
          float sw=noise(p+.013*time)*.58+noise(p*2.23-.018*time)*.32+noise(p*5.44)*.10;
          vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
          vec3 view=normalize(cameraPosition-world);
          vec2 ripple=vec2(sw,noise(p.yx*1.7+time*.008))-.5;
          normal=normalize(normal+vec3(ripple.x,0.,ripple.y)*.46);
          vec3 mirror=texture2D(reflection,clamp(uv+normal.xz*vec2(.12,.32),.003,.997)).rgb;
          float fresnel=pow(1.-clamp(dot(normal,view),0.,1.),3.);
          float highlight=max(0.,dot(normal,normalize(view+vec3(-.315,.321,-.986))));
          vec3 col=vec3(.001,.013,.024)+mirror*(.048+.41*fresnel);
          col+=vec3(.45,.74,.92)*(.47*pow(highlight,65.)+1.2*pow(highlight,214.));
          #ifdef CROSSING
          float surf=0.,ripples=0.;
          vec2 uv2=world.xz-vec2(0.,distance);
          float roll=noise(uv2*vec2(.004,.008)+time*vec2(.0013,-.0023));
          float chop=noise(uv2*vec2(.009,.023)+time*vec2(.004,-.01)+.005*roll);
          float bubbles=noise(uv2*vec2(.026,.041)+.009*chop+vec2(.004*time));
          for(int i=0;i<7;i++){
            if(load[i]<.46)continue;
            vec2 offset=world.xz-holes[i].xy;
            float r=length(offset*holes[i].zw);
            float edge=smoothstep(.47,1.,load[i]);
            float crest=r-edge+.25*(roll-.5)+.16*(chop-.5)+.065*(bubbles-.5);
            float surge=1.-smoothstep(.0,.32,abs(crest));
            surf=max(surf,surge);
            float ring=sin(length(offset)*7.-time*5.+4.*chop+7.*roll);
            ripples=max(ripples,smoothstep(.58,.99,ring)*surge);
          }
          if(fracture.y>0.){
            float front=world.z-breakLine(world.x-onTrack(world.z))+3.*(roll-.5)+4.*(chop-.5);
            float whitewater=fracture.y*(1.-smoothstep(1.5,9.,abs(front-2.8)));
            surf=max(surf,whitewater);
            ripples=max(ripples,whitewater*smoothstep(.41,.67,bubbles));
          }
          float wake=length((world.xz-vec2(engine.x,0.))*vec2(.34,.15));
          surf=max(surf,sin(engine.z*3.14159)*(1.-smoothstep(.2,1.43,wake)));
          float spray=smoothstep(.48,.79,chop*.33+roll*.28+bubbles*.39);
          float glints=pow(smoothstep(.57,.89,chop*.4+roll*.52+bubbles*.08),4.);
          vec2 local=world.xz-vec2(engine.x,0.);
          float shock=length(local*vec2(1.,.72))-engine.z*16.;
          float whitecap=(1.-smoothstep(.01,1.55,abs(shock+chop-.5)))*sin(engine.z*3.14159);
          float fizz=noise(uv2*.102+vec2(roll,chop)*.024+time*.027);
          float lace=smoothstep(.44,.66,.44*spray+.32*bubbles+.24*fizz);
          col+=vec3(.01,.082,.105)*(chop*.64+roll*.36)*roll;
          col+=vec3(.16,.42,.56)*glints;
          col+=vec3(.22,.54,.75)*ripples*(.08+.35*spray);
          col+=vec3(.66,.884,1.)*(surf*(.028+lace*.85)+whitecap*(.12+.64*fizz));
          // Warm broken streaks from the cab as the ice rolls away.
          col+=vec3(.56,.16,.043)*exp(-abs(local.x)*.57-abs(local.y-6.)*.43)
            *(.22+1.28*chop)*(1.-smoothstep(.22,.66,engine.z));
          col*=1.-.54*(1.-smoothstep(.24,.9,wake))*(1.-engine.z);
          #endif
          gl_FragColor=vec4(col,1.);
        }`
    }));
    water.rotation.x=-Math.PI/2;
    water.position.set(0,-.42,-105);
    group.add(ice,water);

    // Brittle spalls are thin wedges with a bright bevel. Every instance
    // reflects the same sky as the parent slab, including during flight.
    const cut=new T.BufferGeometry();
    const corners=[[1,.12,.09],[.24,.49,.73],[-.76,.41,.52],[-.94,.06,-.39],
      [-.25,.32,-.9],[.43,.13,-.81],[.11,.61,-.03],[-.29,-.62,.08]];
    const faces=[];
    for(let i=0;i<6;i++)faces.push(6,(i+1)%6,i,7,i,(i+1)%6);
    cut.setAttribute('position',new T.Float32BufferAttribute(corners.flat(),3));
    cut.setIndex(faces);
    const shardMat=new T.ShaderMaterial({
      uniforms,side:T.DoubleSide,
      vertexShader:`
        varying vec3 world;
        varying float edge;
        void main(){
          world=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
          edge=length(position.xz);
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
      fragmentShader:`
        varying vec3 world;
        varying float edge;
        void main(){
          vec3 n=normalize(cross(dFdx(world),dFdy(world)));
          vec3 v=normalize(cameraPosition-world);
          float grazing=pow(1.-clamp(dot(n,v),0.,1.),2.);
          float sky=.5+.5*reflect(-v,n).y;
          vec3 col=mix(vec3(.016,.108,.195),vec3(.35,.72,.93),sky*.77+grazing*.36);
          col+=vec3(.56,.88,1.)*(smoothstep(.65,1.,edge)*.65+pow(sky,12.)*.78);
          col+=vec3(.87,.63,.27)*pow(max(0.,dot(n,normalize(vec3(.38,.42,.77)))),16.);
          gl_FragColor=vec4(col,1.);
        }`
    });
    const count=300, shards=new T.InstancedMesh(cut,shardMat,count);
    const random=randomStream(961);
    const params=Array.from({length:count},(_,i)=>({
      sign:i%2?-1:1, x:random()**1.72, size:.05+.466*random()**2,
      turn:random()*TAU, z:(random()-.5)*21,delay:random()
    }));
    const tmp=new T.Object3D();
    shards.frustumCulled=false;
    group.add(shards);
    if(story){
      // The discharge at a moving crack front ejects a short spray,
      // followed by low, bobbing fragments at the exposed waterline.
      const rain=new T.BufferGeometry(),countPerPatch=detail*172;
      const batches=7*countPerPatch+1540*detail;
      const seeds=new Float32Array(batches*3);
      const patchIds=Uint8Array.from({length:batches},(_,j)=>Math.min(7,Math.floor(j/countPerPatch)));
      rain.setAttribute('patchId',new T.BufferAttribute(patchIds,1));
      for(let j=0;j<seeds.length;j++)seeds[j]=random();
      rain.setAttribute('position',new T.BufferAttribute(seeds,3));
      const drops=new T.Points(rain,new T.ShaderMaterial({
        uniforms,transparent:true,depthWrite:false,
        vertexShader:`
          uniform vec4 holes[7];
          uniform float load[7];
          uniform float time;
          uniform vec3 engine;
          ${chasingIce}
          varying float alpha;
          varying float sparkle;
          uniform float pointScale;
          attribute float patchId;
          void main(){
            sparkle=position.y;
            bool bow=patchId>6.5;
            int i=int(min(6.,patchId));
            float stress=load[i];
            alpha=0.;
            gl_PointSize=1.;
            gl_Position=vec4(2.,2.,2.,1.);
            bool wake=bow&&fracture.y>0.;
            if(stress<=.48&&!wake&&!bow)return;
            vec4 opening=holes[i];
            float age=fract(position.z+time*(.81+.31*position.y));
            float arc=4.*age*(1.-age);
            float blast=i==6?sin(engine.z*3.14159):sin(stress*3.14159)*.42;
            float force=smoothstep(.48,.79,stress);
            float radius=mix(.1,.92,smoothstep(.47,1.,stress));
            float a=position.x*6.283185;
            vec2 p=vec2(cos(a),sin(a));
            vec2 xz=opening.xy+p*((radius-.21*position.y)/opening.zw+(age-.27)*(1.+blast*1.4));
            float y=-.36+arc*(.30+.57*position.y+blast*(.5+position.y*2.3))*force;
            if(wake){
              // Droplets lose contact with the moving crack at launch.
              // They keep their world position as the engine races away.
              float dx=(position.x-.5)*21.;
              float speed=4.3+position.y*4.8;
              float elapsed=mod(time+position.z*1.4,2.*speed/9.81);
              float edge=breakLine(dx);
              xz.x=onTrack(edge)+dx+sign(dx)*elapsed*1.65;
              xz.y=edge+elapsed*21.8+(position.z-.5)*3.3;
              y=-.36+elapsed*(speed-4.905*elapsed);
              force=fracture.y*(1.-smoothstep(7.8,9.2,abs(xz.x)));blast=.79;
              arc=smoothstep(-.35,.33,y);
            }else if(bow&&position.z<.19){
              // Low spray where a loaded bogie first skims the surface.
              float side=position.x>.5?1.:-1.;
              force=smoothstep(.42,.96,engine.y)*(1.-smoothstep(.14,.48,engine.z));
              xz=vec2(engine.x+side*(1.11+age*1.26),-3.9+fract(position.x*2.)*8.3+age*2.7);
              y=-.35+arc*(.76+position.y*1.17)*force;
              blast=.49;
            }else if(bow){
              // A curtain of water follows the wheelsets from the front
              // bogie to the cab as the nose dives. The jet fans out on
              // the way down, falling back in before the train disappears.
              float side=position.x>.5?1.:-1.;
              float lift=sin(smoothstep(.0,.98,engine.z)*3.14159);
              // A single advancing burst instead of a constant fountain.
              // The front wheels hit first. The rear wheels throw a second
              // curtain of spray at the cab as the boiler goes under.
              float lane=fract(position.x*2.);
              float elapsed=engine.z*3.7-lane*1.46-.41*position.z;
              float launch=3.72+position.y*5.18;
              float flightTime=2.*launch/9.81;
              if(elapsed<=0.||elapsed>flightTime)return;
              force=.94;
              xz.x=engine.x+side*(1.13+.37*position.z+elapsed*(.85+2.33*position.z));
              xz.y=-5.+lane*10.3+elapsed*(position.z-.38)*2.63;
              y=-.37+elapsed*(launch-4.905*elapsed);
              arc=smoothstep(0.,.19,elapsed)*(1.-smoothstep(.75,1.,elapsed/flightTime));
              blast=.54+.32*lift;
            }
            vec4 v=viewMatrix*vec4(xz.x,y,xz.y,1.);
            gl_Position=projectionMatrix*v;
            gl_PointSize=pointScale*clamp((22.+108.*pow(position.z,6.))*(.62+blast)/max(.1,-v.z),1.,29.);
            alpha=force*arc*(.56+.31*position.y-.17*position.z);
          }`,
        fragmentShader:`
          varying float alpha;
          varying float sparkle;
          void main(){
            vec2 p=gl_PointCoord-.5;
            p.x*=1.+sparkle*.5;
            float r=dot(p,p);
            vec3 c=mix(vec3(.28,.62,.91),vec3(1.35,1.53,1.64),sparkle);
            gl_FragColor=vec4(c,alpha*(1.-smoothstep(.01,.245,r)));
          }`
      }));
      drops.onBeforeRender=renderer=>{
        uniforms.pointScale.value=clamp(renderer.domElement.height/830,.65,3.);
      };
      drops.frustumCulled=false;
      group.add(drops);
      const holes=uniforms.holes.value, levels=uniforms.load.value;
      group.update=(previous,travel,impact,f)=>{
        if(!f)return;
        const sink=clamp(f.sink||0,0,1),x=f.x*8,t=clock.value;
        uniforms.engine.value.set(x,f.fragility||0,sink);
        uniforms.flex.value=f.rail?0:clamp(f.speed/12,0,1)*(.59+.41*f.fragility)*(1-sink);
        uniforms.fracture.value.set(f.chaseGap||0,f.fracture||0,f.shore||0);
        if(tail)uniforms.trackPath.value.set(tail(6.4).x,tail(13).x,tail(19.4).x);
        const lamps=uniforms.tailLamp.value;
        if(tail)lamps.set(uniforms.trackPath.value.z,1.57,19.4,.68);
        else lamps.set(x-5.9*Math.sin(f.yaw),2.11,5.9,f.braking?1.21:.49);
        lamps.w*=1-smooth(clamp(sink*2.25,0,1));
        levels.fill(0);
        for(let i=0;i<Math.min(f.breaks?.length||0,6);i++){
          const hit=f.breaks[i];
          holes[i].set(hit.x,travel-hit.d,1/Math.max(1,hit.rx),1/Math.max(1,hit.rz));
          levels[i]=clamp(hit.stress,0,1);
        }
        // Final collapse under both axles is a large widening well even
        // when one of the smaller preceding cracks was off to one side.
        // Carry the bow crack through the handoff from recoverable load
        // to sinking, so the existing hole cannot snap shut on impact.
        const widening=smooth(Math.min(1,sink*3));
        holes[6].set(x,-2*(1-widening),1/5.5,1/10);
        if(sink>0)levels[6]=.81+.19*widening;
        let shown=0;
        for(let i=0;i<7;i++){
          const stress=levels[i];
          if(stress<.45)continue;
          const center=holes[i], opened=smooth(clamp((stress-.47)/.53,0,1));
          const depth=smooth(clamp((stress-.45)/.3,0,1));
          for(let j=0;j<31;j++){
            const p=params[j+i*31],a=p.turn;
            const stage=clamp((stress-.45-p.delay*.22)/.33,0,1);
            const arc=4*stage*(1-stage);
            const spread=.22+.78*opened-.32*p.x;
            const size=p.size*depth*(.98+.14*arc);
            const y=-.4+depth*(.11+.144*Math.sin(t*3.18+a))+arc*(1.43-.71*p.x)*(.83+.17*Math.sin(t*4.5+a));
            tmp.position.set(center.x+Math.cos(a)*spread/center.z,y,
              center.y+Math.sin(a)*spread/center.w);
            tmp.scale.set(size*1.63,size*(.46+arc*.3),size);
            tmp.rotation.set(arc*3+.18*Math.cos(t*1.7+a),a+stage*4,.32*p.sign+arc);
            tmp.updateMatrix();shards.setMatrixAt(shown++,tmp.matrix);
          }
        }
        if(sink>0){
          for(let j=0;j<105&&shown<count;j++){
            const p=params[j],age=sink*3.7-p.delay*1.77;
            const rise=3.1+5.5*p.x;
            if(age<0||age>2*rise/9.81)continue;
            const size=p.size*(.94-.31*p.x);
            tmp.position.set(x+p.sign*(1.56+age*(1.46+p.delay*2.7)),
              -.32+age*(rise-4.905*age),p.delay*9.3-4.2+age*Math.cos(p.turn)*2.13);
            tmp.rotation.set(p.turn+age*7,age*5,age*3.6+p.sign);
            tmp.scale.set(1.57*size,.73*size,size);
            tmp.updateMatrix();shards.setMatrixAt(shown++,tmp.matrix);
          }
        }
        if(f.fracture>0){
          // A handful of large faceted splinters ride above the finer spray.
          for(let j=0;j<214&&shown<count;j++){
            const p=params[j],dx=p.sign*(.25+p.delay*9.9);
            const speed=4.4+4.17*p.x,dt=(t+p.turn)%(2*speed/9.81);
            const front=Math.max(f.shore,f.chaseGap+19.4-smooth(clamp((Math.abs(dx)-2.5)/5.3,0,1))*(32.9+f.chaseGap*.79));
            const impactX=tail(clamp(front,1,19.4)).x+dx+p.sign*dt*2.55;
            if(Math.abs(impactX)>8.95)continue;
            const size=p.size*.94*f.fracture;
            tmp.position.set(impactX,-.42+dt*(speed-4.905*dt),front+dt*21.8);
            tmp.rotation.set(p.turn+dt*7,dt*5,dt*2.1+p.sign);
            tmp.scale.set(size*1.23,size*.54,size);tmp.updateMatrix();
            shards.setMatrixAt(shown++,tmp.matrix);
          }
        }
        shards.count=shown;
        drops.visible=shards.visible=shown>0;
        if(shown)shards.instanceMatrix.needsUpdate=true;
      };
      return group;
    }
    group.update=(previous,travel,impact)=>{
      if(previous)rear.set(previous.x,travel-previous.d,previous.width);
      uniforms.impact.value=impact;
      const [gx,gz,gap]=beacon.value.toArray();
      shards.visible=gz>-46;
      if(!shards.visible)return;
      for(let i=0;i<count;i++){
        const p=params[i], s=p.size;
        const x=gx+p.sign*(gap+.24+p.x*19);
        const force=smooth(clamp((gz+44-p.delay*9)/13,0,1));
        const age=clamp((gz+27-p.delay*14)/21,0,1);
        const y=-1+(1.02+.22*Math.cos(clock.value*5+p.turn))*force;
        const arc=4*age*(1-age);
        tmp.position.set(x+arc*p.sign*.72,y+arc*(1.18-.93*p.x)*(1-.86*s),gz+p.z+arc*p.x);
        tmp.scale.set(s*1.37,s*(.49+arc*.65),s*.89);
        tmp.rotation.set(age*5+p.turn,clock.value*.36+p.turn,p.turn+age*2);
        tmp.updateMatrix();shards.setMatrixAt(i,tmp.matrix);
      }
      shards.instanceMatrix.needsUpdate=true;
    };
    return group;
  }

  // Batch repeated architecture and ornamental metalwork by material.
  function batch(T, parent) {
    const groups=new Map(), tmp=new T.Object3D();
    function put(geo, material, x,y,z, sx,sy,sz, rx=0,ry=0,rz=0) {
      tmp.position.set(x,y,z);
      tmp.rotation.set(rx,ry,rz);
      tmp.scale.set(sx,sy,sz);
      tmp.updateMatrix();
      const key=geo.uuid+material.uuid;
      if(!groups.has(key)) groups.set(key,{geo,material,transforms:[]});
      groups.get(key).transforms.push(tmp.matrix.clone());
    }
    put.finish=()=>{
      for(const {geo,material,transforms} of groups.values()) {
        const item=new T.InstancedMesh(geo,material,transforms.length);
        transforms.forEach((matrix,i)=>item.setMatrixAt(i,matrix));
        parent.add(item);
      }
      groups.clear();
    };
    return put;
  }

  function glowMap(T) {
    return texture(T,128,128,(g,w,h)=>{
      const grad=g.createRadialGradient(64,64,0,64,64,64);
      for (const [r,a] of [[0,1],[.04,.90],[.11,.57],[.22,.25],[.42,.10],[.7,.032],[1,0]]) {
        grad.addColorStop(r,'rgba(255,255,255,'+a+')');
      }
      g.fillStyle=grad;g.fillRect(0,0,w,h);
    });
  }

  function village(T, flying, rand, noise, glow, platform=false, wind=null) {
    const box=new T.BoxGeometry(1,1,1), quad=new T.PlaneGeometry(1,1);
    const spruce=wind?new T.PlaneGeometry(1,1,1,4):quad;
    const cone=new T.ConeGeometry(1,1,6);
    const lakeside=!platform&&!flying;
    const rock=lakeside?new T.DodecahedronGeometry(1):null;
    const frostEdge=lakeside?casting(T,.08):box;
    const detailRand=randomStream(41597);
    const pineColours=[0xbcdaf9,0xf1f7ff,0x86accf,0xffffff].map(color=>{
      const map=texture(T,256,512,(g,w,h)=>paintFir(g,w,h,rand));
      map.colorSpace=T.SRGBColorSpace;
      const mat=new T.MeshBasicMaterial({map,color,alphaTest:.34,side:lakeside?T.DoubleSide:T.FrontSide});
      return wind?wind.bend(mat):mat;
    });
    const mat=color=>new T.MeshLambertMaterial({color});
    const snow=mat(0x95afd6), board=mat(0x341616), brick=mat(0x803324), timber=mat(0x785447);
    const gable=new T.CylinderGeometry(1,1,1,3,1,false);
    const siding=texture(T,128,256,(g,w,h)=>{
      for (let n=0;n<16;n++) {
        const l=85+rand()*13;
        g.fillStyle='hsl(0 0% '+l+'%)'; g.fillRect(0,n*16,w,16);
        g.fillStyle='#555'; g.fillRect(0,n*16,w,2);
      }
    });
    siding.colorSpace=T.SRGBColorSpace;
    const walls=[timber,brick,mat(0x36566b),mat(0x92653c),mat(0x31514a)];
    for(const wall of walls) wall.map=siding;
    const accent=mat(0xb08b62);
    const roofSnow=mat(0xb0ccf0);
    const slate=mat(0x324560);
    const bankSnow=new T.MeshLambertMaterial({color:0xa5c2ea,vertexColors:true});
    const chimneyMist=new T.MeshBasicMaterial({
      color:0xe2e8ff,map:glow,opacity:.19,blending:T.AdditiveBlending,depthWrite:false,transparent:true
    });
    const chimneyRnd=randomStream(3852);
    const amber=new T.MeshBasicMaterial({color:0xffdea2});
    const halo=new T.MeshBasicMaterial({color:0xff7212,map:glow,opacity:.78,fog:false,blending:T.AdditiveBlending,transparent:true,depthWrite:false});
    const shadow=new T.MeshBasicMaterial({
      color:0x061128,map:glow,opacity:.7,transparent:true,depthWrite:false
    });
    const pieces=[];
    const spacing=82;
    const road=z=>6.5*Math.sin(TAU*z/(spacing*2)) + 1.4*Math.cos(TAU*z/spacing);
    const snowLine=(x,z)=>{
      const bank=Math.abs(x) - 15 - 2*Math.sin(TAU*z/spacing);
      return flying ? 0 : Math.max(-2,Math.min(1.2,bank*.8)) + Math.max(0,bank-13)*(.18+.53*noise(x/36,Math.sin(TAU*z/spacing)+9));
    };
    for(let i=0;i<4;i++) {
      const layer = new T.Group();
      const earth = grid(T,150,42,(u,v)=>{
        const x=(u-.5)*204, z=-v*spacing;
        return [x,snowLine(x,z)+.21*(noise(x/4,Math.sin(TAU*v)*6)-.5),z];
      });
      layer.add(new T.Mesh(earth,snow));
      if(!flying && !platform) {
        for(const side of [-1,1]) {
          snowDrift(T,layer,bankSnow,noise,side*17.7-6.6,side*17.7+6.6,0,-spacing,28,126,(x,z,r)=>{
            const water=Math.abs(x)-15-2*Math.sin(TAU*z/spacing);
            const blend=Math.min(1,-z*.6,(z+spacing)*.6);
            const billow=noise(x*.44,z*.28+17*i);
            const drift=.04+blend*(.48*r+.66*billow-.19);
            return snowLine(x,z)+drift+.25*Math.sin(Math.PI*clamp(.29*water,0,1));
          });
        }
      }
      const put=batch(T,layer);
      function fir(x,z,h) {
        const mat=pineColours[Math.floor(rand()*4)];
        const base=snowLine(x,z);
        const yaw=platform ? Math.atan2(5-x,-z+82*i-8) : 0;
        put(spruce,mat,x,base+h*.398,z,h*.63,h,1,0,yaw);
        if(lakeside&&Math.abs(x)<30){
          // The side camera looks across the shore when the train tips.
          // Crossed crowns share one wind phase and hide the trunk at
          // different heights as the camera moves around it.
          put(spruce,mat,x,base+h*.398,z,h*.57,h,1,0,1.38+detailRand()*.38);
          put(cone,board,x,base+h*.235,z,h*.019,h*.61,h*.019);
        }
        if(Math.abs(x)<27) put(quad,shadow,x,base+.16,z,h*1.2,h,.1,-Math.PI/2);
      }
      function cabin(x,z,w,high,tower=false) {
        const y=snowLine(x,z)-.33, d=w*1.17;
        const wall=walls[Math.floor(rand()*walls.length)];
        const balcony=chimneyRnd()>.45;
        const sideFacingRoad=-Math.sign(x);
        put(box,wall,x,y+high*.5,z,w,high,d);
        put(quad,shadow,x,y+.46,z,w*3.8,d*4,1,-Math.PI/2);
        for(const a of [-1,1]) for(const b of [-1,1]) {
          put(box,board,x+a*.48*w,y+high*.5,z+b*.49*d,.34,high,.24);
        }
        const pitch=.78;
        const doorX=x+sideFacingRoad*w*.509;
        put(box,board,x,y+.39,z,w*1.055,.72,d*1.045);
        put(box,board,doorX,y+1.67,z,.25,2.56,1.37);
        put(box,amber,doorX+sideFacingRoad*.14,y+2.18,z,.056,.72,.78);
        put(box,board,doorX+sideFacingRoad*.21,y+2.18,z,.12,.79,.096);
        put(box,snow,doorX+sideFacingRoad*.54,y+.55,z,1.33,.21,1.95);
        if(balcony){
          const deckX=doorX+sideFacingRoad*.81;
          put(box,board,deckX,y+2.95,z,1.85,.23,d*.77);
          put(box,snow,deckX,y+3.14,z,1.88,.19,d*.78);
          put(box,accent,doorX+sideFacingRoad*1.63,y+4.02,z,.14,.16,d*.78);
          if(lakeside)for(let b=-5;b<=5;b++)
            put(box,board,doorX+sideFacingRoad*1.63,y+3.58,z+b*d*.061,.075,.89,.075);
          for(const side of [-1,1]) {
            put(box,board,doorX+sideFacingRoad*1.57,y+2.14,z+side*d*.36,.19,3.89,.17);
          }
        }
        if(!flying && !tower) put(box,accent,x,y+high-2.72,z,w*1.027,.131,d*1.027);
        if(tower) {
          put(cone,board,x,y+high+w*.83,z,w*.87,w*1.9,w*.87);
          put(cone,snow,x,y+high+w*.92,z,w*.85,w*1.88,w*.85);
          put(box,amber,x,y+high+1.87*w,z,.13,2.2,.13);
          put(quad,halo,x,y+high+1.93*w,z+.13,7,7,1);
          for(let j=0;j<4;j++) put(box,amber,x,y+high+1.94*w,z,.11,1.01,.13,0,0,j*Math.PI/4);
        } else {
          put(gable,wall,x,y+high+.128*w,z,.569*w,d*.995,.335*w,-Math.PI/2);
          put(box,board,x,y+high-.11,z,w*1.02,.21,d*1.03);
          const loft=z+d*.504;
          put(box,board,x,y+high+.90,loft,1.12,1.22,.11);
          put(box,amber,x,y+high+.90,loft+.062,.88,1.02,.061);
          put(box,board,x,y+high+.90,loft+.111,.108,1.08,.11);
          put(box,board,x,y+high+.90,loft+.111,.91,.088,.11);
          put(quad,halo,x,y+high+.90,loft+.21,4.91,4.91,1);
          for(const sign of [-1,1]) {
            put(box,board,x+sign*w*.285,y+high+w*.20,z,w*.84,.4,d+.75,0,0,-sign*pitch);
            put(frostEdge,roofSnow,x+sign*w*.285,y+high+w*.28,z,w*.84,.32,d+.78,0,0,-sign*pitch);
            if(lakeside){
              // Short icicles in clusters along the snowy eaves.
              for(let b=0;b<22;b++){
                const len=.13+.42*detailRand()**2;
                const px=x+sign*w*.579;
                put(cone,roofSnow,px,y+high-.077*w-len*.45,z+(detailRand()-.5)*d,.051,len,.051,Math.PI);
              }
            }
            put(box,board,x+sign*w*.568,y+high-.124*w,z,.21,.34,d+.85);
            put(box,snow,x+sign*w*.568,y+high-.065*w,z,.27,.14,d+.88);
            put(box,accent,x+sign*w*.259,y+high+.221*w,loft-.015,.148,w*.685,.18,0,0,sign*pitch);
            for(let k=0;k<7;k++) {
              const px=x+sign*(.065+.079*k)*w, py=y+high+w*(.385-.079*k);
              put(quad,halo,px,py,z+d*.5+.42,1.33,1.33,1);
              put(box,amber,px,py,z+d*.5+.38,.083,.09,.12);
            }
          }
          const chimneyX=x+w*(chimneyRnd()>.5 ? .174:-.174);
          const chimneyZ=z+(.1-chimneyRnd()*.38)*d;
          const chimneyY=y+high+w*(.53+chimneyRnd()*.19);
          put(box,brick,chimneyX,chimneyY-1.41,chimneyZ,.78,2.92,.78);
          put(box,board,chimneyX,chimneyY-.18,chimneyZ,.94,.31,.94);
          put(box,snow,chimneyX,chimneyY+.035,chimneyZ,.98,.16,.98);
          put(box,board,chimneyX,chimneyY+.12,chimneyZ,.55,.035,.56);
          if(chimneyRnd()>.40) for(let j=0;j<3;j++){
            put(quad,chimneyMist,chimneyX+j*.49,chimneyY+.6+j*.9,chimneyZ,2+j*1.47,4+j*.92,1,0,0,-.37);
          }
          if(chimneyRnd()>.41) {
            const dormerX=x+sideFacingRoad*w*.326, dormerZ=z+d*.192, dormerY=y+high+w*.24;
            put(box,wall,dormerX,dormerY,dormerZ,1.82,1.79,1.75);
            put(box,amber,dormerX+sideFacingRoad*.932,dormerY+.15,dormerZ,.059,.86,.91);
            put(box,board,dormerX+sideFacingRoad*.97,dormerY+.13,dormerZ,.06,.93,.083);
            put(box,roofSnow,dormerX,dormerY+1.01,dormerZ,2.2,.28,2.13);
          }
        }
        for(const a of [-1,1]) {
          for(const k of [0,1]) {
            const cx=x+(k ? -Math.sign(x)*w*.505 : a*w*.25);
            const cy=y+high-1.47;
            const cz=z+(k ? a*d*.25 : d*.505);
            put(box,amber,cx,cy,cz,k ? .05 : .94,1.43,k ? .94 : .05);
            put(box,snow,cx,cy-.786,cz,k ? .38:1.35,.15,k?1.35:.38);
            if(!flying || !k) for(const sign of [-1,1]) {
              put(box,accent,cx+(k?0:sign*.641),cy,cz+(k?sign*.641:0),k ? .18:.27,1.45,k ? .27:.18);
            }
            if(high>5) {
              put(box,amber,cx,cy-2.42,cz,k ? .05 : .94,1.43,k ? .94 : .05);
              put(box,board,cx,cy-2.42,cz,k ? .17 : .089,1.50,k ? .089 : .17);
              put(box,board,cx,cy-2.25,cz,k ? .17 : .99,.12,k ? .99 : .17);
              put(quad,halo,cx,cy-2.42,cz+.09,5.2,4.8,1);
            }
            put(box,board,cx,cy,cz,k ? .17 : .089,1.50,k ? .089 : .17);
            put(box,board,cx,cy+.11,cz,k ? .17 : .99,.12,k ? .99 : .17);
            put(quad,halo,cx,cy,cz+.09,5.2,4.8,1);
          }
        }
      }
      for(const sign of [-1,1]) {
        if(lakeside){
          // Rounded shelves and small outcrops soften the bank where
          // the snow meets the lake. Keep the driving lanes clear.
          for(let k=0;k<12;k++){
            const bed=-2-detailRand()*(spacing-4);
            for(let n=0;n<4;n++){
              const z=bed+3*(detailRand()-.5);
              const x=sign*(14.79+2*Math.sin(TAU*z/spacing)+detailRand()*.65);
              const r=.17+.86*detailRand()**2,angle=detailRand()*TAU;
              put(rock,slate,x,-.11,z,r,.55*r,1.42*r,.08,angle,.18);
              put(rock,roofSnow,x,.22*r,z,.98*r,.48*r,1.46*r,.08,angle,.14);
            }
          }
        }
        for(let k=0;k<300;k++) {
          const x=sign*(31+rand()*62), z=-spacing*rand();
          fir(x,z,(flying ? 4 : 7) + rand()*13);
        }
        for(let k=0;k<35;k++) {
          const z=-spacing*rand();
          const x=flying ? sign*(11+rand()*19)+road(z-spacing*i) : sign*(17+rand()*11);
          fir(x,z,5+rand()*9);
        }
        for(let k=0;k<7;k++) {
          const z=-(k+.5)*spacing/7;
          if(flying) {
            const curve=road(z-spacing*i);
            if((i+sign+k)%4) cabin(curve+sign*(7+rand()*2),z,5+rand()*2.8,4+rand()*4);
            else {
              fir(curve+sign*8,z,11);
              fir(curve+sign*12,z-2,7);
            }
            cabin(curve+sign*(18+rand()*5),z-1,6+rand()*2,5+rand()*3,k===i*2 && sign===1);
          }
          else if((k+i*3+sign)%6===1) cabin(sign*(19+rand()*5),z,6+rand()*3,6+rand()*1.5);
          for(let l=0;l<(flying?3:1);l++) {
            const az=z+(1-l)*3.9;
            const x=flying ? road(az-spacing*i)+sign*2.4 : sign*15.7;
            const y=snowLine(x,az)+1.03;
            put(box,board,x,y-.62,az,.12,1.29,.12);
            put(box,amber,x,y,az,.24,.33,.24);
            put(box,board,x,y+.20,az,.31,.088,.31);
            if(lakeside){
              put(box,accent,x,y-.193,az,.31,.065,.31);
              put(cone,board,x,y+.32,az,.266,.24,.266);
              put(cone,snow,x,y+.37,az,.237,.20,.237);
              for(const a of [-1,1])for(const b of [-1,1])
                put(box,board,x+.127*a,y,az+.127*b,.027,.35,.027);
            }
            put(quad,halo,x,y,az+.23,3.8,3.8,1);
            put(quad,halo,x,y-.85,az,6,6,1,-Math.PI/2);
          }
        }
      }
      put.finish();
      pieces.push(layer);
    }
    // The chase camera trails the engine. Recycle a shoreline tile only
    // once its near edge has passed the camera, including the widest turn.
    const clearance=lakeside?52:0;
    return {pieces, move(distance) {
      pieces.forEach((layer,i)=>layer.position.z=((distance+(7-i)*spacing-clearance)%(4*spacing))-3*spacing+clearance);
    }};
  }

  function marker(T, flying, glow, card=false) {
    const group=new T.Group(), put=batch(T,group);
    const brass=new T.MeshPhongMaterial({color:0xbe6528,specular:0xffdf94,shininess:38});
    const amber=new T.MeshBasicMaterial({color:0xffb320});
    const centre=new T.MeshBasicMaterial({color:0xfff6cb});
    const flare=new T.MeshBasicMaterial({map:glow,color:0xff920a,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    const bar=new T.BoxGeometry(1,1,1), quad=new T.PlaneGeometry(1,1);
    const post=new T.CylinderGeometry(1,1,1,16), top=new T.ConeGeometry(1,1,10);
    const badge=new T.Group();
    let glints;
    group.add(badge);
    const star=(x,y,size)=>{
      const starBatch=batch(T,badge);
      badge.position.set(x,y,0);
      const shape=new T.Shape();
      for(let i=0;i<16;i++) {
        const a=i*TAU/16, r=i%2 ? .29 : (i%4 ? .68:1);
        shape[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
      }
      shape.closePath();
      starBatch(new T.ShapeGeometry(shape),centre,0,0,0,size,size,1);
      starBatch(quad,flare,0,0,.12,size*9,size*9,1);
      starBatch.finish();
    };
    if(flying) {
      const ring=new T.TorusGeometry(1,.012,7,96);
      put(ring,centre,0,0,0,3.6,3.6,3.6);
      put(ring,amber,0,0,0,3.82,3.82,3.82);
      for(let i=0;i<48;i++) {
        const a=i*TAU/48, x=3.71*Math.sin(a), y=3.71*Math.cos(a);
        put(bar,centre,x,y,0,.084,.456,.064,0,0,-a);
        put(quad,flare,x,y,.10,2.55,2.55,1);
      }
      if(card){
        // A brass rim, inset jewels and a strand of starlight rotating
        // around the rim make the active hoop stand out from the next.
        const gem=new T.OctahedronGeometry(1);
        const jade=new T.MeshPhongMaterial({color:0x007c68,emissive:0x004c44,specular:0xfcffff,shininess:40,flatShading:true});
        const rim=new T.TorusGeometry(3.71,.117,8,96);
        put(rim,brass,0,0,-.09,1,1,1);
        for(let i=0;i<12;i++){
          const a=i*TAU/12,x=3.8*Math.sin(a),y=3.8*Math.cos(a);
          put(gem,amber,x,y,.035,.245,.54,.205,0,0,-a);
          put(gem,jade,x,y,.13,.17,.36,.18,0,0,-a);
        }
        glints=new T.Group();
        const dust=batch(T,glints),random=randomStream(65526);
        for(let i=0;i<112;i++){
          const a=i*TAU/112,r=4.16+.35*Math.sin(4*a)+.8*random()**2;
          const x=r*Math.sin(a),y=r*Math.cos(a),z=(random()-.5)*1.46;
          const size=.024+random()**2*.038;
          dust(gem,centre,x,y,z,size,size*1.47,size,0,0,-a);
          if(i%14===0){
            dust(gem,centre,x,y,z,.042,.36,.08,0,0,-a);
            dust(gem,centre,x,y,z,.22,.03,.08,0,0,-a);
            dust(quad,flare,x,y,z+.1,2.7,2.7,1);
          }
        }
        dust.finish();group.add(glints);
      }
      star(0,0,.56);
    } else {
      for(const s of [-1,1]) {
        const x=s*3.6;
        put(post,brass,x,1.40,0,.135,2.8,.135);
        put(post,amber,x,.83,0,.211,1.28,.211);
        put(post,brass,x,.34,0,.45,.68,.45);
        put(post,centre,x,3.25,0,.439,1.37,.439);
        for(const h of [2.55,3.94]) put(post,brass,x,h,0,.57,.193,.57);
        for(let i=0;i<6;i++) {
          const a=TAU*i/6;
          put(post,brass,x+.44*Math.sin(a),3.25,.44*Math.cos(a),.034,1.37,.034);
        }
        put(top,brass,x,4.30,0,.63,.59,.63);
        put(quad,flare,x,3.25,.51,12,12,1);
        put(quad,flare,x,3.25,.52,20,2.5,1);
        put(quad,flare,x,1.00,.23,4,4,1);
      }
      star(0,5.33,.66);
      for(let i=-6;i<=6;i++) {
        if(!i) continue;
        const x=i*.49;
        put(bar,centre,x,5.33-.124*x*x,0,.10,.10,.10,0,0,.78);
        put(quad,flare,x,5.33-.124*x*x,.08,1.4,1.4,1);
      }
    }
    put.finish();
    // The star contracts into the player's view as the gate passes.
    group.animate=(ahead,aligned,current)=>{
      badge.scale.setScalar(clamp(ahead/.47,.001,1)*(aligned ? 1.26:1));
      flare.opacity=clamp(ahead/.17,0,1)*(aligned?1:.80);
      if(flying){
        // A clean jade glow is visible even in the sunset above the town.
        flare.color.setHex(aligned?0x22eda7:0xff920a);
        centre.color.setHex(aligned?0xcffff0:0xfff6cb);
        amber.color.setHex(aligned?0x47e6b9:0xffb320);
      }
      if(glints){
        glints.visible=current;
        glints.rotation.z=ahead*.36;
        glints.scale.setScalar(1+.027*Math.sin(ahead*6));
        flare.opacity*=current?1:.34;
        badge.rotation.z=.11*Math.sin(ahead*4.3);
      }
    };
    return group;
  }

  // A small gilded compass in the sleigh's line of travel. Unlike the
  // distant ring this stays readable when a steep turn puts it off screen.
  function flightPointer(T){
    const dial=new T.Group();
    function face(ready){
      const map=texture(T,192,192,g=>{
        g.translate(96,96);
        g.strokeStyle='#102537';g.fillStyle=ready?'#94ffdf':'#ffdc84';
        g.lineWidth=12;g.lineJoin='round';
        for(let n=0;n<4;n++){
          g.beginPath();g.arc(0,0,41,-.51,.51);
          g.stroke();g.lineWidth=6;g.strokeStyle=ready?'#7dffdb':'#ffe9b5';
          g.stroke();g.lineWidth=12;g.strokeStyle='#102537';g.rotate(Math.PI/2);
        }
        if(!ready){
          g.beginPath();g.moveTo(0,-89);g.lineTo(30,-52);g.lineTo(0,-62);g.lineTo(-30,-52);
          g.closePath();g.stroke();g.fill();
        }
      });
      map.colorSpace=T.SRGBColorSpace;
      const sprite=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,depthTest:false,fog:false,transparent:true}));
      sprite.renderOrder=52;dial.add(sprite);return sprite;
    }
    const aim=face(false),lit=face(true);
    dial.sync=(f,camera,altitude)=>{
      const ring=f.forward[0];dial.visible=!!ring;
      if(!ring)return;
      const dx=(ring.x-f.x)*f.range,dy=(ring.y-f.y)*f.lift;
      aim.visible=!f.aligned;lit.visible=f.aligned;
      aim.material.rotation=Math.atan2(-dx,-dy)-camera.rotation.z;
      // Project the path of a level sleigh, independently of its current
      // nose angle. The ring's centre passes through this spot on a bullseye.
      const pixels=Math.min(innerHeight,innerWidth);
      const size=clamp(pixels*.09,50,88)*12*Math.tan(camera.fov*Math.PI/360)/innerHeight;
      dial.position.copy(camera.position);
      dial.position.z-=6;dial.position.y+=altitude;
      dial.scale.setScalar(size);
    };
    return dial;
  }

  function sparkBurst(T,glow,rand,flying) {
    const count=38;
    const geo=new T.BufferGeometry();
    const pos=new T.Float32BufferAttribute(new Float32Array(count*3),3);
    geo.setAttribute('position',pos);
    const cloud=new T.Points(geo,new T.PointsMaterial({
      color:0xffbb49,map:glow,size:.29,depthWrite:false,blending:T.AdditiveBlending,transparent:true
    }));
    let sparks;
    if(flying){
      // Give the airborne burst a bright core against the twilight sky.
      // Both layers share positions so each fleck has its own halo.
      const gleam=texture(T,64,64,g=>{
        g.translate(32,32);g.fillStyle='#fff5c1';g.beginPath();
        for(let j=0;j<8;j++){
          const r=j%2?6:31,a=j*Math.PI/4;
          g.lineTo(r*Math.cos(a),r*Math.sin(a));
        }
        g.closePath();g.fill();
      });
      sparks=new T.Points(geo,new T.PointsMaterial({
        map:gleam,size:.21,transparent:true,depthWrite:false,blending:T.AdditiveBlending
      }));
      sparks.frustumCulled=false;cloud.add(sparks);
      cloud.material.size=.56;
    }
    cloud.frustumCulled=false;
    const seeds=Array.from({length:count},()=>[rand()*TAU,2.5+5*rand(),rand()*4]);
    cloud.animate=(age,camera)=>{
      cloud.visible=age<.83;
      if(!cloud.visible) return;
      cloud.material.opacity=1-age/.83;
      if(sparks)sparks.material.opacity=cloud.material.opacity;
      cloud.position.copy(camera.position);
      seeds.forEach(([angle,v,z],k)=>{
        const r=.12+age*v;
        pos.setXYZ(k,r*Math.cos(angle),r*Math.sin(angle)-2.5*age*age,-5+z*age);
      });
      pos.needsUpdate=true;
    };
    return cloud;
  }

  function snowflakes(T,rand,clock,fall=null) {
    const stars=[];
    for(let i=0;i<2600;i++) stars.push((rand()-.5)*64,(rand()-.5)*36,-rand()*58);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(stars,3));
    const snow=new T.Points(geo,new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{time:clock,fall:fall||clock},defines:fall?{CARRIAGES:1}:{},
      vertexShader:`
        uniform float time,fall;
        varying float glow;
        void main() {
          #ifdef CARRIAGES
          // Flakes in the lens foreground fall on a separate clock from
          // the distant wind-blown snow, even while parked at a signal.
          if(gl_VertexID<630){
            float layer=pow(-position.z/58.,2.4);
            float phase=fall*(.15+layer*.33);
            float breeze=sin(fall*1.73+position.x)*(.012+.02*layer)+.033*sin(fall+position.z);
            float x=mod(position.x*.035+phase*.23+breeze,2.16)-1.08;
            float y=mod(position.y*.06-phase,2.1)-1.05;
            float z=16.-13.4*layer;
            gl_Position=projectionMatrix*vec4(x*z/projectionMatrix[0][0],y*z/projectionMatrix[1][1],-z,1.);
            gl_PointSize=1.87+layer*6.17;
            glow=(.33+.19*sin(position.y+fall*1.86))*(1.-layer*.46);
            return;
          }
          #endif
          vec3 p=position;
          p.z=mod(p.z+time*14.,58.)-58.;
          p.y=mod(p.y-time*1.95,36.)-18.+cameraPosition.y;
          p.x+=sin(time*1.29+position.y);
          vec4 clip=projectionMatrix*viewMatrix*vec4(p,1.);
          gl_Position=clip;
          gl_PointSize=clamp(56./clip.w,1.,14.);
          glow = smoothstep(.8,4.,clip.w)*(1.-smoothstep(14.,58.,clip.w))*.68;
        }`,
      fragmentShader:`
        varying float glow;
        void main() {
          float r=length(gl_PointCoord-.5);
          gl_FragColor=vec4(.80,.91,1., glow*(1.-smoothstep(.06,.50,r)));
        }`
    }));
    snow.frustumCulled=false;
    return snow;
  }

  function plumes(T, rand, flying, glow) {
    const group=new T.Group(), smoke=[];
    const embers=[];
    if (!flying) {
      const geom=new T.BufferGeometry();
      geom.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(42*3),3));
      const points=new T.Points(geom,new T.PointsMaterial({
        color:0xffb239,map:glow,size:.16,transparent:true,opacity:.96,blending:T.AdditiveBlending,depthWrite:false
      }));
      points.frustumCulled=false;
      group.add(points);
      const verts=geom.getAttribute('position');
      for(let k=0;k<42;k++) {
        const side=rand()*3.4-.7, y=rand()*4.1+.45, phase=rand();
        embers.push(t=>{
          const age=(.72*t+phase)%1;
          verts.setXYZ(k,(side+Math.sin(age*9+k)*.37)*age,.48+age*y,-8+age*8.5);
          verts.needsUpdate=true;
        });
      }
    }
    const sprite=texture(T,128,128,(g,w,h)=>{
      for(let k=0;k<85;k++) {
        const x=w*(.25+rand()*.5), y=h*(.25+rand()*.5);
        const grad=g.createRadialGradient(x,y,0,x,y,4+rand()*26);
        grad.addColorStop(0,'rgba(255,255,255,.45)');
        grad.addColorStop(1,'rgba(255,255,255,0)');
        g.fillStyle=grad; g.fillRect(0,0,w,h);
      }
    });
    for(let i=0;i<18;i++) {
      const mat=new T.SpriteMaterial({map:sprite,color:flying ? 0xdde1ff : 0xa6cde2,depthWrite:false});
      const puff=new T.Sprite(mat);
      group.add(puff);
      smoke.push(puff);
    }
    return {group,update(t){
      embers.forEach(move=>move(t));
      smoke.forEach((p,i)=>{
        const v=(i/smoke.length+t*(flying ? .055:1.25))%1;
        const size=flying ? 46 : .79+3.0*v;
        p.position.set(
          flying ? (i%2?1:-1)*(19+Math.sin(i*4)*12) : v*(4.55+.79*Math.sin(t*4-v*9)),
          flying ? -4+3*Math.sin(i) : .53+3.9*v,
          flying ? 18+252*(v-1) : -8+2*v
        );
        p.scale.set(size, flying ? 8 : size,1);
        p.material.opacity=flying ? .42*Math.sin(v*Math.PI) : .27*(1-v);
        p.material.rotation=t*.14+i;
      });
    }};
  }

  // Sloping banks of drifted snow with darker compressed hollows.
  function snowDrift(T, parent, material, field, x0,x1,z0,z1, nx,nz, height) {
    const tones=[];
    const geometry=grid(T,nx,nz,(u,v)=>{
      const x=mix(x0,x1,u), z=mix(z0,z1,v);
      const wave=field(1.47*x,z*.97)*.54 + field(x*5,z*4)*.27 + field(x*16,z*13)*.19;
      const light=.58+.61*wave;
      tones.push(.87*light,.98*light,light);
      return [x,height(x,z,wave),z];
    });
    geometry.setAttribute('color',new T.Float32BufferAttribute(tones,3));
    const bank=new T.Mesh(geometry,material);
    bank.receiveShadow=true;
    parent.add(bank);
  }

  // A bevel on cast metal lets it catch both lamplight and the blue sky.
  function casting(T, radius=.045) {
    const geo=new T.BoxGeometry(1,1,1,3,3,3);
    const p=geo.getAttribute('position'), n=geo.getAttribute('normal');
    const q=new T.Vector3(), base=new T.Vector3();
    for(let i=0;i<p.count;i++) {
      q.fromBufferAttribute(p,i);
      for(const d of ['x','y','z']) {
        const s=Math.sign(q[d]);
        base[d]=s*(.5-radius);
        if(Math.abs(q[d])<.48) q[d]=base[d];
      }
      q.sub(base).normalize();
      n.setXYZ(i,q.x,q.y,q.z);
      base.addScaledVector(q,radius);
      p.setXYZ(i,base.x,base.y,base.z);
    }
    return geo;
  }

  function snowSpray(T, scene, clock) {
    const random=randomStream(525), seeds=[];
    for(let i=0;i<1300;i++) seeds.push(random(),random(),random());
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
    const speed={value:1}, edge={value:0};
    const spray=new T.Points(geo,new T.ShaderMaterial({
      uniforms:{time:clock, speed, edge},
      transparent:true, depthWrite:false,
      vertexShader:`
        uniform float time, speed, edge;
        varying float strength;
        void main() {
          float t=fract(position.z+time*(.8+position.y*.8));
          float x=1.13+.41*position.x+t*(.46+position.y*1.92);
          float y=.19+t*(1.-t)*(.50+position.x*3.4)*speed;
          float z=edge+1.81-t*(2.6+7.*position.x)-position.y*position.y*6.;
          vec4 clip=projectionMatrix*modelViewMatrix*vec4(x,y,z,1.);
          gl_PointSize=clamp((4.+position.y*15.) / clip.w,1.,5.);
          gl_Position=clip;
          strength=(1.-t)*speed*smoothstep(.65,3.,clip.w);
        }`,
      fragmentShader:`
        varying float strength;
        void main(){
          gl_FragColor=vec4(.86,.93,1.,strength*(1.-smoothstep(.07,.5,length(gl_PointCoord-.5))));
        }`
    }));
    spray.frustumCulled=false;
    scene.add(spray);
    return z=>{
      speed.value=clamp((8.25-clock.value)/1.90,0,1);
      edge.value=z;
    };
  }

  // The same line, seen at platform level before boarding.
  window.buildBoardingTrain=function(T,scene,sfx=()=>{}){
    const group=new T.Group(),random=randomStream(8189);
    group.position.z=-24.64;
    group.rotation.y=-Math.PI/2;
    scene.add(group);
    return arrivingTrain(T,group,null,{value:0},glowMap(T),makeNoise(random),random,null,sfx,true);
  };

  function arrivingTrain(T, scene, camera, clock, glow, field, rand, finish, sfx, boarding=false) {
    const track=new T.Group(), engine=new T.Group();
    const moving=new T.Group();
    scene.add(track,moving);
    moving.add(engine);
    const spray=snowSpray(T,moving,clock);
    const cast=casting(T,.082);
    const bolt=new T.CylinderGeometry(1,1,1,6);
    const round=new T.IcosahedronGeometry(1,0);
    // The finish is packed into channels. The raised scale is in red and
    // tarnished patches scatter light through the green roughness channel.
    const wear=texture(T,512,512,(g,w,h)=>{
      const random=randomStream(517), pic=g.createImageData(w,h);
      for(let j=0;j<h;j++) {
        const row=8*random();
        for(let i=0;i<w;i++){
          const n=(j*w+i)*4;
          const old=field(i*.041,j*.025)*.55+field(i*.003,j*.009)*.45;
          pic.data[n]=116+row+27*random()+12*old;
          pic.data[n+1]=104+45*random()+96*old;
          pic.data[n+3]=255;
        }
      }
      g.putImageData(pic,0,0);
      for(let n=0;n<2250;n++){
        const x=w*random(),y=h*random(),a=TAU*random(),l=random()**5*38+1;
        g.strokeStyle=random()<.5?'#30ee00c7':'#bff90087';
        g.lineWidth=.3+random();
        g.beginPath();g.moveTo(x,y);g.lineTo(x+l*Math.cos(a),y+l*Math.sin(a));g.stroke();
      }
    });
    wear.wrapS=wear.wrapT=T.RepeatWrapping;
    wear.anisotropy=4;
    const patina=texture(T,512,512,(g,w,h)=>{
      const random=randomStream(1947);
      g.fillStyle='#efefef';g.fillRect(0,0,w,h);
      for(let i=0;i<2300;i++){
        const x=random()*w,y=random()*h,r=1+random()**3*39;
        const stain=g.createRadialGradient(x,y,0,x,y,r);
        stain.addColorStop(0,i%3?'#633d2520':'#fdfbf49c');stain.addColorStop(1,'#77432800');
        g.fillStyle=stain;g.fillRect(x-r,y-r,2*r,2*r);
      }
      for(let i=0;i<2700;i++){
        g.fillStyle=i%3?'#29150731':'#ffedc1a1';g.fillRect(random()*w,random()*h,.79+random(),1+random()**9*29);
      }
    });
    patina.colorSpace=T.SRGBColorSpace;patina.anisotropy=4;
    const metal=(color,metalness,roughness)=>new T.MeshStandardMaterial({
      color,metalness,roughness,envMapIntensity:.49,roughnessMap:wear,bumpMap:wear,bumpScale:.014
    });
    const iron=metal(0x070e18,.75,.51), teal=metal(0x073545,.71,.32), gold=metal(0xe4a854,.89,.27);
    gold.envMapIntensity=.76;
    const enamel=metal(0x122539,.66,.41);
    const wine=metal(0x5f1116,.51,.41), copper=metal(0x9c552b,.73,.43);
    const steel=metal(0x778694,.89,.31);
    const forged=metal(0x424858,.77,.56), polish=metal(0xabc1cd,.95,.26);
    const oxide=metal(0x421b10,.69,.59), nickel=metal(0x86715c,.78,.39);
    for(const m of [iron,teal,gold,enamel,wine,copper,forged,steel,nickel,oxide])m.map=patina;
    polish.envMapIntensity=.50;
    teal.color.set(0x095469);
    wine.color.set(0x821921);
    iron.color.set(0x101824);
    // A second, unworn layer of lacquer over the painted coach panels.
    const lacquer=new T.MeshPhysicalMaterial({color:0x801e1d,map:patina,roughness:.41,metalness:.42,
      clearcoat:.72,clearcoatRoughness:.25,bumpMap:wear,bumpScale:.006,roughnessMap:wear,envMapIntensity:.41});
    const wood=new T.MeshLambertMaterial({color:0x351910});
    const light=color=>new T.MeshBasicMaterial({color});
    const bulb=light(0xfff5d5), amber=light(0xffb448), red=light(0xf7290a);
    const powder=metal(0xb0c8ea,.02,.58);
    const aura=new T.MeshBasicMaterial({color:0xffa034,map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    const box=new T.BoxGeometry(), rod=new T.CylinderGeometry(1,1,1,36);
    const sleeve=new T.CylinderGeometry(1,1,1,14);
    const boss=new T.TorusGeometry(1,.093,7,24);
    const washer=new T.TorusGeometry(1,.036,7,42);
    const pin=new T.SphereGeometry(1,8,5);
    const bevel=casting(T,.039);
    const cap=new T.ConeGeometry(1,1,8), ball=new T.SphereGeometry(1,14,9);
    const quad=new T.PlaneGeometry();
    const quarter=Math.PI/2;
    const put=batch(T,engine), place=batch(T,track);
    // A lathed profile gives the machined rims and their highlight-catching
    // edges a physical lip instead of painting stripes on a solid disk.
    function turned(section,steps=56) {
      return new T.LatheGeometry(section.map(([r,y])=>new T.Vector2(r,y)),steps);
    }
    function bentPipe(material,radius,knots) {
      const path=new T.CatmullRomCurve3(knots.map(coords=>new T.Vector3(...coords)));
      const item=new T.Mesh(new T.TubeGeometry(path,knots.length*4,radius,9,false),material);
      engine.add(item);
    }
    if(!boarding){
    const town=village(T,false,rand,field,glow,true);
    town.move(10);
    scene.add(...town.pieces);
    const flakes=snowflakes(T,rand,{get value(){return clock.value*.33;}});
    scene.add(flakes);
    }
    const warm=(x,y,z,intensity,distance,parent=scene)=>{
      const source=new T.PointLight(0xffa04f,intensity,distance);
      source.position.set(x,y,z);
      parent.add(source);
      return source;
    };
    if(boarding) {
      const shade=new T.MeshBasicMaterial({map:glow,color:0x031026,opacity:.85,transparent:true,depthWrite:false});
      const ballast=new T.MeshStandardMaterial({color:0x9aacc4,roughness:.79,vertexColors:true,envMapIntensity:.2});
      snowDrift(T,track,ballast,field,-6.8,3.5,69,-69,69,736,(x,z,n)=>{
        const lane=Math.exp(-Math.pow(z/1.24,4));
        const outer=smooth(clamp((Math.abs(x)-1.23)/.67,0,1));
        const bank=.025+.068*n+.022*Math.cos(TAU*z/.75)+outer*
          ((.125+.216*field(x*2,z*.8))*(1-lane)-.043*lane);
        return mix(bank,-.08,smooth(clamp((x-2.81)/.681,0,1)));
      });
      for(let j=-110;j<=110;j++) {
        const z=j*.75;
        place(box,wood,0,.03,z,3.16,.13,.26);
        for(const sign of [-1,1]){
          place(box,steel,sign*1.112,.12,z,.41,.056,.21);
          place(box,iron,sign*1.276,.156,z,.083,.058,.092);
          place(bolt,iron,sign*.98,.159,z,.046,.058,.046);
        }
      }
      for(const side of [-1,1]) {
        place(box,iron,side*1.11,.15,0,.13,.14,166);
        place(box,steel,side*1.11,.23,0,.163,.06,166);
        place(box,iron,side*1.11,.115,0,.244,.061,166);
      }
      for(let j=0;j<51;j++){
        put(quad,shade,0,.01,-2*j,13,12,1,-quarter);
        put(quad,shade,0,.133,-2*j,10,10,1,-quarter);
      }
    }else{
    // Rough snow, raised platform, through-lines and sleepers.
    const blanket=texture(T,256,256,(g,w,h)=>{
      g.fillStyle='#d7dfea'; g.fillRect(0,0,w,h);
      for(let i=0;i<6400;i++) {
        g.fillStyle=rand()>.5?'#9eadbd':'#eef5ff';
        g.fillRect(rand()*w,rand()*h,rand()*2,rand()*2);
      }
    });
    blanket.wrapS=blanket.wrapT=T.RepeatWrapping;
    blanket.repeat.set(20,52);
    const frost=metal(0x404d68,.09,.66);
    frost.map=blanket; frost.bumpMap=blanket; frost.bumpScale=.075;
    const shadow=new T.MeshBasicMaterial({map:glow,color:0x000510,opacity:.91,depthWrite:false,transparent:true});
    const platformMap=texture(T,256,256,(g,w,h)=>{
      const random=randomStream(837);
      g.fillStyle='#424351';g.fillRect(0,0,w,h);
      for(let i=0;i<8;i++) for(let j=-1;j<4;j++){
        const l=36+random()*28;
        g.fillStyle='hsl(210 14% '+l+'%)';
        g.fillRect(j*64+(i%2)*32,i*32,63,31);
      }
      for(let i=0;i<14000;i++) {
        g.fillStyle=random()>.5?'#697585':'#c7cad7';
        g.fillRect(random()*w,random()*h,random()*1.5,random()*1.5);
      }
    });
    platformMap.wrapS=platformMap.wrapT=T.RepeatWrapping;
    platformMap.repeat.set(2,24);
    const platform=metal(0x667392,.06,.56);
    platform.map=platformMap; platform.bumpMap=platformMap; platform.bumpScale=.073;
    platform.roughnessMap=platformMap; platform.roughness=.85;
    platformMap.anisotropy=8;
    blanket.anisotropy=4;
    const packed=new T.MeshStandardMaterial({color:0x859ecc,vertexColors:true,roughness:.72,metalness:.035,envMapIntensity:.13});
    const drift=(a,b,c,d,n,m,fn)=>snowDrift(T,track,packed,field,a,b,c,d,n,m,fn);
    drift(-18,-1.27,9,-91,66,294,(x,z,r)=>{
      const peak=field(x*.4,z*.25);
      return .055+.19*r+.032*(x+1)**2*.10+.51*peak*peak;
    });
    drift(1.28,2.92,7,-78,22,324,(x,z,r)=>
      .065+.16*r+.23*Math.exp(-((x-2.34)**2)*3.5)+.097*field(x*2,z*.68));
    drift(2.39,9.48,8,-49,72,282,(x,z,r)=>{
      const lane=Math.exp(-((x-4.48+.28*Math.cos(.79*z))**2)*.72);
      const drift=.27*field(x*.72,z*.49)+.15*r;
      return .064+drift-.135*lane+.12*Math.abs(x-4)/5;
    });
    drift(9.02,18,9,-78,52,226,(x,z,r)=>.21+.70*field(.29*x,z*.26)+.14*r);
    // Powder caught between the sleepers keeps the railheads exposed.
    drift(-1.02,1.01,6,-72,22,312,(x,z,r)=>.015+.135*r-.025*Math.cos(z/.75*TAU));
    const penumbra=texture(T,256,128,(g,w,h)=>{
      const strip=g.createLinearGradient(0,0,w,0);
      for(const [p,a] of [[0,0],[.11,.14],[.26,.94],[.73,.95],[.90,.38],[1,0]])strip.addColorStop(p,'rgba(0,0,0,'+a+')');
      g.fillStyle=strip;g.fillRect(0,0,w,h);
      const tip=g.createLinearGradient(0,0,0,h);
      tip.addColorStop(0,'#000');tip.addColorStop(.987,'#000');tip.addColorStop(1,'#0000');
      g.globalCompositeOperation='destination-in';g.fillStyle=tip;g.fillRect(0,0,w,h);
    });
    const contact=new T.MeshBasicMaterial({map:penumbra,transparent:true,opacity:.83,depthWrite:false,fog:false});
    put(quad,contact,0,.148,-65,5.52,134,1,-quarter);
    put(quad,contact,0,.264,-65,3.99,134,1,-quarter);
    place(quad,frost,0,-.012,-79,100,240,1,-quarter);
    place(box,wood,0,.001,-51,3.01,.021,135);
    place(box,wood,6.15,.03,-32,7.54,.41,85);
    place(quad,platform,6.15,.24,-32,7.55,85,1,-quarter);
    place(box,powder,2.37,.17,-32,.28,.20,85);
    for(let i=0;i<155;i++) {
      const z=15-i*.75;
      place(box,wood,0,.03,z,3.16,.13,.26);
      for(const sign of [-1,1]) {
        place(box,steel,sign*1.112,.12,z,.41,.056,.21);
        place(box,iron,sign*1.276,.156,z,.083,.058,.092);
      }
    }
    for(const side of [-1,1]) {
      place(box,iron,side*1.11,.15,-51,.13,.14,135);
      place(box,steel,side*1.11,.23,-51,.163,.06,135);
      place(box,iron,side*1.11,.115,-51,.244,.061,135);
    }
    for(let k=0;k<10;k++) {
      const z=-5.6-9.4*k, x=6.44;
      place(quad,shadow,x,.246,z,3,4,1,-quarter);
      place(quad,shadow,x,.249,z,1.8,2,1,-quarter);
      place(rod,iron,x,1.73,z,.087,3.2,.087);
      place(rod,iron,x,.34,z,.27,.19,.27);
      place(rod,gold,x,.428,z,.25,.033,.25);
      for(const y of [.88,2.39,2.48,2.66,2.96]) place(rod,gold,x,y,z,.114,.036,.114);
      for(let j=0;j<16;j++) {
        const a=TAU*j/16;
        place(ball,teal,x+.113*Math.sin(a),2.68+.048*Math.cos(a*4),z+.113*Math.cos(a),.073,.124,.073);
      }
      for(const side of [-1,1]) {
        place(cap,wine,x+.074*side,2.76,z+.18,.088,.182,.088,0,0,side*1.91);
        place(box,wine,x+.061*side,2.615,z+.19,.066,.233,.036,0,0,side*.47);
      }
      place(rod,iron,x,.51,z,.21,.51,.21);
      for(const y of [.8,2.55,3.08,3.86]) place(rod,gold,x,y,z,.16,.067,.16);
      place(rod,iron,x,3.14,z,.36,.11,.36);
      place(rod,bulb,x,3.52,z,.234,.68,.234);
      for(let j=0;j<6;j++) {
        const a=TAU*j/6;
        place(rod,iron,x+.25*Math.sin(a),3.52,z+.25*Math.cos(a),.022,.71,.022);
      }
      place(cap,iron,x,4.05,z,.47,.45,.47);
      place(cap,powder,x,4.13,z,.435,.37,.435);
      place(ball,gold,x,4.37,z,.078,.114,.078);
      place(quad,aura,x,3.52,z+.25,5,5,1);
      place(quad,aura,x,.25,z,8,8,1,-quarter);
      // Platform seats.
      if(k%2===1) {
        for(let p=0;p<5;p++) place(box,wood,x+1.3,.85+.14*p,z+4,.107,.12,2.78);
        place(box,wood,x+.95,.78,z+4,.72,.14,2.78);
        place(box,powder,x+.95,.87,z+4,.72,.07,2.78);
        for(const side of [-1,1]) place(box,iron,x+1,.54,z+4+side*1.08,.5,.57,.11);
      }
    }
    warm(5.41,3.31,-5.6,21,11);
    warm(-3,3.6,-12,16,12);
    warm(4.9,1.35,-14.3,17,10);
    }
    place.finish();

    // Boiler, stack, steam domes, riveted firebox and the compass on its door.
    const boiler=2.79;
    const barrel=new T.CylinderGeometry(1,1,1,88);
    put(barrel,teal,0,boiler,-5.56,1.24,10.9,1.24,quarter);
    put(barrel,iron,0,boiler,-.79,1.265,1.49,1.265,quarter);
    const rolledBand=turned([[1.24,-.074],[1.279,-.071],[1.293,-.056],[1.294,.056],[1.279,.072],[1.24,.074]],80);
    for(let k=0;k<8;k++) {
      const z=-k*1.40;
      put(rolledBand,copper,0,boiler,z,1,1,1,quarter);
      put(barrel,gold,0,boiler,z,1.307,.037,1.307,quarter);
      for(let j=0;j<24;j++) {
        const a=TAU*j/24;
        put(ball,gold,1.272*Math.cos(a),boiler+1.272*Math.sin(a),z-.14,.038,.038,.038);
      }
      for(let j=0;j<16;j++){
        const a=.09+j*.081;
        put(pin,nickel,1.245*Math.cos(a),boiler+1.245*Math.sin(a),z-.123,.027,.027,.027);
      }
    }
    put(rod,nickel,1.223,3.013,-6.11,.028,9.08,.028,quarter);
    // Two live feed pipes wrap around the boiler and disappear below the
    // running board. Collars straddle their bends and isolation wheels.
    for(const z of [-2.77,-6.963,-9.302]){
      bentPipe(copper,.039,[[.27,4.07,z-.18],[.735,3.933,z-.18],[1.04,3.71,z-.18],
        [1.29,3.48,z],[1.412,3.07,z],[1.411,2.481,z],[1.32,2.17,z-.169]]);
      for(const y of [2.67,3.011,3.245]){
        put(sleeve,gold,1.409,y,z,.061,.058,.061);
      }
      put(sleeve,copper,1.458,2.781,z,.058,.212,.058,0,0,quarter);
      put(boss,wine,1.566,2.781,z,.158,.158,.158,0,quarter);
      for(let i=0;i<3;i++)put(sleeve,oxide,1.565,2.781,z,.013,.303,.013,i*Math.PI/3);
      put(bolt,gold,1.59,2.781,z,.047,.062,.047,0,0,quarter);
    }
    bentPipe(steel,.042,[[1.294,3.06,-1.28],[1.29,3.063,-1.099],[1.28,2.961,-.993],[1.29,2.823,-1.099],[1.294,2.82,-1.28]]);
    bentPipe(copper,.127,[[1.33,2.03,-.29],[1.33,2.03,-.11],[1.222,2.03,.032],[1.032,2.03,.032],[.872,2.03,-.079]]);
    // Cross-compound valve chest, mounting straps, sight glass, lubricator
    // and a copper drain to the rear cylinder flange.
    put(bevel,iron,1.434,1.80,-2.49,.50,.43,1.13);
    put(rod,forged,1.707,1.965,-2.415,.151,1.68,.151,quarter);
    for(const z of [-1.608,-1.675,-2.29,-2.951,-3.154,-3.211]){
      put(rod,nickel,1.707,1.965,z,.172,.036,.172,quarter);
    }
    put(rod,copper,1.711,1.965,-3.285,.099,.133,.099,quarter);
    put(rod,polish,1.71,1.965,-3.356,.072,.039,.072,quarter);
    for(const z of [-1.85,-2.742]){
      put(sleeve,steel,1.721,2.123,z,.06,.167,.06);
      put(sleeve,gold,1.72,2.232,z,.081,.097,.081);
      put(pin,copper,1.721,2.28,z,.077,.044,.077);
    }
    bentPipe(copper,.024,[[1.755,1.966,-2.69],[1.799,1.857,-2.69],[1.78,1.514,-2.722],
      [1.721,1.44,-2.653],[1.684,1.408,-2.472],[1.637,1.384,-2.399]]);
    put(rod,iron,1.469,1.814,-4.329,.104,.479,.104,0,0,quarter);
    put(bolt,copper,1.798,1.813,-4.33,.061,.052,.061,0,0,quarter);
    put(barrel,iron,0,boiler,.072,1.23,.18,1.23,quarter);
    put(barrel,steel,0,boiler,.17,1.047,.09,1.047,quarter);
    put(barrel,iron,0,boiler,.209,1.02,.08,1.02,quarter);
    put(washer,nickel,0,boiler,.192,1.079,1.079,.47);
    put(washer,gold,0,boiler,.184,1.22,1.22,.49);
    for(let j=0;j<32;j++){
      const a=j*TAU/32;
      put(bolt,copper,.815*Math.cos(a),boiler+.815*Math.sin(a),.269,.021,.037,.021,quarter);
    }
    const trim=new T.TorusGeometry(1,.019,8,64);
    for(const r of [.98,.89]) put(trim,copper,0,boiler,.248,r,r,r);
    for(const side of [-1,1]) {
      put(cast,steel,-.92,boiler+side*.38,.287,.39,.088,.083);
      put(rod,gold,-1.055,boiler+side*.38,.337,.053,.231,.053);
    }
    for(let j=0;j<24;j++) {
      const a=TAU*j/24;
      put(ball,gold,1.132*Math.cos(a),boiler+1.132*Math.sin(a),.17,.054,.054,.054);
      if(j%3===0) {
        put(cast,copper,.94*Math.sin(a),boiler+.94*Math.cos(a),.257,.104,.34,.091,0,0,-a);
        put(bolt,gold,1.012*Math.sin(a),boiler+1.012*Math.cos(a),.328,.046,.063,.046,quarter);
      }
    }
    const point=new T.ConeGeometry(.14,.85,4);
    for(let k=0;k<8;k++) {
      const a=k*TAU/8, h=k%2?.73:1;
      put(point,gold,-.425*h*Math.sin(a),boiler+.425*h*Math.cos(a),.315,1,h,1,0,0,a);
    }
    put(ball,gold,0,boiler,.34,.125,.125,.125);
    put(rod,iron,0,4.50,-1.69,.36,1.24,.36);
    put(rod,iron,0,4.16,-1.69,.425,.24,.425);
    put(rod,copper,0,4.28,-1.69,.454,.051,.454);
    // Twin whistle pipes with collared stems.
    for(const x of [.43,.62]) {
      const y=x<.5 ? 4.466:4.288;
      put(rod,copper,x,4.12,-6.63,.049,.77,.049);
      put(rod,gold,x,y,-6.63,.093,.52,.093);
      put(rod,iron,x,y+.095,-6.63,.097,.066,.097);
      put(ball,gold,x,y+.26,-6.63,.091,.076,.091);
    }
    const funnel=turned([[.352,4.65],[.391,4.817],[.451,4.891],[.478,4.905],[.494,5.316],[.521,5.341],
      [.517,5.386],[.48,5.42],[.439,5.402],[.42,5.376],[.389,4.995]],64);
    put(funnel,iron,0,0,-1.69,1,1,1);
    for(const y of [4.96,5.361])put(rod,gold,0,y,-1.69,.528,.052,.528);
    for(let i=0;i<23;i++) {
      const a=i*TAU/23;
      put(pin,nickel,.49*Math.cos(a),5.24,-1.69+.49*Math.sin(a),.023,.023,.023);
    }
    for(const z of [-4.61,-8.1]) {
      put(rod,teal,0,4.18,z,.52,.73,.52);
      put(ball,teal,0,4.51,z,.53,.32,.53);
      for(const y of [4.02,4.47]) put(rod,gold,0,y,z,.57,.064,.57);
      put(rod,gold,0,4.89,z,.12,.165,.12);
      put(ball,gold,0,4.97,z,.124,.055,.124);
      for(let j=0;j<14;j++) {
        const a=j*TAU/14;
        put(round,gold,.53*Math.cos(a),4.33,z+.53*Math.sin(a),.042,.042,.042);
      }
    }
    put(box,teal,0,1.57,-6.44,2.83,.34,14.1);
    for(const y of [2.82,3.06]) {
      put(rod,enamel,1.294,y,-5.97,.042,9.43,.042,quarter);
      for(let j=0;j<8;j++) {
        const z=-1.53-1.207*j;
        put(rod,gold,1.297,y,z,.059,.092,.059,quarter);
        put(cast,steel,1.24,y,z,.12,.14,.072);
      }
    }
    for(const y of [3.39,3.57]){
      const x=y>3.5 ? .977:1.11;
      put(rod,steel,x,y,-6.12,.046,9.36,.046,quarter);
      for(let j=0;j<7;j++) {
        const z=-1.85-1.421*j;
        put(rod,gold,x,y,z,.059,.107,.059,quarter);
      }
    }
    for(let j=0;j<52;j++) {
      put(bolt,copper,1.449,1.556,.42-j*.262,.027,.077,.027,0,0,quarter);
    }
    for(const z of [-.81,-1.97,-3.21,-4.32,-5.49,-6.64,-7.75,-8.93,-10.07]) {
      put(rod,iron,1.331,2.03,z,.165,.106,.165,quarter);
      put(rod,gold,1.331,2.03,z,.17,.045,.17,quarter);
    }
    put(box,iron,0,1.085,-6.44,1.86,1.03,13.38);
    put(box,iron,0,.95,-17.35,2.11,.78,6.71);
    put(box,gold,0,1.38,.614,3.04,.068,.047);
    for(let j=-7;j<=7;j++) put(ball,copper,j*.196,1.20,.605,.032,.032,.032);
    put(cast,wine,0,1.20,.39,3.04,.42,.40);
    put(box,copper,0,1.057,.589,2.87,.031,.048);
    for(const side of [-1,1]) {
      put(cast,iron,side*1.263,1.23,.626,.231,.31,.12);
      put(rod,steel,side*1.263,1.23,.733,.077,.21,.077,quarter);
      put(rod,iron,side*1.263,1.23,.861,.148,.057,.148,quarter);
      put(rod,steel,side*1.263,1.23,.897,.121,.03,.121,quarter);
    }
    for(let k=-9;k<=9;k++){
      put(cast,wine,k*.16,.78,1.03,.083,1.48,.089,-.995);
      put(bolt,nickel,k*.16,.473,1.602,.023,.049,.023,quarter);
      put(bolt,copper,k*.16,1.003,.776,.022,.056,.022,quarter);
      put(bevel,oxide,k*.16,.787,1.084,.031,1.228,.016,-.995);
    }
    put(bevel,iron,0,.758,1.014,2.923,.084,.111,-.995);
    put(cast,iron,0,1.126,.747,.36,.215,.295);
    put(cast,steel,0,1.122,.998,.215,.167,.316);
    put(cast,iron,0,1.121,1.17,.394,.109,.23);
    put(bolt,nickel,0,1.212,1.14,.069,.092,.069);
    // Evergreen sprays, berries and a velvet bow over the pilot.
    const greenery=metal(0x0c4729,.13,.66), velvet=metal(0xb11019,.28,.51);
    const sprig=new T.ConeGeometry(1,1,5);
    for(const side of [-1,1]) {
      for(let n=0;n<47;n++) {
        const f=n/46, x=side*f, y=1.56+.105*f*f, z=.665+.035*Math.sin(n);
        put(sprig,greenery,x,y,z,.072,.282,.072,0,0,side*(.66+Math.sin(n*4)*.92));
        put(sprig,greenery,x,y+.032,z+.05,.056,.242,.061,0,0,side*(1.35+Math.cos(n*6)*.45));
        if(n%7===0) put(ball,n%2?gold:velvet,x,y+.046,z+.116,.043,.043,.043);
        if(n%6===0) put(pin,powder,x,y+.119,z+.011,.092,.035,.093);
        for(let j=0;j<3;j++) {
          const a=side*(1.17+.78*Math.cos(n*3.2+j));
          put(sprig,j%2?greenery:teal,x,y+.065*Math.sin(7*n+j),z+.093,.014,.273,.018,.4,0,a);
        }
      }
      // A folded loop and two fishtail ends with narrow, wired gilt edges.
      const bow=(u,v)=>{
        const a=TAU*u,b=Math.sin(a/2),d=(v-.5)*(.12+.143*b);
        return [side*(.19*(1-Math.cos(a))+.137*b*d),1.639+.085*b+d,
          .914+.096*Math.sin(a)+.275*d*d+.018*Math.sin(9*v)];
      };
      const tail=(u,v)=>{
        const a=u-.151*(1-Math.abs(2*v-1))*u**4;
        return [side*(.042+a*.242+(v-.5)*.134),1.64-.448*a,
          .914-.072*Math.sin(a*4.11)+.026*Math.cos(a*3+4*v)];
      };
      velvet.side=T.DoubleSide;
      for(const curve of [bow,tail]){
        put(grid(T,28,8,curve),velvet,0,0,0,1,1,1);
        for(const edge of [0,1])bentPipe(gold,.006,Array.from({length:10},(_,i)=>curve(i/9,edge)));
      }
    }
    put(ball,velvet,0,1.639,.957,.096,.089,.076);
    put(bevel,iron,0,.38,1.66,3.15,.16,.21);
    put(box,gold,0,.40,1.775,3.09,.043,.036);
    put(rod,iron,1.26,1.39,-2.21,.39,1.53,.39,quarter);
    put(rod,copper,1.26,1.39,-1.47,.422,.05,.422,quarter);
    put(rod,iron,1.26,1.39,-1.43,.279,.14,.279,quarter);
    for(let i=0;i<12;i++) {
      const a=i*TAU/12;
      put(bolt,gold,1.26+.336*Math.sin(a),1.39+.336*Math.cos(a),-1.429,.027,.051,.027,quarter);
    }
    for(const z of [-1.53,-1.61,-2.81,-2.88]) put(rod,steel,1.26,1.39,z,.408,.037,.408,quarter);

    for(const z of [-3.80,-5.741,-7.682,-9.623]) put(rod,iron,-1.17,1.19,z,.942,.29,.942,0,0,quarter);
    for(const side of [-1,1]) {
      put(box,gold,side*1.453,1.69,-6.26,.095,.057,13.84);
      put(rod,copper,side*1.33,2.03,-5.57,.128,10.56,.128,quarter);
      put(rod,gold,side*1.44,2.54,-5.6,.045,10.50,.045,quarter);
      for(let i=0;i<9;i++) {
        put(rod,gold,side*1.44,2.08,-.4-i*1.22,.035,.96,.035);
        put(ball,gold,side*1.44,2.54,-.4-i*1.22,.082,.082,.082);
      }
      put(rod,gold,side*1.22,1.83,.41,.235,.28,.235,quarter);
      put(rod,iron,side*1.22,1.83,.562,.207,.039,.207,quarter);
      put(washer,nickel,side*1.22,1.83,.591,.183,.183,.285);
      put(ball,red,side*1.22,1.83,.584,.157,.157,.074);
      put(quad,aura,side*1.22,1.83,.668,1.36,1.36,1);
    }
    for(const [z,r,m] of [[.05,.48,iron],[.31,.475,gold],[.34,.407,amber],[.39,.345,bulb]]) {
      put(rod,m,0,4.08,z,r,z===.05?.47:.063,r,quarter);
    }
    for(let i=0;i<16;i++) {
      const a=i*TAU/16;
      put(bolt,iron,.445*Math.sin(a),4.08+.445*Math.cos(a),.345,.021,.044,.021,quarter);
    }
    for(const r of [.104,.183,.258,.315])put(washer,amber,0,4.08,.420,r,r,.072);
    put(washer,nickel,0,4.08,.377,.409,.409,.579);
    put(bevel,iron,0,3.77,.051,.97,.138,.621);
    put(cast,gold,0,3.825,.341,.995,.056,.074);
    put(quad,aura,0,4.08,.46,8,8,1);
    put(quad,aura,0,4.08,.49,16,1.42,1);
    warm(0,3.76,1.75,18,11,engine);
    const headBeam=texture(T,256,128,(g,w,h)=>{
      for(let i=0;i<w;i++) {
        const a=i/w, r=8+54*a;
        const tint=g.createLinearGradient(0,64-r,0,64+r);
        tint.addColorStop(0,'#ff9f2000');
        tint.addColorStop(.5,'rgba(255,205,121,'+(.37*(1-a)**2)+')');
        tint.addColorStop(1,'#ff9f2000');
        g.fillStyle=tint; g.fillRect(i,0,1,h);
      }
    });
    const beam=new T.MeshBasicMaterial({map:headBeam,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    const lightCone=new T.Mesh(new T.PlaneGeometry(11,4.62),beam);
    lightCone.scale.x=-1;
    lightCone.position.set(.071,2.907,5.812);
    lightCone.rotation.set(.21,quarter,0);
    engine.add(lightCone);
    const headlight=new T.SpotLight(0xffd08d,269,41,.41,.77,1.35);
    headlight.position.set(0,4.05,.49);headlight.target.position.set(0,0,13);
    engine.add(headlight,headlight.target);

    // A wheelset with separate tread, flange, cast spokes, counterweight,
    // journals and crank pins. All four driving axles share the same throw.
    const driverGroup=new T.Group();
    engine.add(driverGroup);
    const drivers=[], throwRadius=.407;
    const tread=turned([[.835,-.14],[.954,-.14],[.956,-.115],[.932,-.082],[.93,.092],
      [.912,.117],[.874,.121],[.856,.112],[.851,.074],[.826,.063],[.835,-.14]],64);
    const innerRim=turned([[.745,-.09],[.86,-.09],[.861,.094],[.841,.128],[.806,.141],
      [.763,.138],[.744,.121],[.745,-.09]],64);
    const web=new T.Shape();
    web.moveTo(-.075,.161);
    web.quadraticCurveTo(-.028,.32,-.039,.664);
    web.quadraticCurveTo(-.05,.736,-.086,.77);
    web.lineTo(.086,.77);
    web.quadraticCurveTo(.05,.736,.039,.664);
    web.quadraticCurveTo(.028,.32,.075,.161);
    web.closePath();
    const spoke=new T.ExtrudeGeometry(web,{depth:.079,bevelThickness:.014,bevelSize:.009,bevelSegments:2,curveSegments:3});
    spoke.rotateY(quarter);
    const weight=new T.Shape();
    weight.moveTo(-.61,-.482);
    weight.quadraticCurveTo(0,-.31,.61,-.482);
    weight.absarc(0,0,.78,-.673,-Math.PI+.673,true);
    const counterweight=new T.ExtrudeGeometry(weight,{depth:.11,bevelThickness:.022,bevelSize:.02,bevelSegments:2});
    counterweight.rotateY(quarter);
    const bearing=turned([[0,-.05],[.21,-.05],[.214,.006],[.194,.058],[.172,.066],
      [.166,.144],[.139,.158],[.118,.159],[.108,.187],[0,.188]],32);
    const crankCenters=[-3.80,-5.741,-7.682,-9.623];
    for(const z of crankCenters) {
      const wheel=new T.Group(), stamp=batch(T,wheel);
      wheel.position.set(1.198,1.19,z);
      // The axle points along X. Positive wheel angle is forward travel.
      stamp(tread,polish,0,0,0,1,1,1,0,0,-quarter);
      stamp(innerRim,oxide,0,0,0,1,1,1,0,0,-quarter);
      stamp(washer,nickel,.125,0,0,.804,.804,.804,0,quarter);
      stamp(rod,iron,-.173,0,0,.831,.061,.831,0,0,quarter);
      for(let j=0;j<16;j++){
        const a=j*TAU/16;
        stamp(spoke,forged,.006,0,0,1,1,1,a);
        stamp(bolt,steel,.148,.806*Math.cos(a),.806*Math.sin(a),.026,.037,.026,0,0,quarter);
      }
      stamp(counterweight,forged,.059,0,0,1,1,1);
      for(let j=-3;j<=3;j++){
        const a=j*.201; stamp(bolt,nickel,.192,-.642*Math.cos(a),.642*Math.sin(a),.027,.052,.027,0,0,quarter);
      }
      stamp(bearing,steel,.094,0,0,1,1,1,0,0,-quarter);
      stamp(boss,copper,.24,0,0,.129,.129,.129,0,quarter);
      stamp(bolt,polish,.297,0,0,.080,.063,.08,0,0,quarter);
      stamp(cast,steel,.146,.275,0,.104,.264,.162);
      stamp(rod,copper,.201,throwRadius,0,.132,.144,.132,0,0,quarter);
      stamp(rod,steel,.287,throwRadius,0,.101,.09,.101,0,0,quarter);
      stamp(bolt,nickel,.362,throwRadius,0,.077,.062,.077,0,0,quarter);
      stamp.finish();
      drivers.push(wheel);driverGroup.add(wheel);
    }
    // The three bars have recessed webs and bolted oiling ports. The middle
    // driving crank also moves the main rod, piston and eccentric valve link.
    const linkage=new T.Group(), bars=batch(T,linkage);
    driverGroup.add(linkage);
    for(let i=0;i<4;i++){
      const z=crankCenters[i];
      bars(rod,forged,0,0,z,.149,.123,.149,0,0,quarter);
      bars(boss,gold,.061,0,z,.115,.115,.115,0,quarter);
      bars(cast,copper,0,.154,z,.074,.062,.072);
      if(i===3)continue;
      bars(bevel,polish,0,0,z-.9705,.075,.132,1.774);
      bars(cast,forged,.037,0,z-.9705,.011,.061,1.41);
      bars(bevel,nickel,.047,0,z-.9705,.009,.017,1.22);
    }
    bars.finish();
    const crosshead=new T.Group(), slide=batch(T,crosshead);
    driverGroup.add(crosshead);
    slide(rod,polish,-.062,0,.661,.076,1.432,.076,quarter);
    slide(cast,steel,0,0,0,.209,.293,.389);
    slide(bevel,forged,.089,0,0,.081,.227,.316);
    for(const s of [-1,1]){
      slide(bevel,nickel,0,s*.142,0,.244,.049,.474);
      slide(bolt,polish,.134,0,.114*s,.044,.031,.044,0,0,quarter);
    }
    slide.finish();
    for(const y of [1.196,1.584]){
      put(bevel,steel,1.525,y,-3.791,.194,.063,1.72);
      put(bevel,polish,1.624,y,-3.791,.019,.031,1.721);
    }
    for(const z of [-2.984,-3.048]){
      put(rod,steel,1.41,1.39,z,.134,.087,.134,quarter);
      put(rod,gold,1.41,1.39,z-.024,.141,.025,.141,quarter);
    }
    function crankBar(x,radius,base,accent){
      const link=new T.Group(), part=batch(T,link);
      driverGroup.add(link);
      part(bevel,base,0,0,.5,.092,radius*1.34,.972);
      part(cast,accent,.049,0,.5,.017,radius*.71,.715);
      for(const end of [0,1]){
        part(sleeve,base,0,0,end,radius,.116,radius,0,0,quarter);
        part(boss,copper,.071,0,end,radius*.763,radius*.763,radius*.763,0,quarter);
        part(bolt,steel,.095,0,end,radius*.5,.07,radius*.5,0,0,quarter);
      }
      part.finish();
      // Only the bar spans the variable distance. Reuse a fixed frame for
      // the pin bearings so their circular profiles remain round.
      const cache=[];
      link.traverse(o=>{
        if(!o.isInstancedMesh)return;
        const entries=[];
        for(let i=0;i<o.count;i++){
          const m=new T.Matrix4();o.getMatrixAt(i,m);
          entries.push({m,stretch:Math.abs(m.elements[14]-.5)<.01});
        }
        cache.push([o,entries]);o.frustumCulled=false;
      });
      const matrix=new T.Matrix4();
      return (y,z,Y,Z)=>{
        const length=Math.hypot(Y-y,Z-z);
        link.position.set(x,y,z);
        link.rotation.x=-Math.atan2(Y-y,Z-z);
        for(const [item,entries] of cache){
          entries.forEach(({m,stretch},i)=>{
            matrix.copy(m);
            matrix.elements[14]*=length;
            if(stretch)matrix.elements[10]*=length;
            item.setMatrixAt(i,matrix);
          });
          item.instanceMatrix.needsUpdate=true;
        }
      };
    }
    const mainRod=crankBar(1.648,.138,steel,iron);
    const eccentric=crankBar(1.758,.083,nickel,steel);
    const valveBar=crankBar(1.735,.074,steel,iron);
    const lever=crankBar(1.707,.069,polish,copper);
    const stem=new T.Mesh(rod,polish),fork=new T.Mesh(cast,steel);
    stem.scale.set(.039,1.46,.039);stem.rotation.x=quarter;
    fork.scale.set(.065,.208,.073);
    driverGroup.add(stem,fork);
    function motion(angle) {
      for(const wheel of drivers)wheel.rotation.x=angle;
      const dy=throwRadius*Math.cos(angle),dz=throwRadius*Math.sin(angle);
      linkage.position.set(1.476,1.19+dy,dz);
      const wheelY=1.19+dy,wheelZ=crankCenters[1]+dz;
      // Fixed-length connecting rod. Solve for the crosshead position rather
      // than sinusoidally sliding it through the guide rails.
      const pistonZ=wheelZ+Math.sqrt(1.996**2-(1.39-wheelY)**2);
      crosshead.position.set(1.478,1.39,pistonZ);
      mainRod(wheelY,wheelZ,1.39,pistonZ);
      const ey=1.19+.192*Math.cos(angle+1.47),ez=crankCenters[1]+.192*Math.sin(angle+1.47);
      // Intersection of the eccentric rod's circle with the fixed rocker.
      // The upper fork slides vertically in the end of the valve spindle.
      const y=1.813-ey,z=-4.33-ez,d=Math.hypot(y,z),r=.259;
      const projection=(1.525**2-r*r+d*d)/(2*d);
      const height=Math.sqrt(Math.max(0,1.525**2-projection**2));
      const ry=ey+(projection*y-height*z)/d,rz=ez+(projection*z+height*y)/d;
      eccentric(wheelY,wheelZ,ey,ez);
      valveBar(ey,ez,ry,rz);
      lever(ry,rz,3.626-ry,-8.66-rz);
      stem.position.set(1.714,1.965,-7.93-rz);
      fork.position.set(1.716,2.012,-8.66-rz);
    }
    function bogie(z) {
      for(const side of [-1,1]) {
        const x=1.13*side;
        put(rod,iron,x,.777,z,.52,.29,.52,0,0,quarter);
        put(rod,iron,0,.777,z,.174,2.21,.174,0,0,quarter);
        if(side===-1)continue;
        put(rod,steel,x+.15,.777,z,.454,.048,.454,0,0,quarter);
        put(rod,iron,x+.17,.777,z,.401,.052,.401,0,0,quarter);
        put(rod,forged,x+.20,.777,z,.209,.092,.209,0,0,quarter);
        put(washer,nickel,x+.206,.777,z,.361,.361,.361,0,quarter);
        put(cast,iron,x+.26,1.145,z,.148,.216,1.17);
        put(bevel,forged,x+.28,.891,z,.189,.429,.331);
        put(bevel,steel,x+.385,.852,z,.065,.299,.297);
        put(rod,iron,x+.444,.855,z,.114,.066,.114,0,0,quarter);
        put(bolt,nickel,x+.486,.855,z,.068,.048,.068,0,0,quarter);
        put(bevel,steel,x+.268,.609,z,.137,.053,.559);
        for(const s of [-1,1]){
          const c=z+.341*s;
          put(cast,forged,x+.285,.922,c,.118,.387,.064,.41*s);
          put(bolt,steel,x+.361,1.132,c+.087*s,.064,.055,.064,0,0,quarter);
          if(z<-48)continue;
          for(let j=0;j<4;j++)put(sleeve,nickel,x+.281,1.247+.056*j,c,.077,.036,.077);
        }
      }
    }
    for(const z of [-.65,-1.95,-11.51,-12.68,-14.6,-15.8,-18.9,-20.1]) bogie(z);
    // View through the carriage glass. A warm recessed bay behind each
    // window provides parallax for the upholstered seats and moving figures.
    const carriageLight=texture(T,384,384,(g,w,h)=>{
      const warm=g.createLinearGradient(0,0,0,h);
      warm.addColorStop(0,'#3a160a');warm.addColorStop(.19,'#d68b35');
      warm.addColorStop(.48,'#ffc967');warm.addColorStop(.81,'#b84219');warm.addColorStop(1,'#37100c');
      g.fillStyle=warm;g.fillRect(0,0,w,h);
      g.fillStyle='#923911';g.fillRect(0,66,w,12);g.fillRect(0,282,w,17);
      g.fillStyle='#ffdb86';g.fillRect(0,74,w,3);g.fillRect(0,92,w,3);
      const shade=g.createLinearGradient(0,102,0,276);
      shade.addColorStop(0,'#65412f');shade.addColorStop(.37,'#ffcb72');shade.addColorStop(1,'#873513');
      for(const x of [75,193]){
        g.fillStyle='#8c4213';g.fillRect(x,99,116,181);
        g.fillStyle=shade;g.fillRect(x+6,106,104,167);
        g.fillStyle='#d58039';g.fillRect(x+6,133,104,4);
      }
      for(const side of [0,1]){
        g.save();if(side){g.translate(w,0);g.scale(-1,1)}
        for(let i=8;i>=0;i--){
          const cloth=g.createLinearGradient(0,37,0,360);
          cloth.addColorStop(0,'#46110b');cloth.addColorStop(.52,i%2?'#862619':'#b34119');cloth.addColorStop(1,'#350a08');
          g.strokeStyle=cloth;g.lineWidth=17;g.beginPath();
          g.moveTo(i*14,0);g.bezierCurveTo(i*12,75,i*9,161,i*5,254);g.lineTo(i*10,h);g.stroke();
        }
        g.fillStyle='#ebab49';g.fillRect(0,237,61,6);g.restore();
      }
      for(let j=0;j<21;j++){
        const y=58+24*Math.sin(j*Math.PI/20);
        g.fillStyle=j%2?'#28411a':'#53441c';g.beginPath();g.arc(j*19,y,14,0,TAU);g.fill();
        g.fillStyle=j%3?'#ffd276':'#be3020';g.beginPath();g.arc(j*19,y,4,0,TAU);g.fill();
      }
      const halo=g.createRadialGradient(192,134,5,192,134,154);
      halo.addColorStop(0,'#fff4bc');halo.addColorStop(.4,'#ffe28eb5');halo.addColorStop(1,'#ff9d4000');
      g.fillStyle=halo;g.fillRect(0,0,w,h);
      g.fillStyle='#51301b';g.fillRect(188,0,8,95);
      g.fillStyle='#fff8cc';g.beginPath();g.ellipse(192,110,37,28,0,0,TAU);g.fill();
      g.fillStyle='#b07021';g.fillRect(155,91,74,6);g.fillRect(176,135,32,7);
    });
    carriageLight.colorSpace=T.SRGBColorSpace;
    const pane=new T.MeshBasicMaterial({map:carriageLight});
    const frostGlass=texture(T,256,256,(g,w,h)=>{
      const r=randomStream(602), edge=g.createRadialGradient(128,128,25,128,128,184);
      edge.addColorStop(0,'#fff2c300');edge.addColorStop(.6,'#dddaf314');edge.addColorStop(1,'#fff5ddd2');
      g.fillStyle=edge;g.fillRect(0,0,w,h);
      for(let i=0;i<3200;i++){
        g.fillStyle=i%3?'#fff2bb40':'#efe7e666';
        const u=r(),v=r();
        g.fillRect(u*w,i%2?h*v**4:h-h*v**4,1,1+r()**8*12);
      }
    });
    const glass=new T.MeshBasicMaterial({map:frostGlass,color:0xffebce,transparent:true,depthWrite:false,opacity:.53});
    // Thin glowing reflections retain the amber ribbon of light along the
    // carriage as the physical window jambs occlude it at grazing angles.
    const reflectionMap=texture(T,64,128,(c,w,h)=>{
      const a=c.createLinearGradient(0,0,0,h);
      a.addColorStop(0,'#ff641608');a.addColorStop(.42,'#ffcf751f');a.addColorStop(.537,'#ffbb5b55');a.addColorStop(1,'#ed5f090a');
      c.fillStyle=a;c.fillRect(0,0,w,h);
    });
    const reflection=new T.MeshBasicMaterial({map:reflectionMap,color:0xffb055,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    const warmth=aura.clone();warmth.opacity=.39;
    const lampshade=new T.CylinderGeometry(.57,1,1,12);
    const seat=light(0x6c2518),scarf=light(0x9b2915),hair=light(0x331b13),face=light(0x8c461d);
    const coat=[0x26202a,0x7f3318,0x173136,0x501d15].map(light);
    const headShape=turned([[0,-.13],[.065,-.122],[.094,-.082],[.106,-.016],[.102,.061],[.079,.093],[.047,.113],[0,.119]],16);
    const jacket=turned([[.131,-.28],[.138,-.153],[.149,-.047],[.135,-.007],[.083,.041],[.052,.051],[0,.052]],16);
    const waves=[];
    function passenger(x,y,z,dir,style,adult=false){
      const m=coat[style%4],s=adult?1.19:.93+(style%3)*.06;
      const h=y+.161*s;
      put(jacket,m,x,y,z,s,s,s,dir*.06);
      put(ball,m,x,y-.022,z,.179*s,.08*s,.114*s);
      put(ball,scarf,x,y+.032*s,z,.127*s,.051*s,.139*s);
      put(headShape,face,x,h,z,.93*s,s,s,-.127*dir);
      put(pin,face,x,h-.021*s,z+.097*s*dir,.03*s,.026*s,.026*s);
      put(ball,hair,x,h+.048*s,z-.029*s*dir,.115*s,.099*s,.111*s);
      put(pin,hair,x,h-.007*s,z-.062*s*dir,.102*s,.097*s,.079*s);
      put(pin,face,x+.097*s,h-.025*s,z-.011*s*dir,.022*s,.031*s,.019*s);
      if(style%3===0||adult){
        put(ball,m,x,h+.099*s,z-.013*s*dir,.138*s,.082*s,.152*s);
        put(sleeve,m,x,h+.061*s,z+.029*s*dir,.121*s,.024*s,.158*s);
      }else if(style%3===1){
        put(ball,scarf,x,h+.104*s,z-.018*s*dir,.127*s,.103*s,.143*s);
        put(pin,scarf,x,h+.211*s,z-.035*s*dir,.042*s,.042*s,.042*s);
        put(sleeve,seat,x,h+.074*s,z,.127*s,.044*s,.134*s);
      }else{
        put(ball,hair,x,h-.038*s,z-.101*s*dir,.103*s,.19*s,.081*s);
        put(pin,hair,x,h+.129*s,z-.087*s*dir,.076*s,.071*s,.072*s);
      }
      put(ball,m,x+.077,y-.052,z+.074*dir,.076,.078,.149,dir*.224);
      if(style%3!==2){
        const hand=new T.Group(), wave=batch(T,hand);
        hand.position.set(x+.061,y-.064,z+.19*dir);
        wave(ball,m,0,.06,0,.054,.114,.047);
        wave(ball,scarf,0,.166,0,.045,.065,.042);
        wave(pin,scarf,0,.158,.032*dir,.024,.021,.028);
        wave.finish();engine.add(hand);
        waves.push(t=>hand.rotation.x=dir*(.33+.41*Math.sin(t*6+style*2.64)));
      }
    }
    // An enamel builder's plate and gold leaf lettering under the windows.
    function plaque(text,color){
      const paint=texture(T,768,192,(c,w,h)=>{
        c.fillStyle=color;c.fillRect(0,0,w,h);
        c.strokeStyle='#ecb65f';c.lineWidth=6;c.strokeRect(11,12,w-22,h-24);
        c.lineWidth=2;c.strokeRect(19,19,w-38,h-38);
        const tone=c.createLinearGradient(0,39,0,158);
        tone.addColorStop(0,'#edb76e');tone.addColorStop(.55,'#ffedb5');tone.addColorStop(1,'#c48b43');
        c.fillStyle=tone;c.textAlign='center';c.textBaseline='middle';
        c.font='bold 79px Georgia,serif';c.fillText(text,384,102,663);
      });
      paint.colorSpace=T.SRGBColorSpace;paint.anisotropy=8;
      return new T.MeshStandardMaterial({map:paint,roughness:.46,envMapIntensity:.52,metalness:.27,emissive:0x2c1808});
    }
    const engineName=plaque('Nº   2 4   •   N P E','#101e23');
    const coachName=plaque('NORTH POOL EXPRESS','#4b160c');
    put(quad,engineName,1.665,2.323,-12.08,1.26,.341,1,0,quarter);
    put(bevel,teal,0,2.98,-12.08,2.11,2.81,3.08);
    put(bevel,teal,0,2.202,-12.08,3,1.294,3.08);
    put(bevel,teal,0,4.20,-12.08,3,.30,3.08);
    for(const z of [-10.664,-12.116,-13.441]){
      put(bevel,teal,1.26,3.47,z,.53,1.29,.301);
      for(let i=0;i<6;i++)put(bolt,copper,1.559,2.906+.211*i,z,.027,.068,.027,0,0,quarter);
    }
    passenger(1.36,3.154,-11.427,1,4,true);
    for(const z of [-10.61,-11.995,-13.53]) put(cast,iron,1.564,2.99,z,.107,2.81,.116);
    for(const y of [1.93,2.72,4.263]) put(box,gold,1.53,y,-12.08,.078,.053,2.94);
    put(cast,gold,1.536,2.325,-12.08,.063,.419,1.33);
    put(cast,enamel,1.576,2.325,-12.08,.065,.364,1.24);
    for(let j=0;j<8;j++) {
      const a=j*TAU/8;
      put(point,gold,1.624,2.325+.075*Math.cos(a),-12.08+.075*Math.sin(a),.21,.18,.21,a);
    }
    for(const side of [-1,1]) put(cast,gold,1.622,2.325,-12.08+side*.319,.062,.036,.31);
    put(box,iron,0,4.467,-12.08,3.43,.22,3.36);
    put(box,powder,0,4.61,-12.08,3.40,.083,3.34);
    for(const z of [-11.47,-12.76]) {
      put(quad,pane,1.073,3.47,z,1.57,1.694,1,0,quarter);
      put(quad,glass,1.54,3.47,z,1.04,1.19,1,0,quarter);
      put(quad,reflection,1.559,3.47,z,1.04,1.19,1,0,quarter);
      for(const sign of [-1,1]){
        put(bevel,gold,1.511,3.47,z+sign*.521,.078,1.25,.061);
        put(bevel,gold,1.514,3.47+sign*.581,z,.078,.07,1.115);
      }
      put(box,teal,1.57,3.47,z,.046,1.18,.068);
      put(box,teal,1.57,3.67,z,.046,.064,1.15);
      put(quad,warmth,1.61,3.42,z,3.9,3.9,1,0,quarter);
      put(cast,powder,1.606,2.827,z,.173,.063,1.21);
    }
    put(box,teal,0,2.56,-17.33,3.03,2.57,6.68);
    for(let j=0;j<86;j++){
      const z=-14.36-j/86*5.93;
      put(round,iron,.917*Math.sin(j*41),3.88+Math.cos(j*8)*.104,z,.35,.196,.297);
    }
    for(const z of [-14.14,-20.49]){
      for(const dz of [-.132,.132])put(bevel,iron,1.61,2.671,z+dz,.087,2.03,.079);
      for(let j=0;j<7;j++)put(sleeve,steel,1.629,1.791+j*.298,z,.023,.323,.023,quarter);
    }
    for(let j=0;j<13;j++){
      const z=-14.31-j*.50;
      if(j%3===0) put(cast,enamel,1.559,2.56,z,.078,1.95,.093);
      for(const y of [1.57,3.732]) put(bolt,gold,1.554,y,z,.043,.062,.043,0,0,quarter);
      put(cast,iron,1.331,3.871,z,.291,.09,.48);
    }
    const tenderBadge=new T.TorusGeometry(.752,.039,9,48);
    put(tenderBadge,gold,1.613,2.58,-17.34,1,1,1,0,quarter);
    put(rod,iron,1.58,2.58,-17.34,.75,.067,.75,0,0,quarter);
    for(let k=0;k<12;k++) for(const y of [1.77,3.53]) put(ball,gold,1.528,y,-14.28-k*.55,.043,.043,.043);
    for(const y of [1.47,1.64,3.68,3.85]) put(box,gold,0,y,-17.33,3.11,.052,6.71);
    for(let k=0;k<8;k++) {
      const a=k*TAU/8;
      put(point,gold,1.661,2.58+.33*Math.cos(a),-17.34+.33*Math.sin(a),.72,.79,.72,a);
    }

    let deploy=()=>{};
    for(let i=0;i<(boarding?6:7);i++) {
      const z=-28.6-i*15.38, first=boarding&&i===0;
      function segment(shape,material,x,y,z,w,h,l,...rotation) {
        if(!first)return put(shape,material,x,y,z,w,h,l,...rotation);
        const len=l/2-1.035;
        for(const sign of [-1,1])put(shape,material,x,y,z+sign*(1.035+len/2),w,h,len,...rotation);
      }
      for(const dz of [-5.8,-4.6,4.6,5.8]) bogie(z+dz);
      segment(box,iron,0,1.31,z,2.92,.42,15.35);
      put(box,iron,0,.93,z,2,.51,14.9);
      segment(box,iron,0,2.58,z,1.95,2.51,15.36);
      segment(box,wine,0,2.68,z,2.14,2.64,14.91);
      segment(box,wine,0,1.92,z,3.12,1.12,14.91);
      segment(box,wine,0,3.849,z,3.12,.312,14.91);
      for(const dz of [-6.732,6.62])put(box,wine,1.29,3.094,z+dz,.541,1.293,1.421);
      if(i<3){
        for(const side of [-1,1]){
          const c=z+1.935*side;
          put(rod,forged,1.12,.921,c,.337,3.17,.337,quarter);
          for(const d of [-1.316,1.316])put(rod,steel,1.12,.921,c+d,.352,.089,.352,quarter);
          put(bevel,iron,1.439,.931,c,.116,.552,1.153);
          put(bevel,forged,1.507,.929,c,.029,.423,1.008);
          for(const j of [-1,1])put(bolt,copper,1.533,.94,c+.421*j,.043,.046,.043,0,0,quarter);
        }
        put(sleeve,copper,1.38,.718,z,.046,7.892,.046,quarter);
      }
      put(box,iron,0,4.06,z,3.38,.161,15.06);
      put(rod,iron,0,4.19,z,1.60,14.90,.34,quarter);
      put(rod,powder,0,4.25,z,1.61,14.91,.35,quarter);
      segment(box,enamel,1.635,2.338,z,.126,.086,14.17);
      put(box,copper,1.66,4.063,z,.13,.073,15.01);
      for(const dy of [1.44,1.56]) {if(first)segment(box,steel,1.61,dy,z,.062,.062,14.78);else put(rod,steel,1.61,dy,z,.031,14.78,.031,quarter);}
      for(const y of [1.45,1.55,2.34,3.81,3.94]) segment(box,gold,0,y,z,3.176,.039,14.98);
      for(let j=0;j<9;j++) {
        if(first&&j===4)continue;
        const cz=first?z+Math.sign(j-4)*(.271+Math.abs(j-4)*1.291):z-5.40+j*1.32;
        put(box,wood,1.348,3.09,cz+.647,.489,1.29,.202);
        put(quad,pane,1.086,3.104,cz,1.322,1.357,1,0,quarter);
        put(quad,glass,1.619,3.09,cz,1.097,1.176,1,0,quarter);
        put(quad,reflection,1.621,3.09,cz,1.097,1.176,1,0,quarter);
        put(bevel,gold,1.581,3.681,cz,.074,.055,1.177);
        put(bevel,gold,1.581,2.482,cz,.074,.056,1.177);
        if(i<3){
          for(const side of [-1,1]){
            put(cast,seat,1.38,2.60,cz+.442*side,.387,.535,.13,.085*side);
            put(cast,gold,1.38,2.872,cz+.465*side,.371,.045,.113);
            if((j+2*i+side+1)%4!==0)passenger(1.389,2.777+.034*Math.sin(i+j*4),cz+.281*side,-side,(i*7+j*3+side+1)%7);
          }
          put(sleeve,wood,1.37,2.55,cz,.158,.027,.158);
          put(sleeve,copper,1.421,2.656,cz,.027,.186,.027);
          put(lampshade,bulb,1.421,2.781,cz,.112,.134,.112);
          put(quad,warmth,1.532,2.751,cz,1.32,1.32,1,0,quarter);
        }
        put(box,wood,1.633,3.42,cz,.044,.044,1.12);
        put(box,gold,1.649,3.417,cz,.03,.02,1.052);
        put(box,iron,1.659,3.576,cz,.039,.293,.028);
        put(cast,powder,1.668,2.414,cz,.175,.048,1.20);
        for(const edge of [-1,1]){
          put(cast,wood,1.641,3.067,cz+edge*.562,.078,1.22,.053);
          put(box,gold,1.641,3.067,cz+edge*.596,.074,1.204,.029);
        }
        if(i<2) {
          put(bolt,gold,1.616,1.96,cz,.079,.052,.079,0,0,quarter);
          for(let n=0;n<9;n++) {
            const t=n/8;
            put(round,greenery,1.67,3.832+.069*Math.cos(TAU*t),cz+.135*(n-4),.096,.078,.14);
            if(!(n%2)) put(round,n%4 ? amber : velvet,1.738,3.83+.069*Math.cos(TAU*t),cz+.135*(n-4),.036,.039,.042);
          }
        }
        put(quad,warmth,1.67,3.08,cz,2.5,2.5,1,0,quarter);
        put(box,copper,1.572,1.96,cz,.034,.57,1.17);
        put(bevel,lacquer,1.593,1.96,cz,.036,.506,1.09);
        if(j===4)put(quad,coachName,1.658,1.963,cz,2.339,.434,1,0,quarter);
        else if(i<3)for(let n=0;n<8;n++){
          const angle=TAU*n/8;
          put(point,gold,1.624,1.96+.094*Math.cos(angle),cz+.094*Math.sin(angle),.224,.227,.224,angle);
        }
        put(box,copper,1.589,3.08,cz+.635,.074,1.49,.066);
        for(const dz of [-.46,.46]) for(const cy of [1.76,2.15]) put(ball,gold,1.615,cy,cz+dz,.021,.021,.021);
      }
      for(const end of [-1,1]) {
        const dz=z+end*6.71;
        put(box,wood,1.582,2.66,dz,.103,2.59,1.16);
        put(cast,copper,1.664,1.777,dz,.13,.099,.86);
        const sx=dz+end*.458;
        put(cast,iron,1.736,3.58,sx,.321,.416,.101);
        put(rod,bulb,1.887,3.52,sx,.118,.267,.118);
        put(cap,gold,1.887,3.74,sx,.154,.185,.154);
        put(rod,copper,1.887,3.35,sx,.153,.079,.153);
        put(quad,aura,2.031,3.52,sx,2.71,2.71,1,0,quarter);
        put(quad,pane,1.643,3.02,dz,.82,1.19,1,0,quarter);
        put(box,wine,1.643,1.976,dz,.041,.66,.79);
        put(ball,gold,1.689,2.25,dz+.346,.066,.066,.066);
        for(const j of [-1,1]) put(box,gold,1.713,2.36,dz+.528*j,.069,2.17,.06);
        for(let k=0;k<3;k++) put(box,steel,1.53+k*.154,1.33-k*.32,dz,.34,.079,1.11);
      }
    }
    if(boarding){
      const hall=new T.Group(),stairs=new T.Group(),leaves=[];
      hall.position.z=-28.6;engine.add(hall);hall.add(stairs);
      const fix=batch(T,hall),step=batch(T,stairs);
      // Satin walnut, marquetry and a woven carpet inside the entrance.
      const grain=texture(T,256,512,(g,w,h)=>{
        g.fillStyle='#87391b';g.fillRect(0,0,w,h);
        const random=randomStream(9550);
        for(let k=0;k<3000;k++){
          const x=random()*w,y=random()*h;
          g.strokeStyle=k%3?'#230a041b':'#f6be742e';
          g.lineWidth=.5+1.77*random();
          g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+random()*8-4,y+68,x,y+random()*157);g.stroke();
        }
      });
      grain.colorSpace=T.SRGBColorSpace;
      const walnut=new T.MeshStandardMaterial({map:grain,bumpMap:grain,bumpScale:.018,roughness:.43,metalness:.09});
      const brocade=texture(T,512,1024,(g,w,h)=>{
        g.fillStyle='#791120';g.fillRect(0,0,w,h);
        for(let x=0;x<w+32;x+=64)for(let y=-32;y<h;y+=64){
          const cx=x+(Math.abs(y/64)%2)*32;
          g.save();g.translate(cx,y);g.rotate(Math.PI/4);
          g.strokeStyle='#d8834b';g.lineWidth=1.3;g.strokeRect(-9,-9,18,18);
          g.fillStyle='#ecbe72';g.fillRect(-3,-3,6,6);g.restore();
        }
        for(const x of [11,37,475,501]){
          g.fillStyle='#d69b42';g.fillRect(x,0,5,h);
        }
      });
      brocade.colorSpace=T.SRGBColorSpace;brocade.anisotropy=8;
      const carpet=new T.MeshStandardMaterial({map:brocade,roughness:.88,side:T.DoubleSide});
      const directory=plaque('NORTH POOL EXPRESS','#35100b');
      const passage=plaque('PASSENGER CAR','#03222c');
      fix(box,walnut,0,1.268,0,3.36,.36,2.32);
      fix(quad,carpet,0,1.455,0,1.47,3.35,1,-quarter,0,quarter);
      fix(box,walnut,-1.54,2.75,0,.18,2.75,2.38);
      fix(box,walnut,0,3.94,0,3.34,.14,2.32);
      fix(box,gold,1.82,3.97,0,.38,.36,2.224);
      fix(quad,directory,2.016,3.97,0,2.15,.343,1,0,quarter);
      fix(bevel,iron,1.836,4.18,0,.566,.091,2.421);
      fix(bevel,powder,1.852,4.245,0,.574,.072,2.424);
      // Snowy clock through the rear window. The brass sash and curtains stand
      // forward of the glass, giving the view depth as the player approaches.
      const snowyNight=texture(T,768,512,(g,w,h)=>{
        const random=randomStream(5450);
        const sky=g.createLinearGradient(0,0,0,h);
        sky.addColorStop(0,'#011838');sky.addColorStop(.64,'#6093b8');sky.addColorStop(1,'#f5d7ad');
        g.fillStyle=sky;g.fillRect(0,0,w,h);
        for(let i=0;i<400;i++){
          g.fillStyle=i%5?'#fffff3':'#fca344';
          g.fillRect(w*random(),h*random(),2,2);
        }
        g.shadowColor='#fffddd';g.shadowBlur=45;g.fillStyle='#ffffd8';
        g.beginPath();g.arc(467,121,59,0,TAU);g.fill();g.shadowBlur=0;
        for(let k=0;k<4;k++){
          g.fillStyle=['#6386a3','#385780','#213d5e','#122039'][k];
          for(let x=0;x<w;x++){
            g.fillRect(x,203+k*69+Math.sin(x*.021+k*3)*27+Math.cos(x*.008+k)*38+random()*10,1,h);
          }
        }
        for(let i=0;i<12;i++){
          const x=i*64,y=331+Math.sin(i*.71)*31;
          g.fillStyle='#1a1520';g.fillRect(x,y,64,133);
          g.beginPath();g.moveTo(x-4,y);g.lineTo(x+33,y-38);g.lineTo(x+68,y);g.fill();
          g.strokeStyle='#adc1e3';g.lineWidth=8;g.stroke();
          g.shadowBlur=13;g.shadowColor='#ffac41';g.fillStyle='#ffbc5c';
          for(let m=0;m<3;m++)for(let n=0;n<3;n++){
            if(random()<.25)continue;
            g.fillRect(x+8+m*19,y+16+24*n,8,14);
          }
          g.shadowBlur=0;
        }
        g.fillStyle='#234266';g.fillRect(233,184,97,277);
        g.beginPath();g.moveTo(221,188);g.lineTo(281,32);g.lineTo(342,188);g.fill();
        g.fillStyle='#fff1c0';g.shadowColor='#ffb937';g.shadowBlur=33;
        g.beginPath();g.arc(281,232,39,0,TAU);g.fill();g.shadowBlur=0;
        g.strokeStyle='#713c1c';g.lineWidth=5;g.beginPath();g.moveTo(281,200);g.lineTo(281,232);g.lineTo(265,207);g.stroke();
        for(let i=0;i<700;i++){
          g.fillStyle='#effcffc4';g.beginPath();g.arc(w*random(),h*random(),random()**3*4+.7,0,TAU);g.fill();
        }
      });
      snowyNight.colorSpace=T.SRGBColorSpace;snowyNight.anisotropy=8;
      const rearGlass=new T.MeshBasicMaterial({map:snowyNight});
      fix(quad,rearGlass,-1.39,2.942,0,1.718,1.145,1,0,quarter);
      fix(quad,glass,-1.361,2.942,0,1.718,1.145,1,0,quarter);
      fix(quad,passage,-1.375,3.666,0,1.16,.207,1,0,quarter);
      for(const y of [1.54,2.28,2.354,3.535,3.84])fix(bevel,gold,-1.372,y,0,.082,.038,2.065);
      for(const s of [-1,1]){
        fix(box,walnut,.075,2.675,s*1.005,3.24,2.456,.161);
        for(const x of [-.982,.057,1.096]){
          fix(bevel,copper,x,2.651,.914*s,.935,2.205,.042);
          fix(bevel,lacquer,x,2.631,.893*s,.841,2.091,.059);
          fix(bevel,walnut,x,2.66,s*.853,.778,1.94,.036);
          fix(quad,pane,x,3.036,s*.82,.654,1.011,1,0,s>0?Math.PI:0);
          for(const a of [-1,1]){
            fix(bevel,gold,x,3.036+a*.506,s*.808,.722,.033,.046);
            fix(bevel,gold,x+a*.339,3.036,s*.808,.042,1.024,.046);
          }
        }
        fix(sleeve,gold,0,2.32,s*.812,.04,3.27,.04,0,0,quarter);
        fix(sleeve,gold,-1.356,2.951,s*.835,.046,1.2,.046);
        fix(bevel,lacquer,-1.38,1.889,s*.47,.069,.61,.817);
        for(const z of [.165,.79])for(const y of [1.68,2.1])fix(bolt,gold,-1.329,y,z*s,.021,.046,.021,0,0,quarter);
        // Sweeping bronze handrail, turned spindles and carriage lanterns.
        for(const j of [0,2,4,6]){
          const x=3.14-.22857*j,y=1.45*(j+1)/7,edge=s*.89;
          step(sleeve,gold,x,y+.5,edge,.039,1,.039);
          for(const h of [.077,.162,.822,.922])step(sleeve,copper,x,y+h,edge,.062,.049,.062);
          step(ball,gold,x,y+.997,edge,.067,.076,.067);
        }
        step(rod,walnut,2.454,1.825,s*.89,.057,1.943,.057,0,0,.835);
        step(rod,gold,2.454,1.706,s*.89,.023,1.939,.023,0,0,.835);
        const z=1.083*s;
        fix(bevel,enamel,1.965,2.56,z,.15,2.67,.156);
        fix(bevel,gold,2.05,2.56,z,.04,2.67,.033);
        fix(sleeve,gold,2.141,3.18,z,.046,.38,.046,0,0,quarter);
        fix(sleeve,bulb,2.308,3.18,z,.14,.39,.14);
        fix(cap,copper,2.308,3.488,z,.209,.249,.209);
        for(const h of [2.98,3.369])fix(sleeve,gold,2.308,h,z,.191,.069,.191);
        for(let i=0;i<6;i++){
          const a=TAU*i/6;
          fix(sleeve,iron,2.308+.153*Math.cos(a),3.18,z+.153*Math.sin(a),.012,.394,.012);
        }
        fix(quad,aura,2.49,3.18,z,2.74,2.74,1,0,quarter);
      }
      fix(sleeve,gold,0,3.8,0,.281,.103,.281);
      fix(ball,bulb,0,3.73,0,.228,.127,.228);
      fix(sleeve,gold,0,3.613,0,.106,.028,.106);
      for(let i=0;i<7;i++){
        const x=3.14-.22857*i,h=(i+1)*1.45/7;
        step(bevel,walnut,x,h-.115,0,.29,.23,1.91);
        step(bevel,gold,x+.14,h-.027,0,.021,.05,1.91);
        step(bevel,wine,x,h-.013,0,.239,.027,1.44);
      }
      for(const side of [-1,1]){
        const leaf=new T.Group(),door=batch(T,leaf);
        leaves.push({leaf,side});hall.add(leaf);
        door(bevel,lacquer,1.804,2.61,0,.105,2.32,.99);
        door(quad,pane,1.863,3.058,0,.72,.966,1,0,quarter);
        door(quad,glass,1.875,3.058,0,.72,.966,1,0,quarter);
        for(const s of [-1,1]){
          door(bevel,gold,1.88,3.058+s*.48,0,.046,.036,.763);
          door(bevel,gold,1.88,3.058,s*.368,.046,.978,.033);
        }
        door(bevel,copper,1.864,1.959,0,.034,.754,.749);
        door(bevel,walnut,1.888,1.959,0,.033,.682,.682);
        door(bevel,gold,1.89,3.279,0,.028,.022,.715);
        for(let i=0;i<8;i++){
          const a=TAU*i/8;
          door(point,gold,1.928,1.959+.091*Math.cos(a),.091*Math.sin(a),.21,.21,.21,a);
        }
        for(const edge of [-1,1]) door(bevel,gold,1.866,2.608,.44*edge,.053,2.284,.042);
        door(ball,gold,1.94,2.437,-side*.334,.075,.075,.075);
        door.finish();
      }
      warm(0,3.285,0,6.6,5,hall);
      warm(3.24,3.17,0,12,6,hall);
      fix.finish();step.finish();
      deploy=(t,open)=>{
        stairs.scale.x=Math.max(.001,smooth(clamp(t-10,0,1)));
        stairs.position.x=1.64*(1-stairs.scale.x);
        stairs.visible=t>10;
        for(const {leaf,side} of leaves)leaf.position.z=side*(.5+1.037*open);
      };
    }
    put.finish();

    const cloud=texture(T,128,128,(g,w,h)=>{
      for(let k=0;k<74;k++) {
        const x=w*(.18+rand()*.64),y=h*(.18+rand()*.64);
        const point=g.createRadialGradient(x,y,0,x,y,4+rand()*19);
        point.addColorStop(0,'rgba(255,255,255,.54)');point.addColorStop(1,'rgba(255,255,255,0)');
        g.fillStyle=point;g.fillRect(0,0,w,h);
      }
    });
    const vapour=Array.from({length:114},(_,i)=>{
      const material=new T.SpriteMaterial({map:cloud,transparent:true,depthWrite:false});
      const puff=new T.Sprite(material);
      moving.add(puff);
      const a=rand(),b=rand(),c=rand(),plume=i<41;
      return t=>{
        const age=(t*(plume ? .31 : .48)+a)%1;
        if(plume) {
          puff.position.set(2*age*Math.sin(b*9+age*3),5.23+9.42*age,zAt(t-age*3)-1.64-5*age);
          puff.scale.setScalar(1.19+6.9*age);
          puff.material.color.set(0x8096ae);
          puff.material.opacity=.56*(1-age);
        } else {
          const z=zAt(t-1.20*age)-c*55;
          puff.position.set(1.49+age*(1.1+2.44*b),.39+1.53*b*age,z);
          const size=2.2+age*1.65;
          puff.scale.set(1.8*size,size*.83,1);
          const lit=Math.exp(-Math.abs(z+5.6)*.19);
          puff.material.color.setRGB(.16+.82*lit,.24+.31*lit,.43-.10*lit);
          puff.material.opacity=(.265-.133*smooth(clamp((t-5.4)/2.75,0,1)))*Math.sin(age*Math.PI);
        }
        if(boarding&&!plume)puff.material.opacity*=1-.96*smooth(clamp((t-8.4)/2.46,0,1));
        puff.material.rotation=plume ? b*TAU+age*3 : .25*Math.cos(b+age*4);
      };
    });
    const zAt=boarding ? (t=>28.6*(1-Math.max(0,(11-t)/8.5)**2.72)) : t=>-33.5+9.4*t-9.4/3.8*Math.max(0,t-6.35)**2;
    for(const group of [track,engine]) group.traverse(obj=>{
      if(!obj.isMesh || obj.material.transparent) return;
      obj.receiveShadow=true;
      obj.castShadow=!obj.material.isMeshBasicMaterial && !obj.material.vertexColors && obj.geometry!==quad;
    });
    if(boarding){
      let arrived=false;
      moving.visible=false;
      return {
        group:scene,
        get arrived(){return arrived;},
        floor(x,z){
          if(!arrived||Math.abs(x)>.92||z> -21.4||z< -25.98)return 0;
          return 1.45*clamp(Math.floor((-21.4-z)*7/1.6)+1,0,7)/7;
        },
        update(t,dt,open=0){
          const before=clock.value;
          clock.value=t;
          moving.visible=t>0;
          arrived=t>=11;
          if(t<=0)return;
          if(before<.4&&t>=.4)sfx('whistle');
          if(before<2.5&&t>=2.5)sfx('whoosh');
          if(before<9.7&&t>=9.7)sfx('whoosh');
          const z=engine.position.z=zAt(t);
          spray(z);motion(z/.938);
          for(const wave of waves)wave(t);
          vapour.forEach(move=>move(t));
          deploy(t,clamp(open,0,1));
        }
      };
    }
    let done=false;
    function update(dt) {
      if(done) return;
      const before=clock.value;
      clock.value=Math.min(8.25,before+dt);
      if(before<1.2 && clock.value>=1.2)sfx('whistle');
      if(before<3.6 && clock.value>=3.6)sfx('whoosh');
      if(clock.value>=8.25){done=true;finish();}
    }
    function draw() {
      const t=clock.value, z=zAt(t), angle=z/.938;
      engine.position.z=z;
      spray(z);
      motion(angle);
      for(const wave of waves)wave(t);
      vapour.forEach(move=>move(t));
      const passing=smooth(clamp((t-.6)/4.65,0,1));
      const shake=Math.exp(-Math.abs(z)*.112)*.015*Math.sin(34*t);
      camera.position.set(5.22+.16*passing,1.19+.18*Math.cos(t*.74)+shake,.9+2.2*Math.sin(t*.58));
      const pullBack=smooth(clamp((t-5.9)/2.35,0,1));
      const mobileFollow=Math.max(0,1-camera.aspect)*.23*Math.exp(-Math.pow(t-3.4,2)*1.65);
      camera.rotation.set(.053+.12*passing-.052*pullBack,.16+.67*passing-.21*pullBack+mobileFollow,.006*Math.sin(t*.92),'YXZ');
    }
    return {update,draw,state:()=>({progress:clock.value/8.25,finished:done})};
  }

  // Use distance, rather than a timer, as the common reference for gate
  // placement, scoring, snow, cracks, the village and moving hoops.
  const attempts={ice:0,flight:0};
  window.createRideCourse=function(kind,distance,clock,finish,sfx,seed,options) {
    const flying=kind==='flight',card=flying&&options?.card===true,range=8,maxHealth=3;
    // Christmas morning comes after the fifth ring, however many the
    // rider caught. All five turns are reachable with a short key press.
    // Steering axes match the drag surface. Positive Y dives toward the
    // roofs. Ring coordinates, the camera and scoring share metre scales.
    const lift=7,ChristmasRoute=[[69,.57,-.48],[64,-.60,.56],[61,.06,.07],[59,-.48,-.68],[64,.64,.62]];
    const needed=card?ChristmasRoute.length:10;
    const random=randomStream(seed ?? (card?122526:(flying?87241:11677)+attempts[kind]++*216613));
    const route=[],stars=[];
    let hits=0,passed=0,health=maxHealth,shield=0,score=0,combo=0,goldStreak=0;
    let x=0,vx=0,speed=18,wind=0,energy=1,boosting=false,boostLock=false;
    let y=0,vy=0,altitudeAssist=flying&&!card;
    let impulse=0,shakeSide=1,finished=false,failed=false,ending=0;
    let lastHit=-2,lastPass=-2,lastDamage=-2,healed=false,result='',warned=false;
    let lastBoost=-2,award=0;
    let braking=false,pressure=0,slip=0,yaw=0;

    function extend() {
      const i=route.length,prev=route[i-1],difficulty=clamp((i-1)/8,0,1);
      if(card){
        if(i===needed)return;
        const [spacing,x,y]=ChristmasRoute[i],gap=options.josh?spacing*.82:spacing;
        route.push({d:(prev?.d||0)+gap,gap,x,y,tolerance:options.josh?.32:.49,goldWidth:.20,
          gust:i===2?.18:i===4?-.16:0,phase:random()*TAU});
        return;
      }
      let target=i===0?(flying ? .64:-.66):(flying?-.62:.69);
      const gap=i===0?75.6:i===1?68:61+random()*8-9*difficulty;
      if(i>=2) {
        // Interleave full crossings with a check turn. No two runs use the
        // same later turns, but each course remains reachable without boost.
        if(i%4===2) target=(random()-.5)*.27;
        else {
          const far=Math.abs(prev.x)<.18 ? (random()<.5?-1:1) : -Math.sign(prev.x);
          target=far*(.43+random()*.37);
        }
      }
      route.push({
        d:(prev?.d||0)+gap,gap,x:target,y:flying?-.59*Math.sin(i*1.93+.81):0,
        tolerance:(flying ? .445:.46)-difficulty*(flying ? .145:.151),
        goldWidth:.154-.039*difficulty,
        gust:flying&&i>0 ? (random()<.5?-1:1)*(.55+.42*difficulty) : 0,
        phase:random()*Math.PI*2
      });
    }
    for(let i=0;i<4;i++)extend();
    const gate=()=>route[passed]||route[passed-1];
    const progressCount=()=>card?passed:hits;
    const gone=()=>progressCount()===needed;
    const delta=()=>gate().d-distance.value;
    // The circular rim is measured in world space, including diagonal misses.
    const offset=()=>Math.hypot(x-gate().x,(y-gate().y)*lift/range);
    const aligned=()=>offset()<=gate().tolerance;
    const centered=()=>offset()<=gate().goldWidth;
    const cruise=()=>card?18:18+hits*.865;
    const targetSpeed=()=>cruise()*(braking?.58:boosting?1.53:1);
    const impact=()=>Math.exp(-3.48*(clock.value-lastDamage));
    const hazard=()=>!gone()&&!aligned()&&delta()<Math.max(15,speed*1.07);
    const responseRate=()=>braking?5.45:3.9;
    const boostUse=.316;

    // Solve the same acceleration curve used by update() to report a useful
    // arrival estimate even under boost or when recovering from a collision.
    function seconds() {
      const acceleration=responseRate();
      const base=cruise(), target=targetSpeed(), fuel=energy/boostUse;
      const span=(v,s,t)=>s*t+(v-s)*(1-Math.exp(-acceleration*t))/acceleration;
      const run=t=>{
        if(!boosting||t<=fuel)return span(speed,target,t);
        const out=target+(speed-target)*Math.exp(-acceleration*fuel);
        return span(speed,target,fuel)+span(out,base,t-fuel);
      };
      let low=0,high=9;
      for(let i=0;i<15;i++){
        const mid=(low+high)*.5;
        if(run(mid)<delta())low=mid;else high=mid;
      }
      return high;
    }
    function checkGate(){
      lastPass=clock.value;
      healed=false;award=0;
      if(aligned()){
        const gold=centered();
        stars.push(gold);
        combo++;
        goldStreak=gold ? goldStreak+1:0;
        if(goldStreak===3){
          if(health<maxHealth){health++;healed=true;sfx('repair');}
          goldStreak=0;
        }
        award=((gold?250:100)+25*Math.min(6,combo-1))*(boosting?2:1);
        score+=award;
        energy=Math.min(1,energy+(gold ? .245:.118));
        hits++;lastHit=clock.value;
        result=gold?'gold':'silver';
        sfx(gold?'gold':'chime');
        if(gone()||card&&passed===needed-1)sfx('whoosh');
      } else if(card){
        combo=goldStreak=0;
        result='miss';
      } else {
        combo=0;goldStreak=0;
        shakeSide=Math.sign(x-gate().x)||1;
        lastDamage=clock.value;
        boosting=false;
        if(shield>0) {
          shield--;result='shield';sfx('shield');
          speed*=.81;
        } else {
          health--;
          result='miss';sfx('crash');
          speed*=.395;
          vx=-shakeSide*.81;
        }
      }
      passed++;extend();warned=false;
    }
    function update(dt,input) {
      if(failed || finished)return;
      clock.value+=dt;
      const t=clock.value;
      if(gone() || health===0){
        ending+=dt;
        braking=boosting=false;
        pressure*=Math.exp(-dt*5.5);slip*=Math.exp(-dt*5);yaw*=Math.exp(-dt*7);
        speed*=Math.exp(-(health? .27 : 3.24)*dt);
        distance.value+=dt*speed;
        impulse*=Math.exp(-dt*3.5);
        vx*=Math.exp(-9*dt);vy*=Math.exp(-8*dt);wind*=Math.exp(-5*dt);
        if(!health && ending>=.88){failed=true;sfx('fail');}
        else if(health && ending>=1.65){finished=true;finish();}
        return;
      }
      const {keys}=input;
      // Brake pressure takes priority over the regulator. A hard stop would
      // strand the train on the breaking plates, so maintain a safe crawl.
      braking=!card&&(!!input.brake||(flying?keys.has('ShiftLeft')||keys.has('ShiftRight'):keys.has('ArrowDown')||keys.has('KeyS')));
      pressure=mix(pressure,+braking,1-Math.exp(-dt*(braking?9.8:6.7)));
      const request=!card&&!braking&&(keys.has('Space')||input.boost);
      if(energy<=0)boostLock=true;
      if(energy>=.32)boostLock=false;
      const available=!boostLock&&t-lastDamage>.71;
      if(request && available && !boosting && t-lastBoost>.85){
        lastBoost=t;
        sfx('boost');
      }
      boosting=!!request&&available;
      energy=clamp(energy+dt*(boosting ? -boostUse : .071),0,1);
      impulse=mix(impulse,boosting?1:0,1-Math.exp(-dt*5.88));
      const nextSpeed=targetSpeed(),acceleration=responseRate();
      const dv=(speed-nextSpeed)*(1-Math.exp(-dt*acceleration));
      speed-=dv;
      distance.value+=nextSpeed*dt+dv/acceleration;

      const pass=gate(), rem=delta();
      if(!warned && rem<(flying?46:40)){
        if(!flying||pass.gust)sfx(flying?'wind':'crack');
        warned=true;
      }
      const gust=pass.gust*smooth(clamp((50-rem)/15,0,1))*smooth(clamp(rem/10,0,1));
      wind=gust*(.83+.17*Math.cos(t*3.7+pass.phase));
      const keysX=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
      // The runners carry lateral momentum, especially after releasing
      // the keys. Drag aims at a position, so anticipate the stopping
      // distance instead of instantly changing the driver's velocity.
      const load=clamp((speed/cruise()-1)/.53,0,1);
      const lead=(.046+.057*load)*(1-.63*pressure);
      const drag=input.active?clamp((input.x-x-lead*vx)*6.87,-1,1):0;
      const stick=keysX||(input.active?drag:input.sticks?.x||0);
      const coasting=!stick&&!input.active;
      const grip=card?(coasting?6:8):coasting?(flying?4.25:2.83):(flying?7.7:6.8);
      const steering=grip*(1-.34*load)+pressure*10.6;
      const desired=stick+wind*.31*(1-.58*pressure);
      // Integrate the exact exponential speed curve over the step. Braking
      // cuts lateral drift and holds a tighter line through a crosswind.
      const dragForce=(vx-desired)*(1-Math.exp(-dt*steering));
      vx-=dragForce;
      x=clamp(x+(desired*dt+dragForce/steering)*(card?1.32:1.55-.135*load-.19*pressure),-1,1);
      const scrub=Math.abs(vx-desired)*.77+Math.abs(vx)*(.21+.32*load);
      slip=mix(slip,clamp(scrub*(1-.78*pressure),0,1),1-Math.exp(-dt*8.2));
      yaw=mix(yaw,clamp(desired-vx,-1,1),1-Math.exp(-dt*7.4));
      if(x*vx>0 && Math.abs(x)===1)vx*=Math.exp(-dt*15);
      if(flying){
        const keysY=Number(keys.has('ArrowDown')||keys.has('KeyS'))-Number(keys.has('ArrowUp')||keys.has('KeyW'));
        const dragging=input.active&&Number.isFinite(input.y);
        // The longer journey previously trimmed altitude automatically. Let
        // one-axis players keep that help until they take the reins.
        const analogY=dragging?0:input.sticks?.y||0;
        if(keysY||Math.abs(dragging?input.y:analogY)>.09)altitudeAssist=false;
        const aiming=altitudeAssist||dragging;
        const aim=altitudeAssist?pass.y:input.y;
        const pitch=keysY||(aiming?clamp((aim-y-.072*vy)*5.1,-1,1):analogY);
        const response=(pitch?7.1:6.8)+pressure*8;
        const change=(vy-pitch)*(1-Math.exp(-dt*response));
        vy-=change;
        y=clamp(y+(pitch*dt+change/response)*(card?1.30:1.56),-1,1);
        if(Math.abs(y)===1&&vy*y>0)vy*=Math.exp(-18*dt);
      }
      if(rem<=0)checkGate();
    }

    function state() {
      const cleared=gone(), noTarget=cleared||health===0;
      const pass=gate(), recent=clock.value-lastPass<.85;
      return {
        ...(card?{card:true,attempts:passed,elapsed:clock.value}:{}),
        ...(flying?{playerY:y,targetY:noTarget?null:pass.y,altitudeAssist,
          yTolerance:pass.tolerance*range/lift,goldYTolerance:pass.goldWidth*range/lift,
          nextTargetY:!noTarget&&progressCount()<needed-1?route[passed+1].y:null}:{}),
        progress:cleared?1:(progressCount()+clamp(1-delta()/pass.gap,0,.99))/needed,
        hits,needed,stars:stars.slice(),gold:stars.filter(Boolean).length,misses:passed-hits,
        playerX:x,targetX:noTarget?null:pass.x,secondsToGate:noTarget?null:seconds(),
        nextTargetX:!noTarget&&progressCount()<needed-1?route[passed+1].x:null,
        tolerance:pass.tolerance,goldTolerance:pass.goldWidth,aligned:cleared||aligned(),centered:!noTarget&&centered(),
        result:recent?result:'',healed:recent&&healed,award:recent?award:0,
        health,maxHealth,shield,score,combo,goldStreak,boost:energy,boosting,braking,slip,
        danger:!noTarget&&hazard(),recovering:health>0&&clock.value-lastDamage<.71,
        wind,speed:Math.round(speed*3.6),boostReady:!card&&!boostLock&&!braking&&clock.value-lastDamage>.71,
        finished,failed
      };
    }
    function frame() {
      const prev=route[passed-1];
      return {
        x,vx,y,vy,lift,wind,impulse,speed,range,boosting,pressure,slip,yaw,
        age:clock.value-lastHit,
        aftermath:clock.value-lastDamage,impact:impact(),shakeSide,
        crash:!health?smooth(clamp(ending/.85,0,1)):0,
        win:gone()?smooth(clamp(ending/1.65,0,1)):0,
        warn:hazard(),protected:result==='shield',aligned:aligned(),
        previous:prev?{x:prev.x*range,d:prev.d,width:prev.tolerance*range}:null,
        forward:route.slice(passed,passed+(health?Math.min(3,needed-progressCount()):0))
      };
    }
    return {update,state,frame,setShield(n=1){shield=clamp(Math.floor(Number(n)||0),0,3);}};
  };

  // A short-lived cascade of splinters crosses the camera on a bad landing.
  // Directional flakes and streamers let the player read a gust before it peaks.
  function rideWeather(T,flying,noise,clock,travel) {
    const group=new T.Group(), random=randomStream(74216), count=148;
    const fragmentMaterial=new T.MeshPhongMaterial({color:0xacdef3,flatShading:true,specular:0xffffff,shininess:53});
    const chunks=new T.InstancedMesh(new T.OctahedronGeometry(1,0),fragmentMaterial,count);
    chunks.frustumCulled=false;
    const points=Array.from({length:count},()=>({
      x:random()*2-1, y:random(), z:random(),
      a:TAU*random(), scale:.019+.128*random()**2
    }));
    const matrix=new T.Object3D();
    group.add(chunks);
    const fog={value:new T.Vector4()},flow={value:new T.Vector3()};
    const runners={value:new T.Vector4()};
    const screen=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms:{noiseMap:{value:noise},event:fog,motion:flow,runners,time:clock},
      transparent:true,depthWrite:false,depthTest:false,
      vertexShader:`
        varying vec2 uvScreen;
        void main(){
          uvScreen=position.xy;
          gl_Position=vec4(position.xy,0.,1.);
        }`,
      fragmentShader:`
        varying vec2 uvScreen;
        uniform vec4 event, runners;
        uniform vec3 motion;
        uniform float time;
        uniform sampler2D noiseMap;
        void main(){
          vec2 q=uvScreen;
          float r=length(q);
          float f=texture2D(noiseMap,q*.093).r;
          float rim=smoothstep(.67,1.51,r+.16*f);
          float danger=event.x*(.12+.06*sin(11.*time));
          float impact=event.y*(.38+.18*f);
          float ice=smoothstep(.77,1.38,r+.35*f+event.z*.74);
          vec3 damage=mix(vec3(.82,.078,.013),vec3(.11,.75,1.),event.w);
          vec3 col=damage;
          float alpha=rim*(danger+impact);
          col=mix(col,vec3(.095,.306,.54),event.z);
          alpha+=ice*event.z*.67;
          float gust=smoothstep(.53,1.,-q.x*motion.y)*.38;
          float tint=motion.x*rim*.18+gust;
          col=mix(col,vec3(.29,.71,1.),clamp(tint/(tint+alpha+.001),0.,1.));
          // Reflected brake light catches the two lower corners of the glass.
          float heat=runners.x*smoothstep(.21,1.41,abs(q.x)-.85*q.y);
          float flare=.266*heat*(.83+f*.24);
          col=mix(col,vec3(.93,.065,.011),flare/(flare+tint+alpha+.001));
          gl_FragColor=vec4(col,clamp(alpha+tint+flare,0.,.92));
        }`
    }));
    screen.frustumCulled=false;screen.renderOrder=50;group.add(screen);

    // Narrow shafts of light streak by in a burst of speed. Wind is rendered
    // in world space above the roofs, so the ring remains readable.
    const streams=[], seeds=[];
    for(let i=0;i<214;i++){
      const args=[random(),random(),random(),random()];
      for(let j=0;j<=5;j++) {
        streams.push(j/5,i<129?1:0,0);
        seeds.push(...args);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(streams,3));
    geo.setAttribute('seed',new T.Float32BufferAttribute(seeds,4));
    const indices=[];
    for(let i=0;i<214;i++) for(let j=0;j<5;j++)indices.push(i*6+j,i*6+j+1);
    geo.setIndex(indices);
    const lines=new T.LineSegments(geo,new T.ShaderMaterial({
      uniforms:{time:clock,distance:travel,flow},
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,
      vertexShader:`
        uniform vec3 flow;
        uniform float time,distance;
        attribute vec4 seed;
        varying vec4 ink;
        void main(){
          float u=position.x;
          vec3 p;
          if(position.y>.5){
            float a=seed.x*6.283185;
            float radius=2.8+seed.z*7.4;
            p=vec3(cos(a)*radius,sin(a)*radius,mod(distance*1.51+seed.w*39.,39.)-39.-u*5.);
            ink=vec4(.77,.89,1.,flow.x*(1.-u)*(.21+.64*seed.y));
          }else{
            float k=seed.x*10.+time*2.2;
            float z=-9.-seed.z*33.;
            float lateral=mod(seed.y*74.+flow.z*29.,74.)-37.-u*flow.y*(2.+seed.x*6.);
            float y=(seed.w-.47)*16.+1.3*sin(k+lateral*.14);
            p=vec3(lateral,y,z);
            ink=vec4(.46,.83,1.,abs(flow.y)*(.16+.59*seed.x)*(1.-u));
          }
          gl_Position=projectionMatrix*viewMatrix*vec4(p+cameraPosition,1.);
        }`,
      fragmentShader:`
        varying vec4 ink;
        void main(){gl_FragColor=ink;}`
    }));
    lines.frustumCulled=false;
    group.add(lines);
    // Each runner throws a fan of ice dust outwards as the vehicle skids.
    // Ballistic arcs originate in the vehicle frame, with some sparks shot
    // back by the hot brake shoes. They stay clear of the steering target.
    const powder=new T.BufferGeometry(),randoms=[];
    for(let i=0;i<1550;i++)randoms.push(random(),random(),random());
    powder.setAttribute('position',new T.Float32BufferAttribute(randoms,3));
    const spray=new T.Points(powder,new T.ShaderMaterial({
      uniforms:{time:clock,runners,air:{value:+flying}},
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,
      vertexShader:`
        uniform vec4 runners;
        uniform float time,air;
        varying vec4 pigment;
        void main(){
          float signX=position.x>.5?1.:-1.;
          float v=fract(position.x*2.);
          float height=position.y;
          float age=fract(position.z+time*(1.45+height*.86));
          float arc=4.*age*(1.-age);
          float skid=clamp(runners.x+runners.y*(.72-.35*runners.z*signX),0.,1.);
          float spark=step(.82,height)*runners.x;
          float side=1.51+age*(1.76+v*4.42);
          float depth=-7.08+age*(2.75+2.18*v);
          float lift=mix(-3.52,-2.75,air)+arc*(.77+2.47*height-.39*air)*(.45+.55*skid);
          float strength=skid*smoothstep(0.,.23,age)*(1.-smoothstep(.74,1.,age));
          vec3 p=vec3(side*signX,lift,depth);
          p.y+=v*.57-.31;
          p.x-=runners.z*age*.55;
          vec4 q=projectionMatrix*viewMatrix*vec4(cameraPosition+p,1.);
          gl_Position=q;
          gl_PointSize=clamp((7.+v*v*26.+spark*8.)/q.w,1.,9.);
          pigment=vec4(mix(vec3(.46,.8,1.),vec3(1.,.24,.05),spark),strength*(.44+v*.5));
        }`,
      fragmentShader:`
        varying vec4 pigment;
        void main(){
          float fade=1.-smoothstep(.09,.5,length(gl_PointCoord-.5));
          gl_FragColor=vec4(pigment.rgb,pigment.a*fade);
        }`
    }));
    spray.frustumCulled=false;group.add(spray);
    group.sync=(frame,camera,gustTravel)=>{
      runners.value.set(frame.pressure,frame.slip,frame.vx,frame.speed);
      spray.visible=frame.pressure>.012||frame.slip>.04;
      flow.value.set(frame.impulse,frame.wind,gustTravel);
      lines.visible=frame.impulse>.01||Math.abs(frame.wind)>.01;
      const age=frame.aftermath;
      fog.value.set(+frame.warn,frame.impact,frame.crash,+frame.protected);
      screen.visible=frame.pressure>.01||lines.visible||frame.warn||frame.impact>.005||frame.crash>0;
      chunks.visible=age<.85;
      if(!chunks.visible)return;
      fragmentMaterial.color.set(frame.protected?0xffdd82:flying?0xbedaff:0xa0d9ed);
      points.forEach((p,i)=>{
        const t=clamp(age/.85,0,1),s=p.scale*(1-t*t);
        matrix.position.set(
          camera.position.x+(t*6+2.76)*p.x,
          camera.position.y+(flying?-1.12:-4.17)+t*(13+16*p.y)-t*t*22,
          -9+1.8*p.y+(10+p.z*11)*t
        );
        matrix.scale.set(s,s*(.7+p.z*1.4),s*.71);
        matrix.rotation.set(age*12+p.a,p.a-age*4,age*7+p.x);
        matrix.updateMatrix();
        chunks.setMatrixAt(i,matrix.matrix);
      });
      chunks.instanceMatrix.needsUpdate=true;
    };
    return group;
  }

  window.createRide = function createRide(canvas, kind, finish, sfx, seed, resume) {
    const T=window.THREE, flying=kind==='flight', arrival=kind==='arrival';
    let disposed=false,extraScene=null;
    let gustTravel=0,baseFov=58;
    const rand=randomStream(flying ? 4703:7139);
    const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    const scene=new T.Scene(), camera=new T.PerspectiveCamera(58,1,.08,660);
    const effects=createCameraEffects(renderer,camera,kind);
    const reflection=flying || arrival || kind==='line' ? null : new T.WebGLRenderTarget(1,1);
    const mirrorCamera=camera.clone();
    const clock={value:0}, lamp={value:new T.Vector3()};
    const noise=noiseTexture(T,rand), field=makeNoise(rand), glow=glowMap(T);
    scene.environment=window.makeProbe?.() || null;
    scene.fog=new T.FogExp2(flying ? 0x90637f : 0x416a8c,.0090);
    scene.add(skyDome(T,flying,noise,clock),mountains(T,flying,field,noise));
    scene.add(new T.HemisphereLight(0xb1d3ff,0x432634,arrival ? .59 : .99));
    const moon=new T.DirectionalLight(flying ? 0xffceb3:0xa4d7ff,1.94);
    moon.position.set(flying ? 7:-7,6,-9);
    scene.add(moon);

    if(arrival) {
      renderer.shadowMap.enabled=true;
      renderer.shadowMap.type=T.PCFSoftShadowMap;
      moon.castShadow=true;
      moon.position.set(-7,13,-14);
      moon.target.position.set(0,0,-6);
      scene.add(moon.target);
      moon.intensity=2.33;
      const side=window.innerWidth>760 ? 1536 : 1024;
      moon.shadow.mapSize.set(side,side);
      Object.assign(moon.shadow.camera,{left:-17,right:17,bottom:-14,top:14,near:.25,far:44});
      moon.shadow.camera.updateProjectionMatrix();
      moon.shadow.bias=-.00028;
      moon.shadow.normalBias=.021;
      const film=arrivingTrain(T,scene,camera,clock,glow,field,rand,finish,sfx);
      resize();
      return {
        ...film,resize,dispose,
        draw() {film.draw();effects ? effects.render(scene,clock.value) : renderer.render(scene,camera);}
      };
    }

    const travel={value:0};
    if(kind==='line'){
      const sim=createMainline(travel,clock,sfx,resume);
      const snow=snowflakes(T,rand,{get value(){return clock.value*.48+travel.value/14}},resume?.card?clock:null);
      const path=buildMainlineView(T,scene,camera,renderer,glow,sim,clock,travel,snow,moon);
      extraScene=path.workshop;
      resize();
      function drawLine(){
        if(disposed)return;
        const f=path.render();
        if(effects)effects.render(scene,clock.value);else renderer.render(scene,camera);
        path.overlay(f);
      }
      return {update:path.update,draw:drawLine,resize,dispose,state:sim.state,toggleView:sim.toggleView,toolPoint:path.point,
        blowWhistle:path.blowWhistle};
    }
    if(kind==='ice'&&seed===undefined){
      const sim=createCrossing(travel,clock,finish,sfx,resume);
      const lake=iceSheet(T,reflection,noise,rand,clock,lamp,travel,true,sim.tail);
      const wind=createWinterWind(T),wildlife=buildLineWildlife(T,glow,sim.route,camera);
      const town=village(T,false,rand,field,glow,false,wind);
      const rails=buildIceTrack(T,glow,sim.route);
      const engine=buildIceEngine(T,glow);
      const coaches=sim.tail?engine.userData.attachCoaches(scene):null;
      const snow=snowflakes(T,rand,{get value(){return clock.value*.5+travel.value/20}},resume?.card?clock:null);
      const cab=buildCockpit(T,false,glow);
      scene.add(lake,...town.pieces,rails,engine,snow,cab,wildlife);
      // Lines of small amber studs on the intact shoulder. They alternate
      // sides with the open water, and never define a scoring gate.
      const dots=new T.InstancedMesh(new T.SphereGeometry(1,10,6),
        new T.MeshBasicMaterial({color:new T.Color(6,2.7,.46),fog:true}),90);
      const haze=new T.InstancedMesh(new T.PlaneGeometry(1,1),
        new T.MeshBasicMaterial({color:0xffac4b,map:glow,transparent:true,blending:T.AdditiveBlending,depthWrite:false}),90);
      const pen=new T.Object3D();
      dots.frustumCulled=haze.frustumCulled=false;
      scene.add(dots,haze);
      const lamps=[];
      sim.route.cuts.forEach((row,i)=>{
        const points=[{aim:sim.route.rails[i].x,d:sim.route.rails[i].end},
          ...row,{aim:sim.route.rails[i+1].x,d:sim.route.rails[i+1].start}];
        for(let j=0;j<points.length-1;j++){
          const a=points[j],b=points[j+1],count=Math.floor((b.d-a.d)/5);
          for(let n=0;n<count;n++){
            const r=n/count;
            lamps.push([mix(a.aim,b.aim,smooth(clamp((r-.22)/.51,0,1))),mix(a.d,b.d,r)]);
          }
        }
      });
      function renderLake(){
        if(disposed)return;
        const t=clock.value,f=sim.frame(),d=travel.value,x=8*f.x;
        const plunge=f.sink, tip=smooth(clamp(plunge*1.9,0,1)),swamp=smooth(clamp((plunge-.08)*1.105,0,1));
        const chop=Math.sin(t*19)*.009*f.speed/15+.032*f.fragility*Math.cos(t*14);
        const wobble=f.impact*(.048*Math.sin(t*31));
        const pitch=-.26*f.weak-.099*f.fragility-.46*tip+.01*f.throttle-.026*f.pressure;
        const roll=-.063*f.vx+.11*f.weak*Math.sign(x||1)-.48*tip*f.lean;
        // As the nose pitches down, settle the chassis about the rear
        // bogie. It stays on the lip until the last wheel drops.
        const deck=f.rise+chop-1.14*f.weak-.49*f.fragility-.67*tip-7.9*swamp;
        const behind=f.view!=='cab'||plunge>0;
        engine.position.set(x,deck,0);
        engine.rotation.set(pitch,-f.yaw,roll,'YXZ');
        engine.userData.animate(t,f,d);
        coaches?.(behind,t,f.speed,sim.tail);
        rails.userData.update(f,d,t);town.move(d);
        wind.update(t);wildlife.userData.update(f,d,t);
        let count=0;
        for(const [sx,sd] of lamps){
          const z=d-sd;
          if(z>14||z< -132||plunge&&z> -12||f.fracture&&z>0)continue;
          pen.position.set(sx,.115,z);pen.scale.set(.14,.105,.22);pen.updateMatrix();
          dots.setMatrixAt(count,pen.matrix);
          pen.scale.set(1.45,1.45,1);pen.updateMatrix();haze.setMatrixAt(count++,pen.matrix);
        }
        dots.count=haze.count=count;
        dots.instanceMatrix.needsUpdate=haze.instanceMatrix.needsUpdate=true;
        const chase=f.fracture;
        let fov=baseFov+f.speed*.13+chase*4.7;
        if(behind&&coaches){
          const wide=smooth(clamp((camera.aspect-.45)/1.12,0,1));
          camera.position.set(x*.78+3.32+wide*3.25+chase*(1.27+wide*4.28)-.44*f.vx,
            14.68+chop+wobble-chase*1.55,32.4+chase*.2);
          camera.lookAt(x*.9+f.vx*1.86,.33,-4.8+chase*11.8);
          camera.rotateZ(-.021*f.vx+wobble);
        }else if(behind){
          // Pull to the side of the wreck so the player sees the nose go
          // through the surface first and the cab follow it underwater.
          const orbit=smooth(clamp(plunge*2.1,0,1));
          const side=f.lean>0?-1:1;
          const out=clamp((camera.aspect-.6)/.9,0,1);
          camera.position.set(x+mix((2.75+chase*3)*out,side*10.22,orbit)-.55*f.vx,
            mix(9.55,4.97,orbit)+chop+wobble+chase*2.72,mix(16.3,5.76+1.25*(1.-out),orbit)+chase*5.8);
          camera.lookAt(x*.79+f.vx*2.2,mix(.3,-.57,orbit),mix(-10.8,1.88*(1.-out),orbit)+chase*7.6);
          camera.rotateZ(-.019*f.vx+wobble);
        }else{
          camera.position.set(x,4.82+deck,0);
          camera.rotation.set(-.119+pitch*.37,-f.yaw*.42,roll*.63+wobble,'YXZ');
          cab.position.copy(camera.position);cab.position.y-=.64;
          cab.rotation.set(pitch,-f.yaw*.54,roll,'YXZ');cab.userData.animate?.(t,f.vx,f);
        }
        if(Math.abs(camera.fov-fov)>.01){camera.fov=fov;camera.updateProjectionMatrix()}
        lamp.value.set(x,-500,3);
        lake.update(null,d,f.impact,f);
        mirrorCamera.copy(camera);mirrorCamera.position.y*=-1;
        mirrorCamera.rotation.x*=-1;mirrorCamera.rotation.z*=-1;
        engine.visible=cab.visible=lake.visible=snow.visible=dots.visible=haze.visible=false;
        renderer.setRenderTarget(reflection);renderer.render(scene,mirrorCamera);renderer.setRenderTarget(null);
        lake.visible=snow.visible=dots.visible=haze.visible=true;cab.visible=!behind;engine.visible=behind;
        effects?effects.render(scene,t):renderer.render(scene,camera);
      }
      resize();
      return {update:sim.update,draw:renderLake,resize,dispose,state:sim.state,setShield:sim.setShield,toggleView:sim.toggleView,
        blowWhistle:()=>engine.userData.blowWhistle(clock.value)};
    }
    const session=createRideCourse(kind,travel,clock,finish,sfx,seed,resume);
    const lake=flying ? null : iceSheet(T,reflection,noise,rand,clock,lamp,travel);
    if(lake) scene.add(lake);
    const town=village(T,flying,rand,field,glow);
    scene.add(...town.pieces);
    const snow=snowflakes(T,rand,{get value(){return travel.value/14;}});
    const sleigh=window.buildCockpit(T,flying,glow);
    const sky=plumes(T,rand,flying,glow), burst=sparkBurst(T,glow,rand,flying);
    const weather=rideWeather(T,flying,noise,clock,travel);
    scene.add(sleigh,snow,sky.group,burst,weather);
    const gates=Array.from({length:3},()=>marker(T,flying,glow,flying&&resume?.card));
    scene.add(...gates);
    const pointer=flying?flightPointer(T):null;
    if(pointer)scene.add(pointer);
    const height=d=>flying?22+.86*Math.sin(d*.019)+.43*Math.cos(d*.048):4.82;
    function update(dt,input) {
      if(disposed)return;
      session.update(dt,input);
      gustTravel+=session.frame().wind*dt;
    }

    function resize(){
      const w=window.innerWidth, h=window.innerHeight;
      camera.aspect=w/h;
      baseFov=camera.fov=clamp(58+Math.max(0,1.48-w/h)*24,58,84);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2,Math.sqrt(4350000/(w*h))));
      renderer.setSize(w,h,false);
      effects?.resize();
      reflection?.setSize(Math.ceil(w*.80),Math.ceil(h*.80));
    }
    function draw() {
      if(disposed)return;
      const t=clock.value, f=session.frame(), d=travel.value;
      const {x,vx,y,vy,wind,impulse,impact,crash,win}=f;
      const force=f.protected ? .45:1;
      const wobble=force*impact;
      const shake=flying ? .033*Math.sin(t*2):.014*Math.cos(d*1.52)+.011*Math.sin(d*2.47);
      const bank=-vx*(flying ? .104:.049)+.005*Math.cos(t*3.1)-wind*.116
        +wobble*.131*Math.sin(f.aftermath*16)-crash*.21*f.shakeSide;
      const elevation=height(d)-y*f.lift+shake*(1+.48*impulse)-wobble*.39*Math.sin(f.aftermath*19)
        -crash*(flying?5.5:3.87)+win*(flying?3.2:.24);
      camera.position.set(x*f.range,elevation,0);
      camera.rotation.set((flying?-.089-.085*vy:-.088)-crash*.159+.038*win,0,bank,'YXZ');
      const fov=baseFov+impulse*8+win*4-f.pressure*2.65;
      if(Math.abs(fov-camera.fov)>.01){
        camera.fov=fov;
        camera.updateProjectionMatrix();
      }
      sleigh.position.copy(camera.position);
      sleigh.position.y-=.62+crash*.81;
      sleigh.rotation.z=bank*1.52;
      sleigh.rotation.y=-vx*.051-.037*wind-.054*f.yaw;
      sleigh.rotation.x=-.131*vy+.003*Math.sin(t*11)+wobble*.047*Math.sin(f.aftermath*18)-crash*.29
        +f.pressure*(flying?.041:-.019);
      sleigh.userData.animate?.(t,vx);
      sky.group.position.copy(sleigh.position);
      if(flying)sky.group.position.y=height(d)-.62;
      sky.update(t);
      town.move(d);
      gates.forEach((gate,k)=>{
        const marker=f.forward[k];
        gate.visible=!!marker;
        if(!marker)return;
        const gap=marker.d-d;
        // A little drift high in the air settles by the scoring plane.
        const drift=marker.gust*Math.sin(gap*.076+marker.phase)*Math.min(1,Math.max(0,(gap-3)/26));
        const width=marker.tolerance/.45;
        gate.position.set(marker.x*f.range+drift*2.37,flying?height(marker.d)-marker.y*f.lift+drift*.56:0,-gap);
        gate.scale.set(width,flying?width:1,1);
        gate.rotation.z=flying?drift*.23:0;
        gate.animate(gap/16.5,!k&&f.aligned,!k);
      });
      const first=f.forward[0];
      if(first)pointer?.sync(f,camera,(height(first.d)-height(d))*6/Math.max(6,first.d-d));
      else if(pointer)pointer.visible=false;
      lamp.value.set(gates[0].position.x,first?gates[0].position.z:-500,first?first.tolerance*f.range:3.6);
      burst.animate(f.age,camera);
      weather.sync(f,camera,gustTravel);
      if(lake) {
        lake.update(f.previous,d,impact);
        mirrorCamera.copy(camera);
        mirrorCamera.position.y*=-1;
        mirrorCamera.rotation.x*=-1;
        mirrorCamera.rotation.z*=-1;
        weather.visible=burst.visible=lake.visible=snow.visible=sleigh.visible=sky.group.visible=false;
        renderer.setRenderTarget(reflection);
        renderer.render(scene,mirrorCamera);
        renderer.setRenderTarget(null);
        weather.visible=lake.visible=snow.visible=sleigh.visible=sky.group.visible=true;
        burst.visible=f.age<.83;
      }
      effects ? effects.render(scene,clock.value) : renderer.render(scene,camera);
    }

    function dispose() {
      if(disposed) return;
      disposed=true;
      const resources=new Set([noise,glow,reflection,scene.environment]);
      for(const world of [scene,extraScene])world?.traverse(obj=>{
        if(obj.isInstancedMesh) resources.add(obj);
        if(obj.shadow)resources.add(obj.shadow);
        const mat=obj.material;
        if(!mat) return;
        resources.add(obj.geometry);
        resources.add(mat);
        if(mat.map) resources.add(mat.map);
        if(mat.bumpMap) resources.add(mat.bumpMap);
        if(mat.roughnessMap) resources.add(mat.roughnessMap);
        if(mat.uniforms?.cracks) resources.add(mat.uniforms.cracks.value);
      });
      for(const resource of resources) resource?.dispose();
      effects?.dispose();
      renderer.resetState();
      const gl=renderer.getContext();
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
      renderer.dispose();
    }
    resize();
    return {update,draw,resize,dispose,state:session.state,setShield:session.setShield};
  };
})();
