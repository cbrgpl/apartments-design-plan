'use strict'

function createGame(parts,scene,refresh,switchView,resetView,releaseInput){
  const $=id=>document.getElementById(id)
  const home=createHome(parts)
  let life=createLife(home)
  const models=createHousehold(scene)
  let active=false,started=false,running=false,rate=1,last=0,animation=0,doorOpen=false
  const setText=(id,text)=>{
    const element=$(id)
    if(element.textContent!==text)element.textContent=text
  }
  const clock=value=>[Math.floor(value/3600)%24,Math.floor(value/60)%60].map(n=>String(n).padStart(2,'0')).join(':')
  const minutes=n=>Math.ceil(n/60)+' мин'
  const cash=n=>n.toLocaleString('ru-RU')+' ₽'
  const sections={
    self:['work','project','rest','sleep','tv','read','wash','shower','toilet','air'],
    kitchen:['cook','eat','drink','coffee','dishes','handwash','wipe','trash'],
    home:['clean','laundry','hang','fold','feed','litter','plants','trash']
  }
  const details={
    work:'+350 ₽',project:'+850 ₽',sleep:'8 часов',shower:'Гигиена +',tv:'Настрой +',read:'Настрой +',air:'Настрой +',
    rest:'Энергия +',drink:'Вода +',toilet:'Комфорт +',wash:'Гигиена +',coffee:'Энергия +18',dishes:'Цикл 30 мин',
    handwash:'5 мин',cook:'Выбор блюда',wipe:'Чистота +18',clean:'7 зон',laundry:'Цикл 45 мин',hang:'Сушка 2 ч'
  }
  let orders=[],section='self'
  function chooseSection(name){
    section=name
    for(const b of document.querySelectorAll('[data-section]'))b.setAttribute('aria-pressed',String(b.dataset.section===name))
    orders=sections[name].map(id=>{
      const b=document.createElement('button')
      b.dataset.order=id
      const label=document.createElement('b')
      label.textContent=activities[id].label
      b.append(label,document.createElement('small'))
      return b
    })
    $('orders').replaceChildren(...orders)
  }
  for(const b of document.querySelectorAll('[data-section]'))b.onclick=()=>{chooseSection(b.dataset.section);refresh()}
  let warning=0
  function show(s){
    const h=s.house
    setText('day','День '+s.day)
    setText('clock',clock(s.clock))
    if(performance.now()>warning)setText('doing',s.label)
    $('done').style.width=s.progress*100+'%'
    $('auto').checked=s.auto
    for(const [key,stat] of Object.entries(s.needs)){
      const value=Math.round(stat)
      if($(key).value!==value)$(key).value=value
      setText(key+'Value',String(value))
    }
    const {meal,dirty,door,cycle}=s.items
    const status=cycle?'Посуда · ещё '+minutes(cycle):s.person.carrying==='dirty'?'Посуда у Миры':s.person.carrying==='meal'?'Еда готова':
      dirty?'На столе грязная посуда':meal?'На столе · '+recipes[h.meal].label:'Посуда чистая'
    const wash=h.washer?'Стирка · '+minutes(h.washer):h.washed?'Пора развесить бельё':h.drying?'Бельё сохнет · '+minutes(h.drying):h.dry?'Бельё высохло':'Стирка не запущена'
    if(performance.now()>warning)setText('kitchenState',section==='home'?wash:status)
    setText('door',door?'Закрыть ПММ':'Открыть ПММ')
    $('door').disabled=cycle>0 || s.phase==='doing' && s.place==='machine'
    $('cancelTask').hidden=!s.action
    setText('wallet',cash(h.balance))
    $('parcel').hidden=!h.delivery
    if(h.delivery)setText('parcel',h.delivery.remaining?'Заказ в пути · '+minutes(h.delivery.remaining):
      s.action==='collect'?'Мира забирает заказ':'Пакет у двери · Забрать')
    const fill=n=>Math.round(n)+'%'
    const extra={clean:'Чистота '+fill(h.cleanliness),trash:'Ведро '+fill(h.trash),laundry:h.washer?minutes(h.washer):'Корзина '+fill(h.laundry),
      feed:'Корм '+fill(h.petFood),litter:'Чистота '+fill(h.litter),plants:'Влага '+fill(h.plants),eat:meal?recipes[h.meal].label:'Нет еды',
      hang:h.washed?'Можно забрать':'Сушка 2 ч',fold:h.dry?'Бельё сухое':h.drying?minutes(h.drying):'Нет белья'}
    for(const button of orders){
      const id=button.dataset.order
      const reason=s.actions[id],pressed=id===s.action
      button.disabled=!!reason && id!=='cook'
      button.title=reason || activities[id].label
      const sub=reason && !['hang','fold','eat','laundry'].includes(id)?reason:extra[id] || details[id]
      if(button.lastChild.textContent!==sub)button.lastChild.textContent=sub
      if(button.getAttribute('aria-pressed')!==String(pressed))button.setAttribute('aria-pressed',String(pressed))
    }
    const evening=s.day===1
    const goals=evening?['Приготовить ужин','Поесть','Вымыть посуду']:['Поесть','Поработать','Убраться дома']
    const done=evening?[s.stats.cooked,s.stats.eaten,s.stats.washed]:[s.today.meals,s.today.hours,s.today.chores]
    const score=done.filter(Boolean).length
    if(s.plan?.status==='running'){
      setText('challenge','Маршрут · '+(s.person.distance-s.plan.origin).toFixed(1).replace('.',',')+' м')
      setText('score',(s.plan.index+1)+' / '+s.plan.ids.length)
      setText('goal',activities[s.action].label)
    }else{
      setText('challenge',evening?'Цель вечера':'План на день')
      setText('score',score+' / 3')
      setText('goal',goals.find((_,i)=>!done[i]) || (evening?'Вечер удался':'Всё сделано'))
    }
    setText('run',running?'Пауза':'Пуск')
    $('timeControls').classList.toggle('running',running)
  }
  function update(now,room,inside,walking){
    if(running){
      const dt=Math.max(0,(now-last)/1000)
      last=now
      if(life.playFor(Math.min(dt*rate,86400)))running=false
      animation+=Math.min(dt,.12)
    }
    const s=life.state()
    doorOpen=s.items.door
    if(active)show(s)
    const seat=s.phase==='doing' && (s.place!=='table'||s.action==='eat'||s.action==='coffee') && home.targets[s.place].pose
    models.update(s,active || started && !inside && !room,room,inside,animation,seat,walking)
    return {hour:s.clock/3600,stage:s.phase+'/'+s.place,view:active?eyePose(s,seat):null,fixtures:s.fixtures,
      contextual:{table:s.items.dirty?'dishes':s.items.meal?'eat':'cook',sink:s.items.dirty?'handwash':'drink',
        entry:s.house.delivery?.remaining===0?'collect':'trash',washer:s.house.washed?'hang':'laundry',
        line:s.house.dry?'fold':s.house.washed?'hang':'air'},action:s.action}
  }
  function setRun(on){
    last=performance.now()
    running=on && active && !document.hidden
    refresh()
  }
  function enter(on){
    if(active===on)return
    active=on
    if(active)started=true
    document.body.classList.toggle('playing',active)
    setText('play',active?'К обзору':'Играть')
    switchView(active)
    setRun(false)
  }
  function order(id,recipe){
    const result=life.act(id,recipe)
    if(result.ok){
      warning=0
      $('panel').scrollTop=0
      if(phone.matches)collapse(true)
      setRun(true)
    }else feedback(result)
    return result
  }
  function feedback(result){
    if(!result.ok){
      warning=performance.now()+2500
      setText('kitchenState',result.reason)
      setText('doing',result.reason)
      setTimeout(refresh,2550)
    }else warning=0
    refresh()
    return result
  }
  const setDoor=open=>feedback(life.setDoor(open))
  const use=id=>feedback(life.use(id))
  const openPlan=routePlanner({preview:ids=>life.preview(ids),schedule:ids=>life.schedule(ids)},()=>{
    warning=0
    if(phone.matches)collapse(true)
    setRun(true)
  })
  const openKitchen=kitchenMenu({products,recipes,fee:deliveryFee,state:()=>life.state(),cook:recipe=>order('cook',recipe),
    collect:()=>order('collect'),order:cart=>{
      const result=life.buy(cart)
      if(result.ok)setRun(true)
      return result
    }})
  function menu(tab){
    const resume=running
    releaseInput()
    setRun(false)
    if(tab==='planner')openPlan()
    else openKitchen(tab)
    const dialog=document.querySelector('dialog[open]')
    dialog.onclose=()=>{
      // При быстром повторном открытии прошлое событие close приходит уже в новое окно.
      if(resume && !document.querySelector('dialog[open]'))setRun(true)
    }
  }
  $('recipes').onclick=()=>menu('recipes')
  $('shop').onclick=()=>menu('shop')
  $('planDay').onclick=()=>menu('planner')
  $('parcel').onclick=()=>life.state().house.delivery?.remaining===0?order('collect'):menu('shop')
  $('play').onclick=()=>enter(!active)
  $('run').onclick=()=>setRun(!running)
  $('nextStep').onclick=()=>{life.next();setRun(false)}
  $('auto').onchange=()=>{
    life.setAuto($('auto').checked)
    if($('auto').checked)setRun(true)
    refresh()
  }
  function cancel(){life.cancel();setRun(false)}
  $('cancelTask').onclick=cancel
  $('door').onclick=()=>setDoor(!life.state().items.door)
  $('orders').onclick=e=>{
    const id=e.target.closest('button')?.dataset.order
    if(id==='cook')menu('recipes')
    else if(id)order(id)
  }
  for(const b of document.querySelectorAll('[data-rate]'))b.onclick=()=>{
    rate=Number(b.dataset.rate)
    for(const option of document.querySelectorAll('[data-rate]'))option.setAttribute('aria-pressed',String(option===b))
    setRun(true)
  }
  function journal(paths){
    const s=life.state()
    $('story').setAttribute('aria-pressed',String(!paths))
    $('paths').setAttribute('aria-pressed',String(paths))
    $('events').replaceChildren()
    for(const entry of (paths?s.routes:s.history).slice().reverse()){
      const li=document.createElement('li')
      const text=paths?entry.label+' · '+entry.metres.toFixed(2).replace('.',',')+' м · '+activities[entry.action].label:entry.text+(entry.count?' × '+entry.count:'')
      li.textContent='День '+(1+Math.floor(entry.at/86400))+' · '+clock(entry.at)+' · '+text
      $('events').append(li)
    }
    $('events').scrollTop=0
    const stats=s.stats
    setText('summary',paths?'Пройдено '+s.person.distance.toFixed(1).replace('.',',')+' м · Прервано из-за препятствий '+stats.blocked:
      'Работа '+stats.hours+' ч · Доход '+cash(stats.earned)+' · Расход '+cash(stats.spent))
    if(!$('events').children.length)setText('events',paths?'Здесь появятся пройденные маршруты.':'Здесь появятся завершённые дела.')
  }
  $('story').onclick=()=>journal(false)
  $('paths').onclick=()=>journal(true)
  const slot='4c.life.v1'
  function slotStatus(){
    $('loadSlot').disabled=true
    try{
      const data=JSON.parse(localStorage.getItem(slot))
      $('loadSlot').disabled=!data
      setText('saveStatus',data?'Сохранено на этом устройстве · День '+(1+Math.floor((data.time+64800)/86400))+' · '+clock(data.time+64800):'Сохранений на этом устройстве нет')
    }catch{setText('saveStatus','Сохранение недоступно')}
  }
  $('saveSlot').onclick=()=>{
    try{localStorage.setItem(slot,JSON.stringify(life.save()));slotStatus()}
    catch{setText('saveStatus','Браузер не разрешил сохранить игру')}
  }
  $('loadSlot').onclick=()=>{
    try{life=createLife(home,JSON.parse(localStorage.getItem(slot)))}
    catch{setText('saveStatus','Не удалось загрузить игру. Текущий день сохранён в памяти.');return}
    $('log').close()
    resumeView()
  }
  $('journal').onclick=()=>{
    releaseInput()
    setRun(false)
    journal(false)
    slotStatus()
    $('log').showModal()
  }
  function resumeView(){
    animation=0
    warning=0
    $('panel').scrollTop=0
    if(active)resetView()
    setRun(false)
  }
  function restart(){life.reset();resumeView()}
  $('restart').onclick=()=>{restart();$('log').close()}
  function collapse(small){
    $('panel').classList.toggle('small',small)
    $('collapse').setAttribute('aria-expanded',String(!small))
  }
  const phone=matchMedia('(max-width:800px) and (orientation:portrait)')
  collapse(phone.matches)
  phone.onchange=()=>{collapse(phone.matches);refresh()}
  $('collapse').onclick=()=>{collapse(!$('panel').classList.contains('small'));refresh()}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)setRun(false)})
  window.apartmentLife={
    state:()=>({...life.state(),running,rate}),
    act(id,recipe){enter(true);setRun(false);const result=life.act(id,recipe);refresh();return result},
    step(seconds){enter(true);life.step(seconds);setRun(false);return life.state()},
    next() {enter(true);life.next();setRun(false);return life.state()},
    play(){enter(true);setRun(true)},pause(){setRun(false)},
    reset(){restart();return life.state()},
    cancel,
    setAuto(on){life.setAuto(on);refresh()},setDoor,use,objects:()=>life.objects(),
    buy(cart){const result=life.buy(cart);refresh();return result},
    preview:ids=>life.preview(ids),save:()=>life.save(),
    load(saved){life=createLife(home,saved);resumeView();return life.state()},
    schedule(ids){enter(true);setRun(false);const result=life.schedule(ids);refresh();return result}
  }
  chooseSection('self')
  return {update,enter,move:(dx,dz,angle)=>life.move(dx,dz,angle),order,use,menu,fixtures:home.fixtures,props:models.targets,
    get doorOpen(){return doorOpen},
    get active(){return active},get running(){return running},
    blur(){setRun(false)},
    toggle(){setRun(!running)}
  }
}
