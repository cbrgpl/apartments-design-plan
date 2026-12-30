import {planScenario,sampleScenario,residentMap,type Scenario} from './tour'
import {walk,ui,aerial,$,date,minutes,notice} from './state'
import {cameraPose,restorePose,orient,finishFlight,mode,frameMap} from './camera'
import {localTime,illuminate} from './sun'

function scenarioState() {
  const s=walk.simulation
  if(!s?.sample)return {status:'idle' as const}
  const {plan,sample,playing,rate}=s
  const {elapsed}=sample
  return {...sample,path:sample.path.map(p=>({...p})),
    status:elapsed>=plan.duration?'done':playing?'playing':'paused',
    date:date.value,time:ui.simTime,rate,radius:plan.radius,speed:plan.speed,
    totalDistance:plan.distance,duration:plan.duration,
    completed:plan.phases.filter(p=>p.end<=elapsed).map(p=>({
      to:p.target.name,action:p.action,arrival:p.arrival,end:p.end,distance:p.distance-p.before
    }))}
}
export function setScenarioTime(seconds:number) {
  const s=walk.simulation
  if(!s || !walk.active)return
  const {plan,sample:prev}=s
  const elapsed=Math.min(plan.duration,seconds)
  if(elapsed>=plan.duration)s.playing=false
  const p=s.sample=sampleScenario(plan,elapsed)
  const t=plan.minute*60+Math.floor(elapsed)
  const hhmmss=new Date(t*1000).toISOString().slice(11,19)
  const minute=Math.floor(t/60)
  if(s.minute!==minute){
    s.minute=minute
    date.valueAsNumber=s.day+Math.floor(minute/1440)*86400000
    minutes.valueAsNumber=minute%1440
    illuminate()
  }
  if(!prev || p.walking || prev.walking || prev.index!==p.index){
    walk.active.cam.position.set(p.x,walk.active.nav.y+1.58,p.z)
    walk.yaw=p.yaw
    walk.pitch=p.pitch
    walk.radius=0
    orient()
    if(!walk.overhead && p.walking && s.playing)walk.movingUntil=performance.now()+160
  }
  const done=elapsed>=plan.duration
  const title=done?'Завершено':p.walking?p.from+' → '+p.to:p.action
  const detail=done?'Все действия выполнены':p.walking?'Переход':p.to
  const label=(p.index+1)+' / '+plan.phases.length+' · '+detail+' · '+p.distance.toFixed(1).replace('.',',')+' м'
  ui.simTitle=title
  ui.simDetail=label
  ui.simTime=hhmmss
  ui.simPlay=done?'Повторить':s.playing?'Пауза':'Пуск'
  ui.done=done
}
function startScenario(spec:Scenario) {
  if(!walk.active)throw Error('Дождитесь загрузки модели')
  const plan=planScenario(walk.active,spec)
  if('reason' in plan)return plan
  resetScenario()
  finishFlight(true)
  $('timePanel').hidePopover()
  const day=Number.isFinite(date.valueAsNumber)?date.valueAsNumber:Date.parse(localTime().toISOString().slice(0,10))
  walk.simulation={plan,playing:false,rate:1,day,offset:0,started:0,original:{
    ...cameraPose(),minute:minutes.value,date:date.value,
    overhead:walk.overhead,metres:walk.metres,fittedMap:walk.fittedMap,map:aerial.position.clone()
  }}
  document.body.classList.add('simulating')
  ui.simulating=true
  mode(true)
  frameMap(false)
  setScenarioTime(0)
  return scenarioState()
}
export function resetScenario(){
  if(walk.simulation){
    const old=walk.simulation.original
    walk.simulation=null
    document.body.classList.remove('simulating')
    ui.simulating=false
    restorePose(old)
    walk.metres=old.metres
    walk.fittedMap=old.fittedMap
    aerial.position.copy(old.map)
    date.value=old.date
    minutes.value=old.minute
    illuminate()
    if(walk.fittedMap!==null)frameMap(walk.fittedMap)
    mode(old.overhead)
  }
  return scenarioState()
}
// Ограничение шага ручного полёта не должно замедлять часы жильца при длинных кадрах.
export function scenarioElapsed(){
  const s=walk.simulation
  if(!s?.sample)return 0
  return s.playing?s.offset+(performance.now()-s.started)*s.rate/1000:s.sample.elapsed
}
function playScenario(rate=1){
  if(!Number.isFinite(rate) || rate<=0 || rate>120)throw RangeError('Ускорение должно быть больше 0 и не выше 120')
  if(walk.simulation?.sample){
    walk.simulation.offset=walk.simulation.sample.elapsed>=walk.simulation.plan.duration?0:scenarioElapsed()
    walk.simulation.started=performance.now()
    walk.simulation.rate=rate
    walk.simulation.playing=true
    setScenarioTime(walk.simulation.offset)
  }
  return scenarioState()
}
export function stepScenario(seconds=1){
  if(!Number.isFinite(seconds) || seconds<0)throw RangeError('Нужно неотрицательное число секунд')
  if(walk.simulation){
    const elapsed=scenarioElapsed()
    walk.simulation.playing=false
    setScenarioTime(elapsed+seconds)
  }
  return scenarioState()
}
export function nextScenario(){
  if(walk.simulation?.sample){
    const p=walk.simulation.sample
    walk.simulation.playing=false
    setScenarioTime(p.walking?p.arrival:p.end)
  }
  return scenarioState()
}
export const apartmentSim={
    places(radius?:number){
      if(!walk.active)return []
      const {resolve}=residentMap(walk.active,radius)
      return walk.active.spots.map(s=>resolve(s.name)).filter(Boolean)
    },
    state:scenarioState,start:startScenario,play:playScenario,pause:()=>stepScenario(0),
    step:stepScenario,next:nextScenario,reset:resetScenario
}
declare global {
  interface Window {apartmentSim:typeof apartmentSim}
}

export function simulate(){
    const has=(name:string)=>walk.active?.spots.some(s=>s.name===name)
    const bath=has('Санузел')?'Санузел':'Раковина'
    const table=has('Стол у постирочной')?'Стол у постирочной':'Стол и рейки'
    if(!['Спальня',bath,table,'Стол с ПК'].every(has)){
      notice('Для «Утра дома» нужна модель 4С. Свой маршрут задайте через apartmentSim.',5000)
      return
    }
    const result=startScenario({from:'Спальня',steps:[
      {to:bath,action:'Умыться',seconds:60},
      {to:table,action:'Позавтракать',seconds:600},
      {to:'Стол с ПК',action:'Проверить почту',seconds:300}
    ]})
    if('reason' in result && 'to' in result)notice(result.reason+' · '+result.to,5000)
}
export function toggleSimulation(){
  return walk.simulation?.playing?stepScenario(0):playScenario(walk.simulation?.rate)
}
