'use strict'

function setupLighting(scene,meshes,nav,apartment) {
  const hemi=new T.HemisphereLight(), key=new T.DirectionalLight()
  const {x,z,X,Z}=nav.bounds
  const radius=Math.max(3,Math.hypot(X-x,Z-z,3)*.54)
  key.target.position.set((x+X)/2,nav.y+1.35,(z+Z)/2)
  key.castShadow=true
  const shadow=key.shadow
  Object.assign(shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:.1,far:2*radius+150})
  shadow.camera.updateProjectionMatrix()
  const shadowSize=touchScreen.matches?1024:2048
  shadow.mapSize.set(shadowSize,shadowSize)
  shadow.bias=-.000048
  shadow.normalBias=.008
  const fixtures=[]
  let ceiling=nav.y+2.7
  const shadowOnly=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false})
  for(const mesh of meshes) {
    const m=mesh.material
    const label=mesh.userData.name||mesh.name
    if(apartment && label.startsWith('Потолок • полотно')){
      mesh.geometry.computeBoundingBox()
      ceiling=mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld).min.y
    }
    if(apartment && label==='С3 • свет'){
      const niche=new T.PointLight(0xffce8b,.32,.88)
      mesh.getWorldPosition(niche.position)
      niche.position.y-=.08
      scene.add(niche)
    }
    mesh.castShadow=!m.transparent || m.opacity>.85
    mesh.receiveShadow=true
    if(apartment && m.name==='Линолеум • ясень')m.shadowSide=T.BackSide
    // Three.js фильтрует и тени по слоям камеры. Скрытый на плане потолок по-прежнему закрывает солнце.
    if(mesh.layers.isEnabled(1) && mesh.castShadow) {
      const caster=new T.Mesh(mesh.geometry,shadowOnly)
      caster.layers.set(2)
      caster.castShadow=true
      mesh.add(caster)
    }
    if(m.transparent && m.opacity<.8)m.depthWrite=false
    if(m.metalness>.7 && !m.metalnessMap)m.metalness=.42
    if(apartment && m.name==='Опал'){
      const p=mesh.getWorldPosition(new V())
      if(p.y>2.45)fixtures.push(p)
    }
  }
  const lamps=[new T.PointLight(0xffd49d,0,4),new T.PointLight(0xffd49d,0,4)]
  scene.add(hemi,key,key.target,...lamps)
  const sky=outside(scene,nav,apartment)
  return {hemi,key,sky,lamps,fixtures,ceiling}
}

function setSun({scene,key,hemi,sky,lamps},altitude,direction,time,month) {
  const day=clamp((altitude+7)/19,0,1)
  const warm=clamp(1-Math.abs(altitude-3)/14,0,1)
  const morning=clamp(1-Math.abs(time-480)/180,0,1)
  const occupied=clamp(Math.min(time-300,1440-time)/100,0,1)
  const sun=sky.sun.value.fromArray(direction).negate()
  sky.day.value=day
  sky.warmth.value=warm
  sky.horizon.value.setRGB(.016,.029,.068).lerp(new Color(.61,1.04,1.58),day)
  sky.horizon.value.lerp(new Color(1.4,.73,.42),warm*.15)
  sky.zenith.value.setRGB(.002,.006,.024).lerp(new Color(.12,.43,.92),day)
  if(scene.fog)scene.fog.color.copy(sky.horizon.value)
  sky.season?.(month)
  key.position.copy(key.target.position).addScaledVector(sun,key.shadow.camera.far*.65)
  key.color.setRGB(1,.945-.265*warm,.86-.60*warm)
  // Экспозиция при низком солнце по sun-01…03. У горизонта прямой свет гасит атмосфера.
  const high=clamp(altitude/18,0,1)
  key.intensity=altitude>0 ? (16+42*(1-high))*Math.exp(-.064/Math.max(.005,sun.y)) : 0
  hemi.intensity=.54+2.02*high**1.65
  hemi.color.setRGB(.65,.75,1).lerp(new Color(.92,.96,1),day)
  hemi.groundColor.setRGB(.56,.48,.40)
  for(const light of lamps){
    light.intensity=(1-clamp((altitude+5)/9,0,1))*(1.4+2.3*occupied)
    light.color.setRGB(1,.56+.22*morning,.27+.31*morning)
  }
  engine.shadowMap.needsUpdate=true
}

// По глубине первого видимого объекта интегрируем рассеяние в освещённых точках воздуха.
function makePass(renderer) {
  const hdr=renderer.extensions.has('EXT_color_buffer_float')
  // В движении не пересоздаём полноразмерные буферы и не ждём сглаживания.
  const motion=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:undefined})
  const target=new T.WebGLRenderTarget(1,1,{
    type:hdr?T.HalfFloatType:undefined,
    depthTexture:new T.DepthTexture(1,1),
    samples:hdr && !touchScreen.matches?2:0
  })
  const uniforms={
    image:{value:target.texture}, depths:{value:target.depthTexture}, shadows:{value:null}, moving:{value:false},
    invP:{value:null}, eyeWorld:{value:null}, toShadow:{value:null},
    sunDir:{value:null}, direct:{value:new Color()}, regionMin:{value:new V()},regionMax:{value:new V()}
  }
  const mat=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      #include <packing>
      uniform sampler2D image,depths,shadows;
      uniform bool moving;
      uniform mat4 invP,eyeWorld,toShadow;
      uniform vec3 sunDir,direct,regionMin,regionMax;
      varying vec2 coord;
      vec3 positionAt(vec2 uv){
        vec4 p=invP*vec4(vec3(uv,texture2D(depths,uv).r)*2.-1.,1.);
        return p.xyz/p.w;
      }
      float occlusion(vec3 p,vec3 n,float seed){
        float amount=0.;
        vec2 radius=vec2(invP[1][1]/invP[0][0],1.)*.13/(-p.z*invP[1][1]);
        for(int i=0;i<12;i++){
          float a=2.4*float(i)+seed;
          vec2 delta=vec2(cos(a),sin(a))*radius*(float(i)+.4)/12.;
          vec3 v=positionAt(coord+delta)-p;
          amount+=max(0.,dot(n,v)/(length(v)+.0001)-.07)*(1.-smoothstep(.01,.34,length(v)));
        }
        return 1.-min(.52,amount*.115);
      }
      void main(){
        vec3 col=texture2D(image,coord).rgb;
        if(!moving){
          vec3 view=positionAt(coord);
          float dist=length(view);
          vec3 n=normalize(cross(dFdx(view),dFdy(view)));
          float seed=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
          if(dist<13.)col*=occlusion(view,n,seed*6.283);
          if(direct.r>0.){
            vec3 ray=mat3(eyeWorld)*(view/dist);
            vec3 eye=eyeWorld[3].xyz;
            vec3 end=max((regionMax-eye)/ray,(regionMin-eye)/ray);
            float span=min(dist,min(end.x,min(end.y,end.z)));
            float air=0.;
            vec3 from=(toShadow*vec4(eye,1.)).xyz;
            vec3 step3=(toShadow*vec4(ray*span/32.,0.)).xyz;
            for(int i=0;i<32;i++){
              vec3 q=from+step3*(float(i)+seed);
              air+=step(q.z,unpackRGBAToDepth(texture2D(shadows,q.xy)));
            }
            float scatter=.002+.008*pow(max(dot(ray,sunDir),0.),8.);
            col+=direct*max(span,0.)*(air/32.)*scatter;
          }
        }
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  quad.frustumCulled=false
  return {target,motion,moving:false,preview:false,uniforms,quad,camera:new T.OrthographicCamera(-1,1,1,-1,0,1)}
}

function drawTour({cam,scene,nav,key,hemi,sky,fixtures,lamps,ceiling},camera=cam) {
  fixtures.sort((a,b)=>a.distanceToSquared(cam.position)-b.distanceToSquared(cam.position))
  lamps.forEach((lamp,i)=>{
    if(fixtures[i])lamp.position.copy(fixtures[i]).y-=.12
    else lamp.position.copy(cam.position).y=nav.y+2.38
  })
  const moving=post.preview
  const target=moving ? post.motion : post.target
  engine.setRenderTarget(target)
  const density=scene.fog?.density
  const ambient=hemi.intensity
  if(camera.isOrthographicCamera){
    if(scene.fog)scene.fog.density=0
    hemi.intensity=Math.max(1.8,ambient)
  }
  engine.render(scene,camera)
  hemi.intensity=ambient
  if(scene.fog)scene.fog.density=density
  const u=post.uniforms
  u.image.value=target.texture
  u.moving.value=moving
  u.invP.value=camera.projectionMatrixInverse
  u.eyeWorld.value=camera.matrixWorld
  u.shadows.value=key.shadow.map?.texture || null
  u.toShadow.value=key.shadow.matrix
  u.sunDir.value=sky.sun.value
  u.direct.value.copy(key.color).multiplyScalar(camera.isPerspectiveCamera && key.shadow.map ? key.intensity : 0)
  const {x,z,X,Z,y}=nav.bounds
  u.regionMin.value.set(x,y,z);u.regionMax.value.set(X,ceiling,Z)
  engine.setRenderTarget(null)
  engine.render(post.quad,post.camera)
}

const mirrorSize=()=>touchScreen.matches?384:768
function setupMirrors(scene,meshes,spots,apartment){
  const mirrors=[]
  if(apartment && engine.extensions.has('EXT_color_buffer_float'))for(const panel of meshes.filter(o=>o.material.name==='Зеркало')){
    const p=panel.getWorldPosition(new V())
    panel.geometry.computeBoundingBox()
    const size=panel.geometry.boundingBox.getSize(new V())
    const side=size.x<Math.min(size.z,size.y)
    const round=!side && size.z>size.y
    const geo=round ? new T.CircleGeometry(size.x/2,48) : new T.PlaneGeometry(side?size.z:size.x,size.y)
    const mirror=new T.Reflector(geo,{textureWidth:mirrorSize(),textureHeight:mirrorSize(),multisample:0,color:0xc3c2c1})
    mirror.position.copy(p)
    if(side){
      mirror.position.x-=size.x*.5+.001
      mirror.rotation.y=-Math.PI/2
    }else{
      mirror.position.z+=round?size.y*.5+.001:-(size.z*.5+.001)
      if(!round)mirror.rotation.y=Math.PI
    }
    mirror.layers.set(3)
    mirror.camera.layers.enable(1)
    mirror.material.addEventListener('dispose',()=>mirror.getRenderTarget().dispose())
    scene.add(mirror)
    mirrors.push(mirror)
    if(size.x>1){
      // В исходной камере ниши за глазами всего 8 см до перегородки.
      const niche=spots.find(o=>o.name==='Ниша')
      if(niche)niche.p.z=Math.max(niche.p.z,p.z-1.4)
      spots.push({name:'Зеркало',p:new V(p.x,1.58,p.z-.83),yaw:Math.PI,pitch:-.28})
    }
  }

  return mirrors
}
