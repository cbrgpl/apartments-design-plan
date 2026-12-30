<script setup lang="ts">
import {ui} from './state'
import {changeSpeed,finishFlight,jumpToSurface} from './camera'
import {startFlight} from './controls'
</script>

<template>
  <div id="aim"></div>
  <button class="panel" id="resumeFlight" @click="startFlight()" hidden><svg><use href="#flyIcon"/></svg>{{ $label('Продолжить полёт') }}</button>
  <div id="flightPad" role="group" :aria-label="$label('Движение в полёте')">
    <div id="stick" class="panel" role="group" :aria-label="$label('Джойстик движения')">
      <button data-key="KeyW" :aria-label="$label('Вперёд')"><svg><use href="#arr"/></svg></button>
      <button data-key="KeyA" :aria-label="$label('Влево')"><svg><use href="#arr"/></svg></button>
      <button data-key="KeyS" :aria-label="$label('Назад')"><svg><use href="#arr"/></svg></button>
      <button data-key="KeyD" :aria-label="$label('Вправо')"><svg><use href="#arr"/></svg></button>
      <div id="knob"></div>
    </div>
    <div class="panel" id="altitude">
      <button data-key="KeyE" :aria-label="$label('Подняться')"><svg><use href="#arr"/></svg>{{ $label('Вверх') }}</button>
      <button id="jump" @click="jumpToSurface" :aria-label="$label('К поверхности под прицелом')"><svg><use href="#target"/></svg>{{ $label('К цели') }}</button>
      <button data-key="KeyQ" :aria-label="$label('Опуститься')"><svg><use href="#arr"/></svg>{{ $label('Вниз') }}</button>
    </div>
  </div>
  <div id="flightBar" class="panel">
    <b>{{ $label('Полёт') }}</b><span id="flyTip">{{ $label('WASD · E вверх · Q вниз') }}</span>
    <button id="slower" @click="changeSpeed(1/1.5)" :aria-label="$label('Медленнее')">−</button><output id="speed">{{ $label(ui.speed) }}</output><button id="faster" @click="changeSpeed(1.5)" :aria-label="$label('Быстрее')">+</button>
    <button id="keep" @click="finishFlight()" :title="$label('Сохранить вид (Esc или Enter)')">{{ $label('Остаться') }}</button><button id="cancel" @click="finishFlight(true)" :title="$label('Вернуться к началу полёта')">{{ $label('Назад') }}</button>
  </div>
</template>
