import {watchEffect} from 'vue'
import {Navigation} from './navigation'
import {language,t} from './localization'
import {revisions} from 'current-apartments'

const page=document.body.dataset.page??'index'
const base=new URL(page.includes('/')?'../':'./',location.href).href
const common={base,language,navigation:Navigation}
const root=document.querySelector<HTMLElement>('#app,#walk,#voxel,#album')!
const section=page==='walk/index'?'walkthrough':page==='walk/voxel'?'voxels':
  page==='library'?'library':page==='storage06'?'album':new URLSearchParams(location.search).get('page')
watchEffect(()=>{
  document.documentElement.lang=language.locale
  document.title=t(section&&['walkthrough','voxels','album','library','hardware','furniture'].includes(section)?section:'plan')+' · '+t('project')
})
if(page==='walk/index'){
  const {mountWalk}=await import('@apartments/walk')
  mountWalk(root,{...common,revision:revisions.walk,project:{url:new URL('walk/apartment.glb',base).href}})
}else if(page==='walk/voxel'){
  const [{mountVoxel},{rooms,voxelPlan}]=await Promise.all([import('@apartments/voxel'),import('current-apartments')])
  await mountVoxel(root,{...common,revision:revisions.voxel,project:{rooms,voxelPlan}})
}else{
  const [{mountSchema},{apartmentPlan,lesson,products,steps,sheets,details,guides}]=await Promise.all([import('@apartments/schema'),import('current-apartments')])
  const study=page==='demo/plan'
  const plan=study?lesson:apartmentPlan
  const registry=products.filter(p=>plan.furniture.some(i=>i.modelRef===p.id))
  mountSchema(root,{...common,revision:study?'01':revisions.design,project:{
    page,plan,registry,guides:study?undefined:guides,recipes:study?{}:{entry:steps},sheets:study?[]:sheets,details:study?{}:details,
    storage:study?'lesson':'plan4c'
  }})
}
