<script setup lang="ts">
import {computed,nextTick,onBeforeUnmount,onMounted,ref,shallowRef,watch} from 'vue'
import {architecturalLenses,furnitureAccess,unfoldedAccess,type ArchitecturalScene} from 'architectural-plan'
import {buildFurnitureScene,furnitureLenses} from '@apartments/furniture-lib'
import {DesignViewer,type DesignEngine,type SceneNode,type Cut,type Pin,type Trace,type Vec3,type View} from '@apartments/viewer'
import {loadProject,messages,records,revisionUrl,route,sheetHash,validLevel,validNote,type Context,type Project,type Note} from './project'

import {Catalog} from './catalog'
import {configureFigure,figureLegend,sheetMetrics} from './studies'
import {download,headings,schedule} from './output'
import DrawingSet from './DrawingSet.vue'
import {GuidePanel,FurnitureLens,Remarks,useAccess} from './inspection'

const {context}=defineProps<{context:Context}>()
const {project,language,base,revision}=context
const {page,storage,plan}=project
const {text,t}=language
const ui=computed(()=>messages(language.locale))
const url=shallowRef(new URL(location.href))
const params=computed(()=>url.value.searchParams)
const viewer=ref<InstanceType<typeof DesignViewer>>()
const engine=shallowRef<DesignEngine>()
const sceneVersion=ref(0)
const workspace=ref<HTMLElement>()
const data=shallowRef<Project>()
const scene=shallowRef<ArchitecturalScene>()
const problem=ref(''),status=ref(''),mobile=ref(false),panel=ref(''),query=ref(''),layer=ref('none')
const catalog=computed(()=>params.value.get('page'))
const nodes=computed(()=>{
  const map=new Map<string,SceneNode>()
  function add(n:SceneNode){map.set(n.id,n);n.children?.forEach(add)}
  scene.value?.roots.forEach(add)
  return map
})
const current=computed(()=>{
  const state=route(url.value,project,nodes.value)
  const saved=history.state?.picked
  const picked=typeof saved==='string'?nodes.value.get(saved):undefined
  if(picked&&!nodes.value.get(state.root??'')?.contentId)state.selected=picked.contentId??picked.id
  return state
})
const root=computed(()=>current.value.root)
const focus=computed(()=>current.value.focus)
const selection=shallowRef<string[]>([])
const expanded=ref(new Set<string>())
const breadcrumbs=computed(()=>{
  const id=selection.value[0]??root.value
  return id?engine.value?.scene.index?.path(id).filter(key=>nodes.value.has(key))??[]:[]
})
const target=computed(()=>nodes.value.get(selection.value[0]??root.value??''))
const parentNode=computed(()=>nodes.value.get(breadcrumbs.value.at(-2)??''))
const targetRoom=computed(()=>target.value?.roomId??nodes.value.get(target.value?.instanceId??'')?.roomId)
const description=computed(()=>target.value?project.details[target.value.id]??target.value.note:undefined)
const isolated=computed(()=>root.value?nodes.value.get(root.value):undefined)
const model=computed(()=>{
  if(isolated.value?.contentId)return
  const id=isolated.value?.modelId
  if(id&&data.value)return open.value&&data.value.models[id+'-open']||data.value.models[id]
})
const unfoldedRequested=()=>params.value.get('unfolded')==='1'||!!project.legacyOpen&&params.value.get(project.legacyOpen.key)===project.legacyOpen.value
const open=ref(unfoldedRequested())
const width=ref(plan.parameters.width),depth=ref(plan.parameters.depth)
const traces=shallowRef<Trace[]>([])
const sheetLabels=ref(true)
const extraPanels=computed(()=>root.value?project.guides?.sections[root.value]?.filter(key=>!['pose','storage','service'].includes(key))??[]:
  focus.value===project.guides?.bath.room&&focus.value?['plumbing']:focus.value===project.guides?.robot.room&&focus.value?['robot']:[])
const tabs=computed(()=>{
  if(isolated.value?.contentId)return ['overview']
  const sections=root.value?['remarks']:['levels','notes']
  if(model.value?.project.assumptions?.length)sections.unshift('assumptions')
  return ['overview',...sections,...extraPanels.value]
})
const stats=computed(()=>engine.value&&scene.value&&project.guides&&current.value.sheet?
  sheetMetrics(engine.value,scene.value,project.guides,current.value.sheet,language.locale==='en'):[])
const sheet=computed(()=>project.sheets.find(s=>s.id===current.value.sheet))
const activeSheet=computed(()=>panel.value==='overview'?sheet.value:undefined)
const legend=computed(()=>sheet.value&&project.guides?figureLegend(project.guides,sheet.value.figures[current.value.figure??0]):[])
const labels=ref(true),accessLabels=ref(false)
const notes=records(storage+'.notes.v1',validNote),levels=records(storage+'.levels.v1',validLevel)
const noteList=shallowRef(notes.items),levelList=shallowRef(levels.items)
const rootScene=computed(()=>{
  const value=scene.value
  if(!value)return
  const custom=noteList.value.map(({name,box:source},i):SceneNode=>{
    const box=source.map(n=>Math.round(n*10))
    return {
      id:'local-note-'+i,name,layer:'custom',role:'custom',reference:true,opacity:.7,color:0xe08a5a,
      at:[box[0],box[1],box[2]],size:[box[3]-box[0],box[4]-box[1],box[5]-box[2]]
    }
  })
  return custom.length?{...value,roots:[...value.roots,...custom]}:value
})
const rooms=computed(()=>scene.value?.plan.rooms??[])
const area=(n:number)=>n.toLocaleString(language.locale,{minimumFractionDigits:2,maximumFractionDigits:2})+' '+ui.value.area
const total=computed(()=>area(rooms.value.reduce((n,r)=>n+r.areaM2,0)))
const size=(item:SceneNode)=>item.size.map(n=>String(n/10).replace('.',language.locale==='ru'?',':'.')).join(' × ')+' '+ui.value.units
const showTree=computed(()=>!isolated.value?.contentId&&panel.value==='overview'&&!sheet.value&&!(page==='storage06'&&!url.value.hash))
const foldables=computed(()=>plan.furniture.filter(item=>
  (!focus.value||item.roomRef===focus.value)&&data.value?.models[item.modelRef+'-open']))
const hasSofa=computed(()=>focus.value&&foldables.value.length>0)
const search=computed(()=>query.value.trim().toLowerCase())
const roomLinks=computed(()=>{
  if(!showTree.value||root.value||focus.value||layer.value==='connections')return []
  return rooms.value.filter(r=>[text(r.name),r.name,r.id].join(' ').toLowerCase().includes(search.value))
})
const layerOrder=['furniture','tech','water','light','decor','pets','connections','walls','openings']
const items=computed(()=>{
  const tree=engine.value?.scene.index
  const q=search.value
  if(!tree||!showTree.value)return []
  const first=isolated.value
  const initial=first?first.children??[first]:scene.value!.roots
    .filter(n=>n.role!=='room'&&(!focus.value||n.roomId===focus.value)&&!(layer.value==='connections'&&n.layer==='connections'))
    .sort((a,b)=>layerOrder.indexOf(a.layer??'')-layerOrder.indexOf(b.layer??''))
  const rows:{node:SceneNode,depth:number,group?:string,outside?:boolean}[]=[]
  function list(node:SceneNode,depth:number,group?:string){
    if(!q||[text(node.name),node.name,node.number].join(' ').toLowerCase().includes(q))rows.push({node,depth:q?0:depth,group})
    if(node.contentId)return
    if(q||expanded.value.has(node.id))for(const child of node.children??[])list(child,depth+1,group)
  }
  for(const item of initial)list(item,0,first?undefined:item.layer)
  return rows
})
// Вне дерева (например, в замечаниях) оставляем доступ к выбранной детали.
const rows=computed(()=>{
  const node=target.value
  if(isolated.value?.contentId||!node||!selection.value.length||items.value.some(row=>row.node.id===node.id))return items.value
  return [{node,depth:0,outside:true},...items.value]
})
const sidebarContent=ref<HTMLElement>()
watch([selection,panel,mobile,engine],()=>{
  sidebarContent.value?.querySelector('.part-row.current')?.scrollIntoView({block:'nearest'})
},{flush:'post'})
function toggleGroup(id:string){
  if(expanded.value.has(id))expanded.value.delete(id)
  else expanded.value.add(id)
}
function focusObject(id:string){
  const e=engine.value
  if(!e)return
  if(layer.value==='ids')mobile.value=false
  else choose(id)
  const box=e.scene.bounds(id,'physical')
  const cut=e.clipping.current
  if(cut&&cut===slice.value&&(box.min[2]>=cut.max||box.max[2]<=cut.min)){
    setRange(Math.min(lo.value,Math.floor(box.min[2]/10)),Math.max(hi.value,Math.ceil(box.max[2]/10)))
  }
  e.camera.frame(box,1.35)
}
const room=computed(()=>rooms.value.find(r=>r.id===focus.value))
const connections=computed(()=>scene.value?.plan.connections.filter(p=>!focus.value||p.roomRef===focus.value)??[])
const pins=computed<Pin[]>(()=>{
  if(!(layer.value==='access'?accessLabels.value:labels.value)||root.value||selection.value.length||activeSheet.value)return []
  if(layer.value==='connections')return connections.value.map(p=>({
    id:p.id,at:[p.x*10,p.y*10,p.z*10],title:text(p.name),detail:'Z '+Math.round(p.z*10)/10+' '+ui.value.units
  }))
  return rooms.value.filter(r=>!focus.value||r.id===focus.value).map(r=>{
    const n=nodes.value.get(r.id)!
    return {id:r.id,at:r.labelAt?[r.labelAt[0]*10,r.labelAt[1]*10,r.floor*10]:[n.at[0]+n.size[0]/2,n.at[1]+n.size[1]/2,r.floor*10],title:text(r.name),detail:area(r.areaM2)}
  })
})
const delivery=ref(page==='storage06')
const selectedRoom=computed(()=>target.value?.role==='room'?target.value.id:focus.value)
const scope=computed(()=>target.value?.role==='room'?undefined:target.value?.id??root.value)
const hidden=shallowRef<string[]>([])
function hideNode(id:string){
  hidden.value=hidden.value.includes(id)?hidden.value.filter(v=>v!==id):[...hidden.value,id]
  engine.value?.scene.hide(hidden.value)
}
function csv(){
  if(!scene.value)return
  const title=text(target.value?.name??room.value?.name??plan.name)
  download(title,[headings(ui.value),...schedule(scene.value,scope.value??selectedRoom.value,hidden.value,text)])
}
const lenses=[...architecturalLenses,...furnitureLenses]
function hasMotion(node:SceneNode):boolean{
  return !!node.motion||!!node.children?.some(hasMotion)
}
const accessZones=computed(()=>{
  void sceneVersion.value
  const e=engine.value,models=data.value?.models
  if(layer.value!=='access'||!e?.scene.index||!models)return []
  const zones=furnitureAccess(e.scene.index,focus.value)
  for(const {id,modelRef} of foldables.value){
    const body=e.scene.body(id,'design')
    const other=buildFurnitureScene(models[open.value?modelRef:modelRef+'-open']).roots[0]
    const closed=open.value?{...body,size:other.size}:body
    const depth=open.value?body.size[1]:other.size[1]
    for(const zone of unfoldedAccess(closed,depth))zones.push({...zone,owner:id})
  }
  return zones
})
const {filtered,selected:accessObjects,owner:accessOwner,overlaps,shown:shownZones,traces:accessTraces,gaps,filter:filterAccess,pick:pickAccess}=
  useAccess(engine,accessZones,selection,focus,ui)
const accessTitle=computed(()=>{
  const node=nodes.value.get(accessOwner.value)
  if(!node)return ''
  const object=nodes.value.get(node.instanceId??'')
  return object&&object!==node?text(object.name)+' · '+text(node.name):text(node.name)
})
const lensIds=computed(()=>{
  const list=['dimensions','ids']
  if(root.value){
    if(model.value)list.push('fastenings','assembly')
    if(model.value&&!sheet.value)list.push('opening')
    if(isolated.value?.children)list.push('collisions')
  }else{
    list.push('architecture')
    if(!focus.value&&rooms.value.length>1)list.push('rooms')
    if(scene.value?.plan.furniture.some(f=>!focus.value||f.roomRef===focus.value))list.push('furniture')
    if(!sheet.value&&(foldables.value.length||scene.value?.roots.some(n=>
      n.modelId&&(!focus.value||n.roomId===focus.value)&&hasMotion(n))))list.push('access')
    if(connections.value.length)list.push('connections')
    list.push('collisions')
  }
  return list
})
const lensNames=computed(()=>Object.fromEntries([...lenses.map(l=>l.id),'walls','openings','water','pets','tech','light','decor','custom'].map(key=>[key,ui.value[key]])))
const slice=shallowRef<Cut>()
const levelName=ref('')
const lo=ref(0),hi=ref(1350)
const noteName=ref(''),noteBox=ref([0,0,0,500,500,500]),editIndex=ref(-1)
const mismatch=computed(()=>!!data.value&&(params.value.has('checksum')&&data.value.hash!==params.value.get('checksum')||
  params.value.has('revision')&&params.value.get('revision')!==revision))
const reviewUrl=computed(()=>{
  const address=revisionUrl(context,data.value?.hash??'')
  if(open.value)address.searchParams.set('unfolded','1')
  if(['access','architecture'].includes(layer.value))address.searchParams.set('lens',layer.value)
  if(selection.value[0]&&nodes.value.has(selection.value[0]))address.searchParams.set('selected',selection.value[0])
  address.hash=url.value.hash||(root.value?'item-'+root.value:focus.value?'room-'+focus.value:'')
  return address.href
})
function update(){
  if(!data.value)return
  try{
    const parameters=page==='demo/plan'?{width:width.value,depth:depth.value}:undefined
    scene.value=data.value.scene(open.value,parameters)
    problem.value=''
  }catch(error){fail(error)}
}
let pending=0
async function load(){
  const ticket=++pending
  problem.value=''
  try{
    const project=await loadProject(context)
    if(ticket!==pending)return
    const next=project.scene(open.value)
    data.value=project
    scene.value=next
    sync()
  }catch(error){if(ticket===pending)fail(error)}
}
function fail(error:unknown){
  problem.value=String(error)
  console.error(error)
}
function sync(){
  url.value=new URL(location.href)
  const state=current.value
  panel.value=state.panel==='pose'?'overview':state.panel??'overview'
  hidden.value=[]
  query.value=''
  expanded.value.clear()
  selectionChanged(state.selected?[state.selected]:[])
  mobile.value=url.value.hash==='#schemes'
  const unfolded=unfoldedRequested()||!!project.guides&&sheet.value?.figures[state.figure??0]?.study===project.guides.presentation.unfolded.study
  if(open.value!==unfolded){open.value=unfolded;update()}
  lo.value=0;hi.value=1350
  slice.value=state.root?undefined:{axis:'z',min:0,max:13500}
  if(state.slice)setRange(...state.slice)
}
function jump(hash:string,selected?:string){
  const next=new URL(location.href)
  for(const key of ['model','part','lens','view','selected','sheet','room'])next.searchParams.delete(key)
  if(selected){
    next.searchParams.set('selected',selected)
    next.searchParams.delete('page')
  }
  next.hash=hash
  if(next.href===location.href)return
  const picked=selection.value[0]
  history.replaceState({...history.state,picked:picked&&nodes.value.has(picked)?picked:undefined},'',location.href)
  history.pushState({design:true},'',next)
  sync()
}
function chooseMethod(key:string){
  const next=new URL(location.href)
  next.searchParams.set('model',key)
  history.pushState({design:true},'',next)
  sync()
}
function show(id:string){
  const node=nodes.value.get(id)
  if(!node)return
  jump(node.role==='room'?'room-'+id:'item-'+id)
}
function locate(){
  if(target.value&&targetRoom.value)jump(focus.value?'plan':'room-'+targetRoom.value,target.value.id)
}
function back(){
  if(history.state?.design)return history.back()
  if(!url.value.hash&&project.defaults?.[page]){
    location.href=base
    return
  }
  if(root.value||focus.value||url.value.hash||params.value.has('model'))jump('')
  else if(page!=='index')location.href=base
}
function choose(id:string){
  if(!engine.value||isolated.value?.contentId)return
  if(id&&hidden.value.length){
    const path=engine.value.scene.index!.path(id)
    hidden.value=hidden.value.filter(h=>!path.includes(h))
    engine.value.scene.hide(hidden.value)
  }
  if(layer.value==='access'&&filtered.value&&id)pickAccess([],id)
  else if(layer.value==='ids'&&id)engine.value.selection.pick(id,true)
  else engine.value.selection.select(id?[id]:[])
  mobile.value=false
}
function selectionChanged(ids:string[]){
  selection.value=ids.map(id=>nodes.value.get(id)?.contentId??id)
  const id=selection.value[0]
  if(id)for(const key of engine.value?.scene.index?.path(id).slice(0,-1)??[])expanded.value.add(key)
  if(id?.startsWith('local-note-')){
    const i=Number(id.slice('local-note-'.length))
    if(notes.items[i]){editNote(notes.items[i],i);setPanel('notes')}
  }
}
function changeLens(value:string){
  layer.value=value
  if(value==='connections'&&!root.value)panel.value='overview'
  if(['opening','access'].includes(value)&&extraPanels.value.includes(panel.value))panel.value='overview'
}
function ready(e:DesignEngine){
  engine.value=e
  sceneVersion.value++
  if(e.selection.ids.length)selectionChanged(e.selection.ids)
  if(!notes.readable||!levels.readable)status.value=ui.value.dataError
}
function switchSofa(){
  const next=new URL(location.href)
  if(['access','architecture'].includes(layer.value))next.searchParams.set('lens',layer.value)
  else next.searchParams.delete('lens')
  if(project.legacyOpen)next.searchParams.delete(project.legacyOpen.key)
  next.searchParams.delete('unfolded')
  if(!open.value)next.searchParams.set('unfolded','1')
  history.replaceState(history.state,'',next)
  sync()
}
function setRange(low=lo.value,high=hi.value){
  if(!validLevel({lo:low,hi:high,name:''}))return
  lo.value=low;hi.value=high
  slice.value={axis:'z',min:low*10,max:high*10}
}
function removeLevel(i:number){
  if(!levels.save(levels.items.filter((_,index)=>i!==index)))status.value=ui.value.dataError
  else levelList.value=levels.items
}
function saveLevel(){
  if(!levelName.value.trim())return
  if(!levels.save([...levels.items,{name:levelName.value,lo:lo.value,hi:hi.value}]))status.value=ui.value.dataError
  else{levelList.value=levels.items;levelName.value=''}
}
function dragNote(id:string,delta:Vec3){
  const i=Number(id.slice('local-note-'.length))
  const next=notes.items.slice()
  if(!next[i])return
  next[i]={...next[i],box:next[i].box.map((n,k)=>Math.round(n*10+delta[k%3])/10)}
  if(!notes.save(next)){status.value=ui.value.dataError;return}
  if(editIndex.value===i)editNote(next[i],i)
  noteList.value=notes.items
}
function saveNote(remove=false){
  const next=notes.items.slice()
  const value={name:noteName.value.trim(),box:[...noteBox.value]}
  if(remove&&editIndex.value>=0)next.splice(editIndex.value,1)
  else if(editIndex.value>=0)next[editIndex.value]=value
  else next.push(value)
  if(!notes.save(next)){status.value=ui.value.dataError;return}
  noteList.value=notes.items;editIndex.value=-1;noteName.value=''
}
function editNote(note:Note,i:number){editIndex.value=i;noteName.value=note.name;noteBox.value=[...note.box]}
function setPanel(key:string){
  if(key==='robot'&&root.value&&project.guides){jump(project.guides.presentation.robotRoute);mobile.value=true;return}
  if(['opening','access'].includes(layer.value)&&extraPanels.value.includes(key))viewer.value?.lens('none')
  panel.value=key
  mobile.value=true
}
function view(value:View){viewer.value?.orient(value)}
const shareStatus=ref('')
let shareTimer:number|undefined
async function share(){
  window.clearTimeout(shareTimer)
  try{
    await navigator.clipboard.writeText(reviewUrl.value)
    shareStatus.value=ui.value.copied
    shareTimer=window.setTimeout(()=>{shareStatus.value=''},2200)
  }catch{shareStatus.value=reviewUrl.value}
}
watch([reviewUrl,()=>language.locale],()=>{shareStatus.value=''})
function keydown(e:KeyboardEvent){
  if(e.key!=='Escape'||e.defaultPrevented)return
  if(document.querySelector('dialog:modal'))return
  if(mobile.value)mobile.value=false
  else if(selection.value.length)choose('')
  else back()
}
// Прежняя ссылка на выкатную платформу показывает её в открытом положении.
watch([engine,()=>current.value.openRef],([e,id],_,cleanup)=>{
  if(!e||!id)return
  const before=e.motion.progress(id)
  e.motion.move(id,1)
  cleanup(()=>e.motion.move(id,before))
},{flush:'post'})
// Сохранённые ссылки на ракурсы открывают обзор с заданной камерой.
watch([engine,current],async([e,state],_,cleanup)=>{
  if(!e||state.panel!=='pose'||!state.root)return
  const cameras=project.guides?.cameras[state.root]
  const camera=cameras?.[state.preset??0]??cameras?.[0]
  if(!camera)return
  await nextTick()
  if(current.value!==state||engine.value!==e)return
  const previous=e.camera.snapshot()
  cleanup(()=>e.camera.restore(previous))
  e.camera.setView('front')
  e.camera.orbit(camera.a*Math.PI/180,camera.b)
  e.camera.fit(undefined,1.25)
})
watch([engine,activeSheet,()=>current.value.figure,scene,()=>language.locale],async([e,page,i,document],_,cleanup)=>{
  if(!e||!page||i===undefined||!document||!project.guides)return
  // Снимаем настройки листа до перехода Viewer, применяем новые после перехода.
  let active=true
  cleanup(()=>{active=false})
  await nextTick()
  if(!active||!e.scene.index)return
  const {index,hidden,spread}=e.scene
  const camera=e.camera.snapshot(),cut=e.clipping.current,style=e.renderer.style,moves=e.motion.snapshot()
  cleanup(()=>{
    traces.value=[]
    if(e.scene.index!==index)return
    e.scene.hide(hidden)
    e.scene.region(page.figures[i].target?undefined:page.room)
    e.scene.layers()
    e.scene.offsets(new Map())
    e.scene.explode(spread)
    e.motion.restore(moves)
    e.clipping.set(cut)
    e.renderer.setStyle(style)
    e.camera.restore(camera)
  })
  e.motion.reset()
  e.scene.explode(0)
  traces.value=configureFigure(e,document,project.guides,page,i,language)
  const height=workspace.value?.clientHeight
  if(height)e.camera.zoom(Math.max(.65,Math.min(1,(height-146)*1.12/height)))
})
watch([width,depth],update)
watch(()=>language.locale,()=>{status.value=''})
onMounted(()=>{
  if(catalog.value!=='hardware')void load()
  window.addEventListener('popstate',sync)
  window.addEventListener('hashchange',sync)
  window.addEventListener('keydown',keydown)
})
onBeforeUnmount(()=>{
  pending++
  window.clearTimeout(shareTimer)
  window.removeEventListener('popstate',sync)
  window.removeEventListener('hashchange',sync)
  window.removeEventListener('keydown',keydown)
})
</script>

<template>
  <component :is="context.navigation" :base="base" :section="catalog??'plan'" :room="focus" :revision="revision">
    <template #actions>
      <div v-if="data&&page!=='demo/plan'&&(!catalog||root)" class="revision-action">
        <button class="review-link" :aria-label="ui.link" :title="data.hash" @click="share">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l2-2"/></svg>
          <span>{{ui.link}}</span>
        </button>
        <output v-if="shareStatus" @click="shareStatus=''">{{shareStatus}}</output>
      </div>
    </template>
  </component>
  <div v-if="problem||mismatch||current.error&&scene" role="alert" class="project-alert">
    {{problem|| (mismatch?ui.mismatch:ui.missing+' · '+current.error)}}
    <button v-if="problem" @click="load">{{ui.retry}}</button>
  </div>
  <Catalog v-if="catalog==='hardware'" hardware :context="context" :method="current.method"
    @choose-method="chooseMethod" @back="back" @error="fail"/>
  <div v-else-if="!scene||!rootScene" class="loading" role="status">{{problem?'':ui.loading}}</div>
  <Catalog v-else-if="!root&&catalog==='furniture'" :hardware="false"
    :context="context" :scene="scene" @open="show" @back="back" @error="fail"/>
  <main v-else class="workspace" :class="{expanded:mobile}">
    <aside id="project-sidebar" :key="focus" class="sidebar">
      <div class="project-heading">
        <div class="meta">
          <button v-if="root||focus||page!=='index'" class="primary" @click="back">
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 12H4m7-7-7 7 7 7"/>
            </svg>
            {{ui.back}}
          </button>
          <span>{{ui.draft}} · {{revision}}</span>
          <button class="mobile quiet" :aria-label="ui.close" @click="mobile=false">×</button>
        </div>
        <h1>{{root?text(nodes.get(root)!.name):room?text(room.name):page==='demo/plan'?text(plan.name):ui.layout}}</h1>
        <p v-if="isolated?.contentId" class="content-kind">{{ui.content}}</p>
        <p v-else-if="isolated">{{size(isolated)}}
          <small v-if="engine?.scene.index?.nodes.has(isolated.id)"> · {{ui.floor}} {{engine.scene.bounds(isolated.id).min[2]/10}} {{ui.units}}</small>
        </p>
        <p v-else-if="room">{{area(room.areaM2)}}</p>
        <p v-else>{{t('rooms',{count:rooms.length})}} · {{total}}</p>
      </div>
      <div class="side-tabs">
        <button v-for="key in tabs" :key="key"
          :data-panel="key" :aria-pressed="panel===key" @click="setPanel(key)">{{ui[key]}}</button>
      </div>
      <section :key="panel" ref="sidebarContent" class="side-scroll">
        <nav v-if="breadcrumbs.length>1" class="crumbs" :aria-label="ui.structure">
          <button v-for="key in breadcrumbs" :key="key" :aria-current="key===target?.id?'step':undefined"
             @click="root&&!engine?.scene.index?.path(key).includes(root)?show(key):choose(key)">{{text(nodes.get(key)!.name)}}</button>
        </nav>
        <dl v-if="panel==='overview'&&isolated?.contentId" class="content-dimensions">
          <div v-for="(key,i) in ['width','depth','height']" :key="key">
            <dt>{{ui[key]}}</dt><dd>{{(isolated.size[i]/10).toLocaleString(language.locale)}} {{ui.units}}</dd>
          </div>
        </dl>
        <div v-if="panel==='overview'&&!activeSheet&&!selection.length&&isolated?.instanceId&&targetRoom" class="part-actions">
          <button data-locate @click="locate">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
            {{ui.context}}
          </button>
        </div>
        <template v-if="panel==='assumptions'&&model">
          <div class="meta">
            <h2>{{ui.assumptions}} ({{model.project.assumptions.length}})</h2>
            <small>{{ui.source}} · {{model.project.revision}}</small>
          </div>
          <ol class="assumptions">
            <li v-for="(item,i) in model.project.assumptions" :key="i">{{text(item)}}</li>
          </ol>
        </template>
        <template v-if="showTree&&root">
          <p v-if="description">{{text(description)}}</p>
          <h2>{{ui.structure}}</h2>
        </template>
        <template v-if="showTree">
          <div v-if="layer==='connections'" class="connection-list">
            <button v-for="point in connections" :key="point.id" @click="choose(point.id)">{{text(point.name)}} · Z {{Math.round(point.z*10)/10}} {{ui.units}}</button>
          </div>
          <input v-model="query" class="search" type="search" :placeholder="root||focus?ui.findObject:ui.find" :aria-label="ui.search">
          <button v-if="hidden.length" @click="hidden=[];engine?.scene.hide([])">{{ui.show}}</button>
          <section v-if="hasSofa" class="room-interactions" aria-labelledby="room-interactions-title">
            <h2 id="room-interactions-title" class="group-heading">{{ui.interactions}}</h2>
            <button data-sofa @click="switchSofa">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4M3 18v-6a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v6ZM5 18v2m14-2v2"/></svg>
              {{open?ui.day:ui.night}}
            </button>
          </section>
        </template>
        <template v-if="roomLinks.length">
          <h2 class="group-heading">{{ui.rooms}}</h2>
          <button v-for="r in roomLinks" :key="r.id" class="room-link" :data-room="r.id" @click="show(r.id)">
            <i :style="{background:'#'+nodes.get(r.id)?.color?.toString(16).padStart(6,'0')}">{{r.id.padStart(2,'0')}}</i>
            <span>{{text(r.name)}}</span><small>{{area(r.areaM2)}}</small>
          </button>
        </template>
        <template v-for="({node,depth:indent,group,outside},i) in rows" :key="node.id">
          <h2 v-if="group&&group!==rows[i-1]?.group" class="group-heading" :data-layer="group">{{ui[group]}}</h2>
          <div class="part-row"
            :class="{chosen:selection.includes(node.id),current:node.id===selection[0],outside}">
            <div class="part-line" :style="{paddingLeft:Math.min(4,indent)*11+'px'}">
              <input v-if="!outside&&root" type="checkbox" :aria-label="ui.visible+' · '+text(node.name)" :checked="!hidden.includes(node.id)" @change="hideNode(node.id)">
              <component :is="outside?'div':'button'" class="part-name" :data-node="outside?undefined:node.id"
                :aria-pressed="outside?undefined:selection.includes(node.id)" @click="!outside&&choose(node.id)">
                <strong v-if="outside">{{ui.selected}} · </strong><strong v-if="node.id===selection[0]&&node.number">{{node.number}} · </strong>{{text(node.name)}}
                <small v-if="node.contentId" class="content-kind">{{ui.content}}</small>
                <small>{{size(node)}}</small>
                <small v-if="node.id===selection[0]&&engine?.scene.index?.nodes.has(node.id)">{{ui.floor}} · {{engine.scene.bounds(node.id).min[2]/10}} {{ui.units}}</small>
              </component>
              <div class="part-tools" role="group" :aria-label="text(node.name)">
                <button data-focus :title="ui.focusObject" :aria-label="ui.focusObject+' · '+text(node.name)" @click="focusObject(node.id)">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></svg>
                </button>
                <button data-isolate :disabled="node.id===root||node.id===focus" :title="node.role==='room'?ui.openRoom:ui.isolate"
                  :aria-label="(node.role==='room'?ui.openRoom:ui.isolate)+' · '+text(node.name)" @click="show(node.id)">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5M14 3h7v7m0-7L10 14"/></svg>
                </button>
                <button v-if="!node.contentId" :disabled="outside||!node.children?.length||!!query.trim()" :aria-expanded="node.children?.length?expanded.has(node.id):undefined"
                  :title="expanded.has(node.id)?text('Свернуть'):text('Раскрыть')"
                  :aria-label="(expanded.has(node.id)?text('Свернуть'):text('Раскрыть'))+' · '+text(node.name)" @click="toggleGroup(node.id)">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
                </button>
              </div>
            </div>
            <div v-if="node.id===selection[0]" class="part-actions">
              <button v-if="node.instanceId&&targetRoom" data-locate @click="locate">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
                {{focus?ui.floorplan:ui.context}}
              </button>
              <button v-if="parentNode&&node.id!==root" :title="ui.up" @click="engine?.selection.parent()">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 19H9V5m-6 6 6-6 6 6"/></svg>
                {{ui.select}} · {{text(parentNode.name)}}
              </button>
              <button @click="choose('')">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12m0-12L6 18"/></svg>
                {{ui.clear}}
              </button>
            </div>
          </div>
        </template>
        <p v-if="showTree&&!items.length&&!roomLinks.length">{{t('empty')}}</p>
        <GuidePanel v-if="extraPanels.includes(panel)&&project.guides&&engine" :key="panel+(root??focus??'')+(current.preset??0)"
          :guides="project.guides" :engine="engine" :scene="scene" :panel="panel" :unit="isolated" :selected="target" :preset="current.preset"
          :text="text" :ui="ui" @select="choose" @view="view" @traces="traces=$event"/>
        <template v-if="panel==='levels'&&!root">
          <h2>{{ui.cut}}</h2>
          <div class="action-row">
            <label>{{ui.from}} <input v-model.number="lo" type="number" min="0" max="2700" @change="setRange()"></label>
            <label>{{ui.to}} <input v-model.number="hi" type="number" min="0" max="2700" @change="setRange()"></label>
          </div>
          <input v-model.number="lo" type="range" min="0" :max="hi" :aria-label="ui.from" @input="setRange()">
          <input v-model.number="hi" type="range" :min="lo" max="2700" :aria-label="ui.to" @input="setRange()">
          <div class="action-row">
            <button v-for="(range,i) in [[0,1350],[0,2700],[1350,2550],[2110,2700]]" :key="i" @click="setRange(range[0],range[1])">{{range.join(' – ')}}</button>
            <button v-for="preset in project.guides?.levels" :key="String(preset[0])" @click="setRange(Number(preset[1]),Number(preset[2]))">{{text(String(preset[0]))}}</button>
          </div>
          <h3>{{ui.myRanges}}</h3>
          <p>{{ui.rangeHelp}}</p>
          <input v-model="levelName" :placeholder="ui.rangeName" :aria-label="ui.rangeName">
          <button :disabled="!levelName.trim()" @click="saveLevel">{{ui.save}} {{lo}}–{{hi}} {{ui.units}}</button>
          <div v-for="(item,i) in levelList" :key="i" class="action-row">
            <button @click="setRange(item.lo,item.hi)">{{item.name}} · {{item.lo}}–{{item.hi}}</button>
            <button :aria-label="ui.remove+' '+item.name" @click="removeLevel(i)">×</button>
          </div>
        </template>
        <template v-if="panel==='notes'">
          <h2>{{ui.custom}}</h2><p>{{ui.noteHelp}}</p>
          <button v-for="(note,i) in noteList" :key="i" @click="editNote(note,i)">{{note.name}} · {{ui.edit}}</button>
          <form @submit.prevent="saveNote()">
            <input v-model="noteName" :placeholder="ui.name" :aria-label="ui.name" required>
            <div class="coordinate-grid">
              <label v-for="(axis,i) in ['X₁','Y₁','Z₁','X₂','Y₂','Z₂']" :key="axis">{{axis}}<input v-model.number="noteBox[i]" type="number" step=".1" required></label>
            </div>
            <button class="primary" :disabled="!validNote({name:noteName,box:noteBox})||!noteName.trim()">{{ui.save}}</button>
            <button v-if="editIndex>=0" type="button" @click="saveNote(true)">{{ui.remove}}</button>
          </form>
        </template>
        <Remarks v-if="panel==='remarks'&&isolated" :key="isolated.id" :root="isolated" :project="project" :nodes="nodes" :ui="ui" :text="text" @select="choose"/>
        <template v-if="activeSheet">
          <h2>{{text(activeSheet.name)}}</h2>
          <div class="action-row">
            <button v-for="(figure,i) in activeSheet.figures" :key="i" :aria-pressed="current.figure===i" @click="jump(sheetHash(activeSheet,i))">{{text(figure.title)}}</button>
          </div>
          <ol v-if="legend.length"><li v-for="marker in legend" :key="marker">{{text(marker)}}</li></ol>
          <p v-for="s in stats" :key="s"><strong>{{s}}</strong></p>
          <p v-for="(detail,i) in activeSheet.notes" :key="i">{{text(detail)}}</p>
        </template>
        <div v-if="panel==='overview'&&(sheet||page==='storage06'||page==='viewer'&&!root&&!focus)" class="sheets">
          <h2 class="group-heading">{{ui.sheets}}</h2>
          <button v-for="(sheet,i) in project.sheets" :key="sheet.id" @click="jump(sheetHash(sheet,0))">{{i+1}} · {{text(sheet.name)}}</button>
        </div>
      </section>
      <footer v-if="activeSheet||!root||status" class="side-foot">
        <div class="action-row">
          <button v-if="activeSheet" data-labels :aria-pressed="sheetLabels" @click="sheetLabels=!sheetLabels;mobile=false">{{ui.labels}}</button>
          <button v-else-if="layer==='access'" data-labels :aria-pressed="accessLabels" @click="accessLabels=!accessLabels;mobile=false">{{ui.labels}}</button>
          <button v-else-if="!root" data-labels :aria-pressed="labels" @click="labels=!labels;mobile=false">{{ui.labels}}</button>
        </div>
        <output v-if="status" @click="status=''">{{status}}</output>
      </footer>
      <div v-if="panel==='overview'" class="export-actions" role="group" :aria-label="ui.exports">
        <button data-print @click="delivery=true">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1"/></svg>
          {{ui.print}}
        </button>
        <button data-csv @click="csv">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M10 10v10"/></svg>
          {{ui.csv}}
        </button>
        <a data-album :href="project.sheets.length?base+'storage06.html':undefined" :aria-disabled="!project.sheets.length">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/></svg>
          {{ui.drawingSet}}
        </a>
      </div>
    </aside>
    <section ref="workspace" class="workspace-view">
      <DesignViewer ref="viewer" :scene="rootScene" :root="root" :focus="focus" :selected="current.selected" :view="sheet?undefined:current.view"
        :lens-ids="lensIds" :spread-enabled="!!model"
        :locale="language.locale" :translate="text" :lenses="lenses" :names="lensNames" :pins="pins"
        :handle-pick="layer==='access'?pickAccess:undefined"
        :traces="layer==='access'?accessTraces:activeSheet&&!sheetLabels?[]:traces" :slice="slice" :initial-lens="current.lens"
        draggable-layer="custom" @drag="dragNote" @ready="ready" @error="fail" @selection="selectionChanged" @open="show" @back="back" @lens="changeLens">
        <template #lens="{active,engine:stage,selected}">
          <GuidePanel v-if="active==='opening'&&isolated&&project.guides" :key="sceneVersion+':'+isolated.id+':'+(current.preset??0)"
            :guides="project.guides" :engine="stage" :scene="scene" panel="opening" :unit="isolated" :selected="selected"
            :preset="current.preset" :text="text" :ui="ui" @traces="traces=$event"/>
          <FurnitureLens v-if="isolated&&model&&['assembly','fastenings'].includes(active)" :key="sceneVersion+active+isolated.id"
            :active="active" :engine="stage" :selected="selected" :model="model"
            :recipe="project.recipes[model.root.id]" :root="isolated" :ui="ui" :language="language" @error="fail"/>
        </template>
        <template #inspector><span hidden/></template>
        <template #top>
          <section v-if="layer==='access'" class="access-key" data-viewer-control :aria-label="ui.access">
            <div class="access-mode" role="group" :aria-label="ui.travelArea">
              <button data-access="all" :aria-pressed="!filtered" @click="filterAccess(false)">{{ui.allZones}}</button>
              <button data-access="selected" :aria-pressed="filtered" @click="filterAccess(true)">
                {{ui.byObject}}<template v-if="filtered"> · {{accessObjects.size}}</template>
              </button>
              <button v-if="accessOwner" :aria-label="ui.close" @click="accessOwner=''">×</button>
              <button v-else-if="filtered&&accessObjects.size" :aria-label="ui.clear" @click="choose('')">×</button>
            </div>
            <details v-if="accessTitle" class="access-gaps" open>
              <summary>
                <strong>{{accessTitle}}</strong>
                <template v-if="overlaps.length>1"> · {{overlaps.indexOf(accessOwner)+1}}/{{overlaps.length}}</template>
              </summary>
              <small>{{ui.planGaps}}</small>
              <div v-for="g in gaps" :key="g.id" :data-gap="g.id">
                <span>{{text(nodes.get(g.id)!.name)}}</span><b :style="{color:g.color}">{{g.label}}</b>
              </div>
              <span v-if="!gaps.length">{{ui.noNeighbors}}</span>
            </details>
            <div v-else class="access-hint">
              <span v-if="filtered&&!accessObjects.size">{{ui.pickFurniture}}</span>
              <template v-else>
                <span v-if="shownZones.some(zone=>zone.fill)" class="area-key">{{ui.travelArea}}</span>
                <span v-if="shownZones.some(zone=>zone.sliding)" class="slide-key">{{ui.sliding}}</span>
                <span>{{ui.pickZone}}</span>
              </template>
            </div>
          </section>
          <div class="project-nav" data-viewer-control>
            <button v-if="root||focus" class="project-back" :aria-label="ui.back" :title="ui.back" @click="back">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg>
            </button>
            <button class="project-menu" :aria-label="ui.menu" :title="ui.menu" aria-controls="project-sidebar"
              :aria-expanded="mobile" @click="mobile=true">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18M3 12h18M3 19h18"/></svg>
            </button>
          </div>
        </template>
      </DesignViewer>
      <div v-if="page==='demo/plan'" class="demo-tuning">
        <label>{{ui.width}} {{width}}<input v-model.number="width" type="range" min="3400" max="6000" step="50"></label>
        <label>{{ui.depth}} {{depth}}<input v-model.number="depth" type="range" min="2700" max="4800" step="50"></label>
      </div>
    </section>
  </main>
  <DrawingSet v-if="delivery&&data&&scene" :context="context" :data="data" :scene="scene" :root="scope" :room="selectedRoom"
    :hidden="hidden" :album="page==='storage06'||!!current.sheet" :sheet="current.sheet??params.get('sheet')??undefined" @close="delivery=false" @error="fail"/>
</template>
