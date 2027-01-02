<script setup lang="ts">
import {computed,onBeforeUnmount,onMounted,ref,watch} from 'vue'
import type {ArchitecturalScene} from 'architectural-plan'
import type {DesignEngine,SceneNode,Trace,Vec3,View} from '@apartments/viewer'
import type {Guides} from '../project'
import {mealGuide,pipeStudy,robotPath,lightStudy,loftStudy,platformAccess,sampleLoad,storageExamples} from '../studies'

const props=defineProps<{
  engine:DesignEngine,scene:ArchitecturalScene,guides:Guides,panel:string,unit?:SceneNode,
  selected?:SceneNode,preset?:number,text:(s:string)=>string,ui:Record<string,string>
}>()
const emit=defineEmits<{select:[id:string],traces:[items:Trace[]],view:[view:View]}>()
const {engine:e,guides:g,panel,unit}=props
const config=g.presentation
const index=e.scene.index!
const scope=unit?.instanceId??unit?.id
const preset=ref(props.preset??0)
const changes=ref(0)
const modes=['slide','lift','swing','fold']
const example=ref(true),angle=ref(45),power=ref(g.lightRefs.map(()=>100)),drain=ref(0),branch=ref(-1)
const inlet=ref(g.bath.inlet),offset=ref(g.bath.offset),toilet=ref(props.scene.plan.connections.find(p=>p.id===g.bath.toilet)?.z??0)
const moves=[...index.movements.keys()].map(id=>index.nodes.get(id)!).filter(n=>n.instanceId===scope)
const slides=moves.filter(m=>m.motion&&'offset' in m.motion&&m.motion.offset[0]!==0)
const method=ref(panel==='opening'&&unit?.id===config.loftUnit?modes[preset.value]:'slide')
const paths=computed(()=>panel==='robot'?robotPath(props.scene,g.robot):undefined)
const pipes=computed(()=>panel==='plumbing'?pipeStudy(props.scene,g.bath,{position:drain.value,inlet:inlet.value,offset:offset.value,toilet:toilet.value}):undefined)
const load=computed(()=>{void changes.value;return panel==='opening'&&props.selected?sampleLoad(e,props.selected,g):undefined})
const service=computed(()=>{void changes.value;return moves.some(n=>n.id===g.portal.platform)?platformAccess(e,g.portal):undefined})
const lift=computed(()=>method.value!=='slide'&&slides.length?loftStudy(e,slides[0],method.value,angle.value):undefined)
const snapshot=()=>({index:e.scene.index,cut:e.clipping.current,style:e.renderer.style,camera:e.camera.snapshot()})
let original:ReturnType<typeof snapshot>
const label=(key:string)=>props.text(index.nodes.get(key)?.name??key)
const row=(values:number[])=>values.map(v=>Math.round(v)/10).join(' × ')+' '+props.ui.units
const rounded=(v:number)=>Math.round(v*10)/10
const stop=e.on('motionChange',()=>{changes.value++})
function trace(){
  const traces:Trace[]=[]
  if(panel==='lighting')traces.push(...lightStudy(e,g,power.value))
  if(pipes.value){
    const {pipes:drains,supply}=pipes.value
    if(preset.value===1)traces.push(...supply)
    else if(preset.value!==3)traces.push(...drains.filter((_,i)=>branch.value===-1||i===branch.value))
  }
  if(paths.value)traces.push({points:paths.value.points,color:'#08796c',weight:3,dashed:true})
  if(panel==='levels'&&preset.value===config.levelsMeal)traces.push(...mealGuide(e,g))
  if(panel==='route')for(const path of g.catPath)traces.push({points:path.map(([x,y]):Vec3=>[x*10,y*10,g.routeHeight*10]),color:'#b65323',dashed:true})
  if(panel==='opening'){
    if(example.value&&load.value)traces.push(...load.value.traces)
    if(example.value&&unit?.id===config.storageUnit)traces.push(...storageExamples(e,g,unit))
    if(lift.value)traces.push(...lift.value.traces)
  }
  emit('traces',traces)
}
function view(){
  if(panel==='levels'&&scope===config.levelsUnit){
    const group=g.cat[preset.value]??g.cat[0]
    const parts=group.members.map(id=>e.scene.bounds(id))
    e.clipping.set({axis:'z',min:Math.min(...parts.map(b=>b.min[2])),max:Math.max(...parts.map(b=>b.max[2]))})
    e.camera.setView('top');e.camera.fit(group.members[0],1.75)
  }
  if(panel==='plumbing'){
    e.camera.setView(config.plumbingViews[preset.value])
    e.camera.fit(g.bath.room,1.15)
    e.clipping.set({axis:'z',min:0,max:config.plumbingHeights[preset.value]*10})
    e.renderer.setStyle(preset.value>=2?'xray':'diagram')
  }
  if(panel==='robot')e.scene.region()
  if(panel==='lighting')emit('view','front')
  if(panel==='opening'&&scope===config.loftUnit){
    if(lift.value){
      e.camera.setView(method.value==='lift'?'right':'top')
      e.camera.fit(index.parents.get(slides[0].id),2.45)
      e.renderer.setStyle('xray')
    }else if(slides.length){
      e.camera.restore(original.camera)
      e.renderer.setStyle(original.style)
    }
  }
  trace()
}
watch([example,power,load,lift,pipes,branch],trace,{deep:true})
watch([preset,method],view)
onMounted(()=>{
  // К этому моменту Viewer применил корень и срез нового адреса.
  original=snapshot()
  view()
})
onBeforeUnmount(()=>{
  stop()
  emit('traces',[])
  if(!original||e.scene.index!==original.index||e.scene.root!==unit?.id)return
  if(panel==='opening'&&!lift.value)return
  if(panel==='robot')e.scene.region(g.robot.room)
  if(['levels','plumbing','lighting'].includes(panel)||lift.value)e.camera.restore(original.camera)
  e.clipping.set(original.cut);e.renderer.setStyle(original.style)
})
</script>

<template>
  <div class="guide-panel">
    <h2 v-if="panel!=='opening'">{{ui[panel]}}</h2>
    <template v-if="panel==='lighting'">
      <button v-for="(values,key) in g.lighting" :key="key" :aria-pressed="values.join()===power.join()" @click="power=[...values]">{{text(key)}}</button>
      <label v-for="(id,i) in g.lightRefs" :key="id">{{label(id)}} · {{power[i]}}%
        <input v-model.number="power[i]" type="range" min="0" max="100">
      </label>
    </template>
    <template v-if="panel==='route'">
      <button v-for="id in g.deck" :key="id" @click="emit('select',id)">{{label(id)}}</button>
    </template>
    <template v-if="panel==='levels'">
      <button v-for="(level,i) in g.cat" :key="i" :aria-pressed="i===preset" @click="preset=i">{{i+1}} · {{text(level.name)}}</button>
      <h3>{{ui.structure}}</h3>
      <button v-for="id in g.cat[preset]?.members" :key="id" @click="emit('select',id)">{{label(id)}}</button>
    </template>
    <template v-if="paths">
      <p>Ø {{paths.diameter}} {{ui.units}} · {{ui.gap}} {{rounded(paths.gap)}} {{ui.units}}</p>
      <p>{{text(config.robotNote)}}</p>
      <button @click="emit('select',g.robot.unit)">{{label(g.robot.unit)}}</button>
    </template>
    <template v-if="panel==='plumbing'&&pipes">
      <button v-for="(name,i) in config.plumbingTitles" :key="i" :aria-pressed="i===preset" @click="preset=i">{{text(name)}}</button>
      <template v-if="preset===0||preset===2||preset===4">
        <select v-model.number="branch" :aria-label="ui.filter">
          <option :value="-1">{{text('Все')}}</option>
          <option v-for="(key,i) in [g.bath.shower,g.bath.basin,g.bath.toilet]" :key="key" :value="i">{{label(key)}}</option>
        </select>
        <button v-for="(name,i) in config.drainTitles" :key="i" :aria-pressed="drain===i" @click="drain=i">{{text(name)}}</button>
        <label>{{text(config.inletTitle)}} · {{inlet}}<input v-model.number="inlet" type="range" :min="config.limits[0][0]" :max="config.limits[0][1]"></label>
        <label>{{text('От оси сифона до борта')}} · {{offset}}<input v-model.number="offset" type="range" :min="config.limits[1][0]" :max="config.limits[1][1]"></label>
        <label>{{text(config.toiletTitle)}} · {{toilet}}<input v-model.number="toilet" type="range" :min="config.limits[2][0]" :max="config.limits[2][1]"></label>
        <p v-for="(pipe,i) in pipes.pipes" :key="i" :style="{color:pipe.color}">Ø{{pipe.diameter}} · {{rounded(pipe.run)}} {{ui.units}} · Z {{rounded(pipe.axis)}} {{ui.units}}</p>
        <strong>{{ui.height}} · {{pipes.height}} {{ui.units}}</strong>
        <p :class="{conflict:pipes.gaps.some(v=>v<=0)}">{{ui.gap}} · {{pipes.gaps.map(rounded).join(' / ')}} {{ui.units}}</p>
        <button @click="inlet=g.bath.inlet;offset=g.bath.offset;toilet=scene.plan.connections.find(p=>p.id===g.bath.toilet)!.z;drain=0">{{text('Сбросить пример')}}</button>
      </template>
      <p v-else-if="preset===1">{{text('ХВС')}} · {{text('ГВС')}}</p>
      <button v-else v-for="id in [g.bath.riser,g.bath.tray,g.bath.water]" :key="id" @click="emit('select',id)">{{label(id)}}</button>
    </template>
    <p v-if="panel==='opening'&&service" :class="{conflict:service.hit}">{{ui.gap}} · {{rounded(service.gap)}} {{ui.units}}. {{text(config.platformNote)}}</p>
    <template v-if="panel==='opening'">
      <button v-if="unit?.id===config.storageUnit||load" :aria-pressed="example" @click="example=!example">{{text(example?'Без наполнения':'Показать вещи')}}</button>
      <template v-if="load">
        <p>{{ui.innerSize}} · {{row(load.space.size)}}</p>
        <p>{{ui.gap}} · {{load.space.gaps.map(v=>v/10).join(' + ')}} {{ui.units}}</p>
        <p v-if="example">{{text(load.name)}} · {{load.size.join(' × ')}} {{ui.units}} · {{load.count}} {{ui.qty}}</p>
      </template>
      <template v-if="unit?.id===config.storageUnit">
        <p v-for="shoe in g.shoePlaces06" :key="shoe.name">{{text(shoe.name)}} · {{shoe.clear.join(' × ')}} {{ui.units}}</p>
      </template>
      <template v-if="unit?.id===config.loftUnit">
        <h3>{{text('Антресоль')}}</h3>
        <button v-for="(key,i) in modes" :key="key" :aria-pressed="method===key" @click="method=key">{{text(['Купе','Подъём','Распашные','Книжка'][i])}}</button>
        <label v-if="lift">{{ui.angle}} {{angle}}°<input v-model.number="angle" type="range" min="0" :max="method==='lift'?105:90"></label>
        <p v-if="lift" :class="{conflict:lift.hit}">{{ui.draft}} · {{ui.progress}} {{rounded(lift.reach)}} {{ui.units}}</p>
      </template>
    </template>
    <p v-if="panel!=='opening'||load||unit?.id===config.storageUnit||unit?.id===config.loftUnit"><small>{{ui.exampleOnly}}</small></p>
  </div>
</template>
<style scoped>
.guide-panel h2{margin:10px 0}
.guide-panel label{display:block;margin:9px 0}
.guide-panel button{margin:2px 3px 2px 0}
.guide-panel .conflict{color:#a84622;background:#fff3e2;padding:6px}
</style>
