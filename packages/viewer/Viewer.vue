<script setup lang="ts">
import {computed,nextTick,onUnmounted,onMounted,ref,shallowRef,watch} from 'vue'
import {createDesignEngine,extent,measure,toMm,sub,local,corners,bounds,type Camera,type Cut,type DesignEngine,type DesignScene,type Lens,type Preview,type Style,type Vec2,type Vec3,type View} from '@apartments/design-engine'
import {gestures} from './controls/index.ts'
import {format,label,type Locale} from './localization/index.ts'
import {overlay,traceHits,type Pin,type Trace} from './viewport/index.ts'
import {Toolbar} from './toolbar/index.ts'
import {CollisionPanel} from './lenses/index.ts'
import './style.css'

const props=withDefaults(defineProps<{
  scene:DesignScene,root?:string,focus?:string,selected?:string,view?:View,styleMode?:Style,slice?:Cut,
  locale?:Locale,translate?:(s:string)=>string,lenses?:Lens[],names?:Record<string,string>,initialLens?:string,
  lensIds?:string[],spreadEnabled?:boolean,previewMode?:boolean,
  handlePick?:(owners:string[],hit?:string)=>boolean,
  pins?:Pin[],traces?:Trace[],minimal?:boolean,draggableLayer?:string
}>(),{locale:'ru',translate:(s:string)=>s,lenses:()=>[],names:()=>({}),pins:()=>[],traces:()=>[],spreadEnabled:true})
const emit=defineEmits<{
  drag:[id:string,delta:Vec3],ready:[engine:DesignEngine],selection:[ids:string[]],open:[id:string],back:[],lens:[id:string],error:[error:unknown],point:[p:Vec3]
}>()
const canvas=ref<HTMLCanvasElement>(),notes=ref<HTMLCanvasElement>(),toolbar=ref<InstanceType<typeof Toolbar>>()
const engine=shallowRef<DesignEngine>()
const version=ref(0),ids=shallowRef<string[]>([]),hidden=ref<string[]>([])
const points=shallowRef<Vec3[]>([]),measuring=ref(false),preview=ref(false)
const labels=ref(false),dimensions=ref(true),filter=ref(''),active=ref('none'),message=ref(''),lost=ref(false),failed=ref(false)
const callouts=shallowRef<ReturnType<typeof overlay>>([])
const empty=ref(false)
const omitted=shallowRef(new Set<string>())
const parts=computed(()=>choices.value.filter(n=>n.number&&(n.contentId||!n.children)))
function showLabel(id:string){
  const next=new Set(omitted.value)
  if(next.has(id))next.delete(id)
  else next.add(id)
  omitted.value=next
}
let observer:ResizeObserver|undefined,detach:(()=>void)|undefined
let savedPreview:Camera|undefined,previewSize:Vec2|undefined,lastSize:Vec2=[0,0]
const saved=new Map<string,{camera:Camera,fitSpan:number}>()
let beforePreview:Camera|undefined
let beforeLens:Camera|undefined
const t=(id:string)=>props.names[id]??label(id,props.locale)
const fmt=(n:number)=>format(toMm(n),props.locale)
const size=(v:Vec3)=>v.map(fmt).join(' × ')+' '+t('units')
const index=computed(()=>{void version.value;return engine.value?.scene.index})
const current=computed(()=>index.value?.nodes.get(ids.value[0]??props.root??''))
const contentView=computed(()=>!!index.value?.nodes.get(props.root??'')?.contentId)
const picked=computed(()=>index.value?.nodes.get(ids.value[0]))
const direct=ref(false),denied=ref('')
const mechanisms=computed(()=>{
  const tree=index.value,root=props.root
  if(!tree||!root)return []
  return [...tree.movements.keys()].filter(id=>tree.path(id).includes(root))
})
function mechanism(id:string){
  const tree=index.value
  return tree?.path(id).reverse().find(key=>tree.movements.has(key)&&(active.value!=='opening'||mechanisms.value.includes(key)))
}
const motion=computed(()=>{
  const node=active.value==='opening'?picked.value:current.value
  if(node&&!contentView.value)return mechanism(node.id)
})
const travel=computed(()=>{
  void version.value
  return motion.value&&engine.value?Math.round(engine.value.motion.progress(motion.value)*100):0
})
const blocked=computed(()=>{
  void version.value
  const e=engine.value,id=direct.value?denied.value:motion.value
  if(!e||!id)return ''
  if(e.motion.available(id,e.motion.goal(id)?0:1))return ''
  const list=e.motion.goal(id)?[...index.value!.movements].filter(([key,m])=>m.requires?.includes(id)&&(e.motion.goal(key)||e.motion.progress(key))).map(([key])=>key):
    index.value!.movements.get(id)?.requires??[]
  return list.map(key=>props.translate(index.value!.nodes.get(key)?.name??key)).join(', ')
})
const openSize=computed(()=>{
  void version.value
  if(!current.value||!index.value||!engine.value)return
  const id=current.value.id,e=engine.value
  const parts=index.value.leaves.filter(n=>index.value!.path(n.id).includes(id))
  if(!parts.some(n=>index.value!.path(n.id).some(p=>e.motion.progress(p))))return
  const closed=e.scene.body(id,'design')
  const b=bounds([closed,...parts.map(n=>e.scene.body(n.id))].flatMap(part=>corners(part).map(p=>local(closed,p))))
  return size(sub(b.max,b.min))
})
const presets=computed<Lens[]>(()=>[{id:'none'},{id:'dimensions'},{id:'ids'},...props.lenses,
  {id:'opening',separatePanel:true,accepts:()=>!!mechanisms.value.length},{id:'collisions'}])
const available=computed(()=>{
  const scene=index.value
  return presets.value.filter(item=>item.id==='none'||(
    (!contentView.value||item.id==='dimensions')&&
    (!props.lensIds||props.lensIds.includes(item.id))&&
    (!item.accepts||scene&&item.accepts(scene,props.root))))
})
const canSpread=computed(()=>{
  const tree=index.value
  if(!tree||!props.spreadEnabled||props.previewMode||contentView.value)return false
  if(!props.root)return tree.leaves.length>1&&!tree.leaves.some(n=>n.outline)
  let branch=tree.nodes.get(props.root)
  while(branch?.children?.length===1)branch=branch.children[0]
  return !!branch?.children
})
let registrations:(()=>void)[]=[]
function registerLenses(){
  const e=engine.value
  if(!e)return
  for(const release of registrations)release()
  registrations=presets.value.map(item=>e.lenses.register(item))
  if(e.scene.index)lens(active.value)
}
watch(presets,registerLenses)
watch(available,items=>{
  if(!items.some(item=>item.id===active.value))lens('none')
})
watch(canSpread,enabled=>{
  if(!enabled&&engine.value?.scene.spread)engine.value.scene.explode(0)
})
const layers=computed(()=>[...new Set(index.value?.leaves.flatMap(n=>n.layer?[n.layer]:[])??[])])
const choices=computed(()=>{
  const tree=index.value
  return tree?[...tree.nodes.values()].filter(n=>(!n.contentId||n.contentId===n.id)&&(!props.root||tree.path(n.id).includes(props.root))):[]
})
function redraw(){
  const e=engine.value
  if(!e||!notes.value)return
  if(preview.value){callouts.value=[];return}
  empty.value=!e.scene.visible().length
  callouts.value=overlay(notes.value,e,{
    locale:props.locale,translate:props.translate,points:points.value,dimensions:active.value==='dimensions'&&(contentView.value||dimensions.value),
    labels:active.value==='dimensions'&&!contentView.value&&labels.value,filter:filter.value,omitted:omitted.value,pins:props.pins,traces:props.traces
  })
}
watch([()=>props.locale,()=>props.pins,()=>props.traces,points,labels,dimensions,filter,omitted],redraw,{flush:'post'})
function fit(){
  const e=engine.value
  if(!e)return
  if(preview.value&&savedPreview){e.camera.restore(savedPreview);return}
  if(beforeLens&&props.focus&&e.lenses.active?.regionBodies){
    const points=e.scene.visible().flatMap(item=>corners(item.body))
    for(const guide of e.scene.annotations())points.push(...guide.points)
    if(points.length)return e.camera.frame(bounds(points),1.25)
  }
  const key=props.root??props.focus
  e.camera.fit(key,props.root?1.38:props.focus?1.28:1.18)
}
function orient(view:View){
  if(!engine.value||engine.value.lenses.active?.fixedView)return
  engine.value.camera.setView(view)
  if(view==='free')engine.value.camera.setProjection('perspective')
  if(preview.value&&savedPreview){
    savedPreview={...engine.value.camera.snapshot(),target:[0,0,0],span:savedPreview.span}
  }
  fit()
}
function restoreView(){
  if(!beforeLens)return
  engine.value?.camera.restore(beforeLens)
  beforeLens=undefined
}
function lens(id:string){
  const e=engine.value
  if(!e)return
  if(!available.value.some(item=>item.id===id))id='none'
  restoreView()
  e.lenses.activate(id)
  active.value=id
  direct.value=id==='opening'
  denied.value=''
  message.value=''
  emit('lens',id)
  const initial=e.lenses.active?.fixedView??e.lenses.active?.initialView
  // Сначала закрываем предыдущую панель, которая может восстановить свой ракурс.
  if(initial||props.focus&&e.lenses.active?.regionBodies)void nextTick(()=>{
    if(engine.value!==e||active.value!==id||beforeLens)return
    beforeLens=e.camera.snapshot()
    if(initial){
      e.camera.setProjection('orthographic')
      e.camera.setView(initial)
    }
    fit()
  })
}
function setLayers(keys:string[]){
  hidden.value=keys
  engine.value?.scene.layers(layers.value.filter(id=>!keys.includes(id)))
}
function goTo(root?:string,focus?:string,restore=false){
  const e=engine.value!
  if(preview.value)usePreview()
  e.scene.isolate(root)
  e.scene.region(focus&&e.scene.index?.nodes.get(focus)?.outline?focus:undefined)
  e.scene.hide([])
  setLayers([])
  e.clipping.set(props.slice)
  e.scene.explode(0)
  e.renderer.setStyle(props.styleMode??(root?'materials':'diagram'))
  e.camera.setProjection('orthographic')
  e.camera.setView(props.view??(root?'iso':'top'))
  const prior=saved.get(root??focus??'')
  if(restore&&prior){
    e.camera.restore(prior.camera)
    // Панель линзы может менять пропорции холста при возврате.
    const ratio=e.camera.fitSpan(root??focus)/prior.fitSpan
    if(ratio!==1)e.camera.restore({...prior.camera,span:prior.camera.span*ratio})
  }else fit()
  points.value=[]
  measuring.value=false
  labels.value=false;filter.value='';omitted.value=new Set()
  e.selection.select(props.selected&&e.scene.index?.nodes.has(props.selected)?[props.selected]:[])
  lens(props.initialLens??'none')
  toolbar.value?.close()
}
function load(scene:DesignScene){
  const e=engine.value
  if(!e)return
  restoreView()
  const same=e.scene.index?.scene.id===scene.id
  const camera=e.camera.snapshot(),moves=e.motion.snapshot(),previous=e.scene.root
  try{
    e.scene.load(scene)
    if(!same)saved.clear()
    version.value++
    goTo(props.root,props.focus)
    if(same){
      if(previous===props.root)e.camera.restore(camera)
      const kept=new Map([...moves].filter(([id])=>e.scene.index!.movements.has(id)))
      for(const [id] of kept)if(e.scene.index!.movements.get(id)?.requires?.some(key=>kept.get(key)!==1))kept.delete(id)
      e.motion.restore(kept)
    }
    failed.value=false
    emit('ready',e)
  }catch(error){emit('error',error);failed.value=!e.scene.index}
}
watch(()=>props.scene,load)
watch(()=>[props.root,props.focus] as const,([root,focus],[from,region])=>{
  const e=engine.value
  if(!e||!e.scene.index)return
  restoreView()
  const key=from??region
  if(!preview.value&&(!key||e.scene.index.nodes.has(key))){
    saved.set(key??'',{camera:e.camera.snapshot(),fitSpan:e.camera.fitSpan(key)})
  }
  goTo(root,focus,true)
})
watch(()=>props.selected,key=>{
  const e=engine.value
  if(e&&(!key||e.scene.index?.nodes.has(key))&&key!==e.selection.ids[0])e.selection.select(key?[key]:[])
})
watch(()=>props.slice,value=>engine.value?.clipping.set(value))
watch(()=>props.view,value=>{if(value)orient(value)})
watch(()=>props.initialLens,value=>{
  if(engine.value?.scene.index)lens(value??'none')
})
function select(id:string,multiple=false){
  if(!id)return engine.value?.selection.select([])
  if(multiple||active.value==='ids')engine.value?.selection.pick(id,true)
  else engine.value?.selection.select([id])
}
function pick(at:Vec2,multiple:boolean,touch:boolean){
  const e=engine.value!
  if(toolbar.value?.close()||preview.value)return
  if(e.renderer.overlay&&!measuring.value){
    const id=e.renderer.pickOverlay(...at,touch?10:2)
    if(id)e.renderer.overlay.pick(id)
    return
  }
  const hit=e.renderer.pick(...at)
  const p=measuring.value&&e.camera.snapshot().view==='top'?e.renderer.unproject(...at):hit?.point??e.renderer.unproject(...at)
  if(p)emit('point',p)
  if(measuring.value){
    if(p)points.value=points.value.length===1?[points.value[0],p]:[p]
    return
  }
  if(contentView.value)return
  if(props.handlePick?.(traceHits(notes.value!,e,props.traces,at,touch),hit?.id))return
  if(active.value==='opening'){
    const id=hit&&mechanism(hit.id)
    if(!direct.value)e.selection.select(id?[id]:[])
    else if(id)toggle(id)
    return
  }
  if(!hit)return e.selection.select([])
  const before=e.selection.ids[0]
  e.selection.pick(hit.id,multiple||active.value==='ids')
  if(active.value==='none'&&before===hit.id&&motion.value)toggle()
}
function toggle(id=motion.value){
  const e=engine.value
  if(!e||!id||props.previewMode||!['none','opening'].includes(active.value))return
  denied.value=e.motion.move(id,e.motion.goal(id)?0:1,true)?'':id
}
function resetOpening(){
  const e=engine.value!
  for(const id of mechanisms.value){
    if(e.motion.goal(id)||e.motion.progress(id))e.motion.move(id,0)
  }
  denied.value=''
}
function framePreview(){
  const e=engine.value!
  const [w,h]=previewSize??[10000,10000]
  const span=Math.max(w/e.renderer.aspect,h)
  const current=e.camera.snapshot()
  const zoom=savedPreview?current.span/savedPreview.span:1
  savedPreview={...current,target:[0,0,0],span}
  e.camera.restore({...savedPreview,span:span*zoom,target:current.target})
}
function usePreview(value?:Preview,dimensions?:Vec2){
  const e=engine.value!
  if(value){
    if(!preview.value){
      beforePreview=e.camera.snapshot()
      e.camera.setProjection('orthographic')
      e.camera.setView('iso')
      e.camera.restore({...e.camera.snapshot(),target:[0,0,0]})
      preview.value=true
    }
    previewSize=dimensions
    framePreview()
  }else if(preview.value){
    preview.value=false
    if(beforePreview)e.camera.restore(beforePreview)
    beforePreview=undefined
    savedPreview=undefined;previewSize=undefined;lastSize=[0,0]
  }
  e.renderer.preview(value)
}
function escape(){
  if(toolbar.value?.close())return
  if(props.previewMode){emit('back');return}
  if(measuring.value){measuring.value=false;points.value=[]}
  else if(preview.value||active.value!=='none')lens('none')
  else if(ids.value.length)engine.value?.selection.select([])
  else emit('back')
}
function measureMode(){
  if(preview.value)return
  measuring.value=!measuring.value;points.value=[]
}
async function copy(){
  try{await navigator.clipboard.writeText(ids.value.join('\n'));message.value=t('copied')}
  catch{message.value=ids.value.join(', ')}
}
function resize(){
  const el=canvas.value,e=engine.value
  if(!el||!e||!el.clientHeight||!el.clientWidth)return
  const next:Vec2=[el.clientWidth,el.clientHeight]
  if(next[0]===lastSize[0]&&next[1]===lastSize[1])return
  const [w,h]=lastSize
  lastSize=next
  const target=props.root??props.focus
  const span=w&&h&&!preview.value&&e.scene.index?e.camera.fitSpan(target):0
  e.renderer.resize()
  if(preview.value){framePreview();return}
  if(span){
    const pose=e.camera.snapshot()
    e.camera.restore({...pose,span:pose.span*(e.camera.fitSpan(target)/span)})
  }
}
onMounted(()=>{
  try{
    const e=createDesignEngine({canvas:canvas.value,ownsCanvas:true,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches})
    engine.value=e
    registerLenses()
    e.on('selectionChange',change=>{
      ids.value=change.ids
      message.value=''
      if(change.reason!=='removed')emit('selection',change.ids)
    })
    for(const type of ['viewChange','motionChange','cameraChange'] as const)e.on(type,()=>version.value++)
    e.on('frame',redraw)
    e.on('contextChange',change=>{lost.value=change.reason==='lost'})
    detach=gestures(canvas.value!,e,pick,{
      canDrag:id=>!!props.draggableLayer&&active.value==='none'&&!measuring.value&&e.scene.index?.nodes.get(id)?.layer===props.draggableLayer,
      drag:(id,delta)=>emit('drag',id,delta),fit
    })
    observer=new ResizeObserver(resize)
    observer.observe(canvas.value!)
    resize()
    load(props.scene)
  }catch(error){failed.value=true;emit('error',error)}
})
onUnmounted(()=>{
  observer?.disconnect()
  detach?.()
  engine.value?.dispose()
  engine.value=undefined
})
defineExpose({engine,orient,fit,lens,select,setLayers,usePreview})
</script>

<template>
  <div class="dv" :data-preview="preview" :data-split="previewMode||preview||engine?.lenses.active?.separatePanel" @keydown.esc.stop.prevent="escape">
    <canvas ref="canvas" @keydown.m.prevent="measureMode" @keydown.v.prevent="measuring=false;points=[]"  class="dv-canvas" :class="{measuring}" tabindex="0" :aria-label="t('canvas')"
      @keydown.enter.prevent="picked&&emit('open',picked.id)" @keydown.space.prevent="toggle()"/>
    <canvas ref="notes" class="dv-overlay" aria-hidden="true" :hidden="preview"/>
    <div v-if="lost||failed||empty" class="dv-state" role="status">{{t(lost?'lost':failed?'unavailable':'empty')}}</div>
    <button v-for="c in callouts" :key="c.id" class="dv-callout" :class="{active:c.active,muted:ids.length&&!c.active,compact:c.compact}"
      :style="{left:c.x+'px',top:c.y+'px'}" :title="translate(c.name)" :aria-label="c.number+' · '+translate(c.name)+' · '+size(c.size)" @click="select(c.id)">
      <strong>{{c.compact?c.number:c.number+' · '+translate(c.name)}}</strong><small v-if="!c.compact">{{size(c.size)}}</small>
    </button>
    <template v-if="engine&&index&&!minimal">
      <div class="dv-zoom">
        <button :aria-label="t('farther')" @click="engine.camera.zoom(.8)">−</button>
        <button :aria-label="t('closer')" @click="engine.camera.zoom(1.25)">+</button>
        <button :aria-label="t('fit')" @click="fit">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/></svg>
        </button>
      </div>
      <div v-if="measuring" class="dv-measure" role="status">
        <span v-if="points.length<2">{{t('selectTwo')}} · {{points.length}}/2</span>
        <span v-else>{{fmt(measure(points[0],points[1]).distance)}} {{t('units')}}</span>
        <button :aria-label="t('close')" @click="measureMode">×</button>
      </div>
      <slot name="top" :engine="engine" :lenses="available"/>
      <section v-if="(active!=='none'&&!contentView&&!engine.lenses.active?.layers)||preview||previewMode" class="dv-lens" :class="{'dv-dimensions':active==='dimensions'}" :aria-label="t(active)">
        <div class="dv-heading"><strong>{{t(active)}}</strong><button v-if="!previewMode" :aria-label="t('close')" @click="lens('none')">×</button></div>
        <template v-if="active==='dimensions'">
          <label><input v-model="dimensions" type="checkbox">{{t('dimensions')}}</label>
          <label><input v-model="labels" type="checkbox">{{t('labels')}}</label>
          <template v-if="labels">
            <small v-if="picked&&callouts[0]?.compact" role="status">{{picked.number}} · {{translate(picked.name)}} · {{size(picked.size)}}</small>
            <input v-model="filter" type="search" :placeholder="t('filter')" :aria-label="t('filter')">
            <details @toggle="redraw">
              <summary :aria-label="t('filter')+' · '+(parts.length-omitted.size)+' / '+parts.length" :title="t('filter')">
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 5h18l-7 8v6l-4 2v-8Z"/></svg>
                <span>{{t('filter')}} · {{parts.length-omitted.size}} / {{parts.length}}</span>
              </summary>
              <div class="dv-row">
                <button @click="omitted=new Set()">{{t('show')}}</button>
                <button @click="omitted=new Set(parts.map(p=>p.id))">{{t('hideAll')}}</button>
              </div>
              <label v-for="part in parts" :key="part.id">
                <input type="checkbox" :checked="!omitted.has(part.id)" @change="showLabel(part.id)">
                {{part.number}} · {{translate(part.name)}}
              </label>
            </details>
          </template>
        </template>
        <template v-else-if="active==='ids'">
          <button :disabled="!ids.length" @click="copy">{{t('copy')}} · {{ids.length}}</button>
          <small v-if="message" role="status">{{message}}</small>
        </template>
        <CollisionPanel v-else-if="active==='collisions'" :engine="engine" :locale="locale" :motion="motion" :translate="translate"/>
        <template v-else-if="active==='opening'">
          <div class="dv-options dv-opening-mode" role="group" :aria-label="t('clickMode')">
            <button data-opening-mode="select" :aria-pressed="!direct" @click="direct=false">{{t('selectMode')}}</button>
            <button data-opening-mode="interactive" :aria-pressed="direct" @click="direct=true;denied='';select('')">{{t('interactive')}}</button>
          </div>
          <p v-if="direct||!motion">{{t(direct?'toggleHint':'selectHint')}}</p>
          <template v-if="!direct">
            <select data-mechanism :aria-label="t('selectMotion')" :value="motion??''" @change="select(($event.target as HTMLSelectElement).value)">
              <option value="">{{t('selectMotion')}}</option>
              <option v-for="id in mechanisms" :key="id" :value="id">{{translate(index.nodes.get(id)!.name)}}</option>
            </select>
            <label v-if="motion" class="dv-travel"><span>{{t('travel')}} · {{travel}}%</span>
              <input data-travel type="range" min="0" max="100" :value="travel" :disabled="!!blocked" :aria-label="t('travel')"
                @input="engine.motion.move(motion,($event.target as HTMLInputElement).valueAsNumber/100)">
            </label>
          </template>
          <small v-if="blocked" role="status">{{t('blocked')}} · {{blocked}}</small>
          <div class="dv-row dv-opening-actions">
            <button v-if="!direct&&motion" class="primary" :disabled="!!blocked" @click="toggle()">{{t(engine.motion.goal(motion)?'shut':'open')}}</button>
            <button @click="resetOpening">{{t('reset')}}</button>
            <button v-if="!direct&&motion&&motion!==root" @click="emit('open',motion)">{{t('drawing')}}</button>
          </div>
          <slot v-if="!direct" name="lens" :active="active" :engine="engine" :selected="motion?index.nodes.get(motion):undefined"/>
        </template>
        <slot v-else name="lens" :active="active" :engine="engine" :preview="usePreview" :selected="picked"/>
      </section>
      <Toolbar ref="toolbar" :engine="engine" :version="version" :locale="locale" :lenses="available" :names="names"
        :spread-enabled="canSpread" :preview-mode="previewMode"
        :active="active" :measuring="measuring" :preview="preview" :layers="root?[]:layers" :hidden="hidden"
        @lens="lens" @measure="measureMode" @layers="setLayers" @fit="fit" @view="orient"/>
      <slot name="inspector" :engine="engine" :selected="picked" :version="version" :motion="motion">
        <div class="dv-inspector">
          <select :aria-label="t('part')" :value="ids[0]??''" @change="select(($event.target as HTMLSelectElement).value)">
            <option value="">{{t('part')}}</option>
            <option v-for="item in choices" :key="item.id" :value="item.id">{{translate(item.name)}}</option>
          </select>
          <div v-if="picked" class="dv-row">
            <button @click="engine.selection.parent">{{t('parent')}}</button>
            <button @click="emit('open',picked.id)">{{t('details')}}</button>
          </div>
        </div>
      </slot>
      <div v-if="!preview&&current&&(motion||!$slots.inspector)" class="dv-motion">
        <div v-if="!$slots.inspector">{{size(current.size)}} · {{t('floor')}} {{fmt(extent(engine.scene.body(current.id,'design')).min[2])}} {{t('units')}}</div>
        <template v-if="motion&&active==='none'">
          <div class="dv-row">
            <button data-motion :disabled="!!blocked" @click="toggle()">{{t(engine.motion.goal(motion)?'shut':'open')}}</button>
            <input type="range" min="0" max="100" :disabled="!!blocked" :value="Math.round(engine.motion.progress(motion)*100)"
              :aria-label="t('motion')" @input="engine.motion.move(motion,($event.target as HTMLInputElement).valueAsNumber/100)">
          </div>
          <small v-if="blocked">{{t('blocked')}} · {{blocked}}</small>
          <small v-if="openSize">{{t('openSize')}} · {{openSize}}</small>
        </template>
      </div>
    </template>
  </div>
</template>
