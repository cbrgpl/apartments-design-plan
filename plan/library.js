'use strict'
const $=id=>document.getElementById(id)
const url=new URL(location.href)
for(const group of Object.keys(planGroups)){
  const current=latestPlan(group)
  const card=$('card').content.firstElementChild.cloneNode(true)
  card.querySelector('.open').href=card.querySelector('.go').href=current.url
  card.querySelector('img').dataset.commit=current.commit
  card.querySelector('strong').textContent=current.label+' · '+current.title
  const time=card.querySelector('time')
  time.dateTime=current.updated
  time.querySelector('span').textContent=planDate(current)
  time.title='Изменено '+planDate(current)+' · Новосибирск'
  card.querySelector('h2').textContent=planGroups[group]
  card.querySelector('p').textContent=group==='straight'
    ?'Гарнитур вдоль стены и отдельный стол. В истории есть ветка с островом.'
    :'Кухня с полуостровом и выкатным столом. От исходного эскиза до примерки дивана.'
  const historyURL=new URL(current.url,url)
  historyURL.searchParams.set('history','1')
  card.querySelector('.log').href=historyURL
  card.querySelector('.log span').textContent=planCount(group)
  for(const a of card.querySelectorAll('.actions a'))a.setAttribute('aria-label',a.innerText+' · '+planGroups[group])
  $('cards').append(card)
}
function show(view){
  for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',b.dataset.view===view)
  for(const img of document.images)img.src='history/'+img.dataset.commit+'.svg'+(view==='kitchen'?'#kitchen':'')
  url.search=view==='full'?'?view=full':''
  if(url.protocol!=='file:'&&url.href!==location.href)history.replaceState(null,'',url)
}
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>show(b.dataset.view)
function resume(){
  let last
  try{
    const id=localStorage.getItem('4c.lastPlan')
    last=planCatalog.find(p=>p.commit===id||p.id===id)
  }catch{}
  $('resume').hidden=!last
  if(!last)return
  $('resume').href=planURL(last)
  $('resume').querySelector('span').textContent='Открыть снова · '+last.label
  $('resume').title=last.title+' · '+planDate(last)
}
window.addEventListener('pageshow',resume)
window.addEventListener('storage',resume)
show(url.searchParams.get('view')==='full'?'full':'kitchen')
