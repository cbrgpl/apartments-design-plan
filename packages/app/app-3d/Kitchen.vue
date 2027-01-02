<script setup lang="ts">
import {computed,onBeforeUnmount,onMounted,reactive,ref} from 'vue'
import {kitchenScene} from './kitchen'
import {heatStep,initial,moveKettle,restore,type KitchenProject} from './kitchen-state'

const props=defineProps<KitchenProject>()
const {devices,storage:storageKey,studio}=props
const kettle=devices.kettle.id,oven=devices.oven.door
const touch=matchMedia('(pointer:coarse)')
const {text,t}=props.language
const canvas=ref<HTMLCanvasElement>()
const selected=ref(kettle),hover=ref(''),ready=ref(false),error=ref(''),walk=ref(false)
const mouse=reactive({x:0,y:0})
const state=reactive(initial())
const held=computed(()=>state.place==='hand')
const active=computed(()=>props.actions.find(a=>a.key===selected.value))
const isPot=computed(()=>selected.value===kettle)
const temperature=computed(()=>Math.round(isPot.value?state.water:state.temperature)+' °C')
const offBase=computed(()=>state.place!=='base'||state.lid)
const label=new Map([[kettle,text('Чайник')],[devices.light.id,text('Подсветка')],['power',text('Нагрев духовки')],['base',text('На подставку')],['counter',text('На столешницу')]])
for(const action of props.actions){
  const name=props.items.find(row=>row.id===action.model)!.name
  label.set(action.key,text(name)+(action.side?' · '+text(action.side):''))
}
const choices=[kettle,...props.actions.map(a=>a.key)]
const opened=(key:string)=>!!state.open[key]
const primary=computed(()=>isPot.value?(state.heat?'Выключить':'Включить'):opened(selected.value)?'Закрыть':active.value?.offset?'Выдвинуть':'Открыть')
const hint=computed(()=>{
  if(held.value)return text('Выберите место для чайника')
  if(walk.value)return text(touch.matches?'Потяните для осмотра · Коснитесь предмета':'WASD · Потяните для осмотра · E для действия')
  if(isPot.value&&offBase.value)return text(state.place==='counter'?'Для нагрева верните чайник на подставку':'Для нагрева закройте крышку')
  if(selected.value===oven&&opened(oven))return text('Для нагрева закройте дверцу')
  return text('Нажмите на фасад или выберите предмет')
})
let scene:Awaited<ReturnType<typeof kitchenScene>>|undefined
const abort=new AbortController()
const keys=new Set<string>()
let raf=0,then=0,timer=0
function save(){
  try{localStorage.setItem(storageKey,JSON.stringify(state))}catch{/* Сцена работает и без хранилища. */}
}
function tick(now:number){
  raf=0
  if(!scene)return
  const dt=Math.max(0,Math.min(.22,(now-then)/1000))
  then=now
  if(walk.value&&keys.size){
    const {camera}=scene
    const axis=(a:string,b:string)=>Number(keys.has(a))-Number(keys.has(b))
    camera.translateX(axis('KeyD','KeyA')*1.4*dt)
    camera.translateZ(axis('KeyS','KeyW')*1.4*dt)
    const [left,right,near,far]=studio.limits
    camera.position.y=studio.eye[1]
    camera.position.x=Math.max(left,Math.min(right,camera.position.x))
    camera.position.z=Math.max(near,Math.min(far,camera.position.z))
  }
  const busy=scene.render(state,dt)
  if(walk.value)hover.value=centerTarget()
  if(busy||keys.size)raf=requestAnimationFrame(tick)
}
function thermal(){
  if(!state.heat&&state.water===22&&state.temperature===(state.oven?200:22))return
  const before=state.heat
  heatStep(state,.5)
  if(before!==state.heat)change()
  else save()
}
function change(){
  save()
  if(!raf){then=performance.now();raf=requestAnimationFrame(tick)}
}
function frame(id=''){
  walk.value=false
  hover.value=''
  keys.clear()
  scene?.frame(id)
  if(held.value)scene?.render(state,0)
}
function firstPerson(){
  if(!scene)return
  if(walk.value){frame();return}
  walk.value=true
  const {controls,camera}=scene
  controls.enabled=false
  camera.position.set(...studio.eye)
  camera.rotation.set(studio.tilt,0,0,'YXZ')
  camera.fov=66
  camera.updateProjectionMatrix()
  change()
}
function focus(){
  frame(selected.value)
  canvas.value?.focus({preventScroll:true})
}
function choose(id:string){
  if(!id)return
  if(id===devices.light.id){state.light=!state.light;change();return}
  if(held.value){
    if(id==='base'||id==='counter'){moveKettle(state,id);change()}
    return
  }
  if(id==='power'){selected.value=oven;power();return}
  selected.value=id
  if(id===kettle){if(!walk.value)focus();return}
  setOpening(opened(id)?0:1)
}
function setOpening(n:number){
  if(selected.value===oven&&n>0)state.oven=false
  state.open[selected.value]=n
  change()
}
function power(){
  if(selected.value===oven&&!opened(oven))state.oven=!state.oven
  if(isPot.value&&!offBase.value)state.heat=!state.heat
  change()
}
function lid(){
  state.lid=!state.lid
  if(state.lid)state.heat=false
  change()
}
function take(){
  moveKettle(state,held.value?'base':'hand')
  if(held.value&&!walk.value)frame()
  change()
}
function reset(){
  Object.assign(state,initial())
  selected.value=kettle
  frame()
  change()
}
function keydown(e:KeyboardEvent){
  if(!scene||e.ctrlKey||e.altKey||e.metaKey||e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement)return
  if(e.repeat)return
  if(walk.value&&['KeyW','KeyA','KeyS','KeyD'].includes(e.code)){keys.add(e.code);change()}
  if(e.code==='Escape')frame()
  if(!held.value&&['KeyE','KeyR','KeyF'].includes(e.code)){
    if(hover.value===kettle)selected.value=kettle
    if(hover.value==='power'||hover.value===oven)selected.value=oven
  }
  if(e.code==='KeyE'){
    if(hover.value&&hover.value!==kettle)choose(hover.value)
    else if(walk.value&&!hover.value&&!held.value)return
    else if(held.value)choose('counter')
    else if(isPot.value)power()
    else choose(selected.value)
  }
  if(e.code==='KeyF'&&!held.value){
    if(isPot.value)lid()
    else if(selected.value===oven)power()
  }
  if(e.code==='KeyR'&&isPot.value)take()
}
function target(e:PointerEvent){
  const rect=canvas.value!.getBoundingClientRect()
  const id=scene?.pick((e.clientX-rect.x)/rect.width*2-1,1-(e.clientY-rect.y)/rect.height*2)??''
  return hit(id)
}
function centerTarget(){
  return !touch.matches&&scene?hit(scene.pick(0,0)):''
}
function hit(id:string){
  return held.value?(['base','counter'].includes(id)?id:''):id==='counter'?'':id==='base'?kettle:id
}
let down:PointerEvent|undefined
function start(e:PointerEvent){
  down=e.isPrimary?e:undefined
  if(walk.value)canvas.value?.setPointerCapture(e.pointerId)
}
function move(e:PointerEvent){
  if(!scene)return
  if(walk.value){
    if(e.buttons&&down){
      const r=scene.camera.rotation
      r.y=Math.max(-1.32,Math.min(1.32,r.y-e.movementX*.005))
      r.x=Math.max(-1.4,Math.min(1.1,r.x-e.movementY*.005))
      scene.render(state,0)
    }
    hover.value=centerTarget()
  }else{
    hover.value=e.buttons?'':target(e)
    mouse.x=Math.max(125,Math.min(innerWidth-125,e.clientX))
    mouse.y=Math.max(60,e.clientY-46)
  }
}
function end(e:PointerEvent){
  if(down&&e.button===0&&Math.hypot(down.clientX-e.clientX,down.clientY-e.clientY)<6)choose(target(e))
  down=undefined
  hover.value=walk.value?centerTarget():''
}
onMounted(async()=>{
  try{
    scene=await kitchenScene(canvas.value!,props,abort.signal)
    try{Object.assign(state,restore(localStorage.getItem(storageKey)??'{}',props.actions,devices))}catch{}
    timer=window.setInterval(thermal,500)
    ready.value=true
    scene.render(state,1)
    frame()
    change()
    const options={signal:abort.signal}
    window.addEventListener('keydown',keydown,options)
    window.addEventListener('keyup',e=>keys.delete(e.code),options)
    window.addEventListener('blur',()=>keys.clear(),options)
    window.addEventListener('pagehide',save,options)
  }catch(e){
    if(!abort.signal.aborted){error.value=t('modelError');console.error(e)}
  }
})
onBeforeUnmount(()=>{abort.abort();clearInterval(timer);cancelAnimationFrame(raf);scene?.dispose()})
</script>

<template>
  <main :data-place="state.place" :data-walk="walk">
    <canvas ref="canvas" tabindex="0" :aria-label="text('Кухня')" :class="{point:!!hover}" :data-ready="ready"
      @pointerdown="start" @pointermove="move" @pointerup="end" @pointerleave="hover=''" @pointercancel="down=undefined"/>
    <header>
      <a class="brand panel" :href="'./assets.html#'+props.assembly">
        <svg viewBox="0 0 24 24"><path d="M20 12H4m7-7-7 7 7 7"/></svg>{{text('Кухня')}}
      </a>
      <nav v-if="ready" class="panel">
        <button :aria-pressed="state.light" :aria-label="text('Подсветка')" :title="text('Подсветка')" @click="choose(devices.light.id)">
          <svg viewBox="0 0 24 24"><path d="M9 18h6m-5 3h4M9 15C9 13 5.5 12 5.5 8a6.5 6.5 0 0 1 13 0c0 4-3.5 5-3.5 7Z"/></svg><span>{{text('Подсветка')}}</span>
        </button>
        <button :aria-pressed="walk" :title="text('От первого лица')" :aria-label="text('От первого лица')" @click="firstPerson">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M2 12q10-16 20 0-10 16-20 0Z"/></svg><span>{{text('От первого лица')}}</span>
        </button>
        <button :title="text('Общий вид')" :aria-label="text('Общий вид')" @click="frame()">
          <svg viewBox="0 0 24 24"><path d="M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4"/><circle cx="12" cy="12" r="3"/></svg>
        </button>
        <button :aria-label="text('Сбросить кухню')" :title="text('Сбросить кухню')" @click="reset">
          <svg viewBox="0 0 24 24"><path d="M3 5v6h6m-6 0a9 9 0 1 1 2 7"/></svg>
        </button>
      </nav>
    </header>
    <p v-if="!ready" class="status panel" role="status">{{error||t('loading')}}</p>
    <div v-else class="dock">
      <div v-if="walk" class="steps panel">
        <button v-for="(arrow,key) in {KeyA:'←',KeyW:'↑',KeyS:'↓',KeyD:'→'}" :key="key"
          @pointerdown="keys.add(key);change()" @pointerup="keys.delete(key)" @pointerleave="keys.delete(key)" @pointercancel="keys.delete(key)">{{arrow}}</button>
      </div>
      <div class="hint">{{hint}}</div>
      <div class="panel controls">
        <div class="object" @pointerenter="hover=''">
          <select v-model="selected" :disabled="held" :aria-label="text('Выбрать предмет')" @change="focus" @keydown.esc="frame()">
            <option v-for="id in choices" :key="id" :value="id">{{label.get(id)}}</option>
          </select>
          <button :title="text('Приблизить')" :aria-label="text('Приблизить')" @click="focus">
            <svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6m-3-3v6"/></svg>
          </button>
          <strong v-if="isPot||selected===oven" :class="{hot:isPot?state.heat:state.oven}">{{temperature}}</strong>
        </div>
        <div class="actions">
          <template v-if="held">
            <button class="primary" @click="choose('counter')"><kbd>E</kbd>{{text('На столешницу')}}</button>
            <button @click="take"><kbd>R</kbd>{{text('На подставку')}}</button>
          </template>
          <template v-else>
            <button class="primary" :disabled="isPot&&offBase" @click="isPot?power():choose(selected)"><kbd>E</kbd>{{text(primary)}}</button>
            <template v-if="isPot">
              <button :aria-pressed="state.lid" @click="lid"><kbd>F</kbd>{{text(state.lid?'Закрыть крышку':'Открыть крышку')}}</button>
              <button @click="take"><kbd>R</kbd>{{text('Взять')}}</button>
            </template>
            <button v-else-if="selected===oven" :disabled="opened(oven)" @click="power"><kbd>F</kbd>{{text(state.oven?'Выключить':'Включить')}}</button>
            <template v-if="!isPot">
              <input type="range" min="0" max="1" step="0.01" :aria-label="text('Ход')" :value="state.open[selected]||0" @input="setOpening(Number(($event.target as HTMLInputElement).value))">
              <strong>{{Math.round((state.open[selected]||0)*100)}}%</strong>
            </template>
          </template>
        </div>
      </div>
    </div>
    <div v-if="walk" class="aim"/>
    <div v-if="hover" class="tip" :style="walk?{left:'50%',top:'54%'}:{left:mouse.x+'px',top:mouse.y+'px'}">{{label.get(hover)}}</div>
  </main>
</template>

<style scoped>
main{height:100dvh;background:#e5daca}
canvas{width:100%;height:100%;cursor:grab}
canvas.point{cursor:pointer}
canvas:active{cursor:grabbing}
nav{padding:4px}
button[aria-pressed=true]{color:var(--ink);background:#deeee5}
nav button:last-child,nav button:nth-last-child(2),.object button{padding:0}
.dock,.status,.tip,.aim{position:absolute;left:50%;transform:translateX(-50%);text-align:center}
.status{top:40%;padding:16px}
.dock{bottom:var(--bottom);width:max-content;max-width:calc(100% - 2 * var(--side))}
.tip,.hint{background:#152f2cec;color:white;font-size:13px;padding:7px 14px;border-radius:18px;pointer-events:none}
.tip{width:max-content;max-width:248px}
.aim{top:50%;width:9px;height:9px;border-radius:50%;background:white;box-shadow:0 0 0 2px #143d35;pointer-events:none}
.steps{display:none}
@media(pointer:coarse){
  .aim,.tip{display:none}
  .steps{display:flex;width:fit-content;margin:0 auto 6px;touch-action:none}
  .steps button{font-size:21px;touch-action:none}
}
.hint{display:inline-block;margin-bottom:8px}
.controls,.object,.actions{display:flex;align-items:center;gap:4px;min-width:0}
.controls{padding:6px;gap:10px}
.object{padding-right:9px;border-right:1px solid #d9e0de}
select{padding-left:9px;max-width:245px;min-width:0;text-overflow:ellipsis}
strong{min-width:55px;font-size:14px;white-space:nowrap;font-variant-numeric:tabular-nums}
.hot{color:#b64216}
.actions{justify-content:center}
.actions input{width:110px}
.actions button{white-space:nowrap}
@media(min-width:851px) and (max-width:970px){.actions button{padding:0 8px}}
.actions .primary{background:var(--ink);color:white}
.actions .primary:hover{background:#0d5145}
kbd{font:600 12px system-ui;border:1px solid;border-radius:5px;opacity:.8;padding:1px 5px}
input{min-width:50px;accent-color:var(--ink);flex:1}
@media(max-width:850px){
  .controls{flex-direction:column;align-items:stretch;gap:0}
  .object{border:none;padding:0;justify-content:space-between}
  select{flex:1;max-width:none;width:0}
  .dock{width:min(420px,calc(100% - 16px))}
  .actions button{flex:auto;padding:0 7px;font-size:13px}
  .actions input{width:60px}
  nav span,kbd{display:none}
  nav button{padding:0}
  .brand{width:auto;padding-inline:10px;gap:5px}
  .hint{font-size:12px}
}
@media(max-height:540px){
  .hint{display:none}
  .steps{position:absolute;left:0;bottom:100%}
  .controls{flex-direction:row;align-items:center}
  .dock{width:min(700px,calc(100% - 16px));bottom:6px}
  .object{flex:1}
  .actions{flex:1}
  .actions button{padding:0 6px}
  .actions input{min-width:38px}
}
@media(max-width:360px){
  .actions button{font-size:12px;padding:0 4px}
}
</style>
