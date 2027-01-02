<script setup lang="ts">
import type {SiteContext} from '../../shared/context'
import {computed,onBeforeUnmount,onMounted,reactive,ref,shallowRef} from 'vue'
import {apartment} from './apartment'
import type {ApartmentProject} from './assembly'
import {setPosition,type Control} from './interaction'
import {initial,restore,heatStep,moveKettle} from './kitchen-state'

const {context}=defineProps<{context:SiteContext<ApartmentProject>}>()
const props=context.project
const {text,t}=props.language
const {storage,rooms,rules={},aliases={}}=props.profile
const spec=props.catalog.assemblies?.some(row=>row.id===props.station?.assembly)?props.station?.devices:undefined
const kettle=spec?.kettle?.id,oven=spec?.oven?.door
const potRoom=props.catalog.instances.find(r=>r.id===spec?.kettle?.model)?.room??rooms[0]
const canvas=ref<HTMLCanvasElement>()
const ready=ref(false),count=ref(0),failed=ref(false),controls=shallowRef<Control[]>([])
const selected=ref(''),hover=ref(''),room=ref(rooms[0])
const state=reactive(initial())
const held=computed(()=>state.place==='hand')
const pot=computed(()=>selected.value===kettle)
const ovenSelected=computed(()=>selected.value===oven)
const current=computed(()=>controls.value.find(c=>c.key===selected.value))
const grip=ref('')
const movable=(id:string)=>['move','door','extension','shade'].includes(controls.value.find(c=>c.key===id)?.kind??'')
const amount=computed(()=>state.open[selected.value]??0)
function verbFor(id:string){
  if(oven&&id==='power')return state.oven?'Выключить':'Включить'
  if(id===kettle)return state.heat?'Выключить':'Включить'
  const kind=controls.value.find(c=>c.key===id)?.kind
  const on=id===spec?.light?.id?state.light:!!state.open[id]
  if(kind==='toggle')return on?'Выключить':'Включить'
  if(kind==='shade')return on?'Открыть':'Закрыть'
  if(kind==='extension')return on?'Сложить':'Разложить'
  return on?'Закрыть':'Открыть'
}
const verb=computed(()=>verbFor(selected.value))
const direction=computed(()=>current.value?.kind==='shade'?
  text('Вправо или вниз — закрыть · Влево или вверх — открыть'):
  text('Вправо или вниз — открыть · Влево или вверх — закрыть'))
const prompt=computed(()=>{
  const id=hover.value
  if(grip.value)return text('Ручное управление')
  if(held.value)return name(id)
  if(id===kettle&&state.place==='counter')return text('Взять')
  if(id===kettle&&state.lid)return text('Закрыть крышку')
  return text(verbFor(id))
})
const locked=ref(false),lockFailed=ref(false)
const lockedSelection=ref(false)
const abort=new AbortController()
let scene:Awaited<ReturnType<typeof apartment>>|undefined
const keys=new Set<string>()
const names=new Map<string,string>()
const roomItems=computed(()=>controls.value.filter(c=>c.room===room.value))
const name=(id:string)=>names.get(id)??''
function labels(items:Control[]){
  for(const c of items){
    const group=items.filter(a=>a.room===c.room&&a.name===c.name)
    const number=c.name.match(/^(.+) (\d+)$/)
    const title=number?text(number[1])+' '+number[2]:text(c.name)
    names.set(c.key,title+(group.length>1?' · '+(group.indexOf(c)+1):''))
  }
  if(oven)names.set('power',text('Нагрев духовки'))
  if(kettle)names.set('base',text('На подставку'))
  if(kettle)names.set('counter',text('На столешницу'))
}
function save(){
  try{localStorage.setItem(storage,JSON.stringify(state))}catch{/* Доступен режим без сохранения. */}
}
let tickId=0,last=0,timer=0
function tick(time:number){
  tickId=0
  if(!scene)return
  const dt=Math.min(.15,Math.max(0,(time-last)/1000))
  last=time
  if(keys.size&&!grip.value){
    lockedSelection.value=false
    const axis=(a:string,b:string)=>Number(keys.has(a))-Number(keys.has(b))
    scene.move(axis('KeyD','KeyA')*dt*1.2,axis('KeyS','KeyW')*dt*1.2)
  }
  if(scene.render(state,dt,!!keys.size,grip.value)||keys.size)tickId=requestAnimationFrame(tick)
  hover.value=scene.aim
}
function draw(){
  scene?.invalidate()
  if(!tickId){last=performance.now();tickId=requestAnimationFrame(tick)}
}
function change(){save();draw()}
function visit(){
  lockedSelection.value=false
  selected.value=held.value&&kettle?kettle:''
  scene?.go(room.value)
  canvas.value?.focus({preventScroll:true})
  draw()
}
function focus(){
  lockedSelection.value=!!current.value
  if(current.value)scene?.focus(current.value)
  canvas.value?.focus({preventScroll:true})
  draw()
}
function set(key:string,value:number){
  if(key===oven&&value)state.oven=false
  setPosition(rules,state.open,key,value)
  change()
}
function heat(){
  if(ovenSelected.value&&!amount.value)state.oven=!state.oven
  if(pot.value&&state.place==='base'&&!state.lid)state.heat=!state.heat
  change()
}
function lid(){
  state.lid=!state.lid
  if(state.lid)state.heat=false
  change()
}
function take(place:typeof state.place){
  moveKettle(state,place)
  if(place!=='hand'){room.value=potRoom;scene?.go(potRoom)}
  change()
}
function select(id:string){
  const c=controls.value.find(a=>a.key===id)
  if(!c)return
  selected.value=id
  room.value=c.room
}
function act(id:string){
  if(!id)return
  if(held.value){
    if(id==='counter'||id==='base')take(id)
    return
  }
  select(oven&&id==='power'?oven:id)
  if((oven&&id==='power')||id===kettle)heat()
  else if(id===spec?.light?.id){state.light=!state.light;change()}
  else set(id,state.open[id]?0:1)
}
function reset(){
  Object.assign(state,initial())
  visit()
  change()
}
function interact(id:string){
  if(!id)return
  lockedSelection.value=false
  if(id===kettle&&state.place==='counter'){select(id);take('hand')}
  else if(id===kettle&&state.lid){select(id);lid()}
  else act(id)
}
function lockChange(){
  locked.value=document.pointerLockElement===canvas.value
  cancelDrag()
  keys.clear()
  lockedSelection.value=false
  if(locked.value)canvas.value?.focus()
}
async function lockMouse(){
  lockFailed.value=false
  try{await canvas.value!.requestPointerLock()}
  catch{lockFailed.value=true}
}
function mouseLook(e:MouseEvent){
  if(!locked.value||!scene||(!e.movementX&&!e.movementY))return
  if(drag)moveDrag(e.movementX,e.movementY)
  else{scene.turn(e.movementX,e.movementY);draw()}
}
function key(e:KeyboardEvent){
  if(!scene||e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement)return
  if(['KeyW','KeyA','KeyS','KeyD'].includes(e.code)){keys.add(e.code);draw()}
  if(grip.value&&e.code!=='Escape')return
  if(e.code==='Escape'){
    cancelDrag()
    if(locked.value)document.exitPointerLock()
    else visit()
  }
  if(e.code==='KeyE'){
    if(held.value)take(hover.value==='base'?'base':'counter')
    else if(lockedSelection.value)act(selected.value)
    else if(hover.value)interact(hover.value)
    else if(!locked.value)act(selected.value)
  }
  if(e.code==='KeyR'||e.code==='KeyF'){
    if(!lockedSelection.value&&!held.value){
      if(oven&&hover.value==='power')select(oven)
      else if(hover.value===kettle||hover.value===oven)select(hover.value)
    }
    if(e.code==='KeyR'&&pot.value)take(held.value?'base':'hand')
    if(e.code==='KeyF'&&!held.value){
      if(pot.value)lid()
      if(ovenSelected.value)heat()
    }
  }
}
const holdMs=220
let holdTimer=0
let drag:{id:number,x:number,y:number,action:string,moved:boolean,axis?:'x'|'y',level:number}|undefined
function grab(){
  if(!scene||!drag||drag.moved||!movable(drag.action))return
  grip.value=drag.action
  select(drag.action)
  drag.level=scene.position(drag.action)??amount.value
  if(drag.level!==amount.value)setPosition(rules,state.open,drag.action,drag.level)
  lockedSelection.value=true
  draw()
}
function start(e:PointerEvent){
  if(!scene||!e.isPrimary||e.button!==0||drag)return
  if(!locked.value)canvas.value!.setPointerCapture(e.pointerId)
  const action=scene.pick(state,e)
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,action,moved:false,level:0}
  if(movable(action))holdTimer=window.setTimeout(grab,holdMs)
}
function moveDrag(dx:number,dy:number){
  if(!scene||!drag)return
  if(!drag.moved&&Math.hypot(dx,dy)<4)return
  if(locked.value&&!drag.moved&&!grip.value)grab()
  drag.moved=true
  clearTimeout(holdTimer)
  if(grip.value){
    drag.axis??=Math.abs(dx)>Math.abs(dy)?'x':'y'
    const delta=drag.axis==='x'?dx:dy
    drag.level=Math.max(0,Math.min(1,drag.level+delta/200))
    if(grip.value===oven&&drag.level>0)state.oven=false
    setPosition(rules,state.open,grip.value,drag.level)
  }else{
    lockedSelection.value=false
    scene.turn(dx,dy)
  }
  draw()
}
function look(e:PointerEvent){
  if(locked.value||!drag||drag.id!==e.pointerId)return
  moveDrag(e.clientX-drag.x,e.clientY-drag.y)
  if(drag.moved){drag.x=e.clientX;drag.y=e.clientY}
}
function cancelDrag(){
  clearTimeout(holdTimer)
  if(grip.value){grip.value='';save();draw()}
  drag=undefined
}
function end(e:PointerEvent){
  if(!drag||drag.id!==e.pointerId)return
  if(!drag.moved&&!grip.value&&e.button===0)interact(drag.action)
  cancelDrag()
  draw()
}
onMounted(async()=>{
  try{
    scene=await apartment(canvas.value!,props,abort.signal,n=>{count.value=n},draw)
    labels(scene.controls)
    ready.value=true
    controls.value=scene.controls
    try{Object.assign(state,restore(localStorage.getItem(storage)??'{}',scene.controls,scene.spec))}catch{}
    for(const [id,value] of Object.entries(state.open))if(value)setPosition(rules,state.open,id,value)
    const startRoom=Number(new URLSearchParams(location.search).get('room'))
    if(rooms.includes(startRoom))room.value=startRoom
    visit()
    function followLink(){
      const hash=location.hash.slice(1)
      const id=Object.hasOwn(aliases,hash)?aliases[hash]:hash
      if(!held.value&&names.has(id)){select(id);focus()}
    }
    followLink()
    const options={signal:abort.signal}
    window.addEventListener('hashchange',followLink,options)
    document.addEventListener('pointerlockchange',lockChange,options)
    document.addEventListener('pointerlockerror',()=>{lockFailed.value=true},options)
    document.addEventListener('mousemove',mouseLook,options)
    window.addEventListener('languagechange',()=>{labels(scene!.controls);controls.value=[...scene!.controls]},options)
    window.addEventListener('keydown',key,options)
    window.addEventListener('keyup',e=>keys.delete(e.code),options)
    window.addEventListener('blur',()=>{keys.clear();cancelDrag()},options)
    timer=window.setInterval(()=>{
      if(state.water===22&&!state.heat&&state.temperature===(state.oven?200:22))return
      const before=state.heat
      heatStep(state,.5)
      save()
      if(before!==state.heat)draw()
    },500)
  }catch(e){if(!abort.signal.aborted){failed.value=true;console.error(e)}}
})
onBeforeUnmount(()=>{cancelDrag();if(locked.value)document.exitPointerLock();abort.abort();clearInterval(timer);cancelAnimationFrame(tickId);scene?.dispose()})
</script>

<template>
  <main :class="{locked}" :data-grip="grip" :data-aim="hover" :data-count="controls.length" :data-place="state.place" :data-action="selected">
    <canvas id="view" ref="canvas" tabindex="0" :aria-label="text('Интерактивная квартира')" @pointerdown="start" @pointermove="look" @pointerup="end" @pointercancel="cancelDrag" @lostpointercapture="cancelDrag"/>
    <header>
      <component :is="context.navigation" :base="context.base" :revision="context.revision" button-class="panel brand">
        <template #actions>
          <a href="?tools">{{text('Инструменты 3D')}}</a>
          <a href="../demo/assets.html">{{text('Модели квартиры')}}</a>
        </template>
      </component>
      <nav v-if="ready" class="panel">
        <button class="mouse-look" :title="text('Обзор мышью')" :aria-label="text('Обзор мышью')" @click="lockMouse">
          <svg viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 2v9M5 11h14"/><path d="M7 9a5 5 0 0 1 3-4v4Z" fill="currentColor"/></svg>
          <span>{{text('Обзор мышью')}}</span>
        </button>
        <select v-model="room" :aria-label="text('Помещение')" @change="visit">
          <option v-for="n in rooms" :key="n" :value="n">{{text(props.rooms[n])}}</option>
        </select>
        <button :title="text('Общий вид')" :aria-label="text('Общий вид')" @click="visit">
          <svg viewBox="0 0 24 24"><path d="M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4"/><circle cx="12" cy="12" r="3"/></svg>
        </button>
        <button :title="text('Сбросить')" :aria-label="text('Сбросить')" @click="reset">
          <svg viewBox="0 0 24 24"><path d="M3 5v6h6m-6 0a9 9 0 1 1 2 7"/></svg>
        </button>
      </nav>
    </header>
    <div v-if="!ready" class="status panel" role="status">
      {{failed?t('modelError'):t('loading')}}
      <template v-if="!failed"><progress :value="count" :max="props.catalog.instances.length"/>{{count}} / {{props.catalog.instances.length}}</template>
    </div>
    <template v-else>
      <div class="aim" :class="{active:hover}"/>
      <div v-if="hover" class="tip">
        <span v-if="!held">{{name(hover)}}</span>
        <b><kbd>{{text('ЛКМ')}}</kbd>{{prompt}}</b>
        <small v-if="movable(hover)">{{grip?direction:text('Удерживайте для ручного управления')}}</small>
      </div>
      <div v-if="locked" class="escape">Esc · {{text('Вернуть курсор')}}</div>
      <div class="dock">
        <div v-if="pot&&!held&&(state.place==='counter'||state.lid)" class="hint">{{text(state.place==='counter'?'Для нагрева верните чайник на подставку':'Для нагрева закройте крышку')}}</div>
        <div class="steps panel">
          <button v-for="(arrow,code) in {KeyA:'←',KeyW:'↑',KeyS:'↓',KeyD:'→'}" :key="code" @pointerdown="keys.add(code);draw()" @pointerup="keys.delete(code)" @pointerleave="keys.delete(code)" @pointercancel="keys.delete(code)">{{arrow}}</button>
        </div>
        <div v-if="lockFailed" class="hint">{{text('Захват мыши недоступен. Поворачивайте камеру перетаскиванием.')}}</div>
        <div v-else-if="!selected&&!hover" class="hint"><span class="mouse-hint">{{text('Потяните для осмотра · ЛКМ для действия')}} · WASD</span><span class="touch-hint">{{text('Потяните для осмотра · Коснитесь предмета')}}</span></div>
        <div v-if="roomItems.length||held" class="panel controls">
          <div class="row">
            <select v-model="selected" :aria-label="text('Выбрать предмет')" :disabled="held" @change="focus">
              <option value="">{{text('Выбрать предмет')}} · {{roomItems.length}}</option>
              <option v-if="held&&room!==potRoom" :value="kettle">{{text('Чайник')}}</option>
              <option v-for="c in roomItems" :key="c.key" :value="c.key">{{name(c.key)}}</option>
            </select>
            <button v-if="current&&!held" :aria-label="text('Приблизить')" :title="text('Приблизить')" @click="focus">
              <svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6m-3-3v6"/></svg>
            </button>
            <strong v-if="pot||ovenSelected">{{Math.round(pot?state.water:state.temperature)}} °C</strong>
          </div>
          <div v-if="held" class="row">
            <button class="primary" @click="take('counter')">{{text('На столешницу')}}</button>
            <button @click="take('base')">{{text('На подставку')}}</button>
          </div>
          <div v-else-if="current" class="row">
            <button class="primary" :disabled="pot&&(state.place!=='base'||state.lid)" @click="act(selected)"><kbd>E</kbd>{{text(verb)}}</button>
            <template v-if="pot">
              <button @click="lid"><kbd>F</kbd>{{text(state.lid?'Закрыть крышку':'Открыть крышку')}}</button>
              <button @click="take('hand')"><kbd>R</kbd>{{text('Взять')}}</button>
            </template>
            <button v-else-if="ovenSelected" :disabled="!!amount" @click="heat"><kbd>F</kbd>{{text(state.oven?'Выключить':'Включить')}}</button>
          </div>
        </div>
      </div>
    </template>
  </main>
</template>

<style scoped>
main{height:100dvh;background:#e1dfd5}
canvas{width:100%;height:100%;cursor:grab}
canvas:active{cursor:grabbing}
.brand{width:auto;padding-inline:13px}
nav,.controls,.row,.steps{display:flex;align-items:center;gap:4px;min-width:0}
nav,.controls{padding:5px}
nav button,.row button:has(svg){padding:0}
select{padding:0 8px;min-width:0;max-width:265px;text-overflow:ellipsis}
.status,.aim,.tip,.dock{position:absolute;left:50%;transform:translateX(-50%);text-align:center}
.status{top:40%;padding:18px}
progress{display:block;accent-color:var(--ink);margin:12px auto}
.aim{top:50%;margin-top:-4.5px;width:9px;height:9px;border-radius:50%;background:white;box-shadow:0 0 0 2px #143d35;pointer-events:none}
.tip,.hint{background:#152f2cec;color:white;font-size:13px;padding:7px 14px;border-radius:18px;pointer-events:none}
.aim.active{background:#ffd17b}
.aim.active::after{content:"";position:absolute;inset:-7px;border-radius:50%;border:2px solid #ffcc72;box-shadow:0 0 3px #251d13}
.tip{top:66%;width:max-content;max-width:86%;border-radius:12px;box-shadow:0 3px 12px #152f2c30}
.tip b{display:inline-flex;align-items:center;gap:6px;color:#ffda98}
.tip span{margin-right:12px}
.tip small{color:#d7e5df;margin-top:3px}
[data-grip]:not([data-grip=""]) .aim.active::after{border-color:white}
.locked header,.locked .dock,.touch-hint{display:none}
.escape{position:absolute;top:var(--top);left:var(--side);background:#152f2cec;color:white;padding:8px 12px;border-radius:10px;font-size:13px;pointer-events:none}
nav .mouse-look{padding:0 10px}
@media(max-width:820px){.mouse-look span{display:none}nav .mouse-look{padding:0}}
@media(max-width:480px){.brand{font-size:0;gap:0}}
.hint{display:inline-block;margin-bottom:8px}
.dock{bottom:var(--bottom);width:max-content;max-width:calc(100% - 2 * var(--side))}
.row{justify-content:center}
.row button{white-space:nowrap}
.row .primary{background:var(--ink);color:white}
.row .primary:hover{background:#0d5145}
strong{min-width:53px;font-size:14px;white-space:nowrap}
kbd{font:600 12px system-ui;border:1px solid;border-radius:5px;opacity:.8;padding:1px 5px}
.steps{display:none}
@media(pointer:coarse){
  .steps{display:flex;width:fit-content;margin:0 auto 6px;touch-action:none}
  .steps button{font-size:21px;touch-action:none}
  .aim,kbd,.mouse-hint,nav .mouse-look{display:none}
  .touch-hint{display:inline}
}
@media(max-width:900px){
  .controls{flex-direction:column;align-items:stretch}
  .dock{width:min(410px,calc(100% - 16px))}
  .row select{flex:1;width:0;max-width:none}
  .row button{padding:0 6px;font-size:13px;flex:auto}
  .row button:has(svg){flex:none}
  nav select{max-width:174px}
  .dock kbd{display:none}
}
@media(max-width:420px){nav select{max-width:calc(100vw - 234px)}}
@media(max-height:680px){.tip{top:calc(50% + 32px)}}
@media(max-height:500px) and (min-width:600px){
  .hint{display:none}
  .tip{top:calc(50% - 82px)}
  .dock{width:min(735px,calc(100% - 16px));bottom:6px}
  .controls{flex-direction:row;align-items:center}
  .row{flex:1}
  .steps{position:absolute;bottom:100%;left:0}
}
</style>
