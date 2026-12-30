import {createApp} from 'vue'
import type {SiteContext} from '../../shared/context'
import Walk from './Walk.vue'
import {startWalk} from './load'
import {configure} from './state'
import './style.css'

export type {WalkDiagnostics} from './load'

/** Прогулка получает только готовую модель и параметры оболочки. */
export function mountWalk(root:HTMLElement,context:SiteContext<{url:string}>){
  configure(context)
  const app=createApp(Walk,{context})
  app.config.globalProperties.$label=label=>context.language.text(label??'')
  app.mount(root)
  startWalk()
}
