import type {TourProfile} from '../../../shared/walk'
import * as T from 'three'
import {Vector3 as V, Color, MathUtils} from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {outside} from './outside'
import type {Surface, buildPlan} from './navigation'
type Lighting=NonNullable<TourProfile['lighting']>
type Spot={name:string,p:V,yaw:number,pitch:number}
type Tour=ReturnType<typeof setupLighting>&{profile?:TourProfile,scene:T.Scene,cam:T.PerspectiveCamera,nav:ReturnType<typeof buildPlan>}

const {clamp}=MathUtils

// Считаем видимость источников один раз в координатах квартиры. В движении и в зеркалах
// остаётся только интерполяция двух полей — света из окон и света от приборов.
export type RenderPass = ReturnType<typeof makePass>

function bakeRoom(post:RenderPass, surfaces:Surface[],{x,y,z,X,Z}:ReturnType<typeof buildPlan>['bounds'],config:Lighting) {
  const compact=post.touchScreen.matches || post.engine.capabilities.maxTextureSize<3200
  const cell=Math.max(compact ? .12 : .09,(X-x)/130,(Z-z)/90)
  const nx=Math.ceil((X-x)/cell),nz=Math.ceil((Z-z)/cell),ny=Math.ceil(2.55/cell)
  const plane=nx*nz, solid=new Uint8Array(plane*ny)
  // Параметры после координат — относительная мощность, дальность, рассеяние и усиление вниз.
  type Source=[x:number,y:number,z:number,power:number,range:number,spread:number,downlight?:number]
  const emitters:Source[]=[],windows:Source[]=[],materials=new Set<T.MeshStandardMaterial>()
  const origin=new V(x,y,z),a=new V(),b=new V(),c=new V()
  let samples=0
  for(const {mesh,coords,ids,bottom,top} of surfaces){
    const label=mesh.userData.name||mesh.name
    let m=mesh.material as T.MeshStandardMaterial
    if(!m.isMeshStandardMaterial || m.transparent)continue
    // В GLB абажур настольной лампы и обои используют один материал.
    if(m.name===config.shade && label.startsWith(config.shadePrefix)){
      m=mesh.material=m.clone()
      m.name=config.diffuser
    }
    const pos=a.setFromMatrixPosition(mesh.matrixWorld)
    if(m.name===config.opal || m.name===config.diffuser){
      if(label.includes(config.indicator))continue
      const {x,y,z}=pos
      if(y>2.4)emitters.push([x,y-.1,z,2.65,4.5,.58])
      else if(y>1.6)emitters.push([x,y,z,.6,2,.12,.7])
      else if(label.startsWith(config.shadePrefix))emitters.push([x,y-.075,z,.28,1.2,.065,1.2])
      else emitters.push([x,y,z,.65,1.7,.085])
      continue
    }
    if(m.name===config.strip){
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox()
      const size=mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld).getSize(b)
      const n=Math.min(12,Math.round(Math.max(size.x,size.y)/.2))
      for(let i=0;i<n;i++){
        const t=(i+.5)/n-.5
        emitters.push([pos.x+t*size.x,pos.y+(size.y>.2 ? t*size.y : -.065),pos.z-(size.y>.2 ? .08 : 0),.135,1.08,.085])
      }
      continue
    }
    materials.add(m)
    if(config.sill.some(prefix=>label.startsWith(prefix))){
      for(const point of config.windowPoints(pos.x,pos.z))windows.push([...point,1.25,5.8,1.45])
    }
    if(bottom>=y+2.5 || top<=y+.01)continue
    // Заполняем только поверхность. Тонкие перегородки сохраняют тень даже на редкой сетке.
    for(let i=0;i<ids.length;i+=3){
      a.fromArray(coords,3*ids[i]).sub(origin).divideScalar(cell)
      b.fromArray(coords,3*ids[i+1]).sub(origin).divideScalar(cell).sub(a)
      c.fromArray(coords,3*ids[i+2]).sub(origin).divideScalar(cell).sub(a)
      const n=Math.min(240,Math.ceil(Math.max(b.length(),c.length())*1.5))||1
      // Сторонний GLB с множеством крупных граней оставляем на базовом освещении.
      samples+=(n+1)*(n+2)/2
      if(samples>12000000)return null
      b.divideScalar(n);c.divideScalar(n)
      for(let j=0;j<=n;j++)for(let k=0;k<=n-j;k++){
        const ix=Math.floor(a.x+b.x*j+c.x*k),iy=Math.floor(a.y+b.y*j+c.y*k),iz=Math.floor(a.z+b.z*j+c.z*k)
        if(ix>=0 && ix<nx && iy>=0 && iy<ny && iz>=0 && iz<nz)solid[iy*plane+iz*nx+ix]=1
      }
    }
  }

  if(!emitters.length || emitters.length>96 || windows.length>48 || !materials.size)return null
  let data=new Float32Array(solid.length*4)
  let smooth=new Float32Array(data.length)
  function bake(lights:Source[]){
    data.fill(0)
    for(const [cx,cy,cz,power,range,spread,downlight=0] of lights){
      const sx=(cx-x)/cell,sy=(cy-y)/cell,sz=(cz-z)/cell,r=range/cell
      for(let j=Math.max(0,Math.floor(sy-r));j<Math.min(ny,sy+r);j++)
      for(let k=Math.max(0,Math.floor(sz-r));k<Math.min(nz,sz+r);k++)
      for(let i=Math.max(0,Math.floor(sx-r));i<Math.min(nx,sx+r);i++){
        const index=i+nx*k+plane*j
        if(solid[index])continue
        const dx=sx-i-.5,dy=sy-j-.5,dz=sz-k-.5
        const d2=(dx*dx+dy*dy+dz*dz)*cell*cell
        if(d2>=range*range)continue
        const steps=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy),Math.abs(dz)))
        let hit=false
        for(let s=1;s<steps-1;s++){
          const f=s/steps
          if(solid[Math.floor(i+.5+dx*f)+nx*Math.floor(k+.5+dz*f)+plane*Math.floor(j+.5+dy*f)]){
            hit=true
            break
          }
        }
        if(hit)continue
        const falloff=1+downlight*Math.max(0,dy*cell)
        const powerAt=falloff*power*(1-d2/(range*range))**2/(d2+spread)
        const w=powerAt*cell/Math.sqrt(d2+.001)
        data[4*index]+=dx*w
        data[4*index+1]+=dy*w
        data[4*index+2]+=dz*w
        data[4*index+3]+=powerAt
      }
    }
    // Смягчаем границы полутени. Вектор хранит среднее направление, альфа — корень яркости.
    const packed=new Uint8Array(data.length)
    for(let pass=0;pass<5;pass++){
      for(let i=0;i<solid.length;i++){
        const u=i%nx,v=i%plane
        const l=u>0 && !solid[i-1] ? 4 : 0,r=u<nx-1 && !solid[i+1] ? 4 : 0
        const back=v>=nx && !solid[i-nx] ? nx*4 : 0,front=v<plane-nx && !solid[i+nx] ? nx*4 : 0
        const down=i>=plane && !solid[i-plane] ? plane*4 : 0,up=i<solid.length-plane && !solid[i+plane] ? plane*4 : 0
        for(let j=i*4;j<i*4+4;j++){
          smooth[j]=(data[j]*2+data[j-l]+data[j+r]+data[j-back]+data[j+front]+data[j-down]+data[j+up])*.125
        }
      }
      const swap=smooth
      smooth=data
      data=swap
    }
    for(let i=0;i<data.length;i+=4){
      const strength=data[i+3]
      for(let j=0;j<3;j++)packed[i+j]=128+127*data[i+j]/(strength+.0001)
      packed[i+3]=Math.min(255,Math.sqrt(strength)*90)
    }
    const texture=new T.DataTexture(packed,nx,nz*ny)
    texture.minFilter=texture.magFilter=post.target.texture.magFilter
    texture.needsUpdate=true
    return texture
  }
  return {origin,cell,size:new V(nx,ny,nz),materials,skyField:bake(windows),lampField:bake(emitters)}
}

function roomLighting(post:RenderPass,surfaces:Surface[],bounds:ReturnType<typeof buildPlan>['bounds'],config:Lighting) {
  const fields=bakeRoom(post,surfaces,bounds,config)
  if(!fields)return null
  const {origin,cell,size,materials,skyField,lampField}=fields
  const skyTint=new Color(),lampTint=new Color()
  function shade(this:T.MeshStandardMaterial,shader:Parameters<T.Material['onBeforeCompile']>[0]){
    const wood=config.wood.some(token=>this.name.includes(token))
    const cloth=config.cloth.some(token=>this.name.includes(token))
    Object.assign(shader.uniforms,{
      finishType:{value:wood?1:cloth?2:0},
      skyField:{value:skyField},lampField:{value:lampField},skyTint:{value:skyTint},lampTint:{value:lampTint},
      gridStart:{value:origin},gridSize:{value:size},gridCell:{value:cell}
    })
    shader.vertexShader='varying vec3 roomPoint;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',
      '#include <worldpos_vertex>\nroomPoint=(modelMatrix*vec4(transformed,1.)).xyz;')
    shader.fragmentShader=`
      varying vec3 roomPoint;
      uniform sampler2D skyField,lampField;
      uniform vec3 gridStart,gridSize,skyTint,lampTint;
      uniform float gridCell,finishType;
      float grain(vec2 p){
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z)-.5;
      }
      vec4 probe(sampler2D field,vec3 p){
        vec2 uv=vec2(p.x,p.z+floor(p.y)*gridSize.z)/vec2(gridSize.x,gridSize.y*gridSize.z);
        return mix(texture2D(field,uv),texture2D(field,uv+vec2(0.,1./gridSize.y)),fract(p.y));
      }
      vec3 areaLight(vec4 field,vec3 n,vec3 v,vec3 albedo,float rough){
        vec3 l=field.xyz*2.-1.;
        float facing=max(dot(n,l),0.);
        float highlight=pow(max(0.,dot(reflect(-v,n),l)),mix(26.,3.,rough))*(1.-rough);
        return field.w*field.w*8.*(albedo*(.21+.79*facing)+highlight*.19);
      }
    `+shader.fragmentShader.replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      if(!isOrthographic){
        vec3 n=inverseTransformDirection(normal,viewMatrix);
        vec3 v=normalize(cameraPosition-roomPoint);
        vec3 p=clamp((roomPoint-gridStart)/gridCell+n*1.2,vec3(.5),gridSize-.5);
        p.y-=.5;
        vec4 windowLight=probe(skyField,p),fixtureLight=probe(lampField,p);
        float edge=1.-max(dot(n,v),0.);
        vec3 bounce=mix(vec3(.21,.24,.32),skyTint,smoothstep(-.35,.6,reflect(-v,n).y));
        vec3 indoor=lampTint+vec3(.21,.18,.14)*(1.-smoothstep(.0,.23,windowLight.a))*skyTint.b;
        reflectedLight.indirectDiffuse*=.51;
        reflectedLight.indirectDiffuse+=skyTint*areaLight(windowLight,n,v,material.diffuseColor,material.roughness)
          +indoor*areaLight(fixtureLight,n,v,material.diffuseColor,material.roughness);
        reflectedLight.indirectSpecular+=bounce*(.023*(1.-material.roughness)+.07*edge*edge);
        if(finishType>0.){
          vec2 uv=roomPoint.xz+roomPoint.y*vec2(.68,.73);
          float footprint=length(fwidth(uv));
          float fiber=grain(floor(uv*190.))*(1.-smoothstep(.003,.012,footprint));
          if(finishType==1.){
            uv.y+=.006*sin(uv.x*6.+uv.y*17.)+.003*sin(uv.x*18.+uv.y*14.);
            fiber+=(grain(floor(uv*vec2(2.,85.)))*.65+.38*sin(uv.y*210.))*(1.-smoothstep(.005,.025,footprint));
          }else{
            reflectedLight.indirectSpecular+=.04*edge*edge*(skyTint*windowLight.a+indoor*fixtureLight.a);
          }
          float scatter=1.+fiber*.105;
          reflectedLight.indirectDiffuse*=scatter;
          reflectedLight.directDiffuse*=scatter;
        }
      }
    `)
    // В восьмибитном буфере сохраняем оттенок ярких участков до обрезки каналов.
    if(!post.bloom)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
      outgoingLight/=max(1.,peak);
      #include <opaque_fragment>
    `)
  }
  for(const m of materials)m.onBeforeCompile=shade
  return {skyTint,lampTint,skyField,lampField}
}

export function setupLighting(post:RenderPass,scene:T.Scene,meshes:T.Mesh[],nav:ReturnType<typeof buildPlan>,profile:TourProfile|undefined,surfaces:Surface[]) {
  const hemi=new T.HemisphereLight(), key=new T.DirectionalLight()
  const {x,z,X,Z}=nav.bounds
  const radius=Math.max(3,Math.hypot(X-x,Z-z,3)*.54)
  key.target.position.set((x+X)/2,nav.y+1.35,(z+Z)/2)
  key.castShadow=true
  const shadow=key.shadow
  Object.assign(shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:.1,far:2*radius+150})
  shadow.camera.updateProjectionMatrix()
  const shadowSize=post.touchScreen.matches?1024:2048
  shadow.mapSize.set(shadowSize,shadowSize)
  shadow.bias=-.000048
  shadow.normalBias=.008
  const config=profile?.lighting
  const lights=config?roomLighting(post,surfaces,nav.bounds,config):null
  const diffusers=new Set<T.MeshStandardMaterial>()
  let ceiling=nav.y+2.7
  const shadowOnly=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false})
  for(const mesh of meshes) {
    const m=mesh.material as T.MeshStandardMaterial
    const label=mesh.userData.name||mesh.name
    if(config && label.startsWith(config.ceiling)){
      mesh.geometry.computeBoundingBox()
      ceiling=mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld).min.y
    }
    mesh.castShadow=!m.transparent || m.opacity>.85
    mesh.receiveShadow=true
    if(config && m.name===config.floor)m.shadowSide=T.BackSide
    // Three.js фильтрует и тени по слоям камеры. Скрытый на плане потолок по-прежнему закрывает солнце.
    if(mesh.layers.isEnabled(1) && mesh.castShadow) {
      const caster=new T.Mesh(mesh.geometry,shadowOnly)
      caster.layers.set(2)
      caster.castShadow=true
      mesh.add(caster)
    }
    if(m.transparent && m.opacity<.8)m.depthWrite=false
    if(m.metalness>.7 && !m.metalnessMap)m.metalness=.42
    if(config && lights && m.emissive && [config.opal,config.diffuser,config.strip].includes(m.name))diffusers.add(m)
  }
  const fill=lights?null:new T.PointLight(0xffd49d,0,4)
  if(fill)scene.add(fill)
  if(lights)scene.userData.fields=[lights.skyField,lights.lampField]
  scene.add(hemi,key,key.target)
  const sky=outside(scene,nav,profile?.environment)
  return {hemi,key,sky,fill,lights,diffusers,ceiling}
}

export function setSun(post:RenderPass,{scene,key,hemi,sky,fill,lights,diffusers,profile}:Tour,altitude:number,direction:number[],time:number,month:number) {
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
  if(lights){
    const dusk=1-clamp((altitude+5)/13,0,1)
    lights.skyTint.setRGB(.54,.79,1.2).lerp(new Color(1,.66,.41),warm*.62).multiplyScalar(.12+day*.83)
    lights.lampTint.setRGB(1,.665+.13*morning,.415+.22*morning).multiplyScalar(.19+dusk*(.25+.31*occupied))
    for(const m of diffusers){
      m.emissive.setRGB(1,.71,.4)
      m.emissiveIntensity=m.name===profile?.lighting?.strip?2+3*dusk:1+5*dusk
    }
  }else if(fill){
    fill.intensity=2*(1-clamp((altitude+5)/9,0,1))*(1.4+2.3*occupied)
    fill.color.setRGB(1,.56+.22*morning,.27+.31*morning)
  }
  post.engine.shadowMap.needsUpdate=true
}

// По глубине первого видимого объекта интегрируем рассеяние в освещённых точках воздуха.
export function makePass(renderer:T.WebGLRenderer,touchScreen:MediaQueryList) {
  const hdr=renderer.extensions.has('EXT_color_buffer_float')
  // В движении не пересоздаём полноразмерные буферы и не ждём сглаживания.
  const motion=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:undefined})
  const target=new T.WebGLRenderTarget(1,1,{
    type:hdr?T.HalfFloatType:undefined,
    depthTexture:new T.DepthTexture(1,1),
    samples:hdr && !touchScreen.matches?2:0
  })
  // Два маленьких буфера без глубины. Размываем только блики, сохраняя резкость мебели.
  const peaks=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  const glow=peaks.clone()
  const vertexShader=`
    varying vec2 coord;
    void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
  `
  const filter=new T.ShaderMaterial({
    vertexShader,depthTest:false,depthWrite:false,
    uniforms:{source:{value:null},extract:{value:false}},
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D source;
      uniform bool extract;
      void main(){
        vec3 sum=vec3(0.);
        float total=0.;
        vec2 pixel=1./vec2(textureSize(source,0));
        for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
          vec2 d=vec2(i,j);
          vec3 c=texture2D(source,coord+d*pixel*1.6).rgb;
          if(extract){
            float peak=max(c.r,max(c.g,c.b));
            c*=clamp((peak-.93)*.25,0.,1.)/max(peak,.001);
          }
          float w=extract?1.:exp(-dot(d,d)*.36);
          sum+=c*w;
          total+=w;
        }
        gl_FragColor=vec4(sum/total,1.);
      }
    `
  })
  function bloom(camera:T.Camera){
    const w=Math.max(1,Math.round(target.width/8)),h=Math.max(1,Math.round(target.height/8))
    peaks.setSize(w,h)
    glow.setSize(w,h)
    quad.material=filter
    for(const buffer of [peaks,glow]){
      filter.uniforms.source.value=buffer===peaks?uniforms.image.value:peaks.texture
      filter.uniforms.extract.value=buffer===peaks
      renderer.setRenderTarget(buffer)
      renderer.render(quad,camera)
    }
    quad.material=mat
  }
  const uniforms={
    outline:{value:null as T.Texture|null},hasOutline:{value:false},
    halo:{value:glow.texture},useHalo:{value:false},
    image:{value:target.texture}, depths:{value:target.depthTexture}, shadows:{value:null as T.Texture|null}, moving:{value:false},
    invP:{value:null as T.Matrix4|null}, eyeWorld:{value:null as T.Matrix4|null}, toShadow:{value:null as T.Matrix4|null},
    sunDir:{value:null as V|null}, direct:{value:new Color()}, regionMin:{value:new V()},regionMax:{value:new V()}
  }
  const mat=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader,
    fragmentShader:`
      #include <packing>
      uniform sampler2D image,depths,shadows,halo;
      uniform bool moving,useHalo,hasOutline;
      uniform sampler2D outline;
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
        if(useHalo){
          col+=.5*texture2D(halo,coord).rgb;
          vec2 q=coord-.5;
          col*=1.06-.36*dot(q,q);
        }
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        if(hasOutline){
          vec2 px=1.7/vec2(textureSize(outline,0));
          float mask=texture2D(outline,coord).r;
          float edge=0.;
          for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
            edge=max(edge,abs(mask-texture2D(outline,coord+vec2(i,j)*px).r));
          }
          vec3 tint=vec3(1.,.73,.28);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,tint,.16*mask);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(vec3(.38,.19,.04),tint,mask),edge*.98);
        }
      }
    `
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  quad.frustumCulled=false
  return {engine:renderer,touchScreen,target,motion,bloom:hdr?bloom:null,moving:false,preview:false,slow:false,uniforms,quad,camera:new T.OrthographicCamera(-1,1,1,-1,0,1)}
}

export function drawTour(post:RenderPass,{cam,scene,nav,key,hemi,sky,fill,ceiling}:Tour,camera:T.PerspectiveCamera|T.OrthographicCamera=cam,outline?:(depth:T.DepthTexture)=>T.Texture|null) {
  const {engine}=post
  const fog=scene.fog as T.FogExp2
  if(fill)fill.position.copy(cam.position).y=nav.y+2.38
  const moving=post.preview
  const target=moving ? post.motion : post.target
  engine.setRenderTarget(target)
  const density=fog?.density
  const ambient=hemi.intensity
  if(camera instanceof T.OrthographicCamera){
    if(fog)fog.density=0
    hemi.intensity=Math.max(1.8,ambient)
  }
  engine.render(scene,camera)
  hemi.intensity=ambient
  if(fog)fog.density=density
  const u=post.uniforms
  u.outline.value=outline?.(target.depthTexture!)??null
  u.hasOutline.value=!!u.outline.value
  u.image.value=target.texture
  u.moving.value=moving
  u.invP.value=camera.projectionMatrixInverse
  u.eyeWorld.value=camera.matrixWorld
  u.shadows.value=key.shadow.map?.texture || null
  u.toShadow.value=key.shadow.matrix
  u.sunDir.value=sky.sun.value
  u.direct.value.copy(key.color).multiplyScalar(camera instanceof T.PerspectiveCamera && key.shadow.map ? key.intensity : 0)
  const {x,z,X,Z,y}=nav.bounds
  u.regionMin.value.set(x,y,z);u.regionMax.value.set(X,ceiling,Z)
  u.useHalo.value=!!post.bloom && camera instanceof T.PerspectiveCamera
  if(u.useHalo.value)post.bloom?.(post.camera)
  engine.setRenderTarget(null)
  engine.render(post.quad,post.camera)
}

export const mirrorSize=(post:RenderPass)=>post.touchScreen.matches?384:768
export function setupMirrors(post:RenderPass,scene:T.Scene,meshes:T.Mesh[],spots:Spot[],config?:Lighting){
  const mirrors:Reflector[]=[]
  if(config && post.engine.extensions.has('EXT_color_buffer_float'))for(const panel of meshes.filter(o=>!Array.isArray(o.material) && o.material.name===config.mirror)){
    const p=panel.getWorldPosition(new V())
    panel.geometry.computeBoundingBox()
    const size=panel.geometry.boundingBox!.getSize(new V())
    const side=size.x<Math.min(size.z,size.y)
    const round=!side && size.z>size.y
    const geo=round ? new T.CircleGeometry(size.x/2,48) : new T.PlaneGeometry(side?size.z:size.x,size.y)
    const mirror=new Reflector(geo,{textureWidth:mirrorSize(post),textureHeight:mirrorSize(post),multisample:0,color:0xc3c2c1})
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
    if(!Array.isArray(mirror.material))mirror.material.addEventListener('dispose',()=>mirror.getRenderTarget().dispose())
    scene.add(mirror)
    if(panel.userData.dynamic)panel.attach(mirror)
    mirrors.push(mirror)
    const view=config.mirrorView
    if(size.x>1&&view){
      const niche=spots.find(o=>o.name===view.other)
      if(niche)niche.p.z=Math.max(niche.p.z,p.z-view.minZ)
      spots.push({name:view.name,p:new V(p.x+view.eye[0],view.eye[1],p.z+view.eye[2]),yaw:Math.PI,pitch:-.28})
    }
  }

  return mirrors
}
