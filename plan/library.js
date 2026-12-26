'use strict'
const $=id=>document.getElementById(id)
const url=new URL(location.href)
const group='straight',name=planGroups[group]
const current=latestPlan(group)
const card=document.querySelector('article.card')
card.querySelector('.open').href=card.querySelector('.go').href=current.url
card.querySelector('.schemes').href=current.url+'#schemes'
card.querySelector('img').dataset.commit=current.commit
card.querySelector('strong').textContent=current.label
card.querySelector('h2').textContent=name
card.querySelector('p').textContent='Гарнитур вдоль стены и отдельный стол'
const time=card.querySelector('time')
time.dateTime=current.updated
time.querySelector('span').textContent=planDate(current)
time.title='Изменено '+planDate(current)+' · Новосибирск'
card.querySelector('.subject').textContent=current.title
const historyURL=new URL(current.url,url)
historyURL.searchParams.set('history','1')
card.querySelector('.log').href=historyURL
const count=planCount(group)
for(const a of card.querySelectorAll('.actions a'))
  a.setAttribute('aria-label',a.textContent.trim()+' · '+name+(a.matches('.log')?' · '+count:''))
card.querySelector('.log span').textContent=count.split(' ')[0]
card.querySelector('.log').title=count
const directory=document.querySelector('.directory nav')
for(const id of [4,1,3,2,9,8,6,7,10,11]){
  const a=document.createElement('a')
  a.href=current.url+'#room-'+id
  a.innerHTML='<small>'+String(id).padStart(2,'0')+'</small>'+roomName(id)+'<svg><use href="#arrow"/></svg>'
  directory.append(a)
}
function show(view){
  for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',b.dataset.view===view)
  for(const img of $('cards').querySelectorAll('img'))
    img.src='history/'+img.dataset.commit+'.svg'+(view==='kitchen'?'#kitchen':'')
  if(view==='full'&&!url.searchParams.has('view'))return
  url.searchParams.set('view',view)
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
  $('resume').querySelector('span').textContent='Продолжить · '+last.label
  $('resume').title=last.title+' · '+planDate(last)
}
window.addEventListener('pageshow',resume)
window.addEventListener('storage',resume)
show(url.searchParams.get('view')==='kitchen'?'kitchen':'full')
