import type {SiteContext} from '../../shared/context'
import type {VoxelProject} from './world'
export {apartment,newDemo,type VoxelProject} from './world'

/** Тот же пакет доступен для расчёта в Node без загрузки Vue-компонентов. */
export async function mountVoxel(root:HTMLElement,context:SiteContext<VoxelProject>){
  const [{createApp},{default:VoxelViewer}]=await Promise.all([import('vue'),import('./VoxelViewer.vue')])
  const app=createApp(VoxelViewer,{context})
  app.config.globalProperties.$label=label=>context.language.text(label??'')
  app.mount(root)
}
