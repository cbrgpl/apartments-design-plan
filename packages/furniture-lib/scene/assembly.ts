import { Vector3 } from 'three'
import type { FurnitureModel, Node } from '../parametric/index.ts'
import { required } from './lookup.ts'
import type { Branch, Part } from './geometry.ts'

export interface AssemblyStep {
  name: string
  parts: string[]
}
interface Stage {
  name: string
  batch: Part[]
  offset: Vector3
  numbers: string[]
  methods: Set<string>
}
// Проверяем весь прямой путь группы относительно ранее установленных деталей.
function approach(parts: Part[], installed: Part[], distance: number) {
  const axes=['x','y','z'] as const
  const span=['width','height','depth'] as const
  const front=[0,0,distance], above=[0,distance,0]
  const horizontal=parts.every(part=>part.geometry.parameters.height<=part.geometry.parameters.depth)
  const directions=horizontal ? [above,front] : [front,above]
  for(const offset of [...directions,[0,0,-distance],[-distance,0,0],[distance,0,0],[0,-distance,0]]){
    const blocked=parts.some(a=>installed.some(b=>axes.every((key,i)=>{
      const delta=a.userData.closed[key]-b.userData.closed[key]
      const half=(a.geometry.parameters[span[i]]+b.geometry.parameters[span[i]])/2
      return delta+Math.min(0,offset[i])<half-1e-7 && delta+Math.max(0,offset[i])>1e-7-half
    })))
    if(!blocked) return new Vector3(...offset)
  }
  return new Vector3()
}

export function assemblySteps(model: FurnitureModel, recipe?: AssemblyStep[]) {
  const parts: Node[]=[]
  function index(item: Node){
    if(item.children&&!item.isContent) item.children.forEach(index)
    else parts.push(item)
  }
  index(model.root)
  if(recipe===undefined){
    const rank=(item:Node)=>item.opening || item.role==='facade' || item.role==='drawer_front' ? 2 : item.kind==='component'?1:0
    return parts.sort((a,b)=>rank(a)-rank(b)).map(item=>({name:item.name,parts:[item.id]}))
  }
  const missing=new Set(parts.map(item=>item.id))
  if(!Array.isArray(recipe)) throw new TypeError('Ожидается список этапов сборки')
  for(const step of recipe){
    if(typeof step?.name!=='string' || !step.name.trim() || !Array.isArray(step.parts) || !step.parts.length)
      throw new Error('Пустой этап сборки')
    for(const id of step.parts) if(!missing.delete(id)) throw new Error('Неизвестная или повторная деталь '+id)
  }
  if(missing.size) throw new Error('Пропущены детали: '+[...missing].join(', '))
  return recipe
}

export function sequence(scope: Branch,recipe: AssemblyStep[]) {
  const parts=new Map<string,Part[]>()
  for(const mesh of scope.parts){
    const id=mesh.userData.contentId??mesh.name
    if(!parts.has(id))parts.set(id,[])
    parts.get(id)!.push(mesh)
  }
  const installed: Part[]=[]
  const steps: Stage[]=[]
  const at=new Map<string,number>()
  const distance=Math.min(200,Math.max(...scope.size)*.16)
  for(const step of recipe){
    const batch=step.parts.flatMap(id=>parts.get(id)??[])
    if(!batch.length) continue
    const offset=approach(batch,installed,distance)
    const counts=new Map<string,number>()
    for(const id of step.parts){
      const part=parts.get(id)?.[0]
      if(!part)continue
      const number=part.userData.contentNumber??part.userData.number
      counts.set(number,(counts.get(number)??0)+1)
    }
    const numbers=[...counts].map(([number,n])=>n>1?number+' × '+n:number)
    steps.push({name:step.name,batch,offset,numbers,methods:new Set()})
    for(const mesh of batch) at.set(mesh.name,steps.length)
    installed.push(...batch)
  }
  function ready(item:Node):number{
    if(!item.children) return required(at,item.id)
    const indices=item.children.map(ready)
    const last=Math.max(...indices)
    at.set(item.id,last)
    return last
  }
  ready(scope.item)
  for(const link of scope.links){
    const {partRef,supportRef,number}=link.userData
    const a=at.get(partRef), b=supportRef.startsWith('@')?0:at.get(supportRef)
    if(a && b!==undefined) steps[Math.max(a,b)-1].methods.add(number)
  }
  return steps
}

// Одна шкала для прямого и обратного воспроизведения, без накопления смещений.
export function poseStep(steps: Stage[], position: number) {
  if(!Number.isFinite(position) || position<0 || position>steps.length) throw new RangeError('Шаг за пределами сборки')
  const index=Math.ceil(position)-1
  const t=position-index
  const eased=t*t*(3-2*t)
  for(const [i,step] of steps.entries()){
    for(const part of step.batch){
      part.position.copy(part.userData.closed)
      if(i===index) part.position.addScaledVector(step.offset,1-eased)
    }
  }
  return {index,eased}
}
