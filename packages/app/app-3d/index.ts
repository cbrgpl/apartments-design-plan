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

export async function mountKettle(root:HTMLElement,props:import('./kettle').KettleDemo){
  const {default:Kettle}=await import('./Kettle.vue')
  return createApp(Kettle,{...props}).mount(root)
}

export async function mountModels(root:HTMLElement,props:import('./models').Library){
  const {default:Models}=await import('./Models.vue')
  return createApp(Models,{...props}).mount(root)
}

export async function mountKitchen(root:HTMLElement,props:import('./kitchen-state').KitchenProject){
  const {default:Kitchen}=await import('./Kitchen.vue')
  return createApp(Kitchen,{...props}).mount(root)
}
