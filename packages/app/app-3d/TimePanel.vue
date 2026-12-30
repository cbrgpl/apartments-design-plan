<script setup lang="ts">
import {ui} from './state'
import {beforeTime,example,illuminate,preset,season,seasons,toggleTime,useNow} from './sun'

const presets=[
  {hour:8,name:'Утро'},{hour:14,name:'День'},{hour:19,name:'Вечер'},{hour:0,name:'Ночь'}
]
const hasView=(name:string)=>ui.model?.spots.some(spot=>spot.name===name)
</script>

<template>
  <div class="panel" id="timePanel" @toggle="toggleTime" @beforetoggle="beforeTime" popover :aria-label="$label('Освещение')">
    <div class="line popupHead"><strong>{{ $label('Освещение') }}</strong><button id="closeTime" popovertarget="timePanel" popovertargetaction="hide" :aria-label="$label('Закрыть настройки времени')"><svg><use href="#x"/></svg></button></div>
    <div class="line"><output id="clock" for="minutes">{{ ui.clock }}</output><small>{{ $label('Новосибирск') }}</small><button id="now" @click="useNow">{{ $label('Сейчас') }}</button></div>
    <input id="minutes" :aria-valuetext="ui.clock" @input="illuminate" :aria-label="$label('Местное время')" type="range" min="0" max="1439" value="840">
    <div class="line" id="presets">
      <button v-for="item in presets" :key="item.hour" :data-hour="item.hour" :aria-pressed="ui.hour===item.hour" @click="preset(item.hour)">{{ $label(item.name) }}</button>
    </div>
    <div id="seasons" role="group" :aria-label="$label('Время года')">
      <button v-for="(item,i) in seasons" :key="item.date" :data-date="item.date" :aria-pressed="ui.season===i" @click="season(item.date)">{{ $label(item.name) }}</button>
    </div>
    <div class="line"><label for="date">{{ $label('Дата') }}</label><input id="date" @input="illuminate" type="date" :aria-label="$label('Дата в Новосибирске')"></div>
    <details id="sunDetails"><summary>{{ $label('Положение солнца и примеры') }}</summary>
    <p id="solar">{{ $label(ui.sunText) }}</p>
    <label class="line">{{ $label('Азимут верха плана, °') }} <input type="number" id="bearing" @input="illuminate" min="0" max="359" value="11"></label>
    <div id="orientation" :hidden="!ui.model?.apartment">
      <p>{{ $label('Примеры меняют ракурс и время. Застройка показана приблизительно.') }}</p>
      <div id="examples" @click="example">
        <p>{{ $label('По фото · 23 сентября 2026 · азимут плана 11°') }}</p>
        <button data-view="Гостиная" :hidden="!hasView('Гостиная')" data-date="2026-09-23" data-time="1118" data-pose="4.2,1.3,-.85,-.14">{{ $label('18:38 · Гостиная') }}</button>
        <button data-view="Кабинет" :hidden="!hasView('Кабинет')" data-date="2026-09-23" data-time="1118" data-pose="3.6,-.38,-.60,-.43">{{ $label('18:38 · Кабинет') }}</button>
        <p>{{ $label('Солнечный день · 21 июня') }}</p>
        <button data-view="Офис" :hidden="!hasView('Офис')" data-time="360" data-pose="6.47,-.66,-.65,-.13">{{ $label('06:00 · Офис') }}</button>
        <button data-view="Гостиная" :hidden="!hasView('Гостиная')" data-time="1230" data-pose="1.38,.48,2.54,-.14">{{ $label('20:30 · Гостиная') }}</button>
        <button data-view="Кабинет" :hidden="!hasView('Кабинет')" data-time="350" data-pose="3.05,-.75,-.89,-.13">{{ $label('05:50 · Кабинет') }}</button>
        <button data-view="Кухня" :hidden="!hasView('Кухня')" data-time="1260">{{ $label('21:00 · Кухня') }}</button>
        <button data-view="Кабинет" :hidden="!hasView('Кабинет')" data-time="840" data-pose="2.39,-2.69,.04,-.32">{{ $label('Окно на 9Б') }}</button>
        <button data-view="Гостиная" :hidden="!hasView('Гостиная')" data-time="840" data-pose=".47,1.55,-1.43,-.31">{{ $label('Окно на 5Б') }}</button>
      </div>
    </div>
    </details>
  </div>
</template>
