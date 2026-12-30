<script setup lang="ts">
import {computed,ref} from 'vue'
import {views,toMm,mm,type Cut,type DesignEngine,type Lens,type Style,type View} from '@apartments/design-engine'
import PanStick from './PanStick.vue'
import {label,type Locale} from '../localization/index.ts'
const props=defineProps<{
  engine:DesignEngine,version:number,locale:Locale,active:string,lenses:Lens[],
  names:Record<string,string>,measuring:boolean,preview:boolean,previewMode:boolean,spreadEnabled:boolean,layers:string[],hidden:string[]
}>()
const emit=defineEmits<{lens:[id:string],fit:[],measure:[],layers:[keys:string[]],view:[key:View]}>()
const panel=ref('')
const t=(key:string)=>props.names[key]??label(key,props.locale)
const styles:Style[]=['materials','diagram','drawing','wireframe','xray']
const viewNames:View[]=[...Object.keys(views) as View[],'free']
const state=computed(()=>{
  const {engine,version}=props
  return {version,camera:engine.camera.snapshot(),style:engine.renderer.style,
    spread:engine.scene.spread,cut:engine.clipping.current,disabled:engine.lenses.active?.disabled??[]}
})
const plane=ref<'x'|'y'|'z'|'angle'>('z')
const azimuth=ref(45),elevation=ref(0)
const low=ref(0),high=ref(1350)
const bounds=computed(()=>{
  void props.version
  const box=props.engine.scene.bounds()
  const axis='xyz'.indexOf(plane.value)
  if(axis<0){
    const max=Math.ceil(Math.hypot(...box.min,...box.max)/10)
    return [-max,max]
  }
  return [Math.floor(toMm(box.min[axis])),Math.ceil(toMm(box.max[axis]))]
})
function section(){
  if(!Number.isFinite(low.value)||!Number.isFinite(high.value))return
  const min=mm(Math.min(low.value,high.value)),max=mm(Math.max(low.value,high.value))
  const a=azimuth.value*Math.PI/180,b=elevation.value*Math.PI/180
  const cut:Cut=plane.value==='angle'?{normal:[Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),Math.sin(b)],min,max}:
    {axis:plane.value,min,max}
  props.engine.clipping.set(cut)
}
function changeAxis(){
  low.value=bounds.value[0]
  high.value=Math.round((low.value+bounds.value[1])/2)
  section()
}
function show(key:string){
  panel.value=panel.value===key?'':key
  if(key==='cut'){
    const cut=state.value.cut
    plane.value=cut?'axis' in cut?cut.axis:'angle':'z'
    low.value=cut?toMm(cut.min):bounds.value[0]
    high.value=cut?toMm(cut.max):bounds.value[1]
  }
}
function layer(key:string){
  const set=new Set(props.hidden)
  if(set.has(key))set.delete(key)
  else set.add(key)
  emit('layers',[...set])
}
function chooseView(value:View){
  emit('view',value)
  panel.value=''
}
function lens(value:string){emit('lens',value);panel.value=''}
function close(){
  if(!panel.value)return false
  panel.value=''
  return true
}
defineExpose({close})
</script>

<template>
  <PanStick v-if="!panel" :engine="engine" :locale="locale"/>
  <div class="dv-tools" :aria-label="t('controls')" role="group">
    <div v-if="panel" class="dv-pop" @keydown.esc.stop.prevent="close">
      <div class="dv-heading"><strong>{{t(panel)}}</strong><button :aria-label="t('close')" @click="close">×</button></div>
      <template v-if="panel==='view'">
        <div class="dv-options">
          <button v-for="v in viewNames" :key="v" :data-view="v" :aria-pressed="state.camera.view===v" @click="chooseView(v)">{{t(v)}}</button>
        </div>
        <label>{{t('projection')}}
          <select :value="state.camera.projection" @change="engine.camera.setProjection(($event.target as HTMLSelectElement).value==='perspective'?'perspective':'orthographic')">
            <option value="orthographic">{{t('orthographic')}}</option><option value="perspective">{{t('perspective')}}</option>
          </select>
        </label>
        <label v-if="!preview&&!engine.renderer.overlay">{{t('style')}}
          <select :value="state.style" @change="engine.renderer.setStyle(($event.target as HTMLSelectElement).value as Style)">
            <option v-for="s in styles" :key="s" :value="s">{{t(s)}}</option>
          </select>
        </label>
      </template>
      <div v-if="panel==='lens'" class="dv-options">
        <button v-for="l in lenses" :key="l.id" :data-lens="l.id" :aria-pressed="active===l.id" @click="lens(l.id)">{{t(l.id)}}</button>
      </div>
      <template v-if="panel==='cut'">
        <p v-if="state.disabled.includes('cut')">{{t('disabled')}}</p>
        <template v-else>
          <div class="dv-options">
            <button v-for="axis in (['x','y','z','angle'] as const)" :key="axis" :aria-pressed="plane===axis"
              @click="plane=axis;changeAxis()">{{axis==='angle'?t('arbitrary'):axis.toUpperCase()}}</button>
          </div>
          <template v-if="plane==='angle'">
            <label>{{t('azimuth')}} {{azimuth}}°<input v-model.number="azimuth" type="range" min="-180" max="180" @input="section"></label>
            <label>{{t('elevation')}} {{elevation}}°<input v-model.number="elevation" type="range" min="-90" max="90" @input="section"></label>
          </template>
          <label>{{t('low')}} <input v-model.number="low" type="number" :min="bounds[0]" :max="bounds[1]" @change="section">{{t('units')}}</label>
          <input v-model.number="low" type="range" :min="bounds[0]" :max="bounds[1]" :aria-label="t('low')" @input="section">
          <label>{{t('high')}} <input v-model.number="high" type="number" :min="bounds[0]" :max="bounds[1]" @change="section">{{t('units')}}</label>
          <input v-model.number="high" type="range" :min="bounds[0]" :max="bounds[1]" :aria-label="t('high')" @input="section">
          <div class="dv-row">
            <button @click="low=high;section()">{{t('section')}}</button>
            <button @click="engine.clipping.set();close()">{{t('reset')}}</button>
          </div>
        </template>
      </template>
      <template v-if="panel==='layers'">
        <div class="dv-options">
          <label v-for="key in layers" :key="key">
            <input type="checkbox" :checked="!hidden.includes(key)" @change="layer(key)">{{t(key)}}
          </label>
        </div>
        <button @click="emit('layers',[])">{{t('show')}}</button>
      </template>
    </div>
    <div class="dv-bar">
      <button v-if="(!preview||previewMode)&&lenses.length>1" data-tool="lens" :aria-label="t('lens')" :aria-expanded="panel==='lens'" :class="{primary:active!=='none'}" @click="show('lens')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
        <span>{{t(active==='none'&&!previewMode?'lens':active)}}</span>
      </button>
      <label v-if="spreadEnabled&&!preview&&!state.disabled.includes('spread')" class="dv-spread" :title="t('spread')">
        <span><span>{{t('spread')}}</span> {{Math.round(state.spread*100)}}%</span>
        <input :aria-label="t('spread')" type="range" min="0" max="100" :value="Math.round(state.spread*100)"
          @input="engine.scene.explode(($event.target as HTMLInputElement).valueAsNumber/100)">
      </label>
      <button data-tool="view" :disabled="!!engine.lenses.active?.fixedView" :aria-label="t('view')" :aria-expanded="panel==='view'" @click="show('view')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 9 5v10l-9 5-9-5V7Zm0 20V12L3 7m9 5 9-5"/></svg><span>{{t('view')}}</span>
      </button>
      <button v-if="!preview" data-tool="cut" :aria-label="t('cut')" :title="t('cut')" :aria-pressed="!!state.cut" :aria-expanded="panel==='cut'" @click="show('cut')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h16v5M4 15v5h16v-5M2 12h5m3 0h4m3 0h5"/></svg>
      </button>
      <button v-if="!preview" data-tool="measure" :title="t('measure')" :aria-label="t('measure')" :aria-pressed="measuring" @click="close();emit('measure')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 16 16 3l5 5L8 21ZM7 12l2 2m1-5 3 3m0-6 2 2"/></svg>
      </button>
      <button v-if="!preview&&layers.length>1" data-tool="layers" :title="t('layers')" :aria-label="t('layers')" :aria-expanded="panel==='layers'" @click="show('layers')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/></svg>
      </button>
    </div>
  </div>
</template>
