'use strict'

function createLife(home,saved){
  const {activities,stepsFor}=typeof module!=='undefined'?require('./routines.js'):routineBook
  const {createDay}=typeof module!=='undefined'?require('./day.js'):globalThis
  const speed=1100
  const start=18*3600
  const fridge='fridge-2-1'
  let day,routes,today,plan
  let time,person,needs,items,stats,history,auto,task,reason,fixtures,nav
  function reset(){
    time=0
    const {x,z,angle}=home.targets.home
    person={x,z,angle,distance:0}
    day=createDay(log)
    ;({needs,items,stats}=day)
    routes=[]
    plan=null
    today={meals:0,hours:0,chores:0}
    nav=home
    fixtures=Object.fromEntries(home.fixtures.list.map(f=>[f.id,f.type==='switch']))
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
  function planLeg(id,index,door,recipe,paths=nav){
    const [place,duration,label]=stepsFor(id,recipe)[index]
    const target=home.targets[place]
    const path=paths.route(person,target,door)
    if(!path)return null
    let length=0
    for(let j=1;j<path.length;j++){
      const a=path[j-1],b=path[j]
      length+=Math.hypot(b.x-a.x,b.z-a.z)
    }
    return {id,index,place,recipe,duration,label,path,length,cursor:1,remaining:length/speed,phase:'walking',origin:person.distance}
  }
  function arrival(){
    const {x,z,angle}=home.targets[task.place]
    Object.assign(person,{x,z,angle})
    if(person.distance>task.origin){
      const d=Number((person.distance-task.origin).toFixed(2))
      routes.push({place:task.place,label:home.targets[task.place].label,action:task.id,metres:d,at:start+time})
      if(routes.length>40)routes.shift()
    }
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
  function act(id,recipe,fromAuto=false){
    if(id==='cook')recipe=recipe??day.bestRecipe()
    else recipe=null
    const error=day.unavailable(id,recipe)
    if(error)return {ok:false,reason:error}
    if(task?.id!==id || task.recipe!==recipe){
      const door=task?.place==='machine' && task.phase==='doing'?false:items.door
      const leg=planLeg(id,0,door,recipe)
      if(!leg)return {ok:false,reason:blocked()}
      if(task)log('Прервано · '+task.label)
      items.door=door
      startLeg(leg)
    }
    if(!fromAuto){auto=false;plan=null}
    reason=''
    return {ok:true}
  }
  // Предварительный промер по текущему состоянию дверец без изменения мира.
  function preview(ids){
    if(!Array.isArray(ids) || !ids.length || ids.length>12 ||
      Array.from(ids).some(id=>typeof id!=='string'||!Object.hasOwn(activities,id)))return {ok:false,reason:'Выберите от 1 до 12 дел'}
    let from=person,total=0,seconds=0
    const legs=[]
    for(const id of ids){
      let metres=0
      for(const [place,duration] of stepsFor(id,day.bestRecipe()||'omelet')){
        const to=home.targets[place]
        const path=nav.route(from,to,items.door)
        if(!path)return {ok:false,reason:to.label+' · '+blocked()}
        for(let i=1;i<path.length;i++)metres+=Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z)/1000
        seconds+=duration
        from=to
      }
      total+=metres
      legs.push({id,metres})
    }
    return {ok:true,metres:total,seconds:seconds+total*1000/speed,legs}
  }
  function schedule(ids){
    const result=preview(ids)
    if(!result.ok)return result
    const first=act(ids[0])
    if(!first.ok)return first
    plan={ids:ids.slice(),index:0,origin:person.distance,start:time,status:'running'}
    return result
  }
  function endPlan(status){
    plan.status=status
    plan.metres=person.distance-plan.origin
    plan.seconds=time-plan.start
    if(status==='done'){
      reason='Маршрут пройден · '+plan.metres.toFixed(1).replace('.',',')+' м'
      log(reason)
    }
  }
  function setDoor(open){
    if(typeof open!=='boolean')throw TypeError('Нужно логическое значение')
    if(items.cycle>0 || task?.place==='machine' && task.phase==='doing')return {ok:false,reason:'Посудомойка занята'}
    if(!nav.can(person,open))return {ok:false,reason:'Отойдите от дверцы на шаг'}
    if(task?.phase==='walking'){
      const leg=planLeg(task.id,task.index,open,task.recipe)
      if(!leg)return {ok:false,reason:'Дверца перекроет путь'}
      leg.origin=task.origin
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
    if(task?.phase==='doing' && (id==='vacuum-1-1' && task.place==='vacuum' ||
      id==='sink-1-1' && task.id==='trash' && task.place==='sink'))return {ok:false,reason:'Секция сейчас занята'}
    const next={...fixtures,[id]:!fixtures[id]}
    if(target.type==='slide' && next[id]){
      for(const f of home.fixtures.list)if(f!==target && f.unit===target.unit)next[f.id]=false
    }
    if(target.obstacle){
      const obstacles=home.fixtures.list.filter(f=>next[f.id] && f.obstacle).map(f=>f.obstacle)
      const paths=home.navigation(obstacles)
      if(!paths.can(person,items.door))return {ok:false,reason:'Отойдите на шаг для открытия'}
      if(task?.phase==='walking'){
        const leg=planLeg(task.id,task.index,items.door,task.recipe,paths)
        if(!leg)return {ok:false,reason:'Открытый фасад перекроет путь'}
        leg.origin=task.origin
        startLeg(leg)
      }
      nav=paths
    }
    fixtures=next
    reason=''
    return {ok:true}
  }
  function positions(){
    const visible={...fixtures,[fridge]:fixtures[fridge]||reachIn(),dish:items.door}
    if(task?.phase==='doing' && task.place==='vacuum')visible['vacuum-1-1']=true
    if(task?.phase==='doing' && task.place==='sink' && task.id==='trash')visible['sink-1-1']=true
    return visible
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
    const {id,index,recipe}=task
    if(index+1<stepsFor(id,recipe).length){
      const next=planLeg(id,index+1,items.door,recipe)
      if(next){startLeg(next);return}
      reason=blocked()
      stats.blocked++
      log(reason)
      auto=false
    }else{
      day.finish(id,recipe)
      if(id==='eat')today.meals++
      if(id==='work'||id==='project')today.hours+=id==='work'?1:2
      if(['clean','wipe','trash','litter','fold'].includes(id))today.chores++
    }
    task=null
    if(plan?.status==='running'){
      if(reason)endPlan('blocked')
      else if(++plan.index===plan.ids.length)endPlan('done')
      else{
        const result=act(plan.ids[plan.index],null,true)
        if(!result.ok){
          reason=result.reason
          log(reason)
          endPlan('blocked')
        }
      }
    }
  }
  function tick(seconds){
    const before=Math.floor((start+time)/86400)
    time+=seconds
    if(Math.floor((start+time)/86400)!==before)today={meals:0,hours:0,chores:0}
    day.tick(seconds,task?.phase==='doing'?task.id:null)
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
      const result=act(day.choose((start+time)%86400),null,true)
      if(!result.ok){reason=result.reason;stats.blocked++;auto=false;log(reason)}
    }
  }
  // Интерфейс ускоряет занятия отдельно от ходьбы. Для агента step всегда идёт по часам мира.
  function advance(seconds,interactive=false){
    if(!Number.isFinite(seconds)||seconds<0||seconds>86400)throw RangeError('Шаг от 0 до 86400 секунд')
    while(seconds>1e-9){
      decide()
      const rate=interactive && task?.phase!=='walking'?60:1
      const dt=Math.min(seconds*rate,task?.remaining??Infinity,day.timer())
      const scheduled=plan?.status==='running'
      tick(dt)
      if(interactive && scheduled && plan.status!=='running')return true
      seconds-=dt/rate
    }
  }
  function next(){
    decide()
    const wait=day.timer()
    advance(task?.remaining??(Number.isFinite(wait)?wait:60))
  }
  function cancel(){
    if(task?.place==='machine' && task.phase==='doing')items.door=false
    task=null
    plan=null
    auto=false
    reason=''
  }
  // Маленькие шаги не дают перескочить препятствие даже при длинном кадре.
  function move(dx,dz,angle){
    const length=Math.hypot(dx,dz)
    if(![dx,dz,angle].every(Number.isFinite) || length>1000)throw RangeError('Недопустимый шаг')
    if(!length)return
    if(task || auto || plan)cancel()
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
      task?.id==='collect' && task.place==='fridge'?'groceries':
      task?.id==='trash' && task.place==='entry'?'trash':
      task?.id==='handwash' && task.place==='sink' || task?.id==='dishes' && task.place==='machine'?'dirty':null
    const recipe=day.bestRecipe()
    const actions=Object.fromEntries(Object.keys(activities).map(id=>[id,day.unavailable(id,recipe)]))
    const {delivery,groceries}=day.house
    const house={...day.house,groceries:{...groceries},delivery:delivery && {...delivery,cart:{...delivery.cart}}}
    return {elapsed:time,day:1+Math.floor((start+time)/86400),clock:(start+time)%86400,
      person:{...person,carrying},needs:{...needs},items:{...items},stats:{...stats},auto,phase,
      house,today:{...today},plan:plan && {...plan,ids:plan.ids.slice()},recipe:task?.recipe??null,routes:routes.map(r=>({...r})),
      action:task?.id??null,place:task?.place??null,label:task?(phase==='walking'?'Идёт · '+destination.label:task.label):reason||'Свободна',
      remaining:task?.remaining??0,progress:task?1-task.remaining/(phase==='walking'?task.length/speed:task.duration):0,
      path:phase==='walking'?task.path.slice(task.cursor).map(p=>({...p})):[],
      fixtures:positions(),actions,history:history.map(entry=>({...entry}))}
  }
  function save(){
    return structuredClone({version:1,time,person,needs,items,stats,history,auto,reason,fixtures,
      house:day.house,routes,today,plan,task:task && {id:task.id,index:task.index,recipe:task.recipe,
        phase:task.phase,remaining:task.remaining,origin:task.origin}})
  }
  reset()
  if(saved!==undefined){
    const {readSave}=typeof module!=='undefined'?require('./save.js'):globalThis
    const slot=readSave(saved,save(),home)
    time=slot.time
    person=slot.person
    auto=slot.auto
    reason=slot.reason
    history=slot.history
    routes=slot.routes
    today=slot.today
    plan=slot.plan
    fixtures=slot.fixtures
    Object.assign(stats,slot.stats)
    Object.assign(needs,slot.needs)
    Object.assign(items,slot.items)
    const {groceries,...house}=slot.house
    Object.assign(day.house,house)
    Object.assign(day.house.groceries,groceries)
    nav=home.navigation(home.fixtures.list.filter(f=>fixtures[f.id] && f.obstacle).map(f=>f.obstacle))
    if(!nav.can(person,items.door))throw Error('Положение Миры недоступно в этой планировке')
    if(slot.task){
      const t=slot.task
      task=planLeg(t.id,t.index,items.door,t.recipe)
      if(!task)throw Error('Сохранённый маршрут недоступен')
      task.origin=t.origin
      if(t.phase==='doing'){
        if(task.length>1e-6 || t.remaining>task.duration)throw Error('Положение занятия изменилось')
        task.phase='doing'
        task.remaining=t.remaining
      }else if(task.length<1e-6)arrival()
    }
  }
  return {act:(id,recipe)=>act(id,recipe),buy:cart=>day.buy(cart),step:seconds=>advance(seconds),playFor:seconds=>advance(seconds,true),
    setAuto(value){if(typeof value!=='boolean')throw TypeError('Нужно логическое значение');auto=value;if(value)plan=null},
    next,state,reset,cancel,setDoor,move,objects,use,schedule,preview,save}
}

if(typeof module!=='undefined')module.exports={createLife,...require('./routines.js')}
