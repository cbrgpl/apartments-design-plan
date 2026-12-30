import {createApp} from 'vue'
import DesignViewer from './Viewer.vue'

export {DesignViewer}
export {type Pin,type Trace,projectedCenter} from './viewport/index.ts'
export type {Locale} from './localization/index.ts'
export type {DesignEngine,SceneNode,DesignScene,Lens,View,Cut,Style,Camera,Preview,Vec2,Vec3} from '@apartments/design-engine'

/** Императивное подключение Vue-виджета в отдельный контейнер. */
export function mountViewer(host:HTMLElement,options:InstanceType<typeof DesignViewer>['$props']):{viewer:InstanceType<typeof DesignViewer>,dispose:()=>void}{
  const app=createApp(DesignViewer,{...options})
  const viewer=app.mount(host) as InstanceType<typeof DesignViewer>
  return {viewer,dispose:()=>app.unmount()}
}
export {createPictures,printScale,type Picture} from './output/index.ts'
