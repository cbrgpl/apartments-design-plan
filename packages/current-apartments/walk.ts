import type {Studio} from '../shared/walk'
import walkModels from './walk-models.json' with {type:'json'}
import walkActions from './walk-actions.json' with {type:'json'}
import kitchenActions from './kitchen-actions.json' with {type:'json'}
import rooms from './rooms.json' with {type:'json'}
import {walkProfile} from './walk-profile.ts'
import {devices} from './walk-layout.ts'

export {walkModels,walkActions,kitchenActions,walkProfile,devices}
const assembly='kitchen'
export const modelLinks={[assembly]:'./kitchen.html'}
// Исходные координаты экземпляров в выгрузке. Поворот и перенос комплекта применяются относительно них.
const source=walkModels.assemblies.find(set=>set.id===assembly)
const reference=source?.position&&source.yaw!==undefined?{position:source.position.slice(),yaw:source.yaw}:undefined
const actions=kitchenActions.map(action=>{
  const siblings=kitchenActions.filter(a=>a.model===action.model&&a.type===action.type)
  if(siblings.length===1)return action
  const side=action.type==='pullOut'?['Нижний','Средний','Верхний'][action.key.endsWith('0')?0:action.key.endsWith('2')||siblings.length===2?2:1]
    :action.model==='appliances/fridge'?(action.key.endsWith('freezerDoor')?'Морозилка':'Холодильная камера')
    :action.angle!<0?'Левая':'Правая'
  return {...action,side}
})
export const station={assembly,reference,actions,devices}
export const studio:Studio={
  eye:[.45,1.56,1.85],tilt:-.24,limits:[-2.35,2.35,1.27,3.8],center:[0,1.18,0],wall:-.305,
  tiles:{start:[-2.175,1.075,-.302],columns:22,rows:6,step:.15,width:3.3,height:.97}
}
export const kitchenStorage='4c.kitchen.06cq-01.v1'
const names:Record<number,string>=Object.fromEntries(rooms.map(([id,name])=>[id,String(name)]))
export const catalogRooms={...names,0:'Вся квартира',12:'Кошкин порт'}
export const walkProject={catalog:walkModels,bindings:walkActions,profile:walkProfile,station,rooms:names}
