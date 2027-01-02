import {Box3,Group,Vector3} from 'three'
import {createStudio,readModel} from './studio'
import {checkDimensions,disposeScene} from './tour'
import type {SiteContext} from '../../shared/context'

type Item={id:string,name:string,assetRef:string,room:number}
type Asset={assetRef:string,sha256:string,sizeMm:number[],parts:number}
export interface Library {
  links?:Record<string,string>
  catalog:{assets:Asset[],instances:Item[],assemblies:Item[]}
  rooms:Record<number,string>
  language:SiteContext<unknown>['language']
  base:string
}

export function modelStudio(canvas:HTMLCanvasElement){
  const {camera,renderer,studio,controls,dispose}=createStudio(canvas)
  const draw=()=>renderer.render(studio,camera)
  let active:Group|undefined
  function fit(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(2000000/(w*h))))
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    if(!active)return
    const box=new Box3().setFromObject(active,true)
    const size=box.getSize(new Vector3())
    const target=box.getCenter(controls.target)
    const flat=size.y<.25*Math.max(size.x,size.z)
    camera.position.set(.44,flat?1.15:.33,1).add(target)
    camera.lookAt(target)
    const slope=Math.tan(camera.fov*Math.PI/360)
    let distance=0
    // Подбираем дистанцию по углам габарита в системе камеры.
    for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
      const p=new Vector3(x,y,z).sub(target).applyQuaternion(camera.quaternion.clone().invert())
      distance=Math.max(distance,p.z+1.22*Math.max(Math.abs(p.x)/camera.aspect,Math.abs(p.y))/slope)
    }
    camera.position.sub(target).setLength(distance).add(target)
    controls.minDistance=.16
    controls.maxDistance=distance*3
    controls.update()
    draw()
  }
  const resize=new ResizeObserver(fit)
  resize.observe(canvas)
  controls.addEventListener('change',draw)
  return {fit,
    async show(url:string,asset:Asset,signal:AbortSignal){
      const next=await readModel(url,asset.sha256,signal)
      if(signal.aborted){disposeScene(next);return}
      checkDimensions(next,asset.sizeMm)
      // Нормируем только вид в студии, исходный файл остаётся в метрах.
      next.scale.setScalar(520/Math.max(...asset.sizeMm))
      next.traverse(node=>{node.castShadow=node.receiveShadow=true})
      if(active){studio.remove(active);disposeScene(active)}
      active=next
      studio.add(next)
      fit()
    },
    clear(){
      if(active){studio.remove(active);disposeScene(active);active=undefined}
      draw()
    },
    dispose(){resize.disconnect();dispose()}
  }
}
