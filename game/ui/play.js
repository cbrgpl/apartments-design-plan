'use strict'

function createGame(parts,scene,refresh,switchView,resetView){
  const $=id=>document.getElementById(id)
  const home=createHome(parts)
  const life=createLife(home)
  const models=createHousehold(scene)
  let active=false,started=false,running=false,rate=1,last=0,animation=0,doorOpen=false
  const setText=(id,text)=>{
    const element=$(id)
    if(element.textContent!==text)element.textContent=text
  }
  const clock=value=>[Math.floor(value/3600)%24,Math.floor(value/60)%60].map(n=>String(n).padStart(2,'0')).join(':')
  const icons={
    cook:'M3 9h18M6 9l1 10h10l1-10M6 6h12M11 3h2',
    eat:'M4 3v5q0 3 3 3t3-3V3M7 3v18M19 3q-5 3-5 10h5M19 3v18',
    dishes:'M4 3h16v18H4zM4 8h16M8 5.5h.1m3 0h.1M7 13q5 9 10 0',
    wash:'M12 2C8 8 5 10 5 14a7 7 0 0 0 14 0c0-4-3-6-7-12zM9 14q0 2 2 3',
    work:'M4 4h16v12H4zM12 16v4M8 20h8',
    rest:'M5 11V8q0-3 3-3h8q3 0 3 3v3M5 18v2m14-2v2M3 17v-5q2-3 4 0v2h10v-2q2-3 4 0v5z',
    sleep:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11z'
  }
  for(const [id,{label}] of Object.entries(activities)){
    const button=document.createElement('button')
    button.dataset.order=id
    button.innerHTML='<svg viewBox="0 0 24 24"><path d="'+icons[id]+'"/></svg>'+label
    $('orders').append(button)
  }
  const orders=[...$('orders').children]
  let warning=0
  function show(s){
    setText('day','День '+s.day)
    setText('clock',clock(s.clock))
    if(performance.now()>warning)setText('doing',s.label)
    $('done').style.width=s.progress*100+'%'
    $('auto').checked=s.auto
    for(const key of Object.keys(s.needs)){
      const value=Math.round(s.needs[key])
      if($(key).value!==value)$(key).value=value
      setText(key+'Value',String(value))
    }
    const {meal,dirty,door,cycle}=s.items
    const status=cycle?'Мойка · ещё '+Math.ceil(cycle/60)+' мин':s.person.carrying==='dirty'?'Посуда у Миры':s.person.carrying==='meal'?'Еда готова':
      dirty?'На столе грязная посуда':meal?'Еда на столе':'Посуда чистая'
    if(performance.now()>warning)setText('kitchenState',status)
    setText('door',door?'Закрыть ПММ':'Открыть ПММ')
    $('door').disabled=cycle>0 || s.phase==='doing' && s.place==='machine'
    $('cancelTask').hidden=!s.action
    for(const button of orders){
      const id=button.dataset.order
      const reason=s.actions[id]
      button.disabled=!!reason
      button.title=reason || activities[id].label
      if(button.getAttribute('aria-pressed')!==String(id===s.action))button.setAttribute('aria-pressed',String(id===s.action))
    }
    const score=Number(s.stats.cooked>0)+Number(s.stats.eaten>0)+Number(s.stats.washed>0)
    setText('score',score+' / 3')
    setText('goal', ['Приготовить ужин','Поесть','Вымыть посуду','Вечер удался'][score])
    setText('run',running?'Пауза':'Пуск')
    $('timeControls').classList.toggle('running',running)
  }
  function update(now,room,inside,walking){
    if(running){
      const dt=Math.max(0,(now-last)/1000)
      last=now
      life.playFor(Math.min(dt*rate,86400))
      animation+=Math.min(dt,.12)
    }
    const s=life.state()
    doorOpen=s.items.door
    if(active)show(s)
    const seat=s.phase==='doing' && ['eat','sleep','rest','work'].includes(s.action) && home.targets[s.place].pose
    models.update(s,active || started && !inside && !room,room,inside,animation,seat,walking)
    return {hour:s.clock/3600,stage:s.phase+'/'+s.place,view:active?eyePose(s,seat):null,fixtures:s.fixtures,
      table:s.items.dirty?'dishes':s.items.meal?'eat':'cook',action:s.action}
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
  function order(id){
    const result=life.act(id)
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
    if(id)order(id)
  }
  for(const b of document.querySelectorAll('[data-rate]'))b.onclick=()=>{
    rate=Number(b.dataset.rate)
    for(const option of document.querySelectorAll('[data-rate]'))option.setAttribute('aria-pressed',String(option===b))
    setRun(true)
  }
  $('journal').onclick=()=>{
    setRun(false)
    const s=life.state()
    $('events').replaceChildren()
    for(const entry of s.history.slice().reverse()){
      const li=document.createElement('li')
      li.textContent='День '+(1+Math.floor(entry.at/86400))+' · '+clock(entry.at)+' · '+entry.text+(entry.count?' × '+entry.count:'')
      $('events').append(li)
    }
    setText('summary','Пройдено '+s.person.distance.toFixed(1).replace('.',',')+' м · Работа '+s.stats.hours+' ч')
    if(!s.history.length)setText('events','Здесь появятся завершённые дела.')
    $('log').showModal()
  }
  function restart(){
    life.reset()
    animation=0
    warning=0
    $('panel').scrollTop=0
    if(active)resetView()
    setRun(false)
  }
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
    act(id){enter(true);setRun(false);const result=life.act(id);refresh();return result},
    step(seconds){enter(true);life.step(seconds);setRun(false);return life.state()},
    next() {enter(true);life.next();setRun(false);return life.state()},
    play(){enter(true);setRun(true)},pause(){setRun(false)},
    reset(){restart();return life.state()},
    cancel,
    setAuto(on){life.setAuto(on);refresh()},setDoor,use,objects:life.objects
  }
  return {update,enter,move:life.move,order,use,fixtures:home.fixtures,
    get doorOpen(){return doorOpen},
    get active(){return active},get running(){return running},
    blur(){setRun(false)},
    toggle(){setRun(!running)}
  }
}
