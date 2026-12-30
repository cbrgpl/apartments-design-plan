<script setup lang="ts">
import {computed,ref,shallowRef,watch} from 'vue'
import type {ArchitecturalScene} from 'architectural-plan'
import {createPictures} from '@apartments/viewer'
import FasteningViewer from './FasteningViewer.vue'
import {messages,type Context} from '../project'
import {examples,openFastening} from '../hardware'

const props=defineProps<{hardware:boolean,scene?:ArchitecturalScene,context:Context,method?:string}>()
const emit=defineEmits<{open:[id:string],chooseMethod:[key:string],back:[],error:[cause:unknown]}>()
const {language,project}=props.context
const {text,t}=language
const ui=computed(()=>messages(language.locale))
const query=ref('')
const params=new URLSearchParams(location.search)
const initial=params.get(props.hardware?'group':'room')??''
const group=ref(!props.hardware||['opening','fixed'].includes(initial)?initial:'')
const cards=shallowRef<Record<string,string>>({})
const methods=props.hardware?examples():[]
const chosen=computed(()=>methods.find(m=>m.key===props.method))
const filters=computed(()=>{
  if(props.hardware)return [['',ui.value.allMethods],['opening',ui.value.moving],['fixed',ui.value.fixed]]
  const plan=props.scene?.plan
  const rooms=plan?.rooms.filter(r=>plan.furniture.some(p=>p.roomRef===r.id))??[]
  return [['',ui.value.allFurniture],...rooms.map(r=>[r.id,text(r.name)])]
})
const visible=computed(()=>{
  const q=query.value.trim().toLowerCase()
  if(props.hardware)return methods.filter(m=>{
    if(group.value==='opening'&&!m.moving||group.value==='fixed'&&m.moving)return false
    return [m.name,text(m.name),m.number].join(' ').toLowerCase().includes(q)
  }).map(m=>({key:m.key,name:text(m.name),context:m.number,info:m.moving?ui.value.moving:ui.value.fixed}))
  const scene=props.scene
  if(!scene)return []
  return scene.plan.furniture.filter(p=>!group.value||p.roomRef===group.value).map(p=>{
    const node=scene.roots.find(n=>n.id===p.id)!
    const room=scene.plan.rooms.find(r=>r.id===p.roomRef)!
    return {key:p.id,name:text(p.name),context:text(room.name),info:node.size.map(n=>n/10).join(' × ')+' '+ui.value.units}
  }).filter(c=>[c.name,c.context].join(' ').toLowerCase().includes(q))
})
function filter(id:string){
  group.value=id
  const address=new URL(location.href)
  const key=props.hardware?'group':'room'
  if(id)address.searchParams.set(key,id)
  else address.searchParams.delete(key)
  history.replaceState(history.state,'',address)
}
function show(event:MouseEvent,id:string){
  if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return
  event.preventDefault()
  if(props.hardware)emit('chooseMethod',id)
  else emit('open',id)
}
function link(id:string){
  const address=new URL(location.href)
  address.searchParams.set('model',id)
  return address.href
}
function thumbnail(renderer:ReturnType<typeof createPictures>,method:ReturnType<typeof examples>[number]){
  const demo=openFastening(method.model,method.fastening.id)
  try{
    const [w,h]=demo.detail.update(.25)
    return renderer.picture(demo.scene,{view:'iso',preview:{object:demo.detail.scene,scale:10},span:Math.max(w/1.6,h)*13}).src
  }finally{demo.dispose()}
}
watch(chosen,async(method,_,cleanup)=>{
  if(method)return
  let stopped=false
  let renderer:ReturnType<typeof createPictures>|undefined
  cleanup(()=>{stopped=true})
  try{
    const list=props.hardware?methods:props.scene?.plan.furniture??[]
    for(const item of list){
      if(stopped)break
      const id='key' in item?item.key:item.id
      if(cards.value[id])continue
      renderer??=createPictures()
      const src='key' in item?thumbnail(renderer,item):renderer.picture(props.scene!,{view:'iso',root:id}).src
      cards.value={...cards.value,[id]:src}
      await new Promise(requestAnimationFrame)
    }
  }catch(cause){if(!stopped)emit('error',cause)}
  finally{renderer?.dispose()}
},{immediate:true})
</script>
<template>
  <main v-if="chosen" class="example-view">
    <div class="catalog-head">
      <button @click="emit('back')">← {{ui.back}}</button>
      <h1>{{chosen.number}} · {{text(chosen.name)}}</h1>
    </div>
    <FasteningViewer :key="chosen.key" :model="chosen.model" :fastening-id="chosen.fastening.id" :language="language"
      @back="emit('back')" @error="emit('error',$event)"/>
  </main>
  <main v-else class="catalog-page">
    <div class="catalog-head">
      <h1>{{hardware?t('methods'):t('furniture')}} <small>{{visible.length}}</small></h1>
      <input v-model="query" type="search" :placeholder="ui.search" :aria-label="ui.search">
    </div>
    <div class="catalog-filters">
      <button v-for="[key,name] in filters" :key="key" :aria-pressed="group===key" @click="filter(key)">{{name}}</button>
    </div>
    <p v-if="!visible.length">{{t('empty')}}</p>
    <div class="catalog-grid">
      <a v-for="card in visible" :key="card.key" :href="link(card.key)" :data-product="card.key" @click="show($event,card.key)">
        <div><img v-if="cards[card.key]" :src="cards[card.key]" :alt="card.name"></div>
        <small>{{card.context}}</small>
        <strong>{{card.name}}</strong>
        <span>{{card.info}}</span>
      </a>
    </div>
    <footer v-if="!hardware">{{project.plan.name&&text(project.plan.name)}} · {{context.revision}}</footer>
  </main>
</template>

<style scoped>
.catalog-page{padding:clamp(14px,3vw,46px);overflow:auto;background:#f5f8f7}
.catalog-head,.catalog-filters{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.catalog-head h1 small{font-size:16px;color:#437168}
.catalog-head input,.catalog-head button,.catalog-filters button{border:1px solid #d3dfdd;background:white;padding:9px 15px;min-height:40px;border-radius:10px}
.catalog-head input{min-width:min(300px,100%);margin-left:auto}
.catalog-filters{margin:16px 0 24px;flex-wrap:nowrap;overflow:auto}
.catalog-filters button{white-space:nowrap}
.catalog-filters button[aria-pressed=true]{background:#10695d;color:white;border-color:#10695d}
.catalog-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(245px,100%),1fr));gap:18px}
.catalog-grid a{border-radius:16px;border:1px solid #dce6e3;background:white;text-decoration:none;display:flex;flex-direction:column;gap:4px;padding:12px 16px 16px}
.catalog-grid a:hover{border-color:#6aa69a;box-shadow:0 2px 12px #164d3814}
.catalog-grid a div{aspect-ratio:1.6;background:#f5f8f6;border-radius:10px;margin:0 -4px 10px;overflow:hidden}
.catalog-grid img{width:100%;height:100%;display:block}
.catalog-grid small{color:#0c6d61;font-size:12px;font-weight:650}
.catalog-grid strong{font-size:16px}
.catalog-grid span,footer{font-size:13px;color:#526b6e}
footer{margin:20px 0}
.example-view{display:flex;flex-direction:column;flex:1;min-height:0}
.example-view .catalog-head{padding:10px 20px}
.example-view h1{flex:1;min-width:0;overflow-wrap:anywhere}
@media(width <= 600px),(height <= 460px){
  .example-view .catalog-head{padding:6px 10px}
  .example-view h1{font-size:16px}
}
@media(width <= 600px){
  .catalog-head input{width:100%}
  .catalog-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .catalog-grid a{padding:8px}
  .catalog-grid a div{margin:0 0 6px}
  .catalog-grid strong{font-size:14px;overflow-wrap:anywhere}
  .catalog-grid span{font-size:11px}
}
</style>
