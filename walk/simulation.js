'use strict'

// Управление одной прогулкой. План проверяется целиком до смены камеры.
let simulation=null
function scenarioState() {
  if(!simulation)return {status:'idle'}
  const {plan,sample,playing,rate}=simulation
  const {elapsed}=sample
  return {...sample,path:sample.path.map(p=>({...p})),
    status:elapsed>=plan.duration?'done':playing?'playing':'paused',
    date:date.value,time:$('simTime').textContent,rate,radius:plan.radius,speed:plan.speed,
    totalDistance:plan.distance,duration:plan.duration,
    completed:plan.phases.filter(p=>p.end<=elapsed).map(p=>({
      to:p.target.name,action:p.action,arrival:p.arrival,end:p.end,distance:p.distance-p.before
    }))}
}
function setScenarioTime(seconds) {
  const s=simulation,{plan,sample:prev}=s
  const elapsed=Math.min(plan.duration,seconds)
  if(elapsed>=plan.duration)s.playing=false
  const p=s.sample=sampleScenario(plan,elapsed)
  const t=plan.minute*60+Math.floor(elapsed)
  const hhmmss=new Date(t*1000).toISOString().slice(11,19)
  const minute=Math.floor(t/60)
  if(s.minute!==minute){
    s.minute=minute
    date.valueAsNumber=s.day+Math.floor(minute/1440)*86400000
    minutes.value=minute%1440
    illuminate()
  }
  if(!prev || p.walking || prev.walking || prev.index!==p.index){
    active.cam.position.set(p.x,active.nav.y+1.58,p.z)
    yaw=p.yaw
    pitch=p.pitch
    radius=0
    orient()
    if(!overhead && p.walking && s.playing)movingUntil=performance.now()+160
  }
  const done=elapsed>=plan.duration
  const title=done?'Завершено':p.walking?p.from+' → '+p.to:p.action
  const detail=done?'Все действия выполнены':p.walking?'Переход':p.to
  const label=(p.index+1)+' / '+plan.phases.length+' · '+detail+' · '+p.distance.toFixed(1).replace('.',',')+' м'
  if($('simTitle').textContent!==title)$('simTitle').textContent=title
  if($('simDetail').textContent!==label)$('simDetail').textContent=label
  if($('simTime').textContent!==hhmmss)$('simTime').textContent=hhmmss
  const play=done?'Повторить':s.playing?'Пауза':'Пуск'
  if($('simPlay').textContent!==play)$('simPlay').textContent=play
  $('simNext').disabled=done
}
function startScenario(spec) {
  if(!active)throw Error('Дождитесь загрузки модели')
  const plan=planScenario(active,spec)
  if(plan.status==='blocked')return plan
  resetScenario()
  finishFlight(true)
  $('timePanel').hidePopover()
  const day=Number.isFinite(date.valueAsNumber)?date.valueAsNumber:Date.parse(localTime().toISOString().slice(0,10))
  simulation={plan,playing:false,rate:1,day,original:{
    ...cameraPose(),minute:minutes.value,date:date.value,
    overhead,metres,fittedMap,map:aerial.position.clone()
  }}
  document.body.classList.add('simulating')
  $('simBar').hidden=false
  $('lighting').disabled=true
  mode(true)
  frameMap(false)
  setScenarioTime(0)
  return scenarioState()
}
function resetScenario(){
  if(simulation){
    const old=simulation.original
    simulation=null
    document.body.classList.remove('simulating')
    $('simBar').hidden=true
    $('lighting').disabled=false
    restorePose(old)
    metres=old.metres
    fittedMap=old.fittedMap
    aerial.position.copy(old.map)
    date.value=old.date
    minutes.value=old.minute
    illuminate()
    if(fittedMap!==null)frameMap(fittedMap)
    mode(old.overhead)
  }
  return scenarioState()
}
// Ограничение шага ручного полёта не должно замедлять часы жильца при длинных кадрах.
function scenarioElapsed(){
  const s=simulation
  return s.playing?s.offset+(performance.now()-s.started)*s.rate/1000:s.sample.elapsed
}
function playScenario(rate=1){
  if(!Number.isFinite(rate) || rate<=0 || rate>120)throw RangeError('Ускорение должно быть больше 0 и не выше 120')
  if(simulation){
    simulation.offset=simulation.sample.elapsed>=simulation.plan.duration?0:scenarioElapsed()
    simulation.started=performance.now()
    simulation.rate=rate
    simulation.playing=true
    setScenarioTime(simulation.offset)
  }
  return scenarioState()
}
function stepScenario(seconds=1){
  if(!Number.isFinite(seconds) || seconds<0)throw RangeError('Нужно неотрицательное число секунд')
  if(simulation){
    const elapsed=scenarioElapsed()
    simulation.playing=false
    setScenarioTime(elapsed+seconds)
  }
  return scenarioState()
}
function nextScenario(){
  if(simulation){
    const p=simulation.sample
    simulation.playing=false
    setScenarioTime(p.walking?p.arrival:p.end)
  }
  return scenarioState()
}
function drawRoute(ctx,project,width){
  if(!simulation)return
  const {path}=simulation.sample
  ctx.save()
  ctx.lineJoin=ctx.lineCap='round'
  ctx.beginPath()
  for(const p of path)ctx.lineTo(...project(p.x,p.z))
  ctx.lineWidth=width+2
  ctx.strokeStyle='white'
  ctx.stroke()
  ctx.lineWidth=width
  ctx.strokeStyle='#007963'
  ctx.stroke()
  const goal=path.at(-1)
  ctx.beginPath()
  ctx.arc(...project(goal.x,goal.z),width*1.5,0,2*Math.PI)
  ctx.fillStyle='white'
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

function bindSimulation(){
  window.apartmentSim={
    places(radius){
      if(!active)return []
      const {resolve}=residentMap(active,radius)
      return active.spots.map(s=>resolve(s.name)).filter(Boolean)
    },
    state:scenarioState,start:startScenario,play:playScenario,pause:()=>stepScenario(0),
    step:stepScenario,next:nextScenario,reset:resetScenario
  }
  $('simulate').onclick=()=>{
    const has=name=>active.spots.some(s=>s.name===name)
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
    if(result.status==='blocked')notice(result.reason+' · '+result.to,5000)
  }
  $('simPlay').onclick=()=>simulation.playing?stepScenario(0):playScenario(simulation.rate)
  $('simNext').onclick=nextScenario
  $('simClose').onclick=resetScenario
}
