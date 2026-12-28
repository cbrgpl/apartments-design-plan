import { Vector3 } from 'three'

// Проверяем весь прямой путь группы относительно ранее установленных деталей.
function approach(parts, installed, distance) {
  const axes=['x','y','z']
  const span=['width','height','depth']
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

export function assemblySteps(model, recipe) {
  const parts=[]
  function index(item){
    if(item.children) item.children.forEach(index)
    else parts.push(item)
  }
  index(model.root)
  if(recipe===undefined){
    const rank=item=>item.opening || ['facade','drawer_front'].includes(item.role) ? 2 : item.kind==='component'?1:0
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

export function sequence(scope,recipe) {
  const parts=new Map(scope.parts.map(mesh=>[mesh.name,mesh]))
  const installed=[]
  const steps=[]
  const at=new Map()
  const distance=Math.min(200,Math.max(...scope.size)*.16)
  for(const step of recipe){
    const batch=step.parts.filter(id=>parts.has(id)).map(id=>parts.get(id))
    if(!batch.length) continue
    const offset=approach(batch,installed,distance)
    const counts=new Map()
    for(const {userData:{number}} of batch) counts.set(number,(counts.get(number)??0)+1)
    const numbers=[...counts].map(([number,n])=>n>1?number+' × '+n:number)
    steps.push({name:step.name,batch,offset,numbers,methods:new Set()})
    for(const mesh of batch) at.set(mesh.name,steps.length)
    installed.push(...batch)
  }
  function ready(item){
    if(!item.children) return at.get(item.id)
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
export function poseStep(steps, position) {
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

// Геометрия плоская, а движение родителя переносится на все детали его ветви.
export function openingParts(assembly,root){
  const {nodes,group,spread,size:[w,d,h]}=assembly
  const meshes=new Map(group.children.map(mesh=>[mesh.name,mesh]))
  const actions=new Map(),owners=new Map()
  function visit(item,parent){
    const {origin:[u,v,z],motion,opening}=nodes.get(item.id)
    let action=parent
    if(motion){
      const {pivot,methodRef,angleDeg,travel,front}=motion
      const anchor=pivot&&new Vector3(u+pivot[0]-w/2,z+pivot[2]-h/2,d/2-v-pivot[1])
      const axis=methodRef==='flap'?new Vector3(1,0,0):new Vector3(0,1,0)
      const offset=pivot?null:methodRef==='slide'?new Vector3(travel,0,0):
        front==='-u'?new Vector3(-travel,0,0):new Vector3(0,0,travel)
      action={item,parent,parts:[],requires:opening.requiresOpen||[],value:0,goal:0,
        apply(mesh){
          const t=this.value*this.value*(3-2*this.value)
          if(offset)mesh.position.addScaledVector(offset,t)
          else{
            const center=anchor.clone().multiply(spread)
            const angle=t*angleDeg*Math.PI/180
            mesh.position.sub(center).applyAxisAngle(axis,angle).add(center)
            mesh.rotateOnWorldAxis(axis,angle)
          }
        }}
      actions.set(item.id,action)
    }
    if(item.children)item.children.forEach(child=>visit(child,action))
    else if(action){
      const mesh=meshes.get(item.id)
      owners.set(mesh,action)
      for(let a=action;a;a=a.parent)a.parts.push(mesh)
      if(item.role==='drawer_front'||item.role==='facade')action.face=mesh
    }
  }
  visit(root)
  const all=[...actions.values()]
  function available(action){
    if(!action||!action.parts.every(p=>p.visible))return false
    if(action.goal)return !all.some(a=>a.requires.includes(action.item.id)&&(a.value||a.goal))
    return action.requires.every(id=>actions.get(id).value===1&&actions.get(id).goal===1)
  }
  function pose(){
    for(const [mesh,owner] of owners){
      mesh.quaternion.identity()
      mesh.position.copy(mesh.userData.closed).multiply(spread)
      for(let a=owner;a;a=a.parent)if(a.value)a.apply(mesh)
    }
  }
  function advance(delta){
    let moving=false
    for(const a of all){
      a.value=a.goal?Math.min(1,a.value+delta):Math.max(0,a.value-delta)
      if(a.value!==a.goal)moving=true
    }
    pose()
    return moving
  }
  return {all,owners,available,advance}
}
