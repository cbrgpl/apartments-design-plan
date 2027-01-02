import {watchEffect} from 'vue'
import {Navigation} from './navigation'
import {language,t} from './localization'
import {revisions} from 'current-apartments'

const page=document.body.dataset.page??'index'
const base=new URL(page.includes('/')?'../':'./',location.href).href
const common={base,language,navigation:Navigation}
const root=document.querySelector<HTMLElement>('#app,#walk,#album')!
const section=page==='walk/index'?'walkthrough':
  page==='storage06'?'album':new URLSearchParams(location.search).get('page')
watchEffect(()=>{
  document.documentElement.lang=language.locale
  document.title=t(section&&['walkthrough','album','hardware','furniture'].includes(section)?section:'plan')+' · '+t('project')
})
if(page==='walk/index'){
  const {mountWalk}=await import('@apartments/walk')
  mountWalk(root,{...common,revision:revisions.walk,project:{url:new URL('walk/apartment.glb',base).href}})
}else{
  const [{mountSchema},{schemaProject,lessonProject}]=await Promise.all([import('@apartments/schema'),import('current-apartments')])
  const study=page==='demo/plan'
  mountSchema(root,{...common,revision:study?'01':revisions.design,
    project:{page,...(study?lessonProject:schemaProject)}})
}
