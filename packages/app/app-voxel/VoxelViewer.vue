<script setup lang="ts">
import type {SiteContext} from '../../shared/context'
const {context}=defineProps<{context:SiteContext<VoxelProject>}>()
import {computed,onMounted,reactive,ref} from 'vue'
import type {VoxelProject} from './world'
const {rooms}=context.project
import ObjectCatalog from './ObjectCatalog.vue'
import {startVoxels} from './viewer'

const canvas=ref<HTMLCanvasElement>()
const catalog=ref<InstanceType<typeof ObjectCatalog>>()
const manual=ref<HTMLDialogElement>()
const ui=reactive({
  room:4,inside:true,cut:'cut',seated:false,hint:'',notice:'',help:'',helpVisible:false,
  loading:'Собираю квартиру…'
})
const layers={cut:'Срез',full:'Все ярусы',open:'Без стен'}
const arrows=[['KeyW','Вперёд','↑'],['KeyA','Влево','←'],['KeyS','Назад','↓'],['KeyD','Вправо','→']]
const viewLabel=computed(()=>ui.inside?'Макет':'Внутри')
let viewer:ReturnType<typeof startVoxels>
onMounted(()=>{
  if(canvas.value && catalog.value)viewer=startVoxels(canvas.value,ui,catalog.value.show,context)
})
</script>

<template>
<canvas id="scene" ref="canvas" tabindex="0" :aria-label="$label('Воксельная квартира. Нажмите на сцену для управления мышью. WASD для ходьбы, клик или E для действия по прицелу, Esc для освобождения курсора.')"></canvas>
<svg id="reticle" :class="{ready:ui.hint}" viewBox="0 0 28 28" aria-hidden="true">
  <path d="M14 3v5m0 12v5M3 14h5m12 0h5"/>
  <circle cx="14" cy="14" r="1.6"/>
</svg>
<button id="interact" :hidden="!ui.hint" @click="viewer?.interact()">{{ ui.hint }}</button>
<button class="plate" id="stand" :hidden="!ui.seated" @click="viewer?.stand()">{{ $label('Встать') }}</button>
<div id="notice" role="status" :hidden="!ui.notice">{{ $label(ui.notice) }}</div>
<header>
  <component :is="context.navigation" :base="context.base" :voxel="true" button-class="plate" :revision="context.revision"/>
  <div class="plate choose"><svg viewBox="0 0 24 24"><path d="M12 2 2 7.5v10L12 23l10-5.5v-10zM2 7.5l10 5.2 10-5.2M12 13v10"/></svg>
    <select id="room" v-model="ui.room" :aria-label="$label('Помещение')" @change="viewer?.selectRoom()">
      <option :value="0" :hidden="ui.inside">{{ $label('Вся квартира') }}</option>
      <option v-for="[id,name] in rooms" :key="id" :value="id">{{ $label(name) }}</option>
    </select>
  </div>
  <div class="modes">
    <button id="objects" :hidden="!ui.inside" @click="viewer?.showObjects()" class="plate" :title="$label('Предметы · F')" :aria-label="$label('Предметы')">
      <svg viewBox="0 0 24 24"><path d="M3 4h18v16H3zM3 12h18M10 8h4M10 16h4"/></svg><span>{{ $label('Предметы') }}</span>
    </button>
    <button id="mapView" class="plate" :title="$label(viewLabel+' · M')" :aria-label="$label(viewLabel)" @click="viewer?.switchView()">
      <svg viewBox="0 0 24 24"><path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/></svg><span>{{ $label(viewLabel) }}</span>
    </button>
    <button id="guide" class="plate" @click="viewer?.stop();manual?.showModal()" :title="$label('Управление')" :aria-label="$label('Управление')">?</button>
  </div>
</header>
<div id="layers" class="plate" role="group" :aria-label="$label('Вид макета')">
  <button v-for="(title,layer) in layers" :key="layer" :data-layer="layer" :aria-pressed="ui.cut===layer"
          @click="viewer?.selectLayer(layer)">{{ $label(title) }}</button>
</div>
<div id="escape" class="plate"><kbd>Esc</kbd> {{ $label('Курсор') }}</div>
<ObjectCatalog :rooms="rooms" ref="catalog" @focus="viewer?.focus($event)" @restore="viewer?.restore()" />
<dialog id="manual" ref="manual" aria-labelledby="manualTitle">
  <form method="dialog" class="row"><h2 id="manualTitle">{{ $label('Управление') }}</h2><button :aria-label="$label('Закрыть')">×</button></form>
  <p>{{ $label('Наведите прицел на предмет. Золотистый прицел показывает, что с ним можно взаимодействовать.') }}</p>
  <dl>
    <dt>{{ $label('Первый клик') }}</dt><dd>{{ $label('Захватить мышь') }}</dd>
    <dt>W A S D</dt><dd>{{ $label('Идти') }}</dd>
    <dt>{{ $label('Клик или E') }}</dt><dd>{{ $label('Действие по прицелу') }}</dd>
    <dt>{{ $label('Пробел') }}</dt><dd>{{ $label('Встать с места') }}</dd>
    <dt>F</dt><dd>{{ $label('Найти предмет') }}</dd>
    <dt>M</dt><dd>{{ $label('Перейти к макету и обратно') }}</dd>
    <dt>Esc</dt><dd>{{ $label('Вернуть курсор') }}</dd>
  </dl>
  <p>{{ $label('На телефоне двигайтесь стрелками, ведите пальцем для поворота и коснитесь сцены для действия. Два пальца меняют масштаб.') }}</p>
</dialog>
<div id="pad" class="plate" role="group" :aria-label="$label('Ходьба')">
  <button v-for="[key,label,symbol] in arrows" :key="key" :data-key="key" :aria-label="$label(label)"
          @pointerdown.prevent="viewer?.pressArrow($event,key)" @pointerup="viewer?.release($event.pointerId)"
          @pointercancel="viewer?.release($event.pointerId,true)" @lostpointercapture="viewer?.release($event.pointerId,true)">{{ $label(symbol) }}</button>
</div>
<div id="tools" class="plate" role="group" :aria-label="$label('Управление видом')">
  <button id="left" @click="viewer?.rotate((ui.inside?1:-1)*Math.PI/4)" :aria-label="$label('Повернуть влево')" :title="$label('Повернуть влево')"><svg viewBox="0 0 24 24"><path d="M4 5v6h6M4 11a8.5 8.5 0 1 1 2 7"/></svg></button>
  <button id="right" @click="viewer?.rotate((ui.inside?-1:1)*Math.PI/4)" :aria-label="$label('Повернуть вправо')" :title="$label('Повернуть вправо')"><svg viewBox="0 0 24 24"><path d="M20 5v6h-6m6 0a8.5 8.5 0 1 0-2 7"/></svg></button>
  <i></i>
  <button id="minus" @click="viewer?.magnify(.8)" :aria-label="$label('Отдалить')">−</button><button id="plus" @click="viewer?.magnify(1.25)" :aria-label="$label('Приблизить')">+</button>
  <i></i>
  <button id="reset" @click="viewer?.reset()" :aria-label="$label('Вернуть исходный вид')" :title="$label('Вернуть исходный вид')"><svg viewBox="0 0 24 24"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5M12 9v6m-3-3h6"/></svg></button>
</div>
<div id="loading" role="status" :hidden="!ui.loading">{{ $label(ui.loading) }}</div>
<div id="help" :style="{opacity:Number(ui.helpVisible)}">{{ $label(ui.help) }}</div>
</template>

<style src="./viewer.css"></style>
