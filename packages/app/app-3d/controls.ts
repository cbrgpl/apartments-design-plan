import {MathUtils} from 'three'
import {walk, $, canvas, places, touchScreen, notice} from './state'
import {
  touches,gestureState,locked,setKey,turn,slide,dolly,focusPoint,cameraPose,go,resetInput,speedLabel,
  finishFlight,moveStick,releaseStick,changeSpeed,jumpToSurface,mode,pan,zoom
} from './camera'
import {stepScenario,resetScenario} from './simulation'
import {enterPlanAt} from './map'

const {clamp}=MathUtils
const movementKeys=new Set(['KeyW','KeyA','KeyS','KeyD','KeyR','KeyF','KeyE','KeyQ',
  'ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','AltLeft','AltRight'])
function lockFailed(){
  if(!walk.flight || locked() || walk.flight.control==='touch')return
  walk.flight.control='drag'
  notice('Захват мыши недоступен. Поворачивайте камеру перетаскиванием.',4000)
}
let lockOptions:PointerLockOptions|undefined={unadjustedMovement:true}
export async function startFlight(touch=false){
  if(!walk.active||walk.flight||walk.overhead||walk.simulation)return
  resetInput()
  canvas.focus()
  const session={...cameraPose(),control:touch?'touch':'request',frameYaw:walk.yaw,framePitch:walk.pitch}
  walk.flight=session
  document.body.classList.add('flying')
  speedLabel()
  $('hint').style.opacity='0'
  if(touch){
    document.body.classList.add('touchFlight')
    return
  }
  while(walk.flight===session){
    try{
      await canvas.requestPointerLock(lockOptions)
      return
    }catch(error){
      if(walk.flight!==session)return
      // Не расходуем лимит запросов браузера на заведомо неподдерживаемый режим.
      if(lockOptions && error instanceof Error && error.name==='NotSupportedError'){
        lockOptions=undefined
        continue
      }
      lockFailed()
      return
    }
  }
}
// За кадр бывает несколько raw-пакетов и только потом их копии mousemove.
// Если сырой поток прекратился, обычная мышь снова работает со следующего кадра.
function rawLook(e:Event){
  if(!(e instanceof PointerEvent))return
  if(!walk.flight || !locked() || e.pointerType!=='mouse')return
  const samples=e.getCoalescedEvents?.()
  // Первый нулевой пакет сопровождает центрирование курсора при захвате.
  if(!e.movementX && !e.movementY && !samples?.some(s=>s.movementX || s.movementY)){
    if(!samples?.length || walk.flight.rawTime!==undefined)return
  }
  walk.flight.rawFrame=true
  walk.flight.rawTime=e.timeStamp
  turn(e.movementX,e.movementY,false,samples?.length>1?samples:undefined)
}
function mouseLook(e:MouseEvent){
  if(!walk.flight || !locked() || walk.flight.rawFrame || e.timeStamp<=(walk.flight.rawTime??-Infinity))return
  turn(e.movementX,e.movementY,false)
}
function focusAt(e:MouseEvent){
  if(!walk.active||walk.overhead||walk.flight||walk.simulation)return
  const r=canvas.getBoundingClientRect()
  focusPoint(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height)
}
export function suspendView(){
  finishFlight()
  if(walk.simulation?.playing)stepScenario(0)
}
function gesture() {
  const [a,b]=touches.values()
  if(!b)return [a.x,a.y,1]
  return [(a.x+b.x)/2,(a.y+b.y)/2,Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))]
}
function dragMap(e:PointerEvent) {
  if(!touches.has(e.pointerId))return
  const [x,y,len]=gesture()
  touches.set(e.pointerId,{x:e.clientX,y:e.clientY})
  const [X,Y,next]=gesture()
  if(gestureState.drag&&Math.hypot(e.clientX-gestureState.drag.x,e.clientY-gestureState.drag.y)>5)gestureState.drag.moved=true
  pan((x-X)*walk.metres,(y-Y)*walk.metres)
  if(touches.size===2)zoom(len/next,X,Y)
}

function bindFlightPad(){
  const stick=$('stick')
  // В WebKit у касания тип click может быть mouse.
  let flyPointer:string|null=null
  $('fly').onpointerdown=e=>{flyPointer=e.pointerType}
  $('fly').onclick=e=>{
    const pointer=flyPointer || (e as PointerEvent).pointerType
    flyPointer=null
    startFlight(pointer==='touch' || (touchScreen.matches && (!pointer || !canvas.requestPointerLock)))
  }
  stick.onpointerdown=e=>{
    if(walk.stickPointer!==null)return
    e.preventDefault()
    walk.stickPointer=e.pointerId
    stick.setPointerCapture(e.pointerId)
    moveStick(e)
  }
  stick.onpointermove=moveStick
  stick.onlostpointercapture=stick.onpointercancel=stick.onpointerup=releaseStick
  for(const button of $('altitude').querySelectorAll<HTMLButtonElement>('[data-key]')){
    const code=button.dataset.key
    button.onpointerdown=e=>{
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      setKey(e.pointerId,code)
    }
    button.onlostpointercapture=button.onpointercancel=button.onpointerup=e=>setKey(e.pointerId)
  }
  // Второй палец не вызывает click, пока первый удерживает джойстик.
  for(const button of document.querySelectorAll<HTMLButtonElement>('#flightBar button,#jump')){
    button.onpointerup=e=>{
      if(e.pointerType!=='touch' || e.isPrimary || !walk.flight)return
      if(button.contains(document.elementFromPoint(e.clientX,e.clientY)))button.click()
    }
  }
}
function bindMouseLock(){
  const resume=$('resumeFlight')
  document.addEventListener('pointerdown',e=>{
    if(!resume.hidden && !resume.contains(e.target as Node))resume.hidden=true
  },true)
  document.onpointerlockchange=()=>{
    if(locked()){
      if(!walk.flight || walk.flight.control==='touch' || !document.hasFocus())document.exitPointerLock()
      else walk.flight.control='locked'
    }else if(walk.flight?.control==='locked'){
      // Браузер может забрать Esc и прислать только событие потери захвата.
      finishFlight()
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
    if(!walk.active || (walk.simulation && !walk.overhead))return
    e.preventDefault()
    canvas.focus()
    $('hint').style.opacity='0'
    if(walk.flight && (e.button===2 || (locked()&&e.button===0))){
      finishFlight(e.button===2)
      return
    }
    if(locked() || touches.size>=(walk.flight?1:2))return
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY})
    gestureState.drag={button:e.button,moved:touches.size>1,x:e.clientX,y:e.clientY,start:e.timeStamp}
    if(gestureState.drag.moved)gestureState.lastTap=null
  }
  canvas.onpointermove=e=>{
    if(walk.overhead)return dragMap(e)
    const p=touches.get(e.pointerId)
    if(!p||!gestureState.drag||locked())return
    const dx=e.clientX-p.x,dy=e.clientY-p.y
    if(!dx&&!dy)return
    if(!gestureState.drag.moved && e.pointerType==='touch' && Math.hypot(e.clientX-gestureState.drag.x,e.clientY-gestureState.drag.y)<4)return
    gestureState.drag.moved=true
    gestureState.lastTap=null
    if(touches.size===2 && !walk.flight){
      const [x,y,d]=gesture()
      p.x=e.clientX;p.y=e.clientY
      const [X,Y,D]=gesture()
      slide(X-x,Y-y)
      dolly(d/D)
      return
    }
    p.x=e.clientX;p.y=e.clientY
    if(walk.flight)turn(dx,dy,false)
    else if(gestureState.drag.button===2 || e.shiftKey)slide(dx,dy)
    else if(e.ctrlKey)dolly(Math.exp(clamp(dy*.01,-1,1)))
    else turn(dx,dy,gestureState.drag.button===1||walk.orbitFocus)
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(!touches.delete(e.pointerId))return
    if(walk.overhead){
      if(!touches.size&&gestureState.drag&&!gestureState.drag.moved&&e.type==='pointerup'&&gestureState.drag.button===0)enterPlanAt(e)
      gestureState.drag=null
      return
    }
    if(!touches.size){
      if(!walk.flight && !walk.overhead && gestureState.drag && !gestureState.drag.moved && e.type==='pointerup' && e.pointerType==='touch' && e.timeStamp-gestureState.drag.start<300){
        if(gestureState.lastTap && e.timeStamp-gestureState.lastTap.time<350 && Math.hypot(e.clientX-gestureState.lastTap.x,e.clientY-gestureState.lastTap.y)<24){
          focusAt(e)
          gestureState.lastTap=null
        }else gestureState.lastTap={x:e.clientX,y:e.clientY,time:e.timeStamp}
      }
      if(walk.flight&&gestureState.drag&&!gestureState.drag.moved&&e.type==='pointerup'&&e.pointerType==='mouse')finishFlight()
      gestureState.drag=null
    }
  }
  canvas.ondblclick=e=>{if((e as PointerEvent).pointerType!=='touch' && !(e as MouseEvent & {sourceCapabilities?:{firesTouchEvents:boolean}}).sourceCapabilities?.firesTouchEvents)focusAt(e)}
  canvas.onwheel=e=>{
    if(!walk.active)return
    e.preventDefault()
    const factor=Math.exp(clamp(e.deltaY*(e.deltaMode? .04 : .0017),-1,1))
    if(walk.overhead)return zoom(factor,e.clientX,e.clientY)
    if(walk.simulation)return
    if(walk.flight)changeSpeed(1/factor)
    else dolly(factor)
  }
}
export function bindControls(){
  bindFlightPad()
  bindMouseLock()
  bindCanvas()
  window.onblur=()=>finishFlight()
  document.onvisibilitychange=()=>{
    if(document.hidden)suspendView()
    else walk.redraw=true
  }
  window.onkeydown=keyDown
  window.onkeyup=e=>setKey(e.code)
}

function keyDown(e:KeyboardEvent){
  if(e.ctrlKey||e.metaKey||$<HTMLDialogElement>('guide').open||document.querySelector(':popover-open')||
     e.target===places||e.target instanceof HTMLInputElement)return
  if(e.target instanceof HTMLButtonElement && ['Enter','Space'].includes(e.code)){
    const code=e.target.dataset.key
    if(walk.flight && code){
      e.preventDefault()
      if(!e.repeat)setKey(e.code,code)
    }
    return
  }
  if(e.code==='Escape'&&!e.repeat){
    if(walk.simulation)return resetScenario()
    if(walk.overhead)return mode(false)
    if(walk.flight)finishFlight()
    return
  }
  if(e.code==='KeyM'&&!e.repeat)return mode(!walk.overhead)
  if(walk.simulation && !walk.overhead)return
  if(walk.overhead&&(e.key==='+'||e.key==='-'))return zoom(e.key==='+'?.75:1/.75)
  if(!walk.active)return
  if(!walk.flight&&!walk.overhead){
    if(e.code==='Backquote'&&e.shiftKey&&!e.repeat){e.preventDefault();startFlight()}
    if(e.code==='KeyF'&&!e.repeat)focusPoint()
    if(e.code==='Home'&&!e.repeat){e.preventDefault();go(walk.point)}
    return
  }
  if(walk.flight && e.code==='Enter'){e.preventDefault();finishFlight();return}
  if(walk.flight && e.code==='Space'){e.preventDefault();if(!e.repeat)jumpToSurface();return}
  if(!movementKeys.has(e.code))return
  e.preventDefault()
  if(!e.repeat)setKey(e.code,e.code)
}
