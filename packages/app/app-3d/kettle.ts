import * as T from 'three'
import {createStudio,readModel} from './studio'
import type {SiteContext} from '../../shared/context'
import {checkDimensions} from './tour'

export interface KettleDemo {
  folder:string
  language:SiteContext<unknown>['language']
}
export type View='single'|'pair'

export async function previewKettle(canvas:HTMLCanvasElement,project:KettleDemo){
  const response=await fetch(project.folder+'asset.json')
  if(!response.ok)throw Error('HTTP '+response.status)
  const {sizeMm,sha256}:{sizeMm:number[],sha256:string}=await response.json()
  const asset=await readModel(project.folder+'model.glb',sha256)
  checkDimensions(asset,sizeMm)
  const {studio,camera,renderer,controls,dispose}=createStudio(canvas)
  asset.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true})
  const first=asset.clone(),second=asset.clone()
  studio.add(first,second)

  let mode:View='single'
  function draw(){renderer.render(studio,camera)}
  function frame(){
    const pair=mode==='pair'
    const width=canvas.clientWidth,height=canvas.clientHeight
    camera.setViewOffset(width,height,0,height*(pair ? .065 : .032),width,height)
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(2100000/(width*height))))
    renderer.setSize(width,height,false)
    first.position.x=pair?-.19:0
    second.position.x=.19
    second.visible=pair
    controls.target.set(0,sizeMm[2]/2000,0)
    controls.minPolarAngle=.15
    controls.maxPolarAngle=Math.PI/2-.025
    controls.minAzimuthAngle=-Infinity
    controls.maxAzimuthAngle=Infinity
    const distance=Math.max(pair?1.11:.91,(pair?1.34:.62)/camera.aspect)
    controls.minDistance=.35
    controls.maxDistance=distance*2
    camera.position.set(pair ? .12 : .34,.31,1).setLength(distance).add(controls.target)
    controls.update()
    draw()
  }
  function reset(){
    first.rotation.y=0
    second.rotation.y=Math.PI
    frame()
  }
  controls.addEventListener('change',draw)
  window.addEventListener('resize',frame)
  reset()
  return {sizeMm,reset,
    select(view:View){mode=view;frame()},
    rotate(which:number){
      const model=which===0?first:second
      model.rotation.y+=Math.PI/2
      draw()
      return Math.round(model.rotation.y*180/Math.PI)%360
    },
    dispose(){
      window.removeEventListener('resize',frame)
      dispose()
    }
  }
}
