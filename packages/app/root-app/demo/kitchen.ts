import {mountKitchen} from '@apartments/walk'
import {walkModels,station,kitchenStorage,studio} from 'current-apartments'
import {language} from '../localization'

const set=walkModels.assemblies.find(a=>a.id===station.assembly)!
const items=set.members.map(id=>{
  const row=walkModels.instances.find(item=>item.id===id)!
  const {sha256,sizeMm}=walkModels.assets.find(a=>a.assetRef===row.assetRef)!
  const rad=(set.yaw??0)*Math.PI/180
  const [x,y,z]=row.position.map((n,i)=>n-set.position![i])
  return {...row,position:[x*Math.cos(rad)-z*Math.sin(rad),y,x*Math.sin(rad)+z*Math.cos(rad)],
    yaw:row.yaw-(set.yaw??0),sha256,sizeMm}
})
document.documentElement.lang=language.locale
document.title=language.text('Интерактивная кухня')+' · '+language.t('project')
await mountKitchen(document.getElementById('app')!,{
  items,...station,studio,storage:kitchenStorage,language,base:new URL('../assets/',location.href).href
})
