'use strict'

function routePlanner(life,run){
  const $=id=>document.getElementById(id)
  const presets={
    morning:['toilet','shower','drink','cook','eat','dishes','work'],
    chores:['clean','trash','laundry','work','hang'],
    evening:['cook','eat','dishes','tv','sleep']
  }
  const key='4c.route.v1'
  let ids=presets.morning.slice()
  try{
    const saved=JSON.parse(localStorage.getItem(key))
    if(Array.isArray(saved) && saved.length>0 && saved.length<=12 &&
       saved.every(id=>typeof id==='string' && Object.hasOwn(activities,id)))ids=saved
  }catch{}
  const distance=metres=>metres.toFixed(1).replace('.',',')+' м'
  for(const [id,a] of Object.entries(activities))$('stepChoice').add(new Option(a.label,id))
  function show(){
    const result=ids.length?life.preview(ids):null
    for(const b of document.querySelectorAll('[data-routine]')){
      b.setAttribute('aria-pressed',String(ids.join()===presets[b.dataset.routine].join()))
    }
    $('itinerary').replaceChildren()
    ids.forEach((id,i)=>{
      const row=document.createElement('li'),d=document.createElement('span'),remove=document.createElement('button')
      row.textContent=(i+1)+'. '+activities[id].label
      if(result.ok)d.textContent=distance(result.legs[i].metres)
      remove.textContent='×'
      remove.setAttribute('aria-label','Убрать · '+activities[id].label)
      remove.onclick=()=>{ids.splice(i,1);show()}
      row.append(d,remove)
      $('itinerary').append(row)
    })
    $('appendStep').disabled=ids.length>=12
    $('startPlan').disabled=!result?.ok
    $('estimate').textContent=result?.ok?distance(result.metres)+' · около '+Math.round(result.seconds/60)+' мин с занятиями':
      result?.reason || 'Добавьте до 12 занятий.'
  }
  for(const b of document.querySelectorAll('[data-routine]'))b.onclick=()=>{
    ids=presets[b.dataset.routine].slice()
    show()
  }
  $('appendStep').onclick=()=>{
    if(ids.length>=12)return
    ids.push($('stepChoice').value)
    show()
    $('itinerary').scrollTop=$('itinerary').scrollHeight
  }
  $('clearSteps').onclick=()=>{ids=[];show()}
  $('startPlan').onclick=()=>{
    const result=life.schedule(ids)
    if(!result.ok){$('estimate').textContent=result.reason;return}
    try{localStorage.setItem(key,JSON.stringify(ids))}catch{}
    $('planner').close()
    run()
  }
  return ()=>{
    show()
    $('planner').showModal()
    $('planner').scrollTop=0
    $('itinerary').scrollTop=0
  }
}
