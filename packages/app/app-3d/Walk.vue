<script setup lang="ts">
import type {SiteContext} from '../../shared/context'
const {context}=defineProps<{context:SiteContext<unknown>}>()
import Icons from './Icons.vue'
import FlightPad from './FlightPad.vue'
import MapTools from './MapTools.vue'
import Rooms from './Rooms.vue'
import Guide from './Guide.vue'
import TimePanel from './TimePanel.vue'
import {ui, $, notice, touchScreen} from './state'
import {mode,resetInput} from './camera'
import {simulate} from './simulation'
import {openFile,project} from './load'

const canFullscreen=document.fullscreenEnabled
function beforeExtras(event:ToggleEvent){
  if(event.newState==='open')resetInput()
}
function closeExtras(event:MouseEvent){
  if(event.target instanceof Element && event.target.closest('button'))$('extras').hidePopover()
}
function help(){
  resetInput()
  const guide=$<HTMLDialogElement>('guide')
  guide.showModal()
  guide.scrollTop=0
}
async function fullScreen(){
  try {
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{notice('Полный экран недоступен в этом браузере.',3000)}
}
const chooseFile=()=>$('fileInput').click()
function fileChanged(event:Event){
  const input=event.target as HTMLInputElement
  openFile(input.files?.[0])
  input.value=''
}
</script>

<template>
  <canvas id="view" tabindex="0" :aria-label="$label('3D-модель. Потяните, чтобы осмотреться. Home возвращает ракурс, Shift + Ё включает полёт.')"></canvas>
  <canvas id="labels" :hidden="!ui.overhead" aria-hidden="true"></canvas>
  <Icons/>
  <header>
    <component :is="context.navigation" :base="context.base" button-class="panel brand" :revision="context.revision"/>
    <nav class="panel" :aria-label="$label('Просмотр')">
      <button id="overview" @click="mode(!ui.overhead)" :aria-pressed="ui.overhead" :title="$label('План сверху (M)')" :aria-label="$label(ui.overhead?'Вернуться в 3D':'План сверху')" :disabled="!ui.model"><svg><use href="#fold"/></svg><span>{{ $label(ui.overhead?'В 3D':'План') }}</span></button>
      <button id="fly" :title="$label('Свободный полёт (Shift + Ё)')" :aria-label="$label('Свободный полёт')" :disabled="!ui.model"><svg><use href="#flyIcon"/></svg><span>{{ $label('Полёт') }}</span></button>
      <button id="lighting" :title="$label(ui.lightTitle)" :aria-label="$label(ui.lightTitle)" :disabled="ui.simulating" popovertarget="timePanel"><svg><use :href="ui.sunUp?'#sun':'#moon'"/></svg><span>{{ ui.clock }}</span></button>
      <button id="more" popovertarget="extras" :aria-label="$label('Ещё')" :title="$label('Ещё')"><svg><use href="#dots"/></svg></button>
    </nav>
  </header>
  <div id="extras" @beforetoggle="beforeExtras" @click="closeExtras" class="panel" popover :aria-label="$label('Дополнительные действия')">
    <a class="live-link" :href="context.base+'walk/'"><svg><use href="#walkIcon"/></svg>{{ $label('Интерактивная квартира') }}</a>
    <button v-if="ui.model?.profile?.scenario" id="simulate" @click="simulate" :title="$label(ui.model.profile.scenario.name)" :disabled="!ui.model"><svg><use href="#walkIcon"/></svg>{{ $label(ui.model.profile.scenario.name) }} <small>{{ $label('Симуляция') }}</small></button>
    <button id="full" :hidden="!canFullscreen" @click="fullScreen"><svg><use href="#expand"/></svg>{{ $label('Во весь экран') }}</button>
    <button id="help" @click="help"><svg><use href="#question"/></svg>{{ $label('Управление') }}</button>
    <button id="open" @click="chooseFile"><svg><use href="#file"/></svg>{{ $label('Открыть GLB') }}</button>
    <button id="reset" :hidden="!ui.local" @click="project()"><svg><use href="#returnIcon"/></svg>{{ $label('К модели проекта') }}</button>
    <small id="name" :title="ui.name">{{ ui.name }}</small>
  </div>
  <TimePanel/>
  <input id="fileInput" @change="fileChanged" type="file" hidden accept=".glb">
  <div id="toast" role="status" aria-live="polite" :hidden="!ui.toast">{{ typeof ui.toast==='string'?$label(ui.toast):context.language.t(ui.toast.id,ui.toast.values) }}</div>
  <FlightPad/>
  <MapTools/>
  <Rooms/>
  <div id="hint"><span>{{ $label('Потяните, чтобы осмотреться') }}</span> · <span id="zoomHint">{{ $label(touchScreen.matches?'Щипок — масштаб':'Колесо — масштаб') }}</span></div>
  <Guide/>
</template>
