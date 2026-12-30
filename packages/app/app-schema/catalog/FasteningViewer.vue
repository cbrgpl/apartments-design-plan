<script setup lang="ts">
import {computed,ref,shallowRef,watch} from 'vue'
import {DesignViewer} from '@apartments/viewer'
import type {FurnitureModel} from '@apartments/furniture-lib'
import {openFastening} from '../hardware'
import {messages,type Context} from '../project'

const props=defineProps<{model:FurnitureModel,fasteningId:string,language:Context['language']}>()
const emit=defineEmits<{back:[],error:[cause:unknown]}>()
const ui=computed(()=>messages(props.language.locale))
const viewer=ref<InstanceType<typeof DesignViewer>>()
const sample=shallowRef<ReturnType<typeof openFastening>>()
const example=ref(false),progress=ref(0)
const lenses=[{id:'example'}]
const lensIds=['none','example']
let animation=0
function stop(){cancelAnimationFrame(animation)}
function play(){
  stop()
  const from=progress.value,end=from===100?0:100,start=performance.now()
  function frame(now:number){
    const t=Math.min(1,(now-start)/950)
    progress.value=Math.round(from+(end-from)*t)
    if(t<1)animation=requestAnimationFrame(frame)
  }
  animation=requestAnimationFrame(frame)
}
watch([()=>props.model,()=>props.fasteningId],([model,id],_,cleanup)=>{
  progress.value=0
  try{
    const next=openFastening(model,id)
    sample.value=next
    cleanup(()=>{stop();next.dispose()})
  }catch(cause){sample.value=undefined;emit('error',cause)}
},{immediate:true})
watch([()=>viewer.value?.engine,sample,progress,example],([engine,current,value,show])=>{
  if(!engine||!current)return
  const {detail}=current
  const [w,h]=detail.update(value/100,show)
  viewer.value?.usePreview({object:detail.scene,scale:10},[w*14,h*14])
},{flush:'post'})
</script>

<template>
  <DesignViewer v-if="sample" ref="viewer" :scene="sample.scene" :root="model.root.id" :locale="language.locale"
    :translate="language.text" :names="{none:ui.fastening,example:ui.example}" :lenses="lenses" :lens-ids="lensIds"
    :spread-enabled="false" preview-mode @lens="example=$event==='example'" @back="emit('back')" @error="emit('error',$event)">
    <template #inspector><span hidden/></template>
    <template #lens>
      <div v-if="sample.detail.motion" class="dv-row">
        <button data-play :title="ui.start" @click="play">▶ {{ui.progress}} {{progress}}%</button>
        <input v-model.number="progress" type="range" min="0" max="100" :aria-label="ui.progress" @input="stop">
      </div>
      <p>{{language.text(sample.detail.principle)}}</p>
    </template>
  </DesignViewer>
</template>
