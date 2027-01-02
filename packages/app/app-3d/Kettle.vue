<script setup lang="ts">
import {onBeforeUnmount,onMounted,ref} from 'vue'
import {previewKettle,type KettleDemo,type View} from './kettle'

const props=defineProps<KettleDemo>()
const {text,t}=props.language
const views=[['single','Один чайник'],['pair','Два чайника']] as const
const canvas=ref<HTMLCanvasElement>()
const mode=ref<View>('single')
const loading=ref(true),error=ref(''),dimensions=ref('')
const angles=ref([0,180])
let preview:Awaited<ReturnType<typeof previewKettle>>|undefined
onMounted(async()=>{
  try{
    preview=await previewKettle(canvas.value!,props)
    dimensions.value=preview.sizeMm.join(' × ')+' '+text('мм')
  }catch(e){
    console.error(e)
    error.value=t('modelError')
  }finally{loading.value=false}
  if(location.hash==='#pair')select('pair')
})
onBeforeUnmount(()=>preview?.dispose())
function select(view:View){
  if(loading.value||!preview||view===mode.value)return
  preview.select(view)
  mode.value=view
  history.replaceState(null,'',view==='single'?location.pathname+location.search:'#'+view)
}
function reset(){
  preview?.reset()
  angles.value=[0,180]
}
function rotate(i:number){
  if(preview)angles.value[i]=preview.rotate(i)
}
</script>

<template>
  <main>
    <canvas ref="canvas" tabindex="0" :aria-label="text('Чайник')" :data-mode="mode" />
    <div class="heading panel">
      <a href="../walk/?room=4" :title="t('walkthrough')" :aria-label="t('walkthrough')">
        <svg viewBox="0 0 24 24"><path d="M20 12H4m7-7-7 7 7 7"/></svg>
      </a>
      <div><h1>{{text('Чайник')}}</h1><small>{{dimensions}}</small></div>
    </div>
    <a class="file panel" :href="folder+'model.glb'" download="kettle-r01.glb">
      <svg viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>
      <span>{{text('Скачать')}}</span> GLB
    </a>
    <p v-if="loading||error" class="panel status" role="status">
      {{error||t('loading')}}
      <a v-if="error" href="../walk/?room=4">{{text('Открыть исходную прогулку')}}</a>
    </p>
    <div class="dock">
      <div v-if="mode==='pair'" class="panel pair" aria-live="polite">
        <button v-for="(angle,i) in angles" :key="i" :disabled="loading" :title="text('Повернуть')+' +90°'" @click="rotate(i)">
          <svg viewBox="0 0 24 24"><path d="M20 5v6h-6m6 0a8 8 0 1 0-2 6"/></svg>
          {{text('Чайник')}} {{i+1}} · {{angle}}°
        </button>
      </div>
      <div class="panel choices">
        <button v-for="[key,label] in views" :key="key" :aria-pressed="key===mode" :disabled="loading||!dimensions" @click="select(key)">
          {{text(label)}}
        </button>
        <a href="../walk/#kettle">{{text('На кухне')}}</a>
        <button :title="text('Сбросить вид')" :aria-label="text('Сбросить вид')" :disabled="loading||!dimensions" @click="reset">
          <svg viewBox="0 0 24 24"><path d="M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4"/><circle cx="12" cy="12" r="3"/></svg>
        </button>
      </div>
      <small>{{text('Потяните для вращения · Колесо или щипок для масштаба')}}</small>
    </div>
  </main>
</template>

<style scoped>
main{height:100dvh;background:radial-gradient(ellipse at 52% 65%,#faf6eb,#e0dfd3 60%,#c7cfc8)}
canvas{width:100%;height:100%;cursor:grab}
canvas:active{cursor:grabbing}
.heading,.file,.dock,.status{position:absolute}
.heading,.file,.choices,.pair,a{display:flex;align-items:center}
.heading,.file{top:var(--top);gap:10px}
.heading{left:var(--side);padding:7px 18px 7px 6px}
.heading a{width:42px;height:42px;justify-content:center;border-right:1px solid #dbe0d8}
h1{font-size:19px;line-height:1.35;margin:0;letter-spacing:-.4px}
a{color:var(--ink);text-decoration:none;font-weight:620;font-size:14px}
.file{right:var(--side);gap:5px;padding:14px}
.file svg{margin-right:4px}
a:hover{color:#0b4237}
.status,.dock{left:50%;transform:translateX(-50%);text-align:center}
.status{top:21%;padding:10px 18px;width:max-content;max-width:92vw}
.status a{display:block;text-decoration:underline;margin-top:6px}
.dock{bottom:var(--bottom);display:grid;justify-items:center;gap:10px;white-space:nowrap}
.dock small{font-size:13px}
.choices a{padding:0 6px;font-size:13px}
.choices,.pair{padding:5px;gap:3px}
button[aria-pressed=true]{background:var(--ink);color:white}
button[aria-pressed=true]:hover{background:#105444}
.choices button:last-child{padding:0}
@media(max-width:520px){
  .file span{display:none}
  .dock small{font-size:12px;white-space:normal;max-width:84vw}
  .choices button,.pair button{padding:0 8px;font-size:13px}
  .heading{padding-right:10px}
  .choices,.pair{gap:0;padding:3px}
}
@media(max-width:355px){
  .choices button,.pair button{padding:0 6px;font-size:12px}
  .choices button:last-child{min-width:39px}
}
@media(max-height:490px){.dock{right:var(--side);left:auto;transform:none}.dock small{display:none}}
</style>
