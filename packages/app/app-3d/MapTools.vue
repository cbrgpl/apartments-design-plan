<script setup lang="ts">
import {ui} from './state'
import {mode,frameMap,zoom} from './camera'
import {toggleSimulation,nextScenario,resetScenario} from './simulation'
</script>

<template>
  <div id="mapTools" class="panel" :hidden="!ui.overhead">
    <button id="flat" :aria-pressed="ui.mapInside" @click="frameMap(false)">{{ $label('Квартира') }}</button>
    <button id="yard" :aria-pressed="!ui.mapInside" @click="frameMap(true)" :hidden="!ui.model?.apartment">{{ $label('Двор') }}</button>
    <button id="minus" @click="zoom(1/.65)" :aria-label="$label('Отдалить')">−</button>
    <button id="plus" @click="zoom(.65)" :aria-label="$label('Приблизить')">+</button>
    <button id="back" @click="mode(false)">{{ $label('В 3D') }}</button>
  </div>
  <div id="scale" :hidden="!ui.overhead" :style="{width:ui.scaleWidth+'px'}">{{ $label(ui.scaleText) }}</div>
  <div id="mapHint" :hidden="!ui.mapInside||ui.simulating">{{ $label('Нажмите на свободное место для перехода в 3D') }}</div>
  <section id="simBar" class="panel" :hidden="!ui.simulating" :aria-label="$label('Симуляция')">
    <div id="simInfo">
      <strong id="simTitle" aria-live="polite">{{ $label(ui.simTitle) }}</strong>
      <div><time id="simTime">{{ ui.simTime }}</time> · <span id="simDetail">{{ $label(ui.simDetail) }}</span></div>
    </div>
    <button id="simPlay" @click="toggleSimulation">{{ $label(ui.simPlay) }}</button>
    <button id="simNext" :disabled="ui.done" @click="nextScenario" :title="$label('К концу перехода или занятия')">{{ $label('Дальше') }}</button>
    <button id="simClose" @click="resetScenario" :title="$label('Завершить симуляцию (Esc)')" :aria-label="$label('Завершить симуляцию')"><svg><use href="#x"/></svg></button>
  </section>
</template>
