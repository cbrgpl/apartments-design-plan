import {openingGuides} from './openings.ts'
import {mm,toMm,sub,bounds,indexScene,type SceneNode,type DesignScene,type PrecisionLoss,type Vec3,type Vec2,type Connection} from '@apartments/design-engine'
import {buildFurnitureScene,type FurnitureModel} from '@apartments/furniture-lib'
import type {ArchitecturalPlan} from '../model/index.ts'
import {placementFrame,resolvePlan,validatePlan,type ResolvedPlan} from '../resolver/index.ts'
import {inspectArchitecture} from '../validation/index.ts'

/** Реестр и параметры конкретного проекта. */
export interface ProjectOptions {
  /** Документы по modelRef. Допускаются несколько экземпляров одной модели. */
  furniture:Readonly<Record<string,FurnitureModel>>
  /** Переопределения параметров плана. */
  parameters?:Record<string,number>
  /** Переопределения параметров по ID экземпляра. */
  instances?:Readonly<Record<string,Record<string,number>>>
  /** Экземпляры с альтернативным открытым состоянием. */
  opened?:readonly string[]
}
/** Сцена с вычисленными привязками в миллиметрах для ведомости. */
export interface ArchitecturalScene extends DesignScene {
  /** Вычисленное состояние плана. */
  plan:ResolvedPlan
}
const finishes:Record<string,number>={light:0xf0c46f,water:0x96bdce,pets:0xe4bb9a,decor:0xc6c9b6,tech:0x82989b}
const floors=[0xe5eff0,0xf6ead9,0xe1ece6,0xe7ecf7,0xf3e5d8,0xe3f0ee,0xedebdc]
function unitPoint(p:Vec3,path:string,loss:PrecisionLoss[]):Vec3{
  return [mm(p[0],path+'.x',loss),mm(p[1],path+'.y',loss),mm(p[2],path+'.z',loss)]
}
function architecture(plan:ResolvedPlan,precision:PrecisionLoss[]){
  const roots:SceneNode[]=[]
  for(const [i,room] of plan.rooms.entries()){
    const points=room.outline.map(p=>unitPoint([p.x,p.y,room.floor],p.id,precision))
    const {min,max}=bounds(points)
    max[2]=mm(room.ceiling,room.id+'.ceiling',precision)
    const outline:Vec2[]=points.map(([x,y])=>[x-min[0],y-min[1]])
    roots.push({id:room.id,roomId:room.id,name:room.name,role:'room',layer:'rooms',at:min,size:sub(max,min),outline,
      reference:true,color:floors[i%floors.length]})
  }
  for(const wall of plan.walls){
    const {id,name,start,ux,uy,bottom,height,length,thickness}=wall
    const at=unitPoint([start.x+uy*thickness/2,start.y-ux*thickness/2,bottom],id,precision)
    const size=unitPoint([length,thickness,height],id+'.size',precision)
    const rotation=Math.atan2(uy,ux)*180/Math.PI
    const openings=plan.openings.filter(o=>o.wallRef===id)
    const cuts=[...new Set([0,length,...openings.flatMap(o=>[o.offset,o.offset+o.width])])].sort((a,b)=>a-b)
    const children:SceneNode[]=[]
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i]
      const column=openings.filter(o=>o.offset<b&&o.offset+o.width>a).sort((a,b)=>a.bottom-b.bottom)
      let z=bottom
      function piece(top:number){
        if(top<=z)return
        const from=unitPoint([a,0,z-bottom],id+'.from',precision)
        const to=unitPoint([b,thickness,top-bottom],id+'.to',precision)
        children.push({id:id+'/'+children.length,name,at:from,size:sub(to,from),role:'solid',layer:'walls',color:0x51666b})
      }
      for(const opening of column){piece(opening.bottom);z=opening.bottom+opening.height}
      piece(bottom+height)
    }
    if(children.length)roots.push({id,name,rotation,at,size,role:'wall',layer:'walls',children})
    for(const o of openings){
      const window=o.kind==='window'
      const point=unitPoint([start.x+uy*thickness/2+ux*o.offset,start.y-ux*thickness/2+uy*o.offset,o.bottom],o.id,precision)
      const dims=unitPoint([o.width,thickness,o.height],o.id+'.size',precision)
      roots.push({id:o.id,name:o.name,role:o.kind,layer:'openings',reference:true,at:point,size:dims,rotation,
        color:window?0x88c8d9:0xe5ba83,opacity:window?.42:.1})
    }
  }
  for(const p of plan.connections){
    const at=unitPoint([p.x,p.y,p.z],p.id,precision)
    roots.push({id:p.id,name:p.name,role:p.system,roomId:p.roomRef,layer:'connections',reference:true,
      at:sub(at,[350,350,350]),size:[700,700,700],shape:'ellipsoid',color:p.system==='power'?0xed8d44:0x1c8aad})
  }
  return roots
}
/** Формирует единую сцену, без привязки к репозиторию, браузеру или WebGL. */
export function buildArchitecturalScene(document:ArchitecturalPlan,options:ProjectOptions):ArchitecturalScene{
  validatePlan(document)
  const furniture=new Map<string,DesignScene>(),sizes:Record<string,Vec3>=Object.create(null)
  const precision:PrecisionLoss[]=[],links:Connection[]=[]
  for(const {modelRef,id} of document.furniture){
    const model=Object.hasOwn(options.furniture,modelRef)?options.furniture[modelRef]:undefined
    if(!model||!model.root||model.root.id!==modelRef)throw new Error(document.id+'.'+id+'.modelRef: '+modelRef)
    try{
      const scene=buildFurnitureScene(model,{instanceId:id,overrides:options.instances?.[id]})
      furniture.set(id,scene)
      const [w,d,h]=scene.roots[0].size
      sizes[id]=[toMm(w),toMm(d),toMm(h)]
    }catch(cause){
      throw new Error(document.id+'.'+id+'.'+modelRef+': '+String(cause),{cause})
    }
  }
  for(const id of [...Object.keys(options.instances??{}),...options.opened??[]]){
    if(!furniture.has(id))throw new Error(document.id+' unknown instance: '+id)
  }
  const plan=resolvePlan(document,options.parameters,sizes)
  const roots=architecture(plan,precision)
  for(const item of plan.furniture){
    const {id,rotation,roomRef,name}=item
    const scene=furniture.get(id)!,root=scene.roots[0]
    const frame=placementFrame(item,sizes[id][0])
    roots.push({...root,name,roomId:roomRef,at:unitPoint(frame.origin,id+'.anchor',precision),rotation})
    precision.push(...scene.precision??[])
    links.push(...scene.links??[])
  }
  for(const fixture of document.fixtures??[]){
    if(fixture.hideWhenOpen&&options.opened?.includes(fixture.hideWhenOpen))continue
    const {id,name,layer,kind:role,roomRef:roomId,note}=fixture
    const parts=fixture.parts.map(([x,y,z,X,Y,Z])=>({
      min:unitPoint([x,y,z],id+'.min',precision),max:unitPoint([X,Y,Z],id+'.max',precision)
    }))
    const {min,max}=bounds(parts.flatMap(p=>[p.min,p.max]))
    const children=parts.map((p,i):SceneNode=>({id:id+'/'+i,name,layer,roomId,role,color:finishes[layer],
      at:sub(p.min,min),size:sub(p.max,p.min)}))
    roots.push({id,name,layer,roomId,role,note,at:min,size:sub(max,min),children})
  }
  const result={id:plan.id,plan,roots,links,precision,annotations:openingGuides(plan),diagnostics:inspectArchitecture(plan)}
  indexScene(result)
  return result
}
