'use strict'

// Длительности в игровых секундах. Последствия наступают только после последнего этапа.
const activities={
  cook:{label:'Приготовить',steps:[['fridge',30,'Берёт продукты'],['stove',600,'Готовит на плите'],['table',30,'Накрывает на стол']]},
  eat:{label:'Поесть',steps:[['table',900,'Ест за столом']]},
  dishes:{label:'Мыть посуду',steps:[['table',30,'Собирает посуду'],['machine',90,'Загружает посуду']]},
  wash:{label:'Умыться',steps:[['basin',300,'Умывается']]},
  work:{label:'Поработать',steps:[['desk',3600,'Работает за компьютером']]},
  rest:{label:'Отдохнуть',steps:[['sofa',1200,'Отдыхает на диване']]},
  sleep:{label:'Лечь спать',steps:[['bed',28800,'Спит']]}
}

function createLife(home){
  const speed=1100
  const start=18*3600
  const fridge='fridge-2-1'
  const clampStat=n=>Math.min(100,Math.max(0,n))
  let time,person,needs,items,stats,history,auto,task,reason,fixtures,nav
  function reset(){
    time=0
    const {x,z,angle}=home.targets.home
    person={x,z,angle,distance:0}
    needs={food:35,energy:68,hygiene:49}
    items={meal:false,dirty:false,door:false,cycle:0}
    nav=home
    fixtures=Object.fromEntries(home.fixtures.list.map(f=>[f.id,f.type==='switch']))
    stats={cooked:0,eaten:0,washed:0,hours:0}
    history=[]
    auto=true
    task=null
    reason=''
  }
  function log(text){
    if(history.at(-1)?.text===text){
      const previous=history.at(-1)
      previous.at=start+time
      previous.count=(previous.count||1)+1
      return
    }
    history.push({at:start+time,text})
    if(history.length>32)history.shift()
  }
  function unavailable(id){
    if(typeof id!=='string' || !Object.hasOwn(activities,id))return 'Неизвестное действие'
    if(id==='cook' && items.meal)return 'Еда уже на столе'
    if(id==='eat' && !items.meal)return 'Сначала приготовьте еду'
    if(id==='dishes' && !items.dirty)return 'Грязной посуды нет'
    if(id==='cook' || id==='eat' || id==='dishes'){
      if(items.cycle>0)return 'Идёт мойка посуды'
      if(items.dirty && id!=='dishes')return 'Сначала загрузите посудомойку'
    }
    if(id==='work' && needs.energy<15)return 'Нужно отдохнуть'
    return ''
  }
  function choose(){
    const hour=(time+start)%86400/3600
    if(needs.energy<18 || hour>=22 || hour<5)return 'sleep'
    if(items.dirty)return 'dishes'
    if(items.meal)return 'eat'
    if(needs.food<45 && !items.cycle)return 'cook'
    if(needs.hygiene<46)return 'wash'
    if(needs.energy<40 || hour<9 || hour>=18)return 'rest'
    return 'work'
  }
  function planLeg(id,index,door,paths=nav){
    const [place,duration,label]=activities[id].steps[index]
    const target=home.targets[place]
    const path=paths.route(person,target,door)
    if(!path)return null
    let length=0
    for(let j=1;j<path.length;j++){
      const a=path[j-1],b=path[j]
      length+=Math.hypot(b.x-a.x,b.z-a.z)
    }
    return {id,index,place,duration,label,path,length,cursor:1,remaining:length/speed,phase:'walking'}
  }
  function arrival(){
    const {x,z,angle}=home.targets[task.place]
    Object.assign(person,{x,z,angle})
    task.phase='doing'
    task.remaining=task.duration
    if(task.place==='machine')items.door=true
  }
  function reachIn(){return task?.phase==='doing' && task.place==='fridge'}
  function blocked(){
    const open=home.fixtures.list.filter(f=>fixtures[f.id] && f.obstacle)
    if(open.length===1)return 'Нет прохода. Закройте «'+open[0].label+'»'
    return open.length?'Закройте ящики и дверцы в проходе':'Нет прохода'
  }
  function startLeg(leg){
    task=leg
    if(task.length<1e-6)arrival()
  }
  function act(id,fromAuto=false){
    const error=unavailable(id)
    if(error)return {ok:false,reason:error}
    if(task?.id!==id){
      const door=task?.place==='machine' && task.phase==='doing'?false:items.door
      const leg=planLeg(id,0,door)
      if(!leg)return {ok:false,reason:blocked()}
      if(task)log('Прервано · '+task.label)
      items.door=door
      startLeg(leg)
    }
    if(!fromAuto)auto=false
    reason=''
    return {ok:true}
  }
  function setDoor(open){
    if(typeof open!=='boolean')throw TypeError('Нужно логическое значение')
    if(items.cycle>0 || task?.place==='machine' && task.phase==='doing')return {ok:false,reason:'Посудомойка занята'}
    if(!nav.can(person,open))return {ok:false,reason:'Отойдите от дверцы на шаг'}
    if(task?.phase==='walking'){
      const leg=planLeg(task.id,task.index,open)
      if(!leg)return {ok:false,reason:'Дверца перекроет путь'}
      startLeg(leg)
    }
    items.door=open
    return {ok:true}
  }
  function use(id){
    const target=home.fixtures.list.find(f=>f.id===id)
    if(!target)return {ok:false,reason:'Нет такого предмета'}
    if(id==='dish')return setDoor(!items.door)
    if(id===fridge && reachIn())return {ok:false,reason:'Мира берёт продукты'}
    const next={...fixtures,[id]:!fixtures[id]}
    if(target.type==='slide' && next[id]){
      for(const f of home.fixtures.list)if(f!==target && f.unit===target.unit)next[f.id]=false
    }
    if(target.obstacle){
      const obstacles=home.fixtures.list.filter(f=>next[f.id] && f.obstacle).map(f=>f.obstacle)
      const paths=home.navigation(obstacles)
      if(!paths.can(person,items.door))return {ok:false,reason:'Отойдите на шаг для открытия'}
      if(task?.phase==='walking'){
        const leg=planLeg(task.id,task.index,items.door,paths)
        if(!leg)return {ok:false,reason:'Открытый фасад перекроет путь'}
        startLeg(leg)
      }
      nav=paths
    }
    fixtures=next
    reason=''
    return {ok:true}
  }
  function positions(){
    return {...fixtures,[fridge]:fixtures[fridge]||reachIn(),dish:items.door}
  }
  function objects(){
    const states=positions()
    return home.fixtures.list.map(({id,label,type,box,unit})=>({
      id,label,type,room:unit.room,face:unit.face,box:box.slice(),active:states[id]
    }))
  }
  function walk(mm){
    const {path}=task
    while(mm>0 && task.cursor<path.length){
      const dest=path[task.cursor]
      const dx=dest.x-person.x,dz=dest.z-person.z
      const gap=Math.hypot(dx,dz)
      if(!gap){task.cursor++;continue}
      const length=Math.min(gap,mm)
      person.angle=Math.atan2(dx,dz)
      person.x+=dx*length/gap
      person.z+=dz*length/gap
      person.distance+=length/1000
      mm-=length
      if(length===gap)task.cursor++
    }
  }
  function complete(){
    const {id,index}=task
    if(index+1<activities[id].steps.length){
      const next=planLeg(id,index+1,items.door)
      if(next){startLeg(next);return}
      reason=blocked()
      log(reason)
      auto=false
    }else{
      switch(id){
        case 'cook':items.meal=true;stats.cooked++;log('Еда на столе');break
        case 'eat':items.meal=false;items.dirty=true;needs.food=clampStat(needs.food+65);stats.eaten++;log('Обеденная посуда ждёт мойки');break
        case 'dishes':items.door=false;items.dirty=false;items.cycle=1800;log('Посудомойка запущена на 30 мин');break
        case 'wash':needs.hygiene=100;log('Умывание завершено');break
        case 'work':stats.hours++;log('Час работы завершён');break
        case 'rest':log('Отдых завершён');break
        case 'sleep':log('Доброе утро');break
      }
    }
    task=null
  }
  function tick(seconds){
    const doing=task?.phase==='doing'?task.id:null
    const hours=seconds/3600
    needs.food=clampStat(needs.food-hours*(doing==='sleep'?2:6))
    needs.hygiene=clampStat(needs.hygiene-hours*3)
    const rate=doing==='sleep'?13:doing==='rest'?72:doing==='work'?-11:-5
    needs.energy=clampStat(needs.energy+hours*rate)
    time+=seconds
    if(items.cycle>0){
      items.cycle=Math.max(0,items.cycle-seconds)
      if(!items.cycle){stats.washed++;log('Посуда чистая')}
    }
    if(!task)return
    if(task.phase==='walking')walk(seconds*speed)
    task.remaining-=seconds
    if(task.remaining<=1e-7){
      if(task.phase==='walking')arrival()
      else complete()
    }
  }
  function decide(){
    if(!task && auto){
      const result=act(choose(),true)
      if(!result.ok){reason=result.reason;auto=false;log(reason)}
    }
  }
  // Интерфейс ускоряет занятия отдельно от ходьбы. Для агента step всегда идёт по часам мира.
  function advance(seconds,interactive=false){
    if(!Number.isFinite(seconds)||seconds<0||seconds>86400)throw RangeError('Шаг от 0 до 86400 секунд')
    while(seconds>1e-9){
      decide()
      const rate=interactive && task?.phase!=='walking'?60:1
      const dt=Math.min(seconds*rate,task?.remaining??Infinity,items.cycle||Infinity)
      tick(dt)
      seconds-=dt/rate
    }
  }
  function next(){
    decide()
    advance(task?.remaining??(items.cycle||60))
  }
  function cancel(){
    if(task?.place==='machine' && task.phase==='doing')items.door=false
    task=null
    auto=false
    reason=''
  }
  // Маленькие шаги не дают перескочить препятствие даже при длинном кадре.
  function move(dx,dz,angle){
    const length=Math.hypot(dx,dz)
    if(![dx,dz,angle].every(Number.isFinite) || length>1000)throw RangeError('Недопустимый шаг')
    if(!length)return
    if(task || auto)cancel()
    person.angle=angle
    const steps=Math.ceil(length/10)
    for(let i=0;i<steps;i++){
      const {x,z}=person
      const nextX=x+dx/steps,nextZ=z+dz/steps
      if(nav.can({x:nextX,z},items.door))person.x=nextX
      if(nav.can({x:person.x,z:nextZ},items.door))person.z=nextZ
      person.distance+=Math.hypot(person.x-x,person.z-z)/1000
    }
  }
  function state(){
    const phase=task?.phase??'idle'
    const destination=task && home.targets[task.place]
    const carrying=task?.id==='cook' && task.place==='table'?'meal':
      task?.id==='dishes' && task.place==='machine'?'dirty':null
    const actions=Object.fromEntries(Object.keys(activities).map(id=>[id,unavailable(id)]))
    return {elapsed:time,day:1+Math.floor((start+time)/86400),clock:(start+time)%86400,
      person:{...person,carrying},needs:{...needs},items:{...items},stats:{...stats},auto,phase,
      action:task?.id??null,place:task?.place??null,label:task?(phase==='walking'?'Идёт · '+destination.label:task.label):reason||'Свободна',
      remaining:task?.remaining??0,progress:task?1-task.remaining/(phase==='walking'?task.length/speed:task.duration):0,
      path:phase==='walking'?task.path.slice(task.cursor).map(p=>({...p})):[],
      fixtures:positions(),actions,history:history.map(entry=>({...entry}))}
  }
  reset()
  return {act:id=>act(id),step:seconds=>advance(seconds),playFor:seconds=>advance(seconds,true),
    setAuto(value){if(typeof value!=='boolean')throw TypeError('Нужно логическое значение');auto=value},
    next,state,reset,cancel,setDoor,move,objects,use}
}

if(typeof module!=='undefined')module.exports={createLife,activities}
