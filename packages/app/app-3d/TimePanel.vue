<script setup lang="ts">
import {ui,site} from './state'
import {beforeTime,example,illuminate,preset,season,seasons,toggleTime,useNow} from './sun'

const sun=site.project.profile.tour.sun
const presets=[
  {hour:8,name:'Утро'},{hour:14,name:'День'},{hour:19,name:'Вечер'},{hour:0,name:'Ночь'}
]
const hasView=(name:string)=>ui.model?.spots.some(spot=>spot.name===name)
</script>

<template>
  <div class="panel" id="timePanel" @toggle="toggleTime" @beforetoggle="beforeTime" popover :aria-label="$label('Освещение')">
    <div class="line popupHead"><strong>{{ $label('Освещение') }}</strong><button id="closeTime" popovertarget="timePanel" popovertargetaction="hide" :aria-label="$label('Закрыть настройки времени')"><svg><use href="#x"/></svg></button></div>
    <div class="line"><output id="clock" for="minutes">{{ ui.clock }}</output><small>{{ $label(ui.model?.profile?.sun?.city??'UTC') }}</small><button id="now" @click="useNow">{{ $label('Сейчас') }}</button></div>
    <input id="minutes" :aria-valuetext="ui.clock" @input="illuminate" :aria-label="$label('Местное время')" type="range" min="0" max="1439" value="840">
    <div class="line" id="presets">
      <button v-for="item in presets" :key="item.hour" :data-hour="item.hour" :aria-pressed="ui.hour===item.hour" @click="preset(item.hour)">{{ $label(item.name) }}</button>
    </div>
    <div id="seasons" role="group" :aria-label="$label('Время года')">
      <button v-for="(item,i) in seasons" :key="item.date" :data-date="item.date" :aria-pressed="ui.season===i" @click="season(item.date)">{{ $label(item.name) }}</button>
    </div>
    <div class="line"><label for="date">{{ $label('Дата') }}</label><input id="date" @input="illuminate" type="date" :aria-label="$label('Дата')"></div>
    <details id="sunDetails"><summary>{{ $label('Положение солнца и примеры') }}</summary>
    <p id="solar">{{ $label(ui.sunText) }}</p>
    <label class="line">{{ $label('Азимут верха плана, °') }} <input type="number" id="bearing" @input="illuminate" min="0" max="359" :value="sun?.bearing??0"></label>
    <div id="orientation" v-if="ui.model?.profile?.sun">
      <p>{{ $label('Примеры меняют ракурс и время. Застройка показана приблизительно.') }}</p>
      <div id="examples" @click="example">
        <template v-for="group in sun?.examples" :key="group.title">
          <p>{{ $label(group.title) }}</p>
          <button v-for="v in group.views" :key="v.label" :data-view="v.name" :hidden="!hasView(v.name)" :data-date="v.date" :data-time="v.minutes" :data-pose="v.pose">{{ $label(v.label) }}</button>
        </template>
      </div>
    </div>
    </details>
  </div>
</template>
