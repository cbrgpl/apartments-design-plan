import {MathUtils, Mesh, Raycaster, Vector2, Vector3 as V} from 'three'
import {walk, ui, aerial, $, canvas, notice} from './state'

const {clamp}=MathUtils
export function fieldOfView() {
  const ratio=innerHeight/innerWidth
  const normal=clamp(88*ratio,59,84)
  const loft=walk.active?.spots[walk.point]?.loft
  return loft ? Math.max(normal,2*Math.atan(loft.halfWidth*ratio)*180/Math.PI) : normal
}

// Источник хранится до отпускания, даже если фокус уже на другой кнопке.
export const keys=new Map<number|string,string>()
export const touches=new Map<number,{x:number,y:number}>()

export const gestureState={
  drag:null as {button:number,moved:boolean,x:number,y:number,start:number}|null,
  lastTap:null as {x:number,y:number,time:number}|null
}
let lastMotion=0
const pitchLimit=Math.PI/2-.001
// При смене направления не запускаем тяжёлый кадр в короткой паузе между движениями.
const flightRestMs=700

const direction=new V()
function held(a:string,b:string){
  for(const code of keys.values())if(code===a || code===b)return 1
  return 0
}

// Интегрируем старую скорость до смены ввода, даже если нажатие целиком между кадрами.
function advanceMotion(){
  const now=performance.now()
  const dt=clamp((now-lastMotion)/1000,0,.1)
  lastMotion=now
  if(!dt || (!keys.size && walk.stickPointer===null))return
  const right=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')
  const back=held('KeyS','ArrowDown')-held('KeyW','ArrowUp')
  if(walk.overhead){
    if(right || back)pan(right*dt*360*walk.metres,back*dt*360*walk.metres)
    return
  }
  if(!walk.flight || !walk.active)return
  const up=held('KeyR','KeyE')-held('KeyF','KeyQ')
  const dx=right+walk.stickX,dz=back+walk.stickZ
  if(!dx && !dz && !up)return
  direction.set(dx,0,dz).applyQuaternion(walk.active.cam.quaternion)
  direction.y+=up
  const boost=held('ShiftLeft','ShiftRight') ? 3 : held('AltLeft','AltRight') ? .25 : 1
  walk.active.cam.position.addScaledVector(direction.clampLength(0,1),walk.speed*dt*boost)
  walk.radius=0
  walk.movingUntil=now+flightRestMs
  walk.redraw=true
}
export function setKey(source:string|number,code?:string){
  if(keys.get(source)===code)return
  advanceMotion()
  if(code)keys.set(source,code)
  else keys.delete(source)
}
export function stepControls(dt:number){
  advanceMotion()
  if(!walk.flight || !walk.active)return
  walk.flight.rawFrame=false
  if(!walk.flight.lookPending)return
  const dx=walk.yaw-walk.flight.frameYaw,dy=walk.pitch-walk.flight.framePitch
  const angle=Math.hypot(dx,dy)
  // После длинного кадра делим часть поворота сверх 8° между двумя кадрами.
  // Считаем от точного предыдущего угла ввода, чтобы не копить отставание.
  const direct=8*Math.PI/180
  const tail=dt>.025 && angle>direct ? .5*(1-direct/angle) : 0
  walk.active.cam.rotation.set(walk.pitch-dy*tail,-walk.yaw+dx*tail,0,'YXZ')
  walk.flight.frameYaw=walk.yaw
  walk.flight.framePitch=walk.pitch
  walk.flight.lookPending=tail>0
  walk.redraw=true
}

const ray=new Raycaster()
ray.layers.enable(1)
export const locked=()=>document.pointerLockElement===canvas
export function target(x=0,y=0){
  if(!walk.active)return
  walk.active.cam.updateMatrixWorld()
  ray.setFromCamera(new Vector2(x,y),walk.active.cam)
  return ray.intersectObjects<Mesh>(walk.active.meshes,false).find(h=>h.distance>.05 && !Array.isArray(h.object.material) && h.object.material.opacity>.35)
}
function pivotDistance(){
  if(!walk.radius)walk.radius=clamp(target()?.distance??1.5,.12,3)
  return walk.radius
}
export function forward(){
  return walk.active?.cam.getWorldDirection(new V())??new V()
}
function rotateBy(dx:number,dy:number,factor:number){
  walk.yaw+=dx*factor
  walk.pitch=clamp(walk.pitch-dy*factor,-pitchLimit,pitchLimit)
}
export function turn(dx:number,dy:number,orbit:boolean,samples?:PointerEvent[]){
  if(!walk.active || (!dx && !dy && !samples?.length))return
  walk.movingUntil=performance.now()+(walk.flight?flightRestMs:160)
  const captured=locked()?walk.flight:null
  if(!orbit && !captured)advanceMotion()
  const p=walk.active.cam.position
  if(orbit)p.addScaledVector(forward(),pivotDistance())
  const factor=.003*walk.active.cam.fov/65
  // У вертикального упора важен порядок отсчётов, даже при нулевой сумме.
  if(samples?.length){
    for(const sample of samples)rotateBy(sample.movementX,sample.movementY,factor)
  }else rotateBy(dx,dy,factor)
  if(captured)captured.lookPending=true
  else orient()
  if(orbit)p.addScaledVector(forward(),-walk.radius)
  else walk.radius=0
}
export function slide(dx:number,dy:number){
  if(!walk.active)return
  walk.movingUntil=performance.now()+160
  const {cam}=walk.active
  const unit=2*pivotDistance()*Math.tan(cam.fov*Math.PI/360)/canvas.clientHeight
  cam.translateX(-dx*unit)
  cam.translateY(dy*unit)
  walk.redraw=true
}
export function dolly(factor:number){
  if(!walk.active)return
  walk.movingUntil=performance.now()+160
  const before=pivotDistance()
  walk.radius=clamp(before*factor,.07,150)
  walk.active.cam.position.addScaledVector(forward(),before-walk.radius)
  walk.redraw=true
}
export function focusPoint(x=0,y=0){
  const h=target(x,y)
  if(!h || !walk.active)return
  const v=h.point.clone().sub(walk.active.cam.position).normalize()
  walk.yaw=Math.atan2(v.x,-v.z)
  walk.pitch=Math.asin(clamp(v.y,-1,1))
  walk.radius=h.distance
  walk.orbitFocus=true
  orient()
  notice('Центр вращения выбран',1100)
}
export function cameraPose(){
  if(!walk.active)throw Error('Модель ещё не загружена')
  return {p:walk.active.cam.position.clone(),yaw:walk.yaw,pitch:walk.pitch,radius:walk.radius}
}
export function restorePose(pose:{p:V,yaw:number,pitch:number,radius?:number}){
  if(!walk.active)return
  walk.active.cam.position.copy(pose.p)
  walk.yaw=pose.yaw
  walk.pitch=pose.pitch
  walk.radius=pose.radius??0
  orient()
}
export function orient() {
  if(!walk.active)return
  walk.active.cam.rotation.set(walk.pitch,-walk.yaw,0,'YXZ')
  if(walk.overhead)walk.labelsDirty=true
  else walk.redraw=true
}
export function go(index:number) {
  if (!walk.active) return
  walk.point=(index+walk.active.spots.length)%walk.active.spots.length
  walk.orbitFocus=false
  restorePose(walk.active.spots[walk.point])
  walk.active.cam.fov=fieldOfView()
  walk.active.cam.updateProjectionMatrix()
  ui.point=walk.point
  ui.free=false
  ui.loftGoal=walk.active.spots[walk.point].loft?.goal??0
}
export function resetInput(){
  $('resumeFlight').hidden=true
  lastMotion=0
  keys.clear()
  touches.clear()
  releaseStick()
  gestureState.lastTap=null
  gestureState.drag=null
}
export function speedLabel(){
  ui.speed=walk.speed.toLocaleString('ru-RU',{maximumFractionDigits:2})+' м/с'
}
export function finishFlight(cancel=false){
  if(walk.flight && !cancel)advanceMotion()
  resetInput()
  if(!walk.flight)return
  if(cancel)restorePose(walk.flight)
  else {
    if(walk.flight.lookPending)orient()
    walk.orbitFocus=false
    ui.free=true
  }
  walk.flight=null
  walk.movingUntil=0
  walk.redraw=true
  document.body.classList.remove('flying','touchFlight')
  if(locked())document.exitPointerLock()
  notice('')
}
export function moveStick(e:PointerEvent){
  if(e.pointerId!==walk.stickPointer || !(e.currentTarget instanceof HTMLElement))return
  advanceMotion()
  const r=e.currentTarget.getBoundingClientRect()
  const dx=e.clientX-r.left-r.width/2,dz=e.clientY-r.top-r.height/2
  const distance=Math.hypot(dx,dz)
  const force=clamp((distance-6)/(r.width*.31-6),0,1)
  walk.stickX=force*dx/(distance||1)
  walk.stickZ=force*dz/(distance||1)
  $('knob').style.transform='translate('+walk.stickX*46+'px,'+walk.stickZ*46+'px)'
}
export function releaseStick(e?:PointerEvent){
  if(e && e.pointerId!==walk.stickPointer)return
  if(e)advanceMotion()
  walk.stickPointer=null
  walk.stickX=walk.stickZ=0
  $('knob').style.transform=''
}
export function changeSpeed(factor:number){
  advanceMotion()
  walk.speed=clamp(walk.speed*factor,.1,15)
  speedLabel()
}
export function jumpToSurface(){
  advanceMotion()
  const h=target()
  const face=h?.normal??h?.face?.normal
  if(!h || !face || !walk.active)return notice('Наведите прицел на поверхность',1800)
  const normal=face.clone().transformDirection(h.object.matrixWorld)
  walk.active.cam.position.copy(h.point).addScaledVector(normal,1.58)
  walk.radius=0
  walk.redraw=true
}
export function mode(enabled:boolean) {
  if(!walk.active)return
  finishFlight()
  walk.movingUntil=0
  walk.overhead=enabled
  document.body.classList.toggle('overhead',enabled)
  ui.overhead=enabled
  if(enabled && !walk.metres)frameMap(false)
  if(walk.engine)walk.engine.shadowMap.needsUpdate=true
  walk.redraw=true
  canvas.focus()
}
export function frameMap(yard:boolean) {
  if(!walk.active)return
  const {x,X,z,Z,y}=walk.active.nav.bounds
  walk.fittedMap=yard
  aerial.position.set((x+X)/2,y+170,(z+Z)/2-(yard?22:0))
  const c=Math.abs(Math.cos(walk.rotation)),s=Math.abs(Math.sin(walk.rotation))
  walk.metres=yard ? 178/Math.min(innerWidth,innerHeight) :
    Math.max(((X-x)*c+(Z-z)*s)/(innerWidth*.9),((Z-z)*c+(X-x)*s)/Math.max(120,innerHeight-174))
  walk.redraw=true
}
export function pan(dx:number,dz:number) {
  if(!walk.active)return
  walk.fittedMap=null
  walk.movingUntil=performance.now()+160
  const c=Math.cos(walk.rotation),s=Math.sin(walk.rotation)
  const {x,X,z,Z}=walk.active.nav.bounds, padding=walk.active.sky.labels?150:0
  const p=aerial.position
  p.x=clamp(p.x+dx*c+dz*s,x-padding,X+padding)
  p.z=clamp(p.z-dx*s+dz*c,z-padding,Z+padding)
  walk.redraw=true
}
export function zoom(factor:number,x=innerWidth/2,z=innerHeight/2) {
  if(!walk.active)return
  const before=walk.metres
  const size=Math.min(innerWidth,innerHeight)
  const {x:a,X,z:b,Z}=walk.active.nav.bounds
  const limit=walk.active.sky.labels?320:Math.hypot(X-a,Z-b)*2
  walk.metres=clamp(before*factor,2/size,limit/size)
  pan((before-walk.metres)*(x-innerWidth/2),(before-walk.metres)*(z-innerHeight/2))
}
