'use strict'

// Данные хранилища могут принадлежать старой планировке. Сам путь заново строит createLife.
function readSave(value,blank,home){
  const {activities,recipes,products,stepsFor,hasIngredients,purchase}=typeof module!=='undefined'?require('./routines.js'):routineBook
  function check(condition){
    if(!condition)throw Error('Не удалось прочитать сохранение этой версии игры')
  }
  const number=n=>Number.isFinite(n) && n>=0 && n<1e12
  const action=id=>typeof id==='string' && Object.hasOwn(activities,id)
  function record(data,template){
    check(data && Object.keys(data).length===Object.keys(template).length)
    for(const [key,v] of Object.entries(template)){
      if(typeof v==='number')check(number(data[key]))
      else if(typeof v==='boolean')check(typeof data[key]==='boolean')
      else if(v)record(data[key],v)
      else check(Object.hasOwn(data,key))
    }
  }
  const s=structuredClone(value)
  check(s?.version===1 && number(s.time) && typeof s.auto==='boolean' && typeof s.reason==='string')
  for(const k of ['needs','stats','items','fixtures','house','today'])record(s[k],blank[k])
  check(Object.values(s.needs).every(v=>v<=100))
  const h=s.house
  for(const k of ['cleanliness','trash','laundry','petFood','litter','plants'])check(h[k]<=100)
  check(Object.values(h.groceries).every(Number.isInteger))
  check((h.meal===null || typeof h.meal==='string' && Object.hasOwn(recipes,h.meal)) && !!h.meal===s.items.meal)
  if(h.delivery!==null){
    const demo={balance:1e12}
    check(h.delivery && purchase(demo,h.delivery.cart).ok && demo.delivery.cost===h.delivery.cost)
    check(number(h.delivery.remaining) && h.delivery.remaining<=1500)
  }
  check(h.washer<=2700 && h.drying<=7200 && s.items.cycle<=1800)
  check(number(s.person?.distance) && [s.person.x,s.person.z,s.person.angle].every(Number.isFinite))
  check(Array.isArray(s.history) && s.history.length<=32 && s.history.every(e=>number(e.at) && typeof e.text==='string' && (!e.count||number(e.count))))
  check(Array.isArray(s.routes) && s.routes.length<=40 && s.routes.every(r=>number(r.at) && number(r.metres) &&
    action(r.action) && Object.hasOwn(home.targets,r.place) && typeof r.label==='string'))
  if(s.plan!==null){
    const p=s.plan
    check(Array.isArray(p.ids) && p.ids.length>0 && p.ids.length<=12 && Array.from(p.ids).every(action))
    check(Number.isInteger(p.index) && p.index>=0 && p.index<=p.ids.length && number(p.origin) && number(p.start))
    check(['running','blocked','done'].includes(p.status))
    if(p.status==='running')check(s.task && s.task.id===p.ids[p.index])
  }
  if(s.task!==null){
    const t=s.task
    check(action(t.id) && Number.isInteger(t.index) && t.index>=0)
    check(t.id==='cook'?hasIngredients(h.groceries,t.recipe):t.recipe===null)
    check(t.index<stepsFor(t.id,t.recipe).length && ['walking','doing'].includes(t.phase))
    check(number(t.origin) && t.origin<=s.person.distance && number(t.remaining) && t.remaining>0)
    if(t.id==='eat')check(s.items.meal)
    if(t.id==='collect')check(h.delivery?.remaining===0)
    const used={laundry:'powder',feed:'pet',coffee:'coffee'}[t.id]
    if(used)check(h.groceries[used]>0 && products[used])
  }
  return s
}
if(typeof module!=='undefined')module.exports={readSave}
