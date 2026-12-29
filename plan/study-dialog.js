'use strict'

// Единое окно для редактора плана, карты и каталога.
const $=id=>document.getElementById(id)
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const main=document.querySelector('main')
const layers={
 walls:['Стены','#e9edf3','#46536c'],open:['Окна и двери','#e1f1fc','#337aaf'],furn:['Мебель','#f8ecdd','#90602f'],
 tech:['Техника','#e5ebf7','#496396'],water:['Сантехника','#dcf2f5','#247881'],pets:['Питомцы','#ffe8dc','#b65629'],
 light:['Освещение','#fff1cc','#a87216'],decor:['Декор','#e1f2eb','#368067'],custom:['Мои объекты','#eee6ff','#8155bd']
}
const revisions={2:objects.slice(),3:storagePlan(objects)}
revisions[4]=layout04(revisions[3])
revisions[5]=layout05(revisions[4])
let extended=false

const modal=document.createElement('dialog')
modal.id='modal'
modal.setAttribute('aria-labelledby','title')
modal.innerHTML='<div class="row"><h2 id="title"></h2><button id="close" aria-label="Закрыть">'+studioIcon('close')+'</button></div><div id="content"></div>'
document.body.append(modal)
$('close').onclick=()=>modal.close()

function dialog(title,html){
  modal.releaseStudy?.()
  modal.querySelector('.drawingPick')?.remove()
  modal.querySelector('.roomChange')?.remove()
  $('title').textContent=title
  $('content').innerHTML=html
  if(!modal.open)modal.showModal()
}
