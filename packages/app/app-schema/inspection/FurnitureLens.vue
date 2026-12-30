<script setup lang="ts">
import {computed,onBeforeUnmount,ref,watch} from 'vue'
import {catalog,furnitureTools,type FurnitureModel,type AssemblyStep,type FasteningMethod} from '@apartments/furniture-lib'
import type {DesignEngine,SceneNode} from '@apartments/viewer'
import {FasteningViewer} from '../catalog'
import type {Context} from '../project'

const props=defineProps<{
  active:string,engine:DesignEngine,model:FurnitureModel,root:SceneNode,recipe?:AssemblyStep[],selected?:SceneNode,
  ui:Record<string,string>,language:Context['language']
}>()
const emit=defineEmits<{error:[cause:unknown]}>()
const {engine,model,language}=props
const {text}=language
const tools=furnitureTools(model,props.recipe)
const originalHidden=engine.scene.hidden
const originalScene=engine.scene.index
const originalPose=engine.motion.snapshot()
const spread=engine.scene.spread
const scope=props.root.localId??model.root.id
const instance=props.root.instanceId!
const assembly=props.active==='assembly'?tools.assembly(scope):undefined
const step=ref(1)
const stage=computed(()=>assembly?.steps[Math.max(0,Math.ceil(step.value)-1)])

const method=ref(''),chosen=ref(''),hovered=ref('')
const dialog=ref<HTMLDialogElement>()
const detail=ref('')
const all=new Set(assembly?[]:tools.links(scope))
const available=computed(()=>{
  const part=props.selected?.localId
  const filter=part&&part!==scope?new Set(tools.links(part)):all
  return model.fastenings.filter(f=>all.has(f.id)&&filter.has(f.id))
})
const methods=computed(()=>Object.entries(catalog.fastenings).filter(([key])=>available.value.some(f=>f.methodRef===key)))
const visible=computed(()=>available.value.filter(f=>!method.value||f.methodRef===method.value))
const shown=computed(()=>new Set(visible.value.map(f=>f.id)))
const link=computed(()=>visible.value.find(f=>f.id===(hovered.value||chosen.value))??visible.value[0])
const joint=computed(()=>model.fastenings.find(f=>f.id===detail.value))
function name(id:string){
  if(id==='@wall'||id==='@floor')return text(id==='@wall'?'Стена':'Пол')
  return text(engine.scene.index?.nodes.get(id===model.root.id?instance:instance+'/'+id)?.name??id)
}
function title(key:string){
  const type=catalog.fastenings[key as FasteningMethod]
  return type.number+' · '+text(type.name)
}
function cycle(delta:number){
  const i=visible.value.findIndex(f=>f===link.value)
  chosen.value=visible.value[(i+delta+visible.value.length)%visible.value.length].id
}
function inspect(id:string){
  if(!shown.value.has(id)||!dialog.value||dialog.value.open)return
  chosen.value=detail.value=id
  dialog.value.showModal()
}
function close(){
  dialog.value?.close()
  detail.value=''
}
watch(methods,list=>{if(!list.some(([id])=>id===method.value))method.value=''})
if(assembly){
  engine.motion.reset()
  engine.scene.explode(0)
  watch(step,value=>{
    const {hidden,offsets}=assembly.pose(value)
    const key=(id:string)=>instance+'/'+id
    const axes=engine.scene.body(instance,'design').axes
    engine.scene.hide([...originalHidden,...hidden.map(key)])
    engine.scene.offsets(new Map([...offsets].map(([id,[x,y,z]])=>[key(id),
      [axes[0][0]*x+axes[1][0]*y,axes[0][1]*x+axes[1][1]*y,z]])))
  },{immediate:true})
}else{
  const hardware=tools.overlay()
  engine.renderer.setOverlay({
    object:hardware.object,
    update:()=>hardware.update(engine,instance,shown.value,link.value?.id),
    pick:inspect,
    hover:id=>{hovered.value=id??''}
  })
  watch([shown,link],()=>engine.renderer.render(),{flush:'post'})
}
onBeforeUnmount(()=>{
  close()
  if(!assembly){
    if(engine.renderer.overlay?.object===tools.overlay().object)engine.renderer.setOverlay()
  }else if(engine.scene.index===originalScene){
    engine.motion.restore(originalPose)
    engine.scene.offsets(new Map())
    if(engine.scene.root===props.root.id){
      engine.scene.hide(originalHidden)
      engine.scene.explode(spread)
    }
  }
  tools.dispose()
})
</script>

<template>
  <template v-if="assembly">
    <p>{{ui.step}} {{Math.ceil(step)}} / {{assembly.steps.length}}</p>
    <b v-if="stage">{{text(stage.name)}}</b>
    <small v-if="stage">{{[...stage.numbers,...stage.methods].join(' · ')}}</small>
    <input v-model.number="step" type="range" min="0" :max="assembly.steps.length" step=".05" :aria-label="ui.step">
    <div class="dv-row">
      <button data-step="prev" :disabled="!step" @click="step=Math.ceil(step)-1">← {{ui.previous}}</button>
      <button data-step="next" :disabled="step===assembly.steps.length" @click="step=Math.floor(step)+1">{{ui.next}} →</button>
    </div>
  </template>
  <template v-else>
    <div class="joint-browser">
      <select v-model="method" :aria-label="ui.method" data-method>
        <option value="">{{ui.allMethods}}</option>
        <option v-for="[key] in methods" :key="key" :value="key">{{title(key)}}</option>
      </select>
      <template v-if="link">
        <div class="dv-row">
          <button :aria-label="ui.previous" :disabled="visible.length<2" @click="cycle(-1)">←</button>
          <select :value="link.id" :aria-label="ui.joint" data-joint @change="chosen=($event.target as HTMLSelectElement).value">
            <option v-for="(f,i) in visible" :key="f.id" :value="f.id">{{i+1}} / {{visible.length}} · {{name(f.partRef)}} → {{name(f.supportRef)}}</option>
          </select>
          <button :aria-label="ui.next" :disabled="visible.length<2" @click="cycle(1)">→</button>
        </div>
        <button class="primary" data-open-joint :title="ui.inspectJoint" @click="inspect(link.id)">{{title(link.methodRef)}} ↗</button>
        <small>{{name(link.partRef)}} → {{name(link.supportRef)}} · {{link.qty?link.qty+' '+ui.qty:ui.unknown}}</small>
        <small>{{ui.pickJoint}} {{ui.schematic}}</small>
      </template>
      <p v-else>{{ui.noHardware}}</p>
    </div>
    <Teleport to="body">
      <dialog ref="dialog" class="joint-dialog" :aria-label="joint?title(joint.methodRef):ui.fastening"
        @cancel.prevent="close" @keydown.esc.stop @click.self="close">
        <header>
          <h2 v-if="joint">{{title(joint.methodRef)}}</h2>
          <button autofocus :aria-label="ui.close" @click="close">×</button>
        </header>
        <FasteningViewer v-if="joint" :model="model" :fastening-id="joint.id" :language="language"
          @back="close" @error="close();emit('error',$event)"/>
      </dialog>
    </Teleport>
  </template>
</template>

<style scoped>
.joint-browser{display:grid;min-width:0;gap:6px}
.joint-browser .dv-row{flex-wrap:nowrap}
.joint-browser select{min-width:0}
.joint-browser small{line-height:1.4;overflow-wrap:anywhere}
.joint-browser small:last-child{color:#526b6e}
.joint-dialog{padding:0;width:min(1060px,96vw);height:min(780px,94dvh);max-height:100dvh;max-width:100vw;overflow:hidden}
.joint-dialog[open]{display:grid;grid-template-rows:auto minmax(0,1fr)}
.joint-dialog::backdrop{background:#102932ad}
.joint-dialog header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 14px 9px 20px}
.joint-dialog h2{font-size:17px;margin:0}
.joint-dialog button{border:1px solid #d2e0dd;border-radius:10px;background:white;min-width:40px;min-height:40px;font-size:22px}
@media(width <= 640px),(height <= 460px){
  .joint-dialog{width:100vw;height:100dvh;border-radius:0}
  .joint-dialog header{padding:4px 8px 4px 12px}
  .joint-dialog h2{font-size:14px}
  .joint-browser small:last-child{display:none}
  .joint-browser{gap:3px}
}
</style>
