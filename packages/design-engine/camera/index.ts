import {add,axes,cross,dot,length,scale,sub,unit,type Bounds,type Vec3} from '../geometry/index.ts'

/** Именованные технические ракурсы и свободная орбита. */
export type View='top'|'bottom'|'front'|'back'|'left'|'right'|'iso'|'free'
/** Проекция выбирается независимо от ракурса. */
export type Projection='orthographic'|'perspective'
/** Снимок параметров камеры без ссылок на WebGL. */
export interface Camera {
  /** Направление к наблюдателю. */
  eye:Vec3
  /** Верх кадра. */
  up:Vec3
  /** Точка наблюдения. */
  target:Vec3
  /** Вертикальный размер видимой области в плоскости цели. */
  span:number
  /** Текущий ракурс. */
  view:View
  /** Текущая проекция. */
  projection:Projection
}
export const views:Record<Exclude<View,'free'>,Vec3>={
  top:[0,0,1],bottom:[0,0,-1],front:[0,1,0],back:[0,-1,0],left:[-1,0,0],right:[1,0,0],iso:[1,1,1]
}
export function cameraView(view:View,turn=0){
  const dir=view==='free'?views.iso:views[view],c=Math.cos(turn),s=Math.sin(turn)
  const eye=unit([dir[0]*c-dir[1]*s,dir[0]*s+dir[1]*c,dir[2]])
  const up:Vec3=view==='top'?[0,-1,0]:view==='bottom'?[0,1,0]:[0,0,1]
  return {view,eye,up}
}
export function basis({eye,up}:Camera){
  const right=unit(cross(eye,up))
  return {right,vertical:unit(cross(right,eye))}
}
export function fit(camera:Camera,bounds:Bounds,aspect:number,padding=1.15){
  const {min,max}=bounds,size=sub(max,min)
  const {right,vertical}=basis(camera)
  const reach=(axis:Vec3)=>axis.reduce((n,a,i)=>n+Math.abs(a)*size[i],0)
  camera.target=scale(add(min,max),.5)
  camera.span=Math.max(1,reach(vertical),reach(right)/aspect)*padding
  if(camera.projection==='perspective')camera.span+=reach(camera.eye)*.42
}
export function orbit(camera:Camera,azimuth:number,elevation:number){
  const {eye}=camera
  const a=Math.abs(eye[2])>.999999?Math.atan2(-camera.up[0],-camera.up[1]):Math.atan2(eye[0],eye[1])
  const pitch=Math.max(-Math.PI/2+.001,Math.min(Math.PI/2-.001,Math.asin(eye[2])+elevation))
  camera.eye=[Math.sin(a+azimuth)*Math.cos(pitch),Math.cos(a+azimuth)*Math.cos(pitch),Math.sin(pitch)]
  camera.up=[...axes[2]]
  camera.view='free'
}
export function pan(camera:Camera,x:number,y:number,height:number){
  const {right,vertical}=basis(camera)
  camera.target=add(camera.target,scale(sub(scale(vertical,y),scale(right,x)),camera.span/Math.max(1,height)))
}
export function validateCamera(value:Camera){
  if(!Number.isFinite(value.span)||value.span<=0||!value.target.every(Number.isFinite)||
    Math.abs(length(value.eye)-1)>1e-6||!Number.isFinite(dot(value.eye,value.up)))throw new RangeError('invalid camera')
  basis(value)
}
