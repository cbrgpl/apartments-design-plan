import {add,axes,bounds,center,compose,extent,polygonArea,rotation,scale,sub,translation,unit,
  type Body,type Frame,type Vec2,type Vec3} from '../geometry/index.ts'
import {movementFrame,type Movement} from '../animation/index.ts'
import {checkConstraints,type Diagnostic,type Constraint} from '../constraints/index.ts'
import type {PrecisionLoss} from '../units/index.ts'

/** Узел геометрии. Размеры и начало хранятся в единицах движка. */
export interface SceneNode {
  /** Уникальный ID в этой сцене. */
  id:string
  /** Имя в документе, без перевода и HTML. */
  name:string
  /** Нижний угол относительно родителя до поворота. */
  at:Vec3
  /** Наружный габарит без разнесения. */
  size:Vec3
  /** Поворот вокруг локальной оси Z в градусах. */
  rotation?:number
  /** Отражение относительно локальной YZ. */
  mirrored?:boolean
  /** Узлы с потомками объединяют детали и не добавляют лишних тел. */
  children?:SceneNode[]
  /** Форма примитива. */
  shape?:Body['shape']
  /** Контур плоской области в локальной плоскости XY. */
  outline?:Vec2[]
  /** Маркер слоя, которым управляет приложение. */
  layer?:string
  /** Цвет поверхности. */
  color?:number
  /** Прозрачность от 0 до 1. */
  opacity?:number
  /** Признак условной области, не участвующей в коллизиях. */
  reference?:boolean
  /** ID документа. */
  modelId?:string
  /** ID размещения. */
  instanceId?:string
  /** ID в исходной модели. */
  localId?:string
  /** Предмет наполнения, который выбирается и разносится целиком. */
  contentId?:string
  /** Обозначение в ведомости. */
  number?:string
  /** Роль в предметной модели. */
  role?:string
  /** Условия и траектория движения. */
  motion?:Movement
  /** Идентификатор контекста в проекте. */
  roomId?:string
  /** Исходные допущения для инспектора. */
  note?:string
}
/** Связь двух узлов или узла и внешней опоры. */
export interface Connection {
  /** Уникальный ID связи. */
  id:string
  /** Первый узел. */
  from:string
  /** Второй узел или внешняя опора, обозначенная через @. */
  to:string
  /** Метод соединения. */
  method:string
  /** Позиционное обозначение. */
  number:string
  /** Фактическое количество, если известно. */
  quantity?:number
}
/** Ломаная в системе проекта, связанная с видимостью узла. */
export interface Annotation {
  /** Ограничить показ знака одной линзой. */
  lens?:string
  /** Объект, которому принадлежит знак. */
  owner?:string
  /** Вершины в координатах сцены. */
  points:Vec3[]
  /** Цвет линии. */
  color:string
  /** Пунктир. */
  dashed?:boolean
  /** Цвет полупрозрачной области. */
  fill?:string
  /** Толщина в CSS-пикселях. */
  weight?:number
  /** Число по фактической длине между крайними точками. */
  dimension?:boolean
  /** Наконечник в конце ломаной. */
  arrow?:boolean
  /** Обозначение на середине линии. */
  label?:string
}
/** Один неизменяемый документ без состояния просмотра. */
export interface DesignScene {
  /** Уникальная модель или проект. */
  id:string
  /** Независимые ветви проекта. */
  roots:SceneNode[]
  /** Обозначения для вида сверху. */
  annotations?:Annotation[]
  /** Связи в системе идентификаторов сцены. */
  links?:Connection[]
  /** Проверяемые расстояния и направления. */
  constraints?:Constraint[]
  /** Замечания по геометрии. */
  diagnostics?:Diagnostic[]
  /** Изменения при округлении исходных данных. */
  precision?:PrecisionLoss[]
}
/** Индекс пересобирается до замены последней рабочей сцены. */
export function indexScene(scene:DesignScene){
  if(!scene.id?.trim()||!scene.roots.length)throw new Error('empty scene')
  const nodes=new Map<string,SceneNode>(),parents=new Map<string,string>(),frames=new Map<string,Frame>()
  const movements=new Map<string,Movement>(),leaves:SceneNode[]=[]
  function visit(node:SceneNode,parent?:SceneNode){
    const {id,name,at,size,children,motion,outline}=node
    if(!id?.trim()||!name?.trim()||nodes.has(id))throw new Error(scene.id+': duplicate/empty id or name '+id)
    if(at.length!==3||size.length!==3||![...at,...size].every(Number.isSafeInteger)||size.some((n,i)=>n<=0&&!(outline&&i===2&&n===0)))throw new RangeError(id+': invalid bounds')
    if(outline){
      if(!outline.flat().every(Number.isSafeInteger))throw new RangeError(id+': invalid outline')
      polygonArea(outline)
    }
    if(children&&!children.length)throw new Error(id+': empty group')
    const frame=node.rotation?rotation(axes[2],node.rotation):translation([0,0,0])
    if(node.mirrored)frame.axes=[scale(frame.axes[0],-1),frame.axes[1],frame.axes[2]]
    frame.origin=at
    frames.set(id,frame)
    nodes.set(id,node)
    if(parent)parents.set(id,parent.id)
    if(motion){
      if('offset' in motion){
        if(!motion.offset.every(Number.isSafeInteger)||!motion.offset.some(Boolean))throw new RangeError(id+': invalid travel')
      }else{
        unit(motion.axis)
        if(!motion.pivot.every(Number.isSafeInteger)||!Number.isFinite(motion.angle)||!motion.angle)throw new RangeError(id+': invalid pivot')
      }
      movements.set(id,motion)
    }
    if(children)for(const child of children)visit(child,node)
    else leaves.push(node)
  }
  for(const root of scene.roots)visit(root)
  const pending=new Set<string>(),checked=new Set<string>()
  function access(id:string){
    if(checked.has(id))return
    if(!movements.has(id)||pending.has(id))throw new Error('invalid motion dependency: '+[...pending,id].join(' → '))
    pending.add(id)
    for(const other of movements.get(id)?.requires??[])access(other)
    pending.delete(id)
    checked.add(id)
  }
  for(const id of movements.keys())access(id)
  const links=new Set<string>()
  for(const {id,from,to} of scene.links??[]){
    if(!id||links.has(id)||nodes.has(id)||from===to||!nodes.has(from)||!to.startsWith('@')&&!nodes.has(to))throw new Error('invalid link '+id)
    links.add(id)
  }
  function path(id:string){
    const result:string[]=[]
    for(let key:string|undefined=id;key;key=parents.get(key))result.unshift(key)
    return result
  }
  const diagnostics=[...scene.diagnostics??[],...checkConstraints(scene.constraints??[])]
  for(const entry of [...diagnostics,...scene.constraints??[]]){
    for(const id of entry.ids)if(!nodes.has(id))throw new Error(scene.id+' unknown constraint participant '+id)
  }
  return {scene,nodes,parents,frames,movements,leaves,path,diagnostics}
}
export type SceneIndex=ReturnType<typeof indexScene>
/** Мировое положение с учётом родительских механизмов, без экранных смещений. */
export function pose(index:SceneIndex,positions:ReadonlyMap<string,number>=new Map()){
  for(const [id,value] of positions){
    if(!index.movements.has(id)||!Number.isFinite(value)||value<0||value>1)throw new RangeError('invalid movement '+id)
    if(value&&index.movements.get(id)?.requires?.some(key=>positions.get(key)!==1))throw new Error('blocked movement '+id)
  }
  const bodies=new Map<string,Body>()
  for(const [id,node] of index.nodes){
    const parent=index.parents.get(id),local=index.frames.get(id)!
    const base=parent?compose(bodies.get(parent)!,local):local
    const value=positions.get(id)
    const frame=node.motion&&value?compose(base,movementFrame(node.motion,value)):base
    bodies.set(id,{...frame,size:node.size,shape:node.shape})
  }
  return bodies
}
export function envelope(bodies:Iterable<Body>){
  const points:Vec3[]=[]
  for(const body of bodies){
    const box=extent(body)
    points.push(box.min,box.max)
  }
  return bounds(points)
}
/** Для разнесения берутся только центры. Размеры, опоры и физическое положение не меняются. */
export function exploded(body:Body,anchor:Vec3,amount:number,group=body):Body {
  const delta=sub(center(group),anchor)
  return {...body,origin:add(body.origin,scale([delta[0]*.7,delta[1]*1.8,delta[2]*.5],amount))}
}
