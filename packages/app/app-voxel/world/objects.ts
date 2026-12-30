import * as T from 'three'
import {cell,iy} from './coordinates'
import type {createDemo} from './demo'
import type {Fixture} from './fixtures'
import type {createFronts} from './fronts'
import type {voxelize} from './world'

export function actionName(item:Fixture,on:boolean){
  switch(item.type){
    case 'seat':return on?'Встать':'Сесть'
    case 'bed':return on?'Встать':'Прилечь'
    case 'water':return on?'Перекрыть воду':'Пустить воду'
    case 'screen':case 'device':case 'switch':return on?'Выключить':'Включить'
    case 'drawer':return on?'Задвинуть':'Выдвинуть'
    case 'rollout':return on?'Задвинуть':'Выкатить'
    default:return on?'Закрыть':'Открыть'
  }
}

// Проверяем реальным лучом, что из выбранной позиции видна именно нужная деталь.
export function objectView(item:Fixture,demo:ReturnType<typeof createDemo>,fronts:ReturnType<typeof createFronts>,grid:Uint32Array,targets:ReturnType<typeof voxelize>['targets']){
  const camera=new T.PerspectiveCamera(70,1,.24,450)
  const positions=fronts.anchors(item)
  if(!positions.length){
    const boxes=targets.filter(t=>t.id===item.id).map(t=>t.box)
    const size=([x,z,y,X,Z,Y]:number[])=>(X-x)*(Z-z)*(Y-y)
    for(const [x,z,y,X,Z,Y] of boxes.sort((a,b)=>size(b)-size(a))){
      positions.push(new T.Vector3((x+X)/2,(y+Y)/2,(z+Z)/2))
    }
  }
  const free=demo.clearance(item)
  const angle={'-z':Math.PI,'+z':0,'-x':-Math.PI/2,'+x':Math.PI/2}[item.unit.face??'+z']
  // В первую очередь ищем место перед фасадом с запасом для открывания.
  for(const available of new Set<typeof free>([p=>demo.roomAt(p)===item.unit.room && free(p),free,demo.can])){
    for(const at of positions.slice(0,6)){
      for(const range of [1300,900,1750,620,2200,390]){
        for(const turn of [0,.45,-.45,.85,-.85,1.3,-1.3,1.8,-1.8,2.3,-2.3,2.7,-2.7,Math.PI]){
          const x=at.x*cell-500+range*Math.sin(angle+turn)
          const z=at.z*cell-3800+range*Math.cos(angle+turn)
          if(!available({x,z}))continue
          camera.position.set((x+500)/cell,iy(1450),(z+3800)/cell)
          camera.lookAt(at)
          camera.updateMatrixWorld()
          if(fronts.pick(camera,grid,0,0,targets)?.id!==item.id)continue
          const d=at.clone().sub(camera.position)
          const path=demo.route(demo.person,{x,z})
          if(!path)continue
          let metres=0
          for(let i=1;i<path.length;i++)metres+=Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z)/1000
          return {x,z,yaw:Math.atan2(d.x,-d.z),tilt:Math.atan2(d.y,Math.hypot(d.x,d.z)),metres}
        }
      }
    }
  }
}
