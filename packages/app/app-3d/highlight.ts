import * as T from 'three'
import type {Devices} from '../../shared/walk'
import type {KitchenState} from './kitchen-state'

export function actionOf(mesh:T.Object3D):string{
  for(let o:T.Object3D|null=mesh;o;o=o.parent){
    if(o.userData.action)return o.userData.action
  }
  return ''
}

export function available(id:string,s:KitchenState,devices:Devices){
  const kettle=devices.kettle?.id,oven=devices.oven?.door
  if(s.place==='hand')return id==='base'||id==='counter'?id:''
  if(kettle&&id==='base')return s.place==='base'?kettle:''
  if((kettle&&id==='counter')||(oven&&id==='power'&&s.open[oven]))return ''
  return id
}

// Маска использует геометрию видимых деталей и глубину текущего кадра.
// Материалы, свечение приборов и отражения исходной сцены не меняются.
export function highlight(renderer:T.WebGLRenderer,cam:T.Camera,parts:T.Mesh[],devices:Devices){
  const mask=new T.WebGLRenderTarget(1,1,{format:T.RedFormat,depthBuffer:false})
  const scene=new T.Scene()
  const material=new T.ShaderMaterial({
    uniforms:{depths:{value:null as T.Texture|null}},
    side:T.DoubleSide,depthTest:false,depthWrite:false,
    vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      uniform sampler2D depths;
      void main(){
        float depth=texelFetch(depths,ivec2(gl_FragCoord.xy),0).r;
        // При MSAA глубина берётся в одной из точек внутри пикселя.
        if(gl_FragCoord.z>depth+.000001+.6*fwidth(gl_FragCoord.z))discard;
        gl_FragColor=vec4(1.);
      }`
  })
  const objects=new Map<string,T.Mesh[]>()
  for(const mesh of parts){
    const key=actionOf(mesh)
    if(!key)continue
    if(!objects.has(key))objects.set(key,[])
    objects.get(key)!.push(mesh)
  }
  const pool:T.Mesh[]=[]
  return {
    draw(depth:T.DepthTexture,key:string,s:KitchenState){
      let n=0
      for(const [id,meshes] of objects){
        if(available(id,s,devices)!==key)continue
        for(const part of meshes){
          if(!part.visible||!part.parent?.visible)continue
          if(!pool[n]){
            const proxy=new T.Mesh(part.geometry,material)
            proxy.matrixAutoUpdate=false
            scene.add(proxy)
            pool.push(proxy)
          }
          const proxy=pool[n++]
          proxy.visible=true
          proxy.geometry=part.geometry
          proxy.matrix.copy(part.matrixWorld)
        }
      }
      if(!n)return null
      for(;n<pool.length;n++)pool[n].visible=false
      mask.setSize(depth.image.width,depth.image.height)
      material.uniforms.depths.value=depth
      renderer.setRenderTarget(mask)
      renderer.render(scene,cam)
      return mask.texture
    },
    dispose(){material.dispose();mask.dispose()}
  }
}
