import * as T from 'three'
import {Vector3 as V} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {fitWindows} from './windows'
import {buildPlan,type Surface} from './navigation'
import {setupLighting,setupMirrors,type RenderPass} from './light'

const {clamp}=T.MathUtils

type Loft = typeof loftViews[number] & {
  front: T.Object3D
  rear: T.Object3D
  x: number
  X: number
  position: number
  goal: number
}
export interface Spot {
  name: string
  p: V
  yaw: number
  pitch: number
  loft?: Loft
}
export type Tour = ReturnType<typeof buildTour>

// Полуширина с полями на расстоянии метра от камеры. Ход створок задан в метрах по X.
const loftViews=[
  {name:'Антресоль в коридоре',hash:'#loft-corridor',prefix:'LoftCorridor',halfWidth:.70,left:.674,right:.624},
  {name:'Антресоль в прихожей',hash:'#loft-entry',prefix:'LoftEntry',halfWidth:.84,left:.829,right:.779}
]
function findLofts(scene:T.Group,spots:Spot[]){
  const moving=new Set<T.Object3D>()
  for(const view of loftViews){
    const spot=spots.find(s=>s.name===view.name)
    const front=scene.getObjectByName(view.prefix+'Front'),rear=scene.getObjectByName(view.prefix+'Rear')
    if(!spot||!front||!rear)continue
    for(const door of [front,rear])door.traverse(o=>moving.add(o))
    spot.loft={...view,front,rear,x:front.position.x,X:rear.position.x,position:0,goal:0}
  }
  return moving
}

// Группируем неподвижные детали 4С в пределах метра по плану для отсечения за экраном.
// Исходные меши остаются для точного попадания луча и выбора центра вращения.
function batchInterior(scene:T.Scene,meshes:T.Mesh[]){
  const groups=new Map<string,T.Mesh[]>(),center=new V()
  for(const mesh of meshes){
    const {geometry:g,material:m}=mesh
    if(mesh.layers.mask!==1 || mesh.children.length || mesh instanceof T.SkinnedMesh || mesh instanceof T.InstancedMesh ||
       mesh.morphTargetInfluences || Array.isArray(m) || m.transparent || mesh.matrixWorld.determinant()<=0 ||
       !g.index || !g.attributes.normal || Object.keys(g.attributes).length!==2)continue
    if(!g.boundingBox)g.computeBoundingBox()
    g.boundingBox!.getCenter(center).applyMatrix4(mesh.matrixWorld)
    const key=[m.uuid,Math.floor(center.x),Math.floor(center.z)].join('/')
    const bucket=groups.get(key)
    if(bucket)bucket.push(mesh)
    else groups.set(key,[mesh])
  }
  for(const parts of groups.values()){
    if(parts.length<3)continue
    const geometry=mergeGeometries(parts.map(o=>o.geometry.clone().applyMatrix4(o.matrixWorld)))
    if(!geometry)continue
    const batch=new T.Mesh(geometry,parts[0].material)
    batch.castShadow=batch.receiveShadow=true
    scene.add(batch)
    for(const part of parts)part.visible=false
  }
}
export function disposeScene(scene?:T.Object3D) {
  if(!scene)return
  const resources=new Set<{dispose():void}>(scene.userData.fields)
  scene.traverse(o=>{
    if(o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points)resources.add(o.geometry)
    if(o instanceof T.InstancedMesh)resources.add(o)
    if(o instanceof T.Light && o.shadow)resources.add(o.shadow)
    if(!('material' in o))return
    for(const m of [o.material].flat())if(m instanceof T.Material) {
      resources.add(m)
      for(const v of Object.values(m))if(v instanceof T.Texture)resources.add(v)
    }
  })
  for(const r of resources)r.dispose()
}
export function parseGLB(bytes:Uint8Array<ArrayBuffer>){
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  if (bytes.length<20 || dv.getUint32(0,true)!==0x46546c67 || dv.getUint32(4,true)!==2 || dv.getUint32(8,true)!==bytes.length) throw Error('Выберите двоичный файл GLB 2.0.')
  const json=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+dv.getUint32(12,true))))
  if([...(json.buffers||[]),...(json.images||[])].some(x=>x.uri && !x.uri.startsWith('data:'))) throw Error('Упакуйте текстуры и геометрию внутри GLB.')
  if(json.extensionsUsed?.some((s:string)=>/draco|meshopt|basisu/i.test(s))) throw Error('Нужен GLB без сжатия Draco, Meshopt и KTX2.')
  const buffer=bytes.byteLength===bytes.buffer.byteLength?bytes.buffer:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)
  return new GLTFLoader().parseAsync(buffer,'')
}

export function buildTour(post:RenderPass,scene:T.Scene,group:T.Group,requested:number,aspect:number,hash:string) {
  scene.updateMatrixWorld(true)
  const meshes:T.Mesh[]=[],spots:Spot[]=[]
  let apartment=false
  group.traverse(o=>{
    if(o instanceof T.Light)o.visible=false
    if(o instanceof T.Mesh && o.material.name==='Свет за окном'){
      o.visible=false
      apartment=true
    }
    if(o instanceof T.Mesh && o.visible)meshes.push(o)
    if(!(o instanceof T.PerspectiveCamera))return
    const v=o.getWorldDirection(new V())
    const pitch=Math.asin(clamp(v.y,-1,1))
    if(Math.abs(pitch)<1.4)spots.push({
      name:(o.userData.name||o.name).replace(/^\d+[_\s]+/,'').replaceAll('_',' '),
      p:o.getWorldPosition(new V()),yaw:Math.atan2(v.x,-v.z),pitch
    })
  })
  if(apartment)fitWindows(group,meshes)
  const surfaces:Surface[]=[]
  const nav=buildPlan(meshes,surfaces)
  // В r05 камера офиса внутри купе, кухню от исходной камеры закрывают рейки.
  if(apartment){
    // В GLB 06cp нет камеры балкона. Добавляем её для прямой ссылки на комнату.
    if(requested===11 && !spots.some(s=>s.name==='Балкон')){
      spots.push({name:'Балкон',p:new V(.64,nav.y+1.5,-2.55),yaw:-1.1,pitch:-.24})
    }
    const office=spots.find(s=>s.name==='Офис')
    if(office && !nav.can(office.p.x,office.p.z)){
      office.p=nav.near(nav.px(office.p.x),nav.pz(office.p.z))??nav.center.clone()
    }
    const kitchen=spots.find(s=>s.name==='Кухня')
    if(kitchen && Math.abs(kitchen.p.x-.38)<.01 && nav.can(5.16,2.77)){
      kitchen.p.set(5.16,nav.y+1.57,2.77)
      kitchen.yaw=-1.88
      kitchen.pitch=-.25
    }
    // В 06bw смотрим вдоль настила поверх перегородки у постирочной.
    const gallery=spots.find(s=>s.name==='Кошачья галерея')
    if(gallery && Math.abs(gallery.p.x-4.82)<.01 && nav.can(3.68,.67)){
      gallery.p.set(3.68,nav.y+2.32,.67)
      gallery.yaw=1.5
      gallery.pitch=-.09
    }
  }
  if(!spots.length)spots.push({name:'Начальная точка',p:nav.center.clone(),yaw:0,pitch:0})
  const cam=new T.PerspectiveCamera(65,aspect,.035,1100)
  cam.layers.enable(1)
  cam.layers.enable(3)
  const lights=setupLighting(post,scene,meshes,nav,apartment,surfaces)
  const mirrors=setupMirrors(post,scene,meshes,spots,apartment)
  const moving=findLofts(group,spots)
  if(apartment)batchInterior(scene,meshes.filter(mesh=>!moving.has(mesh)))

  const groups=groupViews(spots,apartment)
  let initial=spots.findIndex(s=>s.loft?.hash===hash)
  const roomView:Record<number,string>={1:'Спальня',2:'Офис',3:'Кабинет',4:'Старт',6:'Постирочная',7:'Санузел',8:'Коридор',9:'Прихожая',10:'Лоджия',11:'Балкон'}
  if(initial<0 && requested && apartment)initial=spots.findIndex(s=>s.name===roomView[requested] ||
    (requested===8 && s.name==='Коридор и вход'))
  if(initial<0)initial=spots.findIndex(s=>/^(старт|start)$/i.test(s.name))
  if(initial<0) initial=spots.findIndex(s=>{
    if(Math.abs(s.p.y-nav.y-1.58)>.35) return false
    for(let d=0;d<=1.8;d+=.04){
      if(!nav.can(s.p.x+d*Math.sin(s.yaw),s.p.z-d*Math.cos(s.yaw)))return false
    }
    return true
  })
  return {scene,cam,spots,groups,nav,meshes,mirrors,apartment,initial,...lights}
}

// Имена камер остаются неизменными для расчёта солнца и маршрутов.
function groupViews(spots:Spot[],apartment:boolean){
  const groups:[string,string[],string][]=apartment?[
    ['Кухня-гостиная',['Старт','Кухня','Гостиная','Стол у постирочной','Диван','Взгляд лёжа','ТВ 75','Окна'],'M3 14V8q0-3 3-3h12q3 0 3 3v6M6 15V12a2 2 0 0 0-4 0v6h20v-6a2 2 0 0 0-4 0v3H6M5 18v2m14-2v2M12 5v7'],
    ['Прихожая',['Прихожая','Шкаф у входа','Антресоль в прихожей','Выезд робота'],'M4 21h16M6 21V3h12v18M14 12h1'],
    ['Спальня',['Спальня','Хранение спальни','Туалетный столик','Столик'],'M3 20V5h18v15M3 17h18M3 12h18M6 12V9h4v3m4 0V9h4v3'],
    ['Санузел',['Санузел','Раковина','Душ и ниши','Тумба и сифон'],'M3 12h18v2q0 5-5 5H8q-5 0-5-5zM5 12V6a3 3 0 0 1 6 0M9 6h4M7 19v2m10-2v2'],
    ['Кабинет',['Кабинет','Стол с ПК','Лоток в кабинете','Игры шпица'],'M3 4h18v11H3zM12 15v4m-5 0h10'],
    ['Офис',['Офис','Купе в офисе','Лоток в офисе'],'M3 11h18M5 11v10m14-10v10M8 6h8v5M5 15h14'],
    ['Постирочная',['Постирочная'],'M5 2h14v20H5zM5 7h14M8 4.5h1m2 0h1M16 14a4 4 0 1 1-8 0 4 4 0 0 1 8 0'],
    ['Коридор',['Коридор','Коридор и вход','Ниша','Бельевой шкаф','Антресоль в коридоре','Лоток в коридоре','Зеркало'],'M3 3h18v18H3zM9 7h6v10H9zM3 3l6 4m6 0 6-4M3 21l6-4m6 0 6 4'],
    ['Лоджия и балкон',['Лоджия','Балкон'],'M12 2v3m7 0-2 2M5 5l2 2m-5 6h20M6 17h12M9 21h6M7 13a5 5 0 0 1 10 0'],
    ['Кошкин порт',['Кошкин порт','Кошачья галерея','Миски кошки','Гамак','Окно над зеркалом'],'M12 11c-3 0-8 5-7 8s5 1 7 1 6 2 7-1-4-8-7-8ZM5 10a1.5 2 0 1 1-3 0 1.5 2 0 0 1 3 0m17 0a1.5 2 0 1 1-3 0 1.5 2 0 0 1 3 0M10 6a1.6 2.4 0 1 1-3 0 1.6 2.4 0 0 1 3 0m7 0a1.6 2.4 0 1 1-3 0 1.6 2.4 0 0 1 3 0']
  ]:[]
  const remaining=new Set(spots)
  const result:{name:string,views:Spot[],icon?:string}[]=[]
  for(const [name,names,icon] of groups){
    const views=names.flatMap(n=>spots.filter(s=>s.name===n))
    if(!views.length)continue
    for(const s of views)remaining.delete(s)
    result.push({name,views,icon})
  }
  if(remaining.size)result.push({name:result.length?'Другие виды':'Ракурсы',views:[...remaining]})
  spots.splice(0,spots.length,...result.flatMap(g=>g.views))
  return result
}
