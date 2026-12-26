'use strict'

// Источник хранится до отпускания, даже если фокус уже на другой кнопке.
const keys=new Map()
const touches=new Map()
let yaw=0,pitch=0,lastTap=null

// Точка вращения лежит на оси взгляда на расстоянии radius от камеры.
let radius=0, flight=null, speed=1.5, drag, orbitFocus=false
let movingUntil=0,lastMotion=0
const pitchLimit=Math.PI/2-.001
// При смене направления не запускаем тяжёлый кадр в короткой паузе между движениями.
const flightRestMs=700
const movementKeys=new Set(['KeyW','KeyA','KeyS','KeyD','KeyR','KeyF','KeyE','KeyQ',
  'ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','AltLeft','AltRight'])
const direction=new T.Vector3()
function held(a,b){
  for(const code of keys.values())if(code===a || code===b)return 1
  return 0
}

// Интегрируем старую скорость до смены ввода, даже если нажатие целиком между кадрами.
function advanceMotion(){
  const now=performance.now()
  const dt=clamp((now-lastMotion)/1000,0,.1)
  lastMotion=now
  if(!dt || (!keys.size && stickPointer===null))return
  const right=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')
  const back=held('KeyS','ArrowDown')-held('KeyW','ArrowUp')
  if(overhead){
    if(right || back)pan(right*dt*360*metres,back*dt*360*metres)
    return
  }
  if(!flight)return
  const up=held('KeyR','KeyE')-held('KeyF','KeyQ')
  const dx=right+stickX,dz=back+stickZ
  if(!dx && !dz && !up)return
  direction.set(dx,0,dz).applyQuaternion(active.cam.quaternion)
  direction.y+=up
  const boost=held('ShiftLeft','ShiftRight') ? 3 : held('AltLeft','AltRight') ? .25 : 1
  active.cam.position.addScaledVector(direction.clampLength(0,1),speed*dt*boost)
  radius=0
  movingUntil=now+flightRestMs
  redraw=true
}
function setKey(source,code){
  if(keys.get(source)===code)return
  advanceMotion()
  if(code)keys.set(source,code)
  else keys.delete(source)
}
function stepControls(dt){
  advanceMotion()
  if(!flight)return
  flight.rawFrame=false
  if(!flight.lookPending)return
  const dx=yaw-flight.frameYaw,dy=pitch-flight.framePitch
  const angle=Math.hypot(dx,dy)
  // После длинного кадра делим часть поворота сверх 8° между двумя кадрами.
  // Считаем от точного предыдущего угла ввода, чтобы не копить отставание.
  const direct=8*Math.PI/180
  const tail=dt>.025 && angle>direct ? .5*(1-direct/angle) : 0
  active.cam.rotation.set(pitch-dy*tail,-yaw+dx*tail,0,'YXZ')
  flight.frameYaw=yaw
  flight.framePitch=pitch
  flight.lookPending=tail>0
  redraw=true
}

const ray=new T.Raycaster()
ray.layers.enable(1)
const locked=()=>document.pointerLockElement===canvas
function target(x=0,y=0){
  active.cam.updateMatrixWorld()
  ray.setFromCamera({x,y},active.cam)
  return ray.intersectObjects(active.meshes,false).find(h=>h.distance>.05 && h.object.material.opacity>.35)
}
function pivotDistance(){
  if(!radius)radius=clamp(target()?.distance??1.5,.12,3)
  return radius
}
function forward(){
  return active.cam.getWorldDirection(new V())
}
function rotateBy(dx,dy,factor){
  yaw+=dx*factor
  pitch=clamp(pitch-dy*factor,-pitchLimit,pitchLimit)
}
function turn(dx,dy,orbit,samples){
  if(!dx && !dy && !samples?.length)return
  movingUntil=performance.now()+(flight?flightRestMs:160)
  const captured=flight && locked()
  if(!orbit && !captured)advanceMotion()
  const p=active.cam.position
  if(orbit)p.addScaledVector(forward(),pivotDistance())
  const factor=.003*active.cam.fov/65
  // У вертикального упора важен порядок отсчётов, даже при нулевой сумме.
  if(samples?.length){
    for(const sample of samples)rotateBy(sample.movementX,sample.movementY,factor)
  }else rotateBy(dx,dy,factor)
  if(captured)flight.lookPending=true
  else orient()
  if(orbit)p.addScaledVector(forward(),-radius)
  else radius=0
}
function slide(dx,dy){
  movingUntil=performance.now()+160
  const {cam}=active
  const unit=2*pivotDistance()*Math.tan(cam.fov*Math.PI/360)/canvas.clientHeight
  cam.translateX(-dx*unit)
  cam.translateY(dy*unit)
  redraw=true
}
function dolly(factor){
  movingUntil=performance.now()+160
  const before=pivotDistance()
  radius=clamp(before*factor,.07,150)
  active.cam.position.addScaledVector(forward(),before-radius)
  redraw=true
}
function focusPoint(x,y){
  const h=target(x,y)
  if(!h)return
  const v=h.point.clone().sub(active.cam.position).normalize()
  yaw=Math.atan2(v.x,-v.z)
  pitch=Math.asin(clamp(v.y,-1,1))
  radius=h.distance
  orbitFocus=true
  orient()
  notice('Центр вращения выбран',1100)
}
function cameraPose(){
  return {p:active.cam.position.clone(),yaw,pitch,radius}
}
function restorePose(pose){
  active.cam.position.copy(pose.p)
  yaw=pose.yaw
  pitch=pose.pitch
  radius=pose.radius??0
  orient()
}
function orient() {
  active.cam.rotation.set(pitch,-yaw,0,'YXZ')
  if(overhead)labelsDirty=true
  else redraw=true
}
function go(index) {
  if (!active) return
  point=(index+active.spots.length)%active.spots.length
  orbitFocus=false
  restorePose(active.spots[point])
  active.cam.fov=fieldOfView()
  active.cam.updateProjectionMatrix()
  viewLabel()
}
function resetInput(){
  $('resumeFlight').hidden=true
  lastMotion=0
  keys.clear()
  touches.clear()
  releaseStick()
  lastTap=null
  drag=null
}
function speedLabel(){
  $('speed').textContent=speed.toLocaleString('ru-RU',{maximumFractionDigits:2})+' м/с'
}
function finishFlight(cancel=false){
  if(flight && !cancel)advanceMotion()
  resetInput()
  if(!flight)return
  if(cancel)restorePose(flight)
  else {
    if(flight.lookPending)orient()
    orbitFocus=false
    viewLabel(true)
  }
  flight=null
  movingUntil=0
  redraw=true
  document.body.classList.remove('flying','touchFlight')
  if(locked())document.exitPointerLock()
  notice('')
}
function lockFailed(){
  if(!flight || locked() || flight.control==='touch')return
  flight.control='drag'
  notice('Захват мыши недоступен. Поворачивайте камеру перетаскиванием.',4000)
}
let lockOptions={unadjustedMovement:true}
async function startFlight(touch=false,resume){
  if(!active||flight||overhead||simulation)return
  resetInput()
  canvas.focus()
  const origin=cameraPose()
  if(resume)restorePose(resume)
  const session={...origin,control:touch?'touch':'request',frameYaw:yaw,framePitch:pitch}
  flight=session
  document.body.classList.add('flying')
  speedLabel()
  $('hint').style.opacity=0
  if(touch){
    document.body.classList.add('touchFlight')
    return
  }
  while(flight===session){
    try{
      const request=canvas.requestPointerLock(lockOptions)
      if(!request)session.control='legacy'
      else await request
      return
    }catch(error){
      if(flight!==session)return
      // Не расходуем лимит запросов браузера на заведомо неподдерживаемый режим.
      if(lockOptions && error.name==='NotSupportedError'){
        lockOptions=undefined
        continue
      }
      lockFailed()
      return
    }
  }
}
let stickPointer=null,stickX=0,stickZ=0
function moveStick(e){
  if(e.pointerId!==stickPointer)return
  advanceMotion()
  const r=e.currentTarget.getBoundingClientRect()
  const dx=e.clientX-r.left-r.width/2,dz=e.clientY-r.top-r.height/2
  const distance=Math.hypot(dx,dz)
  const force=clamp((distance-6)/(r.width*.31-6),0,1)
  stickX=force*dx/(distance||1)
  stickZ=force*dz/(distance||1)
  $('knob').style.transform='translate('+stickX*46+'px,'+stickZ*46+'px)'
}
function releaseStick(e){
  if(e && e.pointerId!==stickPointer)return
  if(e)advanceMotion()
  stickPointer=null
  stickX=stickZ=0
  $('knob').style.transform=''
}
function changeSpeed(factor){
  advanceMotion()
  speed=clamp(speed*factor,.1,15)
  speedLabel()
}
// За кадр бывает несколько raw-пакетов и только потом их копии mousemove.
// Если сырой поток прекратился, обычная мышь снова работает со следующего кадра.
function rawLook(e){
  if(!flight || !locked() || e.pointerType!=='mouse')return
  const samples=e.getCoalescedEvents?.()
  // Первый нулевой пакет сопровождает центрирование курсора при захвате.
  if(!e.movementX && !e.movementY && !samples?.some(s=>s.movementX || s.movementY)){
    if(!samples?.length || flight.rawTime!==undefined)return
  }
  flight.rawFrame=true
  flight.rawTime=e.timeStamp
  turn(e.movementX,e.movementY,false,samples?.length>1?samples:null)
}
function mouseLook(e){
  if(!flight || !locked() || flight.rawFrame || e.timeStamp<=flight.rawTime)return
  turn(e.movementX,e.movementY,false)
}
function focusAt(e){
  if(!active||overhead||flight||simulation)return
  const r=canvas.getBoundingClientRect()
  focusPoint(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height)
}
function suspendView(){
  finishFlight()
  if(simulation?.playing)stepScenario(0)
}
function jumpToSurface(){
  advanceMotion()
  const h=target()
  if(!h)return notice('Наведите прицел на поверхность',1800)
  const normal=(h.normal || h.face.normal).clone().transformDirection(h.object.matrixWorld)
  active.cam.position.copy(h.point).addScaledVector(normal,1.58)
  radius=0
  redraw=true
}
function gesture() {
  const [a,b]=touches.values()
  if(!b)return [a.x,a.y,1]
  return [(a.x+b.x)/2,(a.y+b.y)/2,Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))]
}
function dragMap(e) {
  if(!touches.has(e.pointerId))return
  const [x,y,len]=gesture()
  touches.set(e.pointerId,{x:e.clientX,y:e.clientY})
  const [X,Y,next]=gesture()
  if(drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5)drag.moved=true
  pan((x-X)*metres,(y-Y)*metres)
  if(touches.size===2)zoom(len/next,X,Y)
}

function bindFlightPad(){
  const stick=$('stick')
  // В WebKit у касания тип click может быть mouse.
  let flyPointer
  $('fly').onpointerdown=e=>{flyPointer=e.pointerType}
  $('fly').onclick=e=>{
    const pointer=flyPointer || e.pointerType
    flyPointer=null
    startFlight(pointer==='touch' || (touchScreen.matches && (!pointer || !canvas.requestPointerLock)))
  }
  stick.onpointerdown=e=>{
    if(stickPointer!==null)return
    e.preventDefault()
    stickPointer=e.pointerId
    stick.setPointerCapture(e.pointerId)
    moveStick(e)
  }
  stick.onpointermove=moveStick
  stick.onlostpointercapture=stick.onpointercancel=stick.onpointerup=releaseStick
  for(const button of $('altitude').querySelectorAll('[data-key]')){
    const code=button.dataset.key
    button.onpointerdown=e=>{
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      setKey(e.pointerId,code)
    }
    button.onlostpointercapture=button.onpointercancel=button.onpointerup=e=>setKey(e.pointerId)
  }
  $('slower').onclick=()=>changeSpeed(1/1.5)
  $('faster').onclick=()=>changeSpeed(1.5)
  $('keep').onclick=()=>finishFlight()
  $('cancel').onclick=()=>finishFlight(true)
  $('jump').onclick=jumpToSurface
  // Второй палец не вызывает click, пока первый удерживает джойстик.
  for(const button of document.querySelectorAll('#flightBar button,#jump')){
    button.onpointerup=e=>{
      if(e.pointerType!=='touch' || e.isPrimary || !flight)return
      if(button.contains(document.elementFromPoint(e.clientX,e.clientY)))button.click()
    }
  }
}
function bindMouseLock(){
  const resume=$('resumeFlight')
  document.addEventListener('pointerdown',e=>{
    if(!resume.hidden && !resume.contains(e.target))resume.hidden=true
  },true)
  // У современных браузеров отказ уже обработан через Promise запроса.
  document.onpointerlockerror=()=>{if(flight?.control==='legacy')lockFailed()}
  document.onpointerlockchange=()=>{
    if(locked()){
      if(!flight || flight.control==='touch' || !document.hasFocus())document.exitPointerLock()
      else flight.control='locked'
    }else if(flight?.control==='locked'){
      // Firefox одинаково сообщает об Esc и о потере захвата из-за панели браузера.
      const last=cameraPose()
      finishFlight(true)
      resume.onclick=()=>startFlight(false,last)
      resume.hidden=false
    }
  }
  // При подписке в момент захвата Chrome обнуляет первое смещение мыши.
  document.addEventListener('pointerrawupdate',rawLook)
  document.onmousemove=mouseLook
}
function bindCanvas(){
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onauxclick=e=>e.preventDefault()
  canvas.onpointerdown=e=>{
    if(!active || (simulation && !overhead))return
    e.preventDefault()
    canvas.focus()
    $('hint').style.opacity=0
    if(flight && (e.button===2 || (locked()&&e.button===0))){
      finishFlight(e.button===2)
      return
    }
    if(locked() || touches.size>=(flight?1:2))return
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY})
    drag={button:e.button,moved:touches.size>1,x:e.clientX,y:e.clientY,start:e.timeStamp}
    if(drag.moved)lastTap=null
  }
  canvas.onpointermove=e=>{
    if(overhead)return dragMap(e)
    const p=touches.get(e.pointerId)
    if(!p||!drag||locked())return
    const dx=e.clientX-p.x,dy=e.clientY-p.y
    if(!dx&&!dy)return
    if(!drag.moved && e.pointerType==='touch' && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return
    drag.moved=true
    lastTap=null
    if(touches.size===2 && !flight){
      const [x,y,d]=gesture()
      p.x=e.clientX;p.y=e.clientY
      const [X,Y,D]=gesture()
      slide(X-x,Y-y)
      dolly(d/D)
      return
    }
    p.x=e.clientX;p.y=e.clientY
    if(flight)turn(dx,dy,false)
    else if(drag.button===2 || e.shiftKey)slide(dx,dy)
    else if(e.ctrlKey)dolly(Math.exp(clamp(dy*.01,-1,1)))
    else turn(dx,dy,drag.button===1||orbitFocus)
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(!touches.delete(e.pointerId))return
    if(overhead){
      if(!touches.size&&drag&&!drag.moved&&e.type==='pointerup'&&drag.button===0)enterPlanAt(e)
      drag=null
      return
    }
    if(!touches.size){
      if(!flight && !overhead && drag && !drag.moved && e.type==='pointerup' && e.pointerType==='touch' && e.timeStamp-drag.start<300){
        if(lastTap && e.timeStamp-lastTap.time<350 && Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<24){
          focusAt(e)
          lastTap=null
        }else lastTap={x:e.clientX,y:e.clientY,time:e.timeStamp}
      }
      if(flight&&drag&&!drag.moved&&e.type==='pointerup'&&e.pointerType==='mouse')finishFlight()
      drag=null
    }
  }
  canvas.ondblclick=e=>{if(e.pointerType!=='touch' && !e.sourceCapabilities?.firesTouchEvents)focusAt(e)}
  canvas.onwheel=e=>{
    if(!active)return
    e.preventDefault()
    const factor=Math.exp(clamp(e.deltaY*(e.deltaMode? .04 : .0017),-1,1))
    if(overhead)return zoom(factor,e.clientX,e.clientY)
    if(simulation)return
    if(flight)changeSpeed(1/factor)
    else dolly(factor)
  }
}
function bindControls(){
  bindFlightPad()
  bindMouseLock()
  bindCanvas()
  window.onblur=()=>finishFlight()
  document.onvisibilitychange=()=>{
    if(document.hidden)suspendView()
    else redraw=true
  }
  window.onkeydown=keyDown
  window.onkeyup=e=>setKey(e.code)
}

function keyDown(e){
  if(e.ctrlKey||e.metaKey||$('guide').open||document.querySelector(':popover-open')||
     e.target===places||e.target.tagName==='INPUT')return
  if(e.target.tagName==='BUTTON' && ['Enter','Space'].includes(e.code)){
    const code=e.target.dataset.key
    if(flight && code){
      e.preventDefault()
      if(!e.repeat)setKey(e.code,code)
    }
    return
  }
  if(e.code==='Escape'&&!e.repeat){
    if(simulation)return resetScenario()
    if(overhead)return mode(false)
    if(flight)finishFlight(true)
    return
  }
  if(e.code==='KeyM'&&!e.repeat)return mode(!overhead)
  if(simulation && !overhead)return
  if(overhead&&(e.key==='+'||e.key==='-'))return zoom(e.key==='+'?.75:1/.75)
  if(!active)return
  if(!flight&&!overhead){
    if(e.code==='Backquote'&&e.shiftKey&&!e.repeat){e.preventDefault();startFlight()}
    if(e.code==='KeyF'&&!e.repeat)focusPoint()
    if(e.code==='Home'&&!e.repeat){e.preventDefault();go(point)}
    return
  }
  if(flight && e.code==='Enter'){e.preventDefault();finishFlight();return}
  if(flight && e.code==='Space'){e.preventDefault();if(!e.repeat)jumpToSurface();return}
  if(!movementKeys.has(e.code))return
  e.preventDefault()
  if(!e.repeat)setKey(e.code,e.code)
}
