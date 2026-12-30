<script setup lang="ts">
import {computed,ref} from 'vue'
import {language,setLanguage,t} from '../localization'
import Icon from './Icon.vue'
import {paths} from './icons'

const props=defineProps<{base:string,voxel?:boolean,buttonClass?:string,revision:string,section?:string,room?:string}>()
const menu=ref<HTMLElement>()
const current=computed(()=>props.section??(props.voxel?'voxels':'walkthrough'))
const prefix=new URL('.',location.href).href===props.base?'':'../'
const routes=computed(()=>[
  ['plan','plan','index.html'],['furniture','chair','?page=furniture'],['hardware','book','?page=hardware'],
  ['walkthrough','cube','walk/index.html'],['voxels','blocks','walk/voxel.html']
].map(([label,glyph,path])=>{
  const room=props.room??new URLSearchParams(location.search).get('room')
  const query=room&&label!=='hardware'?(path.includes('?')?'&':'?')+'room='+encodeURIComponent(room):''
  return {label,glyph,href:prefix+path+query}
}))
async function change(event:Event){
  const select=event.target as HTMLSelectElement
  try{await setLanguage(select.value==='ru'?'ru':'en')}
  catch{select.value=language.locale;await setLanguage(language.locale)}
}
</script>

<template>
  <button v-if="buttonClass" id="home" :class="buttonClass" :title="language.text('Разделы проекта')"
    :aria-label="language.text('Разделы проекта')" popovertarget="sections">
    <Icon path="M3 5h18M3 12h18M3 19h18"/><b>{{t(current)}}</b>
  </button>
  <Teleport to="body" :disabled="!buttonClass">
    <div :id="buttonClass?'sections':undefined" ref="menu" :class="buttonClass?'':'site-head'" :popover="buttonClass?'auto':undefined">
      <small v-if="buttonClass" translate="no">{{revision}}</small>
      <a v-else class="site-brand" :href="prefix+'index.html'">
        <svg viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="10" fill="#12665c"/><path d="M15 28H8V8h20v20h-6M8 19h6m6 0h8M20 8v11m-5 9v-4" stroke="white" stroke-width="2.3" fill="none"/></svg>
        <span>{{t('project')}}</span>
      </a>
      <nav :aria-label="language.text('Разделы проекта')">
        <a v-for="route in routes" :key="route.label" :href="route.href" :aria-label="t(route.label)"
          :aria-current="route.label===current?'page':undefined"
          @click="buttonClass&&route.label===current&&($event.preventDefault(),menu?.hidePopover())">
          <Icon v-if="!buttonClass" :path="paths[route.glyph]"/><span>{{t(route.label)}}</span>
        </a>
      </nav>
      <a v-if="!buttonClass" :href="prefix+'library.html'" class="site-history" :aria-label="t('versions')">
        <Icon :path="paths.history"/><span>{{t('versions')}}</span>
      </a>
      <select id="language" :value="language.locale" :aria-label="t('language')" :title="t('language')" @change="change">
        <option value="ru">RU</option><option value="en">EN</option>
      </select>
    </div>
  </Teleport>
</template>
