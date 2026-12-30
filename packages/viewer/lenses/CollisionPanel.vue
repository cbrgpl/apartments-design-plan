<script setup lang="ts">
import {ref,shallowRef} from 'vue'
import {mm,toMm,type DesignEngine,type Diagnostic} from '@apartments/design-engine'
import {format,label,type Locale} from '../localization/index.ts'
const props=defineProps<{engine:DesignEngine,locale:Locale,translate:(s:string)=>string,motion?:string}>()
const gap=ref(0),result=shallowRef<Diagnostic[]>()
const t=(id:string)=>label(id,props.locale)
const title=(id:string)=>props.translate(props.engine.scene.index?.nodes.get(id)?.name??id)
function check(travel=false){
  const {scene}=props.engine
  const root=scene.root
  const index=scene.index!
  const include=(a:string,b:string)=>{
    const inScope=(id:string)=>index.path(id).includes(root!)
    if(root&&!inScope(a)&&!inScope(b))return false
    if(!root&&!travel&&index.path(a)[0]===index.path(b)[0])return false
    return true
  }
  const options={clearance:mm(Math.max(0,Number(gap.value)||0)),include}
  if(travel&&props.motion){
    const hits=scene.sweep(new Map([[props.motion,props.engine.motion.progress(props.motion)?0:1]]),32,options)
    const seen=new Set<string>()
    result.value=hits.filter(hit=>{
      const key=hit.ids.slice().sort().join('/')
      if(seen.has(key))return false
      seen.add(key)
      return true
    })
  }else result.value=[...scene.index!.diagnostics.filter(d=>!root||d.ids.some(id=>index.path(id).includes(root))),...scene.collisions(options)]
}
</script>
<template>
  <label>{{t('clearance')}} <input v-model.number="gap" type="number" min="0" step=".1"> {{t('units')}}</label>
  <div class="dv-row">
    <button @click="check()">{{t('checks')}}</button>
    <button :disabled="!motion" :title="!motion?t('selectMotion'):undefined" @click="check(true)">{{t('sample')}}</button>
  </div>
  <p v-if="result" role="status">{{t('result')}} · {{result.length}}</p>
  <button v-for="(item,i) in result" :key="i" class="dv-report" @click="engine.selection.select(item.ids)">
    <span>{{item.ids.map(title).join(' · ')}}</span>
    <small>{{t(item.code)}} · {{format(toMm(item.actual),locale)}} / {{format(toMm(item.expected),locale)}} {{t('units')}}
      {{item.progress===undefined?'':' · '+Math.round(item.progress*100)+'%'}}</small>
    <small>XYZ · {{item.point.map(v=>format(toMm(v),locale)).join(' · ')}}</small>
  </button>
</template>
