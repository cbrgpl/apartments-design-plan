import {mountViewer} from '@apartments/viewer'
import {buildFurnitureScene,sampleBase} from '@apartments/furniture-lib'
import type {DesignEngine} from '@apartments/design-engine'

declare global {
  interface Window {
    specimens:{engine:DesignEngine,dispose:()=>void}[]
  }
}

const parent=document.querySelector('#app')!
document.body.style.margin='0'
parent.setAttribute('style','display:grid;grid-template-columns:1fr 1fr;height:100dvh')
window.specimens=[]
for(const view of ['top','iso'] as const){
  const host=document.createElement('main')
  parent.append(host)
  const scene=buildFurnitureScene(sampleBase)
  const {viewer,dispose}=mountViewer(host,{scene,root:'base',view,locale:'ru'})
  if(!viewer.engine)throw new Error('WebGL context is unavailable')
  window.specimens.push({engine:viewer.engine,dispose})
}
