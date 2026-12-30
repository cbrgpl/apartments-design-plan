<script setup lang="ts">
import {computed,ref,shallowRef} from 'vue'
import type {VoxelProject,createDemo} from './world'
const {rooms}=defineProps<{rooms:VoxelProject['rooms']}>()

type Objects=ReturnType<ReturnType<typeof createDemo>['objects']>
const emit=defineEmits<{focus:[id:string],restore:[]}>()
const dialog=ref<HTMLDialogElement>()
const list=ref<HTMLElement>()
const room=ref(0)
const objects=shallowRef<Objects>([])
const groups=[
  {name:'Свет и техника',types:['switch','device','screen','water']},
  {name:'Мебель',types:['seat','bed']},
  {name:'Выдвижные секции',types:['drawer','rollout']},
  {name:'Дверцы и створки',types:['door','slide','oven','dish','partition']}
]
const sections=computed(()=>groups.map(({name,types})=>({
  name,items:objects.value.filter(f=>(!room.value || f.room===room.value) && types.includes(f.type))
})).filter(section=>section.items.length))

function state(item:Objects[number]){
  if(!room.value)return rooms.find(([id])=>id===item.room)?.[1]
  if(['device','water','switch','screen'].includes(item.type))return item.active?'Вкл':'Выкл'
  if(['seat','bed'].includes(item.type))return ''
  return item.active?'Открыто':'Закрыто'
}
function show(id:number,items:Objects){
  room.value=id
  objects.value=items
  dialog.value?.showModal()
  if(list.value)list.value.scrollTop=0
}
defineExpose({show})
</script>

<template>
<dialog id="catalog" ref="dialog" aria-labelledby="catalogTitle">
  <form method="dialog" class="row"><h2 id="catalogTitle">{{ $label('Предметы') }}</h2><button :aria-label="$label('Закрыть')">×</button></form>
  <div class="picker">
    <select id="area" v-model="room" :aria-label="$label('Комната с предметами')" @change="list && (list.scrollTop=0)">
      <option v-for="[id,name] in rooms" :key="id" :value="id">{{ $label(name) }}</option>
      <option :value="0">{{ $label('Вся квартира') }}</option>
    </select>
  </div>
  <p class="intro">{{ $label('Выберите предмет, чтобы навести на него прицел.') }}</p>
  <div id="objectList" ref="list">
    <template v-for="section in sections" :key="section.name">
      <h3>{{ $label(section.name) }}</h3>
      <button v-for="item in section.items" :key="item.id" :class="{active:item.active}" :data-object="item.id"
              :title="$label('Показать · '+item.label)" @click="dialog?.close();emit('focus',item.id)">
        {{ $label(item.label) }}<small>{{ $label(state(item)) }}</small>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>
      </button>
    </template>
    <template v-if="!sections.length">{{ $label('В этом помещении нет управляемых предметов.') }}</template>
  </div>
  <footer><button id="restore" @click="dialog?.close();emit('restore')">{{ $label('Вернуть предметы в исходное состояние') }}</button></footer>
</dialog>
</template>
