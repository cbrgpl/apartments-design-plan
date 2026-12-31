import type {Lens,SceneIndex} from '@apartments/design-engine'
import {assemblySteps,buildAssembly,fasteningParts,mechanismScene,poseStep,sequence,type AssemblyStep} from '../scene/index.ts'
import type {FurnitureModel} from '../parametric/index.ts'
import {fasteningOverlay} from './overlay.ts'

const available=new WeakMap<SceneIndex,Set<string>>()
function fastenings(scene:SceneIndex,id?:string){
  if(!id||!scene.nodes.get(id)?.instanceId||scene.nodes.get(id)?.contentId)return false
  let branches=available.get(scene)
  if(!branches){
    branches=new Set<string>()
    for(const {from,to,method} of scene.scene.links??[]){
      const part=scene.nodes.get(from),support=scene.nodes.get(to)
      if(!part?.instanceId)continue
      const {moving,fixed}=fasteningParts(scene,part,support,method)
      for(const key of scene.path(moving.id))branches.add(key)
      if(support){
        branches.add(support.id)
        if(fixed||!support.children)for(const key of scene.path(fixed?.id??to))branches.add(key)
      }
    }
    available.set(scene,branches)
  }
  return branches.has(id)
}
function assembly(scene:SceneIndex,id?:string){
  if(!id||!scene.nodes.get(id)?.instanceId||scene.nodes.get(id)?.contentId)return false
  let count=0
  return scene.leaves.some(part=>scene.path(part.id).includes(id)&&++count>1)
}
/** Совместимые с изделием режимы. Измерения и выбор доступны для любого узла. */
export const furnitureLenses:Lens[]=[
  {id:'fastenings',accepts:fastenings,separatePanel:true},
  {id:'assembly',accepts:assembly,disabled:['spread']}
]
/** Детальные модели соединений и порядок установки создаются только при запросе линзы. */
export function furnitureTools(model:FurnitureModel,recipe?:AssemblyStep[]){
  const assembly=buildAssembly(model)
  const steps=assemblySteps(model,recipe)
  let overlay:ReturnType<typeof fasteningOverlay>|undefined
  function branch(id:string){
    const queue=[model.root] as import('../parametric/index.ts').Node[]
    for(const item of queue){
      if(item.id===id)return assembly.branch(item)
      if(item.children)queue.push(...item.children)
    }
    throw new Error('unknown item: '+id)
  }
  return {
    overlay(){return overlay??=fasteningOverlay(assembly)},
    links(id:string){return branch(id).links.map(link=>String(link.userData.id))},
    open(id:string){
      const link=assembly.fastenings.children.find(item=>item.userData.id===id)
      if(!link)throw new Error('unknown fastening: '+id)
      return mechanismScene(link)
    },
    assembly(id:string){
      const stages=sequence(branch(id),steps)
      return {
        steps:stages.map(s=>({name:s.name,numbers:s.numbers,methods:[...s.methods]})),
        pose(value:number){
          poseStep(stages,value)
          const hidden:string[]=[],offsets=new Map<string,[number,number,number]>()
          for(const [i,stage] of stages.entries())for(const part of stage.batch){
            if(i>=value)hidden.push(part.name)
            else{
              const p=part.position.clone().sub(part.userData.closed)
              if(p.lengthSq())offsets.set(part.name,[p.x*10,p.z*10,p.y*10])
            }
          }
          return {hidden,offsets}
        }
      }
    },
    dispose(){overlay?.dispose();assembly.dispose()}
  }
}
