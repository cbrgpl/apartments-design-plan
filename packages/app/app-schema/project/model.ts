import type {Guides} from './guides.ts'
import {buildArchitecturalScene,type ArchitecturalPlan} from 'architectural-plan'
import {assemblySteps,inspect,type AssemblyStep,type FurnitureModel} from '@apartments/furniture-lib'
import type {SceneNode} from '@apartments/viewer'
import type {SiteContext} from '../../../shared/context'

/** Карточка модели в реестре входных данных. */
export interface Product {
  /** Идентификатор модели. */
  id:string
  /** Путь к документу альтернативного состояния. */
  unfolded?:string
  /** Совместимость с сохранёнными названиями ветвей. */
  aliases?:Record<string,string>
}
interface Face {
  /** ID узла в общей сцене. */
  id:string
  /** Крайняя грань или ось симметрии. */
  edge:string
}
/** Направление размера и две координаты линии в поперечной плоскости, мм. */
interface Span {axis:string,from:Face,to:Face,at:number[]}
/** Набор целевых проекций и пояснений. */
export interface Sheet {
  /** Ключ листа. */
  id:string
  /** Имя в публичной ссылке, если оно отличается от ключа. */
  slug?:string
  /** Заголовок из проекта. */
  name:string
  /** Помещение по умолчанию. */
  room:string
  /** Привязки к объектам и ракурсам. */
  figures:{
    target:string
    view:string
    title:string
    study?:string
    preset?:number
    /** Профиль камеры и окружение на виде помещения. */
    camera?:string
    include?:string[]
    /** Контуры соседних объектов в плане. */
    outlines?:string[]
    /** Нумерованные ориентиры в порядке легенды. */
    markers?:string[]
    /** Выноска от центра узла. Смещение подписи по мировым осям, мм. */
    labels?:{ref:string,text:string,offset?:number[],leader?:boolean,color?:string}[]
    openRef?:string
    dimensions?:Span[]
    arrows?:{points:number[][],color:string,dashed:boolean}[]
  }[]
  /** Комментарии к проверке. */
  notes:string[]
}
/** Данные проекта, поставляемые оболочкой. */
export interface SchemaProject {
  /** Страница сайта. */
  page:string
  /** Документ этажа. */
  plan:ArchitecturalPlan
  /** Реестр актуальных моделей. */
  registry:Product[]
  /** Рецепты сборки по modelRef. */
  recipes:Record<string,AssemblyStep[]>
  /** Альбом листов. */
  sheets:Sheet[]
  /** Проектные примечания по ID экземпляра и узла. */
  details:Record<string,string>
  /** Пространство личных настроек. */
  storage:string
  remarkId?:(id:string)=>string
  defaults?:Record<string,{root:string,lens:string,fasteningsHash?:string}>
  legacyOpen?:{key:string,value:string}
  /** Тематические виды конкретного проекта. */
  guides?:Guides
}
export type Context=SiteContext<SchemaProject>
export type Project=Awaited<ReturnType<typeof loadProject>>

/** Проверка реестра и загрузка до замены текущего документа. */
export async function loadProject({project,base,revision}:Context){
  const {plan,registry,recipes,details,sheets}=project
  const ids=new Set<string>()
  const sheetIds=new Set<string>()
  for(const sheet of sheets)for(const key of sheet.slug===undefined?[sheet.id]:[sheet.id,sheet.slug]){
    if(typeof key!=='string'||!/^[\w-]+$/.test(key)||sheetIds.has(key))throw new Error(plan.id+'.sheets: '+key)
    sheetIds.add(key)
  }
  const load=async(id:string,modelId:string):Promise<FurnitureModel>=>{
    const url=new URL('modules/products/'+encodeURIComponent(id)+'.json',base)
    const response=await fetch(url,{cache:'no-cache'})
    if(!response.ok)throw new Error(id+': HTTP '+response.status)
    try{
      const model:FurnitureModel=await response.json()
      if(model?.root?.id!==modelId)throw new Error('root.id')
      if(modelId!==id)inspect(model)
      if(Object.hasOwn(recipes,modelId))assemblySteps(model,recipes[modelId])
      return model
    }catch(cause){throw new Error(id+'.json: '+String(cause),{cause})}
  }
  for(const item of registry){
    if(!/^[\w-]+$/.test(item.id)||ids.has(item.id))throw new Error('registry.id: '+item.id)
    ids.add(item.id)
  }
  for(const key of Object.keys(recipes))if(!ids.has(key))throw new Error(plan.id+'.recipes.'+key)
  for(const f of plan.furniture)if(!ids.has(f.modelRef))throw new Error(plan.id+'.'+f.id+'.modelRef: '+f.modelRef)
  const pairs=await Promise.all(registry.flatMap(({id,unfolded})=>
    (unfolded?[id,id+'-open']:[id]).map(async key=>[key,await load(key,id)] as const)))
  const models=Object.fromEntries(pairs)
  // Сумма ссылки покрывает исходные документы, без исполняемых настроек представления.
  const {presentation:_,...document}=project.guides??{}
  const bytes=new TextEncoder().encode(JSON.stringify({revision,plan,registry,models,recipes,details,sheets,guides:project.guides?document:undefined}))
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('')
  function scene(open:boolean,parameters?:Record<string,number>){
    const furniture={...models},opened:string[]=[]
    if(open)for(const item of plan.furniture){
      const alternative=models[item.modelRef+'-open']
      if(alternative){furniture[item.modelRef]=alternative;opened.push(item.id)}
    }
    const result=buildArchitecturalScene(plan,{furniture,parameters,opened})
    const rooms=new Set(result.plan.rooms.map(r=>r.id)),targets=new Set<string>()
    function register(n:SceneNode){
      targets.add(n.id)
      n.children?.forEach(register)
    }
    result.roots.forEach(register)
    for(const sheet of sheets){
      if(!rooms.has(sheet.room)||!sheet.figures.length)throw new Error(plan.id+'.sheets.'+sheet.id)
      for(const f of sheet.figures){
        const path=plan.id+'.sheets.'+sheet.id
        for(const id of [f.target,f.openRef,f.camera,...f.include??[],...f.markers??[],...f.outlines??[]]){
          if(id&&!targets.has(id))throw new Error(path+'.target '+id)
        }
        for(const {ref,text,offset} of f.labels??[]){
          if(!targets.has(ref)||typeof text!=='string'||!text.trim()||
            offset&&(!Array.isArray(offset)||offset.length!==3||!offset.every(Number.isFinite)))throw new Error(path+'.labels '+ref)
        }
      }
    }
    return result
  }
  return {models,hash,scene}
}

/** Исторические пути нужны только на входе из URL и хранилища замечаний. */
export function resolveId(id:string,project:SchemaProject,nodes:ReadonlyMap<string,SceneNode>){
  const target=lookup(id,project,nodes)
  return target?nodes.get(target)!.contentId??target:undefined
}
function lookup(id:string,project:SchemaProject,nodes:ReadonlyMap<string,SceneNode>){
  if(nodes.has(id))return id
  const [instance]=id.split('/')
  const model=project.plan.furniture.find(p=>p.id===instance)?.modelRef
  const aliases=project.registry.find(r=>r.id===model)?.aliases
  const key=aliases&&Object.hasOwn(aliases,id)?aliases[id]:id.replaceAll('/','__')
  if(nodes.has(key))return key
  const full=instance+'/'+key
  if(nodes.has(full))return full
  return [...nodes.keys()].find(k=>k.startsWith(full+'__'))
}

export function resolveRemark(id:string,project:SchemaProject,nodes:ReadonlyMap<string,SceneNode>){
  return resolveId(project.remarkId?.(id)??id,project,nodes)
}
