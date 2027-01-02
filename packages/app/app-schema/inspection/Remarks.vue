<script setup lang="ts">
import {computed,ref,shallowRef} from 'vue'
import type {SceneNode} from '@apartments/viewer'
import {records,validRemark,resolveRemark,type SchemaProject} from '../project'
const props=defineProps<{root:SceneNode,project:SchemaProject,nodes:ReadonlyMap<string,SceneNode>,ui:Record<string,string>,text:(s:string)=>string}>()
const emit=defineEmits<{select:[id:string]}>()
const unit=props.root.instanceId??props.root.id
const store=records(props.project.storage+'.remarks.v1.'+unit,validRemark)
const notes=shallowRef(store.items)
const writing=ref(-1),draft=ref(''),error=ref(!store.readable)
const rows=computed(()=>notes.value.map(n=>({...n,id:resolveRemark(n.target,props.project,props.nodes)})))
function save(i:number,remove=false){
  const next=notes.value.slice()
  if(remove)next.splice(i,1)
  else next[i]={...next[i],text:draft.value}
  if(!store.save(next)){error.value=true;return}
  notes.value=store.items
  writing.value=-1
}
</script>
<template>
  <p>{{ui.remarkHelp}}</p>
  <p v-if="error" role="alert">{{ui.dataError}}</p>
  <p v-else-if="!rows.length">{{ui.none}}</p>
  <article v-for="(n,i) in rows" :key="i">
    <button :disabled="!n.id" @click="n.id&&emit('select',n.id)">{{n.id?text(nodes.get(n.id)!.name):ui.missing}}</button>
    <template v-if="writing===i">
      <textarea v-model="draft" :aria-label="ui.remarks"/>
      <button @click="save(i)">{{ui.save}}</button>
      <button @click="writing=-1">{{ui.cancel}}</button>
      <button @click="save(i,true)">{{ui.remove}}</button>
    </template>
    <template v-else>
      <p translate="no">{{n.text}}</p>
      <button @click="writing=i;draft=n.text">{{ui.edit}}</button>
    </template>
  </article>
</template>
