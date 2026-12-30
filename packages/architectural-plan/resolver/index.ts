import {Ajv} from 'ajv'
import {axes,extent,polygonArea,rotation,transform,type Vec3} from '@apartments/design-engine'
import {planSchema as schema} from '../model/index.ts'
import {calculator} from '@apartments/expressions'
import type {ArchitecturalPlan, Placement} from '../model/index.ts'

const validate=new Ajv({strict:true}).compile<ArchitecturalPlan>(schema)

/** Размеры моделей в мм, индексированные по ID экземпляров. */
export type Sizes=Readonly<Record<string,Vec3>>

/** Привязка — середина заднего ребра. Возвращает нижний угол изделия в системе плана. */
export function placementFrame(p:{x:number,y:number,z:number,rotation:number},width:number){
  const frame=rotation(axes[2],p.rotation)
  frame.origin=[p.x,p.y,p.z]
  frame.origin=transform(frame,[-width/2,0,0])
  return frame
}

function finite(n:number, field:string){
  if(!Number.isFinite(n))throw Error('Нужно конечное число: '+field)
  return n
}

function get<T>(index:Map<string,T>,id:string,path:string){
  const value=index.get(id)
  if(value===undefined)throw Error(path+' — Неизвестный объект: '+id)
  return value
}

/** Вычисляет геометрию типизированного плана без изменения его исходных данных. */
export function resolvePlan(plan:ArchitecturalPlan,overrides:Record<string,number>={},sizes:Sizes={}){
  validatePlan(plan)
  const ids=new Set<string>()
  for(const {id} of [plan,...plan.vertices,...plan.rooms,...plan.walls,...plan.openings,...plan.furniture,...plan.connections,...(plan.fixtures??[])]){
    if(!id.trim()||ids.has(id))throw Error(plan.id+' — Пустой или повторный id: '+id)
    ids.add(id)
  }
  const {calculate:num,values}=calculator(plan.parameters,plan.formulas,overrides)
  const vertices=plan.vertices.map(({id,at:[x,y]},i)=>({
    id,x:num(x,'vertices['+i+'].at[0]'),y:num(y,'vertices['+i+'].at[1]')
  }))
  const points=new Map(vertices.map(p=>[p.id,p]))
  const rooms=plan.rooms.map((room,i)=>{
    const path='rooms['+i+'].'
    const outline=room.outline.map(id=>get(points,id,plan.id+'.'+room.id+'.outline'))
    const floor=num(room.floor,path+'floor'),ceiling=num(room.ceiling,path+'ceiling')
    if(ceiling<=floor)throw Error('Потолок не выше пола: '+room.id)
    let areaM2:number
    try{areaM2=polygonArea(outline.map(p=>[p.x,p.y]))/1e6}
    catch(cause){throw new Error(plan.id+' '+path+'outline: '+room.id,{cause})}
    const labelAt=room.labelAt?.map((v,i)=>num(v,path+'labelAt['+i+']'))
    return {...room,outline,floor,ceiling,areaM2,labelAt}
  })
  const byRoom=new Map(rooms.map(r=>[r.id,r]))
  const walls=plan.walls.map((wall,i)=>{
    const path='walls['+i+'].'
    const start=get(points,wall.startRef,plan.id+'.'+wall.id+'.startRef'),end=get(points,wall.endRef,plan.id+'.'+wall.id+'.endRef')
    const dx=end.x-start.x,dy=end.y-start.y
    const length=finite(Math.hypot(dx,dy),wall.id)
    const height=num(wall.height,path+'height'),bottom=num(wall.bottom,path+'bottom')
    const thickness=num(wall.thickness,path+'thickness')
    if(!length||height<=0||thickness<=0)throw Error('Недопустимые размеры стены: '+wall.id)
    return {...wall,start,end,length,thickness,bottom,height,ux:dx/length,uy:dy/length}
  })
  const byWall=new Map(walls.map(w=>[w.id,w]))
  const openings=plan.openings.map((opening,i)=>{
    const path='openings['+i+'].'
    if(opening.swing&&opening.kind!=='door')throw new Error(opening.id+'.swing')
    const wall=get(byWall,opening.wallRef,plan.id+'.'+opening.id+'.wallRef')
    const offset=num(opening.offset,path+'offset'),width=num(opening.width,path+'width')
    const bottom=num(opening.bottom,path+'bottom'),height=num(opening.height,path+'height')
    if(offset<0||width<=0||offset+width>wall.length||height<=0||bottom<wall.bottom||bottom+height>wall.bottom+wall.height)
      throw Error(plan.id+'.'+opening.id+' — Проём не помещается в стену: '+opening.wallRef)
    return {...opening,offset,width,bottom,height}
  })
  for(const [i,a] of openings.entries())for(const b of openings.slice(i+1)){
    if(a.wallRef===b.wallRef&&a.offset<b.offset+b.width&&b.offset<a.offset+a.width&&a.bottom<b.bottom+b.height&&b.bottom<a.bottom+a.height)
      throw new Error(plan.id+' openings: '+a.id+' × '+b.id)
  }
  const entries=new Map(plan.furniture.map((item,i)=>[item.id,{item,i}]))
  for(const fixture of plan.fixtures??[]){
    if(fixture.roomRef)get(byRoom,fixture.roomRef,plan.id+'.'+fixture.id+'.roomRef')
    if(fixture.hideWhenOpen)get(entries,fixture.hideWhenOpen,plan.id+'.'+fixture.id+'.hideWhenOpen')
    if(fixture.parts.some(p=>p.slice(0,3).some((v,i)=>v>=p[i+3])))throw new RangeError(fixture.id+'.parts')
  }
  const bindings=new Map(Object.entries(plan.bindings??{}))
  for(const [key,ref] of bindings){
    if(Object.hasOwn(values,key)||!entries.has(ref.instanceRef))throw new Error(plan.id+'.bindings.'+key+': '+ref.instanceRef)
  }
  const visiting=new Set<string>()
  function property(key:string):number|undefined{
    const ref=bindings.get(key)
    if(!ref)return
    const {instanceRef:id,property:field}=ref
    const size=Object.hasOwn(sizes,id)?sizes[id]:undefined
    if(!size||size.length!==3||!size.every(n=>n>0&&Number.isFinite(n)))throw new Error(plan.id+'.bindings.'+key+': missing dimensions for '+id)
    if(field==='width')return size[0]
    if(field==='depth')return size[1]
    if(field==='height')return size[2]
    const frame=placementFrame(resolveInstance(id),size[0])
    return extent({...frame,size})[field.endsWith('Min')?'min':'max']['xyz'.indexOf(field[0])]
  }
  function place<T extends Placement>(item:T,path:string){
    const {anchor,elevation,...data}=item
    const calc=(expr:string|number,field:string)=>num(expr,field,property)
    const room=get(byRoom,item.roomRef,plan.id+'.'+item.id+'.roomRef')
    const z=finite(room.floor+calc(elevation,path+'.elevation'),item.id)
    if(anchor.kind==='free'){
      return {...data,x:calc(anchor.at[0],path+'.anchor.at[0]'),y:calc(anchor.at[1],path+'.anchor.at[1]'),z,rotation:calc(anchor.rotation,path+'.anchor.rotation')}
    }
    if(anchor.kind!=='wall'||!['left','right'].includes(anchor.side))throw Error('Неизвестная привязка: '+item.id)
    const wall=get(byWall,anchor.wallRef,plan.id+'.'+item.id+'.anchor.wallRef')
    const offset=calc(anchor.offset,path+'.anchor.offset'),gap=calc(anchor.gap,path+'.anchor.gap')
    if(offset<0||offset>wall.length||gap<0)throw Error('Недопустимая привязка: '+item.id)
    // При направлении Y вниз правая нормаль к оси (ux,uy) равна (-uy,ux).
    const distance=(anchor.side==='right'?1:-1)*(wall.thickness/2+gap)
    const x=finite(wall.start.x+wall.ux*offset-wall.uy*distance,item.id)
    const y=finite(wall.start.y+wall.uy*offset+wall.ux*distance,item.id)
    const angle=Math.atan2(wall.uy,wall.ux)*180/Math.PI
    return {...data,x,y,z,rotation:(angle+(anchor.side==='right'?360:180))%360}
  }
  type ResolvedFurniture=ReturnType<typeof place<ArchitecturalPlan['furniture'][number]>>
  const instances=new Map<string,ResolvedFurniture>()
  function resolveInstance(id:string):ResolvedFurniture{
    const existing=instances.get(id)
    if(existing)return existing
    if(visiting.has(id))throw new Error(plan.id+' cyclic placement: '+[...visiting,id].join(' → '))
    visiting.add(id)
    const {item,i}=get(entries,id,plan.id+'.furniture')
    const result=place(item,'furniture['+i+'].'+id)
    visiting.delete(id)
    instances.set(id,result)
    return result
  }
  return {id:plan.id,name:plan.name,units:plan.units,values,vertices,rooms,walls,openings,
    furniture:plan.furniture.map(item=>resolveInstance(item.id)),
    connections:plan.connections.map((item,i)=>place(item,'connections['+i+']'))}
}

/** Геометрия и абсолютные положения для адаптеров визуализации. */
export type ResolvedPlan=ReturnType<typeof resolvePlan>

/** Проверка структуры до чтения внешнего реестра. */
export function validatePlan(plan:unknown):asserts plan is ArchitecturalPlan{
  const documentId=plan&&typeof plan==='object'&&'id' in plan?String(plan.id):'plan'
  if(!validate(plan)){
    const issue=validate.errors?.[0]
    const field=issue?.instancePath??''
    const match=field.match(/^\/(\w+)\/(\d+)/)
    if(match&&plan&&typeof plan==='object'){
      const list=Reflect.get(plan,match[1])
      const id=Array.isArray(list)?list[Number(match[2])]?.id:undefined
      if(id)throw new TypeError(documentId+' '+id+' '+field+': '+issue?.message)
    }
    throw new TypeError(documentId+' '+issue?.instancePath+': '+issue?.message)
  }
}
