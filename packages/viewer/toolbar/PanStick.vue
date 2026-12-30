<script setup lang="ts">
import {onUnmounted,ref} from 'vue'
import type {DesignEngine} from '@apartments/design-engine'
import {label,type Locale} from '../localization/index.ts'

const props=defineProps<{engine:DesignEngine,locale:Locale}>()
const directions=[['panUp',0,-1],['panRight',1,0],['panDown',0,1],['panLeft',-1,0]] as const
const knob=ref<HTMLElement>()
const speedLimit=420
let pointer:number|undefined,frame=0,last=0,vx=0,vy=0,tapTime=0
function tick(now:number){
  const dt=Math.max(0,Math.min(now-last,50))/1000
  last=now
  if(vx||vy)props.engine.camera.pan(-vx*dt,-vy*dt)
  tapTime=Math.max(0,tapTime-dt)
  frame=requestAnimationFrame(tick)
}
function move(e:PointerEvent){
  if(pointer!==e.pointerId)return
  const rect=(e.currentTarget as HTMLElement).getBoundingClientRect()
  const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2
  const distance=Math.hypot(x,y),radius=rect.width*.3
  const speed=Math.max(0,Math.min(1,(distance-4)/(radius-4)))*speedLimit
  const scale=Math.min(1,radius/(distance||1))
  vx=speed*x/(distance||1)
  vy=speed*y/(distance||1)
  knob.value!.style.transform='translate('+x*scale+'px,'+y*scale+'px)'
}
function start(e:PointerEvent){
  if(pointer!==undefined||e.button!==0)return
  const pad=e.currentTarget as HTMLElement
  pad.setPointerCapture(e.pointerId)
  pointer=e.pointerId
  move(e)
  // Короткое касание стрелки даёт один шаг WASD даже между двумя кадрами.
  tapTime=(e.target as Element).closest('button')?30/speedLimit:0
  last=performance.now()
  frame=requestAnimationFrame(tick)
  window.addEventListener('blur',stop)
  document.addEventListener('visibilitychange',stop)
}
function stop(){
  cancelAnimationFrame(frame)
  pointer=undefined
  if(knob.value)knob.value.style.transform=''
  window.removeEventListener('blur',stop)
  document.removeEventListener('visibilitychange',stop)
}
function release(e:PointerEvent){
  if(pointer!==e.pointerId)return
  if(e.type==='pointerup'&&tapTime)props.engine.camera.pan(-vx*tapTime,-vy*tapTime)
  stop()
}
onUnmounted(stop)
</script>

<template>
  <div class="dv-stick" data-viewer-control role="group" :aria-label="label('pan',locale)"
    @pointerdown.prevent="start" @pointermove="move" @pointerup="release" @pointercancel="release"
    @lostpointercapture="release" @contextmenu.prevent>
    <button v-for="([key,x,y],i) in directions" :key="key" :aria-label="label(key,locale)"
      :style="{transform:'rotate('+i*90+'deg)'}" @click="!$event.detail&&engine.camera.pan(-x*30,-y*30)">
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m6 12 4-4 4 4"/></svg>
    </button>
    <span ref="knob"/>
  </div>
</template>
