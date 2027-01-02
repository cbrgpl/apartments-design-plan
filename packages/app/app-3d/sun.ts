import {setSun,sunPosition} from './tour'
import {site,walk, ui, $, minutes,date,bearing,canvas} from './state'
import {go,mode,frameMap,orient,resetInput} from './camera'

const solarSite=()=>walk.active?walk.active.profile?.sun:site.project.profile.tour.sun
export const localTime=()=>new Date(Date.now()+(solarSite()?.utcMinutes??0)*60000)
let validDate:string,validBearing:string

export function initTime(){
  validDate=date.value=localTime().toISOString().slice(0,10)
  validBearing=bearing.value
}
export const seasons=[
  {name:'Весна',date:'05-15'},{name:'Лето',date:'06-21'},
  {name:'Осень',date:'09-22'},{name:'Зима',date:'12-21'}
]
export function illuminate() {
  if(!date.valueAsDate || !bearing.validity.valid || !bearing.value) {
    ui.sunText='Укажите дату и угол от 0 до 359°.'
    return
  }
  validDate=date.value
  validBearing=bearing.value
  const t=minutes.valueAsNumber
  const clock=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')
  ui.clock=clock
  ui.hour=t/60
  const angle=bearing.valueAsNumber
  const previous=walk.rotation
  walk.rotation=angle*Math.PI/180
  if(walk.active && walk.fittedMap===false && previous!==walk.rotation)frameMap(false)
  const month=date.valueAsDate.getUTCMonth()
  ui.season=Math.floor(((month+10)%12)/3)
  ui.lightTitle='Освещение · '+seasons[ui.season].name+' · '+clock
  const {altitude,azimuth,direction}=sunPosition(date.valueAsDate,t,angle,solarSite()??{lat:0,lon:0,utcMinutes:0})
  const up=altitude>0
  ui.bearing=-angle
  ui.sunBearing=azimuth-angle
  ui.sunUp=up
  ui.sunText=up ? 'Солнце · азимут '+Math.round(azimuth)%360+'° · высота '+Math.round(altitude)+'°'
    : (altitude>-6?'Сумерки':'Ночь')+' · солнце ниже горизонта'
  if(!walk.active || !walk.post)return

  setSun(walk.post,walk.active,altitude,direction,t,month)
  walk.redraw=true
}
export function preset(hour:number){
  minutes.valueAsNumber=hour*60
  illuminate()
}
export function season(day:string){
  date.value=(date.valueAsDate || localTime()).getUTCFullYear()+'-'+day
  illuminate()
}
export function useNow(){
  const now=localTime()
  date.value=now.toISOString().slice(0,10)
  minutes.valueAsNumber=now.getUTCHours()*60+now.getUTCMinutes()
  illuminate()
}
export function toggleTime(){
  $('timePanel').scrollTop=0
  if(!$('timePanel').matches(':popover-open'))$<HTMLDetailsElement>('sunDetails').open=false
}
export function beforeTime(e:ToggleEvent){
  if(e.newState==='open')resetInput()
  if(e.newState==='closed' && (!date.valueAsDate || !bearing.validity.valid || !bearing.value)){
    date.value=validDate
    bearing.value=validBearing
    illuminate()
  }
}
export function example(e:MouseEvent){
  if(!walk.active || !(e.target instanceof HTMLButtonElement))return
  if(walk.overhead)mode(false)
  const {view,time,date:photoDate}=e.target.dataset
  if(!time)return
  date.value=photoDate || (date.valueAsDate || localTime()).getUTCFullYear()+((solarSite()?.date??'').slice(4)||'-01-01')
  if(photoDate)bearing.value=bearing.defaultValue
  minutes.value=time
  go(walk.active.spots.findIndex(s=>s.name===view))
  const pose=e.target.dataset.pose?.split(',').map(Number)
  if(pose && walk.active.nav.can(pose[0],pose[1])) {
    const [x,z,azimuth,tilt]=pose
    walk.active.cam.position.set(x,walk.active.nav.y+1.57,z)
    walk.yaw=azimuth
    walk.pitch=tilt
    orient()
  }
  illuminate()
  $('timePanel').hidePopover()
  canvas.focus()
}
