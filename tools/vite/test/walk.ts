import {mountWalk} from '@apartments/walk'
import {h} from 'vue'

// Отдельный проект для тестовой сборки. Общие ресурсы, другие размещения, нет профиля 4С.
const base=new URL('../',location.href).href
const language={locale:'ru' as const,text:(s:string)=>s,t:(id:string)=>id}
const slab='furniture/worktop/r01',gate='architecture/entrance/r01'
const camera={perspective:{yfov:1}}
await mountWalk(document.querySelector('#app')!,{
  language,base,revision:'sample',navigation:()=>h('a',{href:base},'Проект'),
  project:{
    base:base+'assets/',language,rooms:{27:'Зал',42:'Тамбур'},
    profile:{storage:'fixture.walk',rooms:[27,42],tour:{roomViews:{27:'Зал',42:'Тамбур'}}},
    catalog:{
      assets:[
        {assetRef:slab,sizeMm:[3300,600,35],sha256:'4c1817b4cef96dd14a3747ed596d7399a689d102eec0c153e0babdf704a6ff76'},
        {assetRef:gate,sizeMm:[1000,150,2088],sha256:'554f66507829ed47c30d06a320c8b5e8ed667d7a78663bece1a03fd269dff75e'}
      ],
      instances:[
        ...[-2,-1,0,1,2].map(i=>({id:'board'+i,room:27,name:'Настил',assetRef:slab,position:[0,-.035,i*.6],yaw:0})),
        {id:'gate',room:42,name:'Полотно',assetRef:gate,position:[0,0,0],yaw:33}
      ],
      cameras:[
        {camera,name:'Зал',translation:[0,1.3,-1.1],rotation:[0,1,0,0]},
        {camera,name:'Тамбур',translation:[0,1.3,1.1],rotation:[0,0,0,1]}
      ]
    },
    bindings:[{key:'seat',model:'gate',parts:['Полотно • закрыто.004','Ручка.004'],angle:80,pivot:[-500,0,-37]}]
  }
})
