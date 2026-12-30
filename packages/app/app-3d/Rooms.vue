<script setup lang="ts">
import {computed} from 'vue'
import {ui, $, canvas} from './state'
import {go,resetInput} from './camera'
import {collapsePlan,selectMapPosition} from './map'

const spots=computed(()=>ui.model?.spots??[])
const groups=computed(()=>ui.model?.groups??[])
const multiple=computed(()=>groups.value.length>1)
const heading=computed(()=>!ui.model||multiple.value?'Комнаты':'Ракурсы')
const selected=computed(()=>spots.value[ui.point])
const group=computed(()=>groups.value.find(g=>g.views.includes(selected.value)))
const rooms=computed(()=>groups.value.flatMap(g=>{
  const views=multiple.value?[g.views[0]]:g.views
  return views.map(spot=>({
    index:spots.value.indexOf(spot),icon:g.icon,label:multiple.value?g.name:spot.name,
    selected:!ui.free && (multiple.value?g===group.value:spot===selected.value)
  }))
}))
const counter=computed(()=>{
  if(!group.value)return 'Ракурс'
  if(ui.free)return 'Свободный вид'
  const {name,views}=group.value
  if(name!==selected.value.name)return name
  return views.length===1?'Комната':'Ракурс '+(views.indexOf(selected.value)+1)+' из '+views.length
})
const restoreTitle=computed(()=>selected.value?'Вернуть ракурс «'+selected.value.name+'» (Home)':'Вернуть исходный ракурс (Home)')
const choice=computed<number|''>({
  get:()=>ui.free?'':ui.point,
  set:index=>{if(index!=='')visit(index)}
})
function visit(index:number){
  $('roomPanel').hidePopover()
  go(index)
  canvas.focus()
}
function beforeRooms(event:ToggleEvent){
  if(event.newState!=='open')return
  resetInput()
  collapsePlan(true)
  $('roomPanel').scrollTop=0
}
function togglePlan(){
  collapsePlan(!ui.mini)
}
function moveLoft(goal:number){
  if(selected.value.loft)selected.value.loft.goal=ui.loftGoal=goal
}
</script>

<template>
  <div class="panel" id="roomPanel" @beforetoggle="beforeRooms" popover aria-labelledby="roomHeading">
    <div class="line popupHead"><strong id="roomHeading">{{ $label(heading) }}</strong><button popovertarget="roomPanel" popovertargetaction="hide" :aria-label="$label('Закрыть список')"><svg><use href="#x"/></svg></button></div>
    <div id="roomList" :hidden="!ui.mini" role="group" aria-labelledby="roomHeading">
      <button v-for="room in rooms" :key="room.index" :data-spot="room.index" :aria-pressed="room.selected" @click="visit(room.index)">
        <svg v-if="room.icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="room.icon"/></svg>{{ $label(room.label) }}
      </button>
    </div>
    <div id="mapBox" :class="{mini:ui.mini}">
      <button id="mapToggle" @click="togglePlan" :aria-expanded="!ui.mini" aria-controls="map"><svg><use href="#target"/></svg>{{ $label('Выбрать точку на плане') }}
        <svg id="compass" viewBox="-24 -24 48 48" :aria-label="$label('Направление на север и солнце')">
          <circle r="17" stroke="#bac5c0"/><path id="north" :transform="'rotate('+ui.bearing+')'" d="M0 -15 5 7 0 4 -5 7Z" fill="currentColor"/>
          <circle id="sunDot" :visibility="ui.sunUp?'visible':'hidden'" :transform="'rotate('+ui.sunBearing+')'" cx="0" cy="-17" r="5" fill="#ed8c26" stroke="#fff"/>
        </svg><svg><use href="#chevron"/></svg></button>
      <canvas id="map" @click="selectMapPosition" width="480" height="360" :aria-label="$label('Нажмите на план, чтобы переместиться')" :title="$label('Нажмите на свободное место')"></canvas>
    </div>
  </div>
  <div class="panel" id="spots" role="group" :aria-label="$label('Навигация по квартире')">
    <button id="roomToggle" popovertarget="roomPanel" :disabled="!ui.model"><svg><use href="#roomsIcon"/></svg><span>{{ $label(heading) }}</span></button>
    <button id="prev" :hidden="spots.length===1" @click="go(ui.point-1)" :disabled="!ui.model" :title="$label('Предыдущий ракурс')" :aria-label="$label('Предыдущий ракурс')"><svg><use href="#arr"/></svg></button>
    <label class="choose"><small id="counter" aria-live="polite">{{ $label(counter) }}</small><select id="places" v-model="choice" :aria-label="$label('Выбрать ракурс')" :disabled="!ui.free && group?.views.length===1">
        <option v-if="ui.free" value="">{{ $label('Выбрать ракурс') }}</option>
        <option v-for="spot in group?.views" :key="spots.indexOf(spot)" :value="spots.indexOf(spot)">{{ $label(spot.name==='Старт'?'Общий вид':spot.name) }}</option>
      </select><svg><use href="#chevron"/></svg></label>
    <button id="next" :hidden="spots.length===1" @click="go(ui.point+1)" :disabled="!ui.model" :title="$label('Следующий ракурс')" :aria-label="$label('Следующий ракурс')"><svg><use href="#arr"/></svg></button>
    <button id="restoreView" :disabled="!ui.model" :aria-label="$label(restoreTitle)" :title="$label(restoreTitle)" @click="visit(ui.point)"><svg><use href="#returnIcon"/></svg></button>
    <div id="loftDoors" class="panel" role="group" :aria-label="$label('Створки антресоли')" :hidden="ui.free || !selected?.loft">
      <button value="-1" :aria-pressed="ui.loftGoal===-1" @click="moveLoft(-1)" :aria-label="$label('Открыть слева')"><span>{{ $label('Открыть') }} </span>{{ $label('слева') }}</button>
      <button value="0" :aria-pressed="ui.loftGoal===0" @click="moveLoft(0)">{{ $label('Закрыть') }}</button>
      <button value="1" :aria-pressed="ui.loftGoal===1" @click="moveLoft(1)" :aria-label="$label('Открыть справа')"><span>{{ $label('Открыть') }} </span>{{ $label('справа') }}</button>
    </div>
  </div>
</template>
