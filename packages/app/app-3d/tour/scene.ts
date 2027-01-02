import type {LoftView,TourProfile} from '../../../shared/walk'
import * as T from 'three'
import {Vector3 as V} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {fitWindows} from './windows'
import {buildPlan,type Surface} from './navigation'
import {setupLighting,setupMirrors,type RenderPass} from './light'

const {clamp}=T.MathUtils

type Loft = LoftView & {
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
function findLofts(scene:T.Group,spots:Spot[],loftViews:LoftView[]){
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

// Группируем неподвижные детали в пределах метра по плану для отсечения за экраном.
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

export function buildTour(post:RenderPass,scene:T.Scene,group:T.Group,requested:number,aspect:number,hash:string,profile?:TourProfile,modular=false) {
  scene.updateMatrixWorld(true)
  const meshes:T.Mesh[]=[],spots:Spot[]=[]
  const apartment=!!profile
  group.traverse(o=>{
    if(o instanceof T.Light&&!modular)o.visible=false
    if(o instanceof T.Mesh && profile?.lighting&&o.material.name===profile.lighting.background){
      o.visible=false
    }
    if(o instanceof T.Mesh && o.visible && (!modular||o.parent?.visible))meshes.push(o)
    if(!(o instanceof T.PerspectiveCamera))return
    const v=o.getWorldDirection(new V())
    const pitch=Math.asin(clamp(v.y,-1,1))
    if(Math.abs(pitch)<1.4)spots.push({
      name:(o.userData.name||o.name).replace(/^\d+[_\s]+/,'').replaceAll('_',' '),
      p:o.getWorldPosition(new V()),yaw:Math.atan2(v.x,-v.z),pitch
    })
  })
  if(profile?.calibration&&!modular)fitWindows(group,meshes,profile.calibration)
  const surfaces:Surface[]=[]
  const nav=buildPlan(meshes,surfaces,profile?.overhead)
  for(const view of profile?.extraViews??[]){
    if((modular||requested===view.room)&&!spots.some(s=>s.name===view.name)){
      const p=new V(...view.eye)
      p.y+=nav.y
      spots.push({name:view.name,p,yaw:view.yaw,pitch:view.pitch})
    }
  }
  for(const adjust of profile?.adjust??[]){
    const spot=spots.find(s=>s.name===adjust.name)
    if(!spot||adjust.whenX!==undefined&&Math.abs(spot.p.x-adjust.whenX)>=.01)continue
    if(adjust.nearest&&!nav.can(spot.p.x,spot.p.z)){
      spot.p=nav.near(nav.px(spot.p.x),nav.pz(spot.p.z))??nav.center.clone()
    }
    if(adjust.eye&&nav.can(adjust.eye[0],adjust.eye[2])){
      spot.p.set(...adjust.eye)
      spot.p.y+=nav.y
      spot.yaw=adjust.yaw??spot.yaw
      spot.pitch=adjust.pitch??spot.pitch
    }
  }
  if(!spots.length)spots.push({name:'Начальная точка',p:nav.center.clone(),yaw:0,pitch:0})
  const cam=new T.PerspectiveCamera(65,aspect,.035,1100)
  cam.layers.enable(1)
  cam.layers.enable(3)
  const lights=setupLighting(post,scene,meshes,nav,profile,surfaces)
  const mirrors=setupMirrors(post,scene,meshes,spots,profile?.lighting)
  const moving=modular?new Set<T.Mesh>():findLofts(group,spots,profile?.lofts??[])
  if(apartment)batchInterior(scene,meshes.filter(mesh=>!moving.has(mesh)&&!mesh.userData.dynamic))

  const groups=groupViews(spots,profile?.groups??[])
  let initial=spots.findIndex(s=>s.loft?.hash===hash)
  if(initial<0&&profile)initial=spots.findIndex(s=>s.name===profile.roomViews[requested])
  if(initial<0&&profile?.initial)initial=spots.findIndex(s=>s.name===profile.initial)
  if(initial<0) initial=spots.findIndex(s=>{
    if(Math.abs(s.p.y-nav.y-1.58)>.35) return false
    for(let d=0;d<=1.8;d+=.04){
      if(!nav.can(s.p.x+d*Math.sin(s.yaw),s.p.z-d*Math.cos(s.yaw)))return false
    }
    return true
  })
  return {profile,scene,cam,spots,groups,nav,meshes,mirrors,apartment,initial,...lights}
}

// Имена камер остаются неизменными для расчёта солнца и маршрутов.
function groupViews(spots:Spot[],groups:[string,string[],string][]){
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
