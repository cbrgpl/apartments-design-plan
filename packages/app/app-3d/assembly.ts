import type {WalkProfile,Devices} from '../../shared/walk'
import {register,dynamic,forward,type Control} from './interaction'
import * as T from 'three'
import {checkDimensions,disposeScene} from './tour'
import {readModel} from './studio'
import {appliances} from './kitchen'
import {bindOpenings,hinge,type Opening,type KitchenProject} from './kitchen-state'
import {addDoors,addFittings,addWindows} from './fittings'

type Placement={id:string,name:string,room:number,assetRef:string,position:number[],yaw:number}
type Camera={name:string,translation:number[],rotation:number[],camera:{perspective:{yfov:number}}}
interface Binding {
  key:string
  model:string
  parts:string[]
  pivot?:number[]
  angle?:number
  axis?:string
  offset?:number[]
  label?:string
  carry?:string
  front?:number[]
  kind?:string
}
export interface ApartmentProject {
  language:KitchenProject['language']
  base:string
  rooms:Record<number,string>
  catalog:{
    instances:Placement[]
    cameras:Camera[]
    assets:{assetRef:string,sha256:string,sizeMm:number[]}[]
    assemblies?:{id:string,members:string[],position?:number[],yaw?:number}[]
  }
  station?:{assembly:string,reference?:{position:number[],yaw:number},actions:Opening[],devices:Devices}
  profile:WalkProfile
  bindings?:Binding[]
}

export async function assemble(project:ApartmentProject,signal:AbortSignal,progress:(n:number)=>void,
  load=readModel,calibratedWindows=false){
  const {catalog,base,bindings=[],profile}=project
  const {layout={},rules={}}=profile
  const root=new T.Group(),frame=new T.Group()
  const models=new Map<string,T.Group>(),assets=new Map(catalog.assets.map(a=>[a.assetRef,a]))
  const set=catalog.assemblies?.find(a=>a.id===project.station?.assembly)
  const station=set?project.station:undefined
  if(set&&(!set.position||set.position.length!==3||!set.position.every(Number.isFinite)||!Number.isFinite(set.yaw)))throw Error(set.id)
  const origin=new T.Vector3().fromArray(set?.position??[0,0,0])
  const rotation=T.MathUtils.degToRad(set?.yaw??0)
  const reference=station?.reference??set
  const anchor=reference?new T.Vector3().fromArray(reference.position!):origin
  const basis=T.MathUtils.degToRad(reference?.yaw??0)
  const axis=new T.Vector3(0,1,0)
  const ids=new Set(catalog.instances.map(r=>r.id))
  const validPoint=(v:number[])=>v.length===3&&v.every(Number.isFinite)
  if(!profile.storage||!profile.rooms.length||ids.size!==catalog.instances.length||assets.size!==catalog.assets.length)
    throw Error('walk: storage / rooms / instances / assets')
  for(const row of catalog.instances){
    if(!assets.has(row.assetRef)||!validPoint(row.position)||!Number.isFinite(row.yaw))throw Error('walk: '+row.id)
  }
  for(const id of set?.members??[])if(!ids.has(id))throw Error('walk: '+id)
  if(station){
    const {kettle,oven,light}=station.devices
    const required=[...station.actions.map(a=>a.model),...(kettle?[kettle.model,kettle.table]:[]),
      ...(oven?[oven.model]:[]),...light?.strips.map(s=>s.model)??[]]
    for(const id of required)if(!set!.members.includes(id))throw Error(station.assembly+': '+id)
    if(oven&&!station.actions.some(a=>a.key===oven.door))throw Error(oven.door)
    if(light&&!light.strips.length)throw Error(light.id)
  }
  const attachments=[...layout.windows??[],...layout.shades??[],...layout.extensions??[],...layout.replacements??[],
    ...layout.lamps??[],...layout.screens??[],...layout.glazing?[layout.glazing]:[]]
  for(const {model} of attachments)if(!ids.has(model))throw Error('walk: '+model)
  for(const b of bindings){
    if(!ids.has(b.model)||!b.parts.length||b.carry&&!ids.has(b.carry)||b.front&&!validPoint(b.front)||
      !(b.offset?validPoint(b.offset):b.pivot&&validPoint(b.pivot)&&Number.isFinite(b.angle)))throw Error('walk: '+b.key)
  }
  const files=new Map<string,Promise<T.Group>>()
  let count=0
  const queue=catalog.instances.values()
  async function worker(){
    for(const row of queue){
      signal.throwIfAborted()
      const asset=assets.get(row.assetRef)!
      let file=files.get(row.assetRef)
      if(!file){
        file=load(base+row.assetRef+'/model.glb',asset.sha256,signal)
        files.set(row.assetRef,file)
      }
      const source=await file
      checkDimensions(source,asset.sizeMm)
      const group=source.clone()
      // Экземпляры делят только геометрию. Свет и экран у каждого свои.
      group.traverse(o=>{
        if(o instanceof T.Mesh)o.material=o.material.clone()
      })
      group.name=row.id
      models.set(row.id,group)
      group.position.fromArray(row.position)
      group.rotation.y=T.MathUtils.degToRad(row.yaw)
      if(set?.members.includes(row.id)){
        group.position.sub(anchor).applyAxisAngle(axis,-basis)
        group.rotation.y-=basis
        frame.add(group)
      }else root.add(group)
      progress(++count)
    }
  }
  root.add(frame)
  const results=await Promise.allSettled(Array.from({length:8},worker))
  try{
    for(const r of results)if(r.status==='rejected')throw r.reason
    signal.throwIfAborted()
    for(const view of catalog.cameras){
      const camera=new T.PerspectiveCamera(T.MathUtils.radToDeg(view.camera.perspective.yfov))
      camera.name=view.name
      camera.position.fromArray(view.translation)
      camera.quaternion.fromArray(view.rotation)
      root.add(camera)
    }
    const controls:Control[]=[]
    const openings=station?.actions??[]
    const spec=station?.devices??{}
    const actions=bindOpenings(frame,models,openings)
    const devices=appliances(frame,models,spec)
    frame.position.copy(origin)
    frame.rotation.y=rotation
    root.updateMatrixWorld(true)
    const rows=new Map(catalog.instances.map(i=>[i.id,i]))
    for(const [i,a] of actions.entries()){
      const {model,offset}=openings[i]
      const control=register(controls,a.key,rows.get(model)!.name,rows.get(model)!.room,a.joint,forward(frame),a.apply)
      // Чтобы луч не упирался в столешницу, целимся в фасад выдвижной секции.
      if(offset)control.center.copy(frame.localToWorld(a.center))
    }
    if(spec.kettle){
      const {id,model}=spec.kettle,row=rows.get(model)!
      register(controls,id,row.name,row.room,models.get(model)!,forward(frame),()=>{},'kettle')
    }
    if(spec.light){
      const {id,strips}=spec.light
      const row=rows.get(strips[0].model)!
      register(controls,id,'Подсветка',row.room,models.get(row.id)!,forward(frame),()=>{},'toggle')
    }
    frame.traverse(o=>{if(o.userData.action)dynamic(o,o.userData.action)})
    const fittings=addFittings(models,rows,controls,layout)
    for(const b of bindings){
      const {model,key,pivot,angle,offset}=b
      const row=rows.get(model)!,item=models.get(model)!
      const parts=b.parts.map(name=>{
        const matches=item.children[0].children.filter(o=>o.userData.name===name)
        if(matches.length!==1)throw Error(model+' · '+name)
        return matches[0]
      })
      const at=pivot?new T.Vector3().fromArray(pivot).multiplyScalar(.001):new T.Vector3()
      const joint=hinge(item,parts,at)
      if(b.carry)joint.attach(models.get(b.carry)!)
      const delta=offset?new T.Vector3().fromArray(offset).multiplyScalar(.001):null
      const front=b.front?new T.Vector3().fromArray(b.front):forward(item)
      register(controls,key,b.label??row.name,row.room,joint,front,n=>{
        if(delta)joint.position.copy(at).addScaledVector(delta,n)
        else joint.rotation[b.axis==='x'?'x':'y']=T.MathUtils.degToRad(angle!)*n
      },b.kind==='door'?'door':'move')
    }
    const doors=addDoors(controls,layout)
    // Для расчёта солнца профили остекления выставляет fitWindows по фотопривязкам.
    if(!calibratedWindows)addWindows(models,controls,layout,rows)
    const keys=new Set(controls.map(c=>c.key))
    if(keys.size!==controls.length||[...keys].some(key=>!key||key in Object.prototype))throw Error('walk: invalid action')
    for(const target of Object.values(profile.aliases??{}))if(!keys.has(target))throw Error('walk: unknown alias '+target)
    for(const key of [...(rules.pairs??[]).flat(2),...(rules.requires??[]).flat()]){
      if(!keys.has(key))throw Error('walk: unknown action '+key)
    }
    return {root,controls,devices,doors,models,fittings,spec}
  }catch(e){disposeScene(root);throw e}
}
