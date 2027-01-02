<script setup lang="ts">
import {computed,ref,onMounted,onBeforeUnmount,watch} from 'vue'
import {modelStudio,type Library} from './models'
const {catalog,rooms,language,base,links}=defineProps<Library>()
const {text,t}=language
const assets=new Map(catalog.assets.map(a=>[a.assetRef,a]))
const canvas=ref<HTMLCanvasElement>()
const query=ref(''),room=ref(-1)
const id=ref(location.hash.slice(1))
const grouped=ref(!catalog.instances.some(row=>row.id===id.value))
const items=computed(()=>grouped.value?catalog.assemblies:catalog.instances)
const list=computed(()=>{
  const q=query.value.trim().toLowerCase()
  return items.value.filter(row=>(room.value===-1||room.value===row.room)&&
    [row.id,row.name,label(row.name),text(rooms[row.room])].some(s=>s.toLowerCase().includes(q)))
})
const current=computed(()=>list.value.find(row=>row.id===id.value)??list.value[0])
const asset=computed(()=>assets.get(current.value?.assetRef))
const url=computed(()=>base+current.value?.assetRef+'/model.glb')
const message=ref('')
const rows=ref<HTMLElement>()
function label(name:string){
  const numbered=name.match(/^(.+) (\d+)$/)
  return numbered&&!name.includes('×')?text(numbered[1])+' '+numbered[2]:text(name)
}
let studio:ReturnType<typeof modelStudio>|undefined
let request:AbortController|undefined
async function load(){
  if(!studio)return
  request?.abort()
  const row=current.value
  if(!row||!asset.value){studio.clear();message.value='';return}
  history.replaceState(null,'','#'+row.id)
  const {signal}=request=new AbortController()
  message.value=t('loading')
  try{
    await studio.show(url.value,asset.value,signal)
    if(!signal.aborted)message.value=''
  }catch(error){
    if(signal.aborted)return
    studio.clear()
    message.value=t('modelError')
    console.error(error)
  }
}
onMounted(()=>{
  try{studio=modelStudio(canvas.value!);load()}
  catch{message.value=t('webgl')}
  document.querySelector('[aria-current="true"]')?.scrollIntoView({block:'nearest'})
})
watch(current,load)
watch([room,query,grouped],()=>rows.value?.scrollTo(0,0))
onBeforeUnmount(()=>{request?.abort();studio?.dispose()})
function tab(sets:boolean){
  if(grouped.value===sets)return
  query.value=''
  room.value=-1
  grouped.value=sets
}
</script>

<template>
  <main>
    <aside>
      <div class="head">
        <a href="../walk/" :title="t('walkthrough')" :aria-label="t('walkthrough')">
          <svg viewBox="0 0 24 24"><path d="M20 12H4m7-7-7 7 7 7"/></svg>
        </a>
        <h1>{{text('Модели квартиры')}}</h1>
      </div>
      <a class="live-link" href="../walk/">{{text('Интерактивная квартира')}} ↗</a>
      <div class="tabs">
        <button :aria-pressed="grouped" @click="tab(true)">{{text('Комплекты')}} · {{catalog.assemblies.length}}</button>
        <button :aria-pressed="!grouped" @click="tab(false)">{{text('По отдельности')}} · {{catalog.instances.length}}</button>
      </div>
      <div class="filters">
        <input v-model="query" type="search" :aria-label="text('Поиск')" :placeholder="text('Поиск')">
        <select v-model="room" :aria-label="text('Помещение')">
          <option :value="-1">{{text('Все зоны')}}</option>
          <option v-for="(name,key) in rooms" :key="key" :value="Number(key)">{{text(name)}}</option>
        </select>
      </div>
      <div ref="rows" class="list">
        <button v-for="row in list" :key="row.id" :aria-current="row.id===current?.id" @click="id=row.id">
          <span>{{label(row.name)}}</span><small>{{text(rooms[row.room])}}</small>
        </button>
        <p v-if="!list.length">{{t('empty')}}</p>
      </div>
    </aside>
    <section>
      <canvas ref="canvas" tabindex="0" :aria-label="current?label(current.name):text('Модели квартиры')" :data-model="message?'':current?.id"/>
      <div v-if="current&&asset" class="title">
        <h2>{{label(current.name)}}</h2>
        <small>{{asset.sizeMm.map(n=>n.toLocaleString(language.locale,{maximumFractionDigits:2,useGrouping:false})).join(' × ')}} {{text('мм')}}</small>
      </div>
      <p v-if="message" class="status panel" role="status">{{message}}</p>
      <div v-if="current" class="tools">
        <button class="panel" :title="text('Сбросить вид')" :aria-label="text('Сбросить вид')" @click="studio?.fit()">
          <svg viewBox="0 0 24 24"><path d="M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4"/><circle cx="12" cy="12" r="3"/></svg>
        </button>
        <a v-if="links?.[current.id]" :href="links[current.id]">{{text('Войти')}}</a>
        <a :href="url" :download="current.id.replace('/','-')+'.glb'">
          <svg viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>
          {{text('Скачать')}} GLB
        </a>
      </div>
    </section>
  </main>
</template>

<style scoped>
main{height:100dvh;display:grid;grid-template-columns:clamp(330px,29vw,420px) 1fr;background:#fcfcf9}
aside{min-width:0;display:flex;flex-direction:column;min-height:0;padding:22px 18px 0;gap:14px}
.head,.tabs,.filters,.tools,a{display:flex;align-items:center;gap:8px}
.live-link{color:var(--ink);font-weight:600;justify-content:center;text-decoration:none}
h1,h2{margin:0;letter-spacing:-.035em}
h1{font-size:22px}
.head a{justify-content:center;width:40px;height:40px;border:1px solid #dce2de;border-radius:12px;color:var(--ink)}
.tabs{background:#ebf0ec;border-radius:14px;padding:4px;gap:2px}
.tabs button{flex:1;font-size:13px;white-space:nowrap;padding:0 6px;height:40px}
.tabs [aria-pressed=true]{background:var(--ink);color:white}
input,select{flex:1;min-width:0;padding:0 11px;height:42px;border:1px solid #d4ddd7;border-radius:10px;background:white;color:inherit;font-size:15px}
.list{overflow:auto;min-height:0;scrollbar-width:thin;padding:0 3px 16px 0}
.list button{width:100%;height:auto;min-height:56px;flex-direction:column;gap:2px;padding:10px 12px;align-items:flex-start;text-align:left}
.list button[aria-current=true]{background:#ddeadf;color:#124f42}
.list small{font-size:12px}
section{display:grid;grid-template-rows:auto minmax(0,1fr) auto;min-width:0;min-height:0;position:relative;background:radial-gradient(ellipse at 52% 65%,#faf6eb,#e0dfd3 60%,#c7cfc8)}
canvas{grid-row:2;width:100%;height:100%;min-width:0;min-height:0;cursor:grab}
canvas:active{cursor:grabbing}
.title{grid-row:1;margin:var(--top) var(--side) 0;pointer-events:none}
h2{font-size:clamp(20px,2.3vw,33px);line-height:1.18}
.title small{font-size:14px;margin-top:5px}
.tools{grid-row:3;justify-self:center;margin-bottom:var(--bottom)}
.tools a{padding:12px 19px;background:var(--ink);color:white;border-radius:13px;font-weight:600;text-decoration:none;white-space:nowrap}
.tools button{border-radius:13px;height:46px}
.status{position:absolute;bottom:46%;left:50%;transform:translateX(-50%);padding:9px 15px;width:max-content;max-width:90%;margin:0}
@media(max-width:760px) and (orientation:portrait){
  main{grid-template-columns:minmax(0,1fr);grid-template-rows:54% 46%}
  section{grid-row:1}
  aside{padding:10px 12px 0;gap:8px}
  .head{position:absolute;top:var(--top);left:var(--side);z-index:1}
  .head a{background:var(--paper)}
  h1{display:none}
  .title{margin-left:calc(var(--side) + 52px)}
  .title small{font-size:12px;margin-top:2px}
  .tools{margin-bottom:12px}
  .tools a{padding:12px 10px;font-size:14px}
  .tabs button{font-size:12px}
  input,select{font-size:16px}
}
@media(max-height:500px) and (orientation:landscape){
  main{grid-template-columns:295px 1fr}
  aside{padding:8px 10px 0;gap:6px}
  .tabs button{font-size:12px}
  .tools{margin-bottom:6px}
}
</style>
