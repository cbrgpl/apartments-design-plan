import type {Devices,Studio} from '../../shared/walk'
import {Box3,Group,Vector3,type Object3D} from 'three'
import type {SiteContext} from '../../shared/context'

export interface Opening {
  side?:string
  key:string
  model:string
  type:string
  pivot:number[]
  angle?:number
  offset?:number
  parts:string[]
}
export interface KitchenProject {
  language:SiteContext<unknown>['language']
  actions:Opening[]
  assembly:string
  studio:Studio
  devices:Required<Devices>
  storage:string
  base:string
  items:{id:string,name:string,assetRef:string,position:number[],yaw:number,sha256:string,sizeMm:number[]}[]
}
export function initial(){
  return {open:{} as Record<string,number>,light:true,oven:false,heat:false,lid:false,
    place:'base' as 'base'|'hand'|'counter',water:22,temperature:22}
}
export type KitchenState=ReturnType<typeof initial>

export function restore(raw:string,actions:{key:string}[],devices:Devices){
  const state=initial()
  try{
    const saved=JSON.parse(raw)
    for(const {key} of actions){
      const n=saved.open?.[key]
      if(Number.isFinite(n)&&n>0&&n<=1)state.open[key]=n
    }
    if(devices.kettle&&(saved.place==='counter'||saved.place==='hand'))state.place=saved.place
    state.light=saved.light!==false
    state.lid=saved.lid===true
    if(Number.isFinite(saved.water)&&saved.water>=22&&saved.water<=100)state.water=saved.water
    if(Number.isFinite(saved.temperature)&&saved.temperature>=22&&saved.temperature<=200)state.temperature=saved.temperature
    state.oven=!!devices.oven&&saved.oven===true&&!state.open[devices.oven.door]
    state.heat=!!devices.kettle&&saved.heat===true&&!state.lid&&state.place==='base'&&state.water<100
  }catch{/* Повреждённая запись не мешает открыть кухню. */}
  return state
}

export function moveKettle(s:KitchenState,place:KitchenState['place']){
  s.heat=false
  s.place=place
}
export function heatStep(s:KitchenState,seconds:number){
  s.water=Math.max(22,Math.min(100,s.water+seconds*(s.heat?8:-.6)))
  if(s.water===100)s.heat=false
  s.temperature=Math.max(22,Math.min(200,s.temperature+seconds*(s.oven?12:-3)))
}

// Система координат комплекта. Все оси и ходы заданы в мм относительно центра основания кухни.
export function hinge(root:Object3D,parts:Object3D[],at:Vector3){
  const joint=new Group()
  joint.position.copy(at)
  root.add(joint)
  for(const part of parts)joint.attach(part)
  return joint
}
export function bindOpenings(root:Group,models:Map<string,Group>,actions:Opening[]){
  const used=new Set<Object3D>()
  return actions.map(action=>{
    const {key,model,type,parts,pivot,offset,angle}=action
    const meshes=models.get(model)!.children[0].children
    const nodes=parts.map(prefix=>{
      const matches=meshes.filter(o=>o.userData.name?.split(' ')[0]===prefix)
      if(matches.length!==1||used.has(matches[0]))throw Error(key+' · '+prefix)
      used.add(matches[0])
      return matches[0]
    })
    if(!nodes.length||!['swing','flap','pullOut'].includes(type)||
      !(type==='pullOut'?offset:angle)||pivot.length!==3||!pivot.every(Number.isFinite))throw Error(key)
    const at=new Vector3().fromArray(pivot).multiplyScalar(.001)
    const joint=hinge(root,nodes,at)
    joint.userData.action=key
    const box=new Box3().setFromObject(joint,true)
    const center=box.getCenter(new Vector3())
    center.z=box.max.z
    return {key,center,joint,apply(value:number){
      if(type==='pullOut')joint.position.z=at.z+offset!*value/1000
      else joint.rotation[type==='flap'?'x':'y']=angle!*value*Math.PI/180
    }}
  })
}
