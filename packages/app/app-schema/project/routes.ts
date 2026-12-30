import type {SceneNode,View} from '@apartments/viewer'
import {resolveId,type Context,type SchemaProject,type Sheet} from './model.ts'

/** Общий адрес редакции для приглашения на проверку и иллюстраций альбома. */
export function revisionUrl({base,revision}:Context,checksum:string){
  const address=new URL('viewer.html',base)
  address.searchParams.set('revision',revision)
  address.searchParams.set('checksum',checksum)
  return address
}
export const sheetHash=(sheet:Sheet,index:number)=>'sheet-'+(sheet.slug??sheet.id)+'~'+index

/** Представление прямой ссылки, отделённое от выбора в текущем кадре. */
export interface Route {
  root?:string
  focus?:string
  selected?:string
  view?:View
  lens?:string
  panel?:string
  preset?:number
  slice?:[number,number]
  openRef?:string
  sheet?:string
  figure?:number
  method?:string
  error?:string
}
export function route(url:URL,project:SchemaProject,nodes:ReadonlyMap<string,SceneNode>):Route{
  const q=url.searchParams
  let hash:string
  try{hash=decodeURIComponent(url.hash.slice(1))}catch{return {error:url.hash}}
  const find=(id:string)=>resolveId(id,project,nodes)
  const room=q.get('room')??undefined
  const root=q.get('model'),part=q.get('part')
  const specified=q.get('selected')
  const saved=specified?find(specified):undefined
  const mode=q.get('lens')
  const planLens=mode==='access'||mode==='architecture'?mode:undefined
  if(hash==='plan')return {selected:saved,lens:planLens}
  if(hash.startsWith('room-'))return nodes.get(hash.slice(5))?.role==='room'?{focus:hash.slice(5),selected:saved,lens:planLens}:{error:hash}
  if(hash.startsWith('sheet-')){
    const [key,num]=hash.slice(6).split('~')
    const sheet=project.sheets.find(s=>s.id===key||s.slug===key)
    const i=Number(num??0),figure=sheet?.figures[i]
    if(!sheet||!figure)return {error:hash}
    return {root:figure.target||undefined,focus:figure.target?undefined:sheet.room,view:figure.view as View,sheet:sheet.id,figure:i}
  }
  if(hash.startsWith('locate-')){
    const id=find(hash.slice(7))
    return id?{selected:id,focus:nodes.get(id)?.roomId??nodes.get(id.split('/')[0])?.roomId}:{error:hash}
  }
  if(hash.startsWith('item-')||root){
    const id=hash.startsWith('item-')?hash.slice(5):root!
    if(q.get('page')==='hardware'&&!hash)return {method:id}
    const target=find(id)
    if(!target)return {error:id}
    const node=nodes.get(target)!
    const candidate=part?find(part)??find(id+'/'+part):saved
    const selected=candidate&&nodes.get(candidate)?.instanceId===node.instanceId?candidate:undefined
    const lens=q.get('lens')??undefined
    return {root:target,selected:selected??(node.children?undefined:target),view:q.get('view')==='top'?'top':'iso',lens:lens==='storage'?'opening':lens}
  }
  if(project.page==='demo/index'||project.page==='proposals/entry-fastenings'){
    return {root:'entry',selected:saved,lens:project.page==='demo/index'&&hash!=='fastenings'?'none':'fastenings'}
  }
  if(hash==='schemes')return {lens:planLens}
  const presets=project.guides?.routes
  if(presets&&Object.hasOwn(presets,hash)){
    const {view,...preset}=presets[hash]
    if(preset.panel==='service'){
      const {selected,root}=preset
      if(selected)return {root:nodes.get(selected)?.instanceId,selected,openRef:selected,view:'top',lens:'opening'}
      const slice=project.guides?.slices[preset.preset??0]
      return {root,view:'top',lens:'opening',slice:slice?[Number(slice[1]),Number(slice[2])]:undefined}
    }
    if(preset.panel==='storage')return {...preset,panel:undefined,lens:'opening',view:view as View|undefined}
    return {...preset,view:view as View|undefined}
  }
  if(project.page==='library'){
    const sheet=q.get('sheet')
    const lens=planLens??(sheet&&['architecture','furniture','connections'].includes(sheet)?sheet:undefined)
    const kitchen=project.plan.furniture.find(f=>f.modelRef==='kitchen')
    return {selected:saved,lens,focus:q.get('view')==='kitchen'?kitchen?.roomRef:undefined}
  }
  return {focus:room&&nodes.get(room)?.role==='room'?room:undefined,selected:saved,lens:planLens}
}
