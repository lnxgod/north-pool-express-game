// A linear-light camera pipeline for the three live exterior sequences.
// Each lower resolution covers twice the radius of the preceding bloom octave.
function createCameraEffects(renderer, camera, kind) {
  const T=THREE, gl=renderer.getContext();
  if (!renderer.capabilities.isWebGL2) return null;
  const hdr=renderer.extensions.has('EXT_color_buffer_float');
  const type=hdr?T.HalfFloatType:T.UnsignedByteType;
  const samples=gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES);
  const sceneTarget=new T.WebGLRenderTarget(1,1,{
    type, samples:Math.min(samples[0]||0,4),
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  });
  const levels=Array.from({length:5},()=>new T.WebGLRenderTarget(1,1,{type,depthBuffer:false}));
  const quadCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const vertexShader=`
    varying vec2 v;
    void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}
  `;
  const diffuse=new T.ShaderMaterial({
    vertexShader,depthTest:false,depthWrite:false,
    uniforms:{image:{value:null},offset:{value:new T.Vector2()},first:{value:0}},
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D image;
      uniform vec2 offset;
      uniform float first;
      vec3 threshold(vec2 st){
        vec3 c=min(texture2D(image,st).rgb,vec3(3.5));
        if(first>.5) {
          float m=max(c.x,max(c.y,c.z));
          c*=smoothstep(.32,1.1,m)*.84;
        }
        return c;
      }
      void main(){
        vec2 d=offset;
        vec3 r=threshold(v)*4.;
        r+=threshold(v+d)+threshold(v-d)+threshold(v+vec2(d.x,-d.y))+threshold(v+vec2(-d.x,d.y));
        gl_FragColor=vec4(r*.125,1.);
      }`
  });
  const grade=new T.ShaderMaterial({
    vertexShader,depthTest:false,depthWrite:false,
    uniforms:{
      image:{value:sceneTarget.texture},depthMap:{value:sceneTarget.depthTexture},
      closeLight:{value:levels[1].texture},midLight:{value:levels[2].texture},
      farLight:{value:levels[3].texture},air:{value:levels[4].texture},
      pixel:{value:new T.Vector2()},near:{value:camera.near},far:{value:camera.far},
      seed:{value:0},arrival:{value:Number(kind==='arrival')},dawn:{value:Number(kind==='flight')}
    },
    fragmentShader:`
      varying vec2 v;
      uniform vec2 pixel;
      uniform sampler2D image,depthMap,closeLight,midLight,farLight,air;
      uniform float near,far,seed,arrival,dawn;
      float distanceAt(vec2 coord) {
        return (near*far)/(far-texture2D(depthMap,coord).x*(far-near));
      }
      // Paired samples cancel the slope of flat surfaces and darken tight recesses.
      float occlusion(vec2 d,float z){
        float a=1.-distanceAt(v+d)/z;
        float b=1.-distanceAt(v-d)/z;
        float gate=1.-smoothstep(.08,.35,max(abs(a),abs(b)));
        return gate*smoothstep(.002,.075,a+b);
      }
      float noise(vec2 p){
        return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
      }
      void main(){
        vec2 p=v-.5;
        float z=distanceAt(v);
        vec3 c=texture2D(image,v).rgb;
        float r2=dot(p,p);
        vec2 d=pixel*min(9.,.009/pixel.y);
        float ao=occlusion(d*vec2(.26,.76),z)+occlusion(d*vec2(.87,-.38),z)
          +occlusion(d*vec2(-1.8,1.73),z)+occlusion(d*vec2(1.82,1.4),z);
        c*=1.-.126*ao;
        // Proximity to the lens and distance to the track pull focus at the platform.
        float blur=arrival*(1.-smoothstep(1.,4.,z)+smoothstep(22.,100.,z))*.94;
        if(blur>.02) {
          vec2 b=pixel*(.9+1.1*blur);
          vec3 soft=texture2D(image,v+b).rgb+texture2D(image,v-b).rgb
                   +texture2D(image,v+vec2(-b.x,b.y)).rgb+texture2D(image,v+vec2(b.x,-b.y)).rgb;
          c=mix(c,.25*soft,blur*.68);
        }
        vec3 glow=.30*texture2D(closeLight,v).rgb+.26*texture2D(midLight,v).rgb
           +.24*texture2D(farLight,v).rgb+.40*texture2D(air,v).rgb;
        vec2 axis=vec2(12.*pixel.x,0.);
        vec3 streak=texture2D(midLight,v+axis).rgb+texture2D(midLight,v-axis).rgb;
        streak+=.45*(texture2D(midLight,v+axis*2.25).rgb+texture2D(midLight,v-axis*2.25).rgb);
        c+=glow*vec3(.56,.45,.36)+.029*streak;
        // Soft highlight shoulder keeps texture in brass and lit windows.
        c*=1.04;
        c=max(vec3(0.),c-.003);
        c=vec3(1.)-exp(-c*1.26);
        c=pow(c,vec3(1.14,1.115,1.075));
        float luma=dot(c,vec3(.2126,.7152,.0722));
        c=mix(vec3(luma),c,1.08-dawn*.065);
        c+=vec3(.003,.007,.016)*(1.-smoothstep(.0,.18,luma));
        c*=1.-smoothstep(.04,.51,r2)*.41;
        c=sRGBTransferOETF(vec4(max(c,vec3(0.)),1.)).rgb;
        float grain=noise(gl_FragCoord.xy+seed)-.5;
        gl_FragColor=vec4(c+grain*.018,1.);
      }`
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),diffuse);
  quad.frustumCulled=false;
  function resize(){
    const sz=renderer.getDrawingBufferSize(new T.Vector2());
    sceneTarget.setSize(sz.x,sz.y);
    grade.uniforms.pixel.value.set(1/sz.x,1/sz.y);
    levels.forEach((level,i)=>{
      const k=1<<(i+1);
      level.setSize(Math.ceil(sz.x/k),Math.ceil(sz.y/k));
    });
  }
  function render(scene,t){
    renderer.setRenderTarget(sceneTarget);
    renderer.render(scene,camera);
    quad.material=diffuse;
    let input=sceneTarget;
    levels.forEach((level,i)=>{
      diffuse.uniforms.image.value=input.texture;
      diffuse.uniforms.first.value=Number(i===0);
      diffuse.uniforms.offset.value.set(1/input.width,1/input.height);
      renderer.setRenderTarget(level);
      renderer.render(quad,quadCamera);
      input=level;
    });
    renderer.setRenderTarget(null);
    quad.material=grade;
    grade.uniforms.seed.value=Math.floor(t*24)%1024;
    renderer.render(quad,quadCamera);
  }
  function dispose(){
    [sceneTarget,...levels,quad.geometry,diffuse,grade].forEach(resource=>resource.dispose());
  }
  return {render,resize,dispose};
}
