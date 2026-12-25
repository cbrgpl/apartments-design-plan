'use strict'
const $=id=>document.getElementById(id)
const svg=$('plan'), stage=$('stage'), pane=$('pane'), main=document.querySelector('main')
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const paths={
 logo:'M3 21V3h18v18h-6M10 21H3M3 12h5m5 0h8M13 3v9m-3 9v-5',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 list:'M3 5h3v3H3zM3 15h3v3H3zM10 6.5h11M10 16.5h11',
 pick:'M4 3l16 10-7 1-4 7z',hand:'M7 12V6a1.7 1.7 0 0 1 3.4 0v5-7a1.7 1.7 0 0 1 3.4 0v7-5a1.7 1.7 0 0 1 3.4 0v6-3a1.7 1.7 0 0 1 3.4 0v6c0 9-11 9-14 4l-4-6c-1-2 1-4 3-2l1.4 1.5',
 measure:'M2 16L16 2l6 6L8 22zM13 5l3 3M10 8l2 2M7 11l3 3M4 14l2 2',
 add:'M3 9V3h6M15 3h6v6m0 6v6h-6m-6 0H3v-6M8 12h8m-4-4v8',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.2c-1 .8-2 1-2 3M12 17h.01',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',minus:'M5 12h14',plus:'M5 12h14M12 5v14',
 fit:'M3 9V3h6M15 3h6v6m0 6v6h-6m-6 0H3v-6',close:'M6 6l12 12M18 6L6 18',
 search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
 eye:'M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 off:'M3 3l18 18M9 5.7Q16 3 22 12l-3 3.5M15 18Q8 21 2 12l3.5-4',
 walls:'M3 5h18v14H3zM3 12h18M12 5v7M7 12v7m10-7v7',
 open:'M3 21h18M6 21V3h12v18M14 12h1',
 furn:'M5 11V6q0-2 3-2h8q3 0 3 2v5M6 15h12v-3a2 2 0 0 1 4 0v6H2v-6a2 2 0 0 1 4 0zM5 18v2m14-2v2',
 tech:'M3 4h18v13H3zM12 17v4m-5 0h10',
 water:'M12 2Q5 11 5 14a7 7 0 1 0 14 0Q19 11 12 2M8 14q0 3 3 3',
 pets:'M9 13q3-5 6 0l3 4q1 5-5 3h-2q-6 2-5-3zM5 9a1.6 2.2 0 1 1-3 0 1.6 2.2 0 1 1 3 0M10 5a1.6 2.3 0 1 1-3 0 1.6 2.3 0 1 1 3 0M17 5a1.6 2.3 0 1 1-3 0 1.6 2.3 0 1 1 3 0M22 9a1.6 2.2 0 1 1-3 0 1.6 2.2 0 1 1 3 0',
 light:'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zM10 21h4',
 decor:'M4 4h16v16H4zM4 17l6-6 4 4 3-3 3 3M15 8h.1',
 custom:'M12 22c-9-11-9-18 0-20 9 2 9 9 0 20M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7h.01'
}
const icon=n=>`<svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><path d="${paths[n]}"/></svg>`
document.querySelectorAll('[data-icon]').forEach(b=>{
  if(b.title&&!b.ariaLabel)b.ariaLabel=b.textContent||b.title
  b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon))
})
const layers={
 walls:['Стены','#e9edf3','#46536c'],open:['Окна и двери','#e1f1fc','#337aaf'],furn:['Мебель','#f8ecdd','#90602f'],
 tech:['Техника','#e5ebf7','#496396'],water:['Сантехника','#dcf2f5','#247881'],pets:['Питомцы','#ffe8dc','#b65629'],
 light:['Освещение','#fff1cc','#a87216'],decor:['Декор','#e1f2eb','#368067'],custom:['Мои объекты','#eee6ff','#8155bd']
}
const badge=k=>`<span class="badge" style="--tint:${layers[k][1]};--ink:${layers[k][2]}">${icon(k)}</span>`
const revisions={2:objects.slice(),3:storagePlan(objects)}
revisions[4]=layout04(revisions[3])
revisions[5]=layout05(revisions[4])
let revision=6,ceiling=2550,extended=false,service=false
revisions[6]=layout06(revisions[5])
objects.splice(0,objects.length,...revisions[revision])
let lo=0,hi=1350,visible=[],hidden=new Set(),showNames=true,showDims=true
let tool='pick',page='layers',first,second,over,anchor,end,preview,query='',timer
let center=[5100,260],zoom=1,scale=1, space=false
const storage='plan4c.notes.v1'
const levelStore='plan4c.levels.v1'
let levels=[]
try{
  levels=JSON.parse(localStorage.getItem(levelStore)||'[]').filter(l=>typeof l.name==='string' &&
    Number.isInteger(l.lo)&&Number.isInteger(l.hi)&&l.lo>=0&&l.hi>=l.lo&&l.hi<=2700)
}catch{}
try{
  for(const item of JSON.parse(localStorage.getItem(storage)||'[]')){
    if(typeof item.name!=='string'||!Array.isArray(item.box)||item.box.length!==6||!item.box.every(Number.isFinite))continue
    objects.push({name:item.name,room:0,kind:'custom',layer:'custom',parts:[item.box]})
  }
}catch{}
function init(o){o.box=bounds(o.parts)}
objects.forEach(init)
function changeRevision(next,refresh=false){
  if(revision===next&&!refresh)return
  const full=hi===ceiling
  revision=next
  ceiling=revision>=5?2550:2700
  for(const id of ['lo','hi','from','to'])$(id).max=ceiling
  document.querySelectorAll('.ticks span').forEach((el,i)=>el.textContent=mm(i*ceiling/3))
  $('ranges').children[2].dataset.range='1350,'+ceiling
  $('ranges').children[3].dataset.range='0,'+ceiling
  $('nicheView').hidden=revision<5
  $('scenarios').hidden=revision!==6
  $('book').href=revision===6?'storage06.html':'storage.html'
  $('book').textContent=revision===6?'Решения и развёртки 06 ↗':'Развёртки 05 ↗'
  const notes=objects.filter(o=>o.kind==='custom')
  objects.splice(0,objects.length,...revisions[revision],...notes)
  objects.forEach(init)
  $('status').textContent=['Исходная модель · 02','SVG 03 · архив','SVG 04 · архив','SVG 05 · потолок 2,55 м','SVG 06 · на согласовании'][revision-2]
  $('old').setAttribute('aria-pressed',revision===2)
  $('prevPlan').setAttribute('aria-pressed',revision===3)
  $('petViews').hidden=revision<4
  $('r04').setAttribute('aria-pressed',revision===4)
  $('r05').setAttribute('aria-pressed',revision===5)
  $('draft').setAttribute('aria-pressed',revision===6)
  first=second=over=null
  page='layers';mode('pick');range(lo,full?ceiling:hi)
}
$('old').onclick=()=>changeRevision(2)
$('prevPlan').onclick=()=>changeRevision(3)
$('r04').onclick=()=>changeRevision(4)
$('r05').onclick=()=>changeRevision(5)
$('draft').onclick=()=>changeRevision(6)
$('rails06').onclick=()=>{
  dialog('Рейки у дивана',`<div class="railStudy">
    <div class="railBar">
      <button data-rail="day" aria-pressed="true">День</button>
      <button data-rail="night" aria-pressed="false">Вечер</button>
      <button data-rail="dimensions" aria-pressed="false">Размеры</button>
      <button data-enlarge aria-pressed="false">Увеличить</button>
    </div>
    <div class="kViewport"><div class="kCanvas" id="railPreview">${railView('day',extended)}</div></div>
    <p id="railHint">Вид со стороны ТВ. Стол слева, окно справа. Стол 1 200 × 700 мм. Край столешницы на 150 мм ближе к ТВ, чем спинка дивана. За диваном сохранён просвет 960 × 1 050 мм.</p>
    <div class="railBar">
      <button data-cut="1200">Срез 1 200 мм</button>
      <button data-cut="2520">У потолка</button>
      <button data-cut="0">На плане</button>
    </div>
  </div>`)
  const fitDrawing=drawingViewport(modal.querySelector('.railStudy'))
  const hints={day:$('railHint').textContent,
    night:'Под перемычкой — 900 мм тёплой подсветки 2 700 К. Свет направлен вниз, к кухне. Для игры на ТВ его можно выключить отдельно. Освещение показано условно.',
    dimensions:'Размеры в мм. Сечение 40 × 50, шаг 100, между рейками 60. До угловой стойки 65 × 50 задняя секция занимает 2 040, боковая 1 100. Наружный габарит 2 105 × 1 150.'}
  document.querySelector('.railStudy').onclick=e=>{
    const {rail,cut}=e.target.dataset
    if(rail){
      fitDrawing()
      $('railPreview').innerHTML=railView(rail,extended)
      $('railHint').textContent=hints[rail]
      for(const b of document.querySelectorAll('[data-rail]'))b.setAttribute('aria-pressed',b.dataset.rail===rail)
    }
    if(cut!==undefined){
      modal.close()
      hidden.delete('furn');hidden.delete('light')
      select(null);mode('pick')
      range(+cut,+cut||1350);center=[1900,2060];zoom=mobile()?2.72:3.15;view()
    }
  }
}

function sofa(open){
  extended=open
  revisions[6]=layout06(revisions[5],open)
  $('daySofa').setAttribute('aria-pressed',!open)
  $('twoSofa').setAttribute('aria-pressed',open)
  hidden.delete('furn');hidden.delete('tech')
  changeRevision(6,true)
  range(0,1350)
  center=[2450,1910];zoom=mobile()?2:1.88;view()
}
$('daySofa').onclick=()=>sofa(false)
$('twoSofa').onclick=()=>sofa(true)
$('service').onclick=()=>{
  service=!service
  if(service)msg('Рыжий пунктир — открывание техники, зелёный — обслуживание.') 
  $('service').setAttribute('aria-pressed',service)
  paint()
  main.classList.remove('show')
}
$('details06').onclick=e=>{
  const areas={utility:[5935,1610,4,0,1000],bath:[9300,950,3.2,0,1350],kitchen:[2490,3020,mobile()?2.08:2.27,0,1350]}
  const a=areas[e.target.dataset.area]
  if(!a)return
  if(e.target.dataset.area==='kitchen')for(const l of ['furn','water','tech','pets'])hidden.delete(l)
  select(null);mode('pick')
  range(a[3],a[4]);center=a.slice(0,2);zoom=a[2];view()
}
$('kitchen06').onclick=e=>{
  if(e.target.id==='face06')return openKitchen()
  if(!e.target.dataset.range)return
  document.querySelector('[data-area="kitchen"]').click()
  range(...e.target.dataset.range.split(',').map(Number))
}
function focusEntry(i){
  for(const l of ['furn','tech','decor','light','water'])hidden.delete(l)
  mode('pick');select(null)
  range(...[[1136,2110],[1844,2110],[0,360],[0,1860],[510,620]][i])
  center=[5920,3040];zoom=mobile()?3.95:3.28;view()
  main.classList.remove('show')
}
$('entry06').onclick=()=>openEntry()
$('nicheView').onclick=()=>{
  if(revision===6)return focusEntry(2)
  hidden.delete('furn');hidden.delete('light')
  mode('pick');range(920,1910);fit()
  const o=objects.find(o=>o.kind==='portal')
  select(o);focus(o)
}
function msg(t){
  clearTimeout(timer);$('info').hidden=false;$('info').textContent=t
  timer=setTimeout(()=>$('info').hidden=true,2900)
}
const mobile=()=>matchMedia('(max-width:740px)').matches
function view(){
  const w=svg.clientWidth,h=svg.clientHeight
  if(!w||!h)return
  scale=Math.min((w-32)/12300,(h-104)/9320)*zoom
  scale=Math.max(scale,.003)
  svg.setAttribute('viewBox',[center[0]-w/2/scale,center[1]-(h/2-8)/scale,w/scale,h/scale].join(' '))
  $('percent').textContent=Math.round(zoom*100)+'%'
  const u=[2000,1000,500,200,100,50,20].find(n=>n*scale<114)||20
  $('scale').style.width=u*scale+'px'
  $('scale').textContent=u>=1000?u/1000+' м':u+' мм'
  marks()
}
function fit(){center=[5100,260];zoom=1;view()}
function at(x,y){
  const r=svg.getBoundingClientRect(),v=svg.viewBox.baseVal
  return [v.x+(x-r.left)/scale,v.y+(y-r.top)/scale]
}
function magnify(value,xy=center){
  const next=clamp(value,.55,18)
  center=center.map((c,i)=>xy[i]+(c-xy[i])*zoom/next)
  zoom=next;view()
}
const inRange=o=>slice(o.parts,lo,hi).length>0
const pos=o=>o.box[2]+'–'+o.box[5]+' мм'
function depth(o){
  if(o.layer==='walls')return -3000
  if(o.layer==='open')return -2000
  if(o.kind==='catchall'||o.kind==='kennel')return 1340
  if(o.kind==='kettle06'&&hi<=1350)return 2210
  if(o.kind==='micro06'&&hi<=2160)return 2200
  if(o.kind==='washer'&&revision===6&&hi<=1350)return 1345
  if(hi<=1350&&o.kind==='dock')return 1380
  if(o.kind==='robot'&&revision===6)return 1390
  if(['entryPhone','entrySocket','shoeHorn'].includes(o.kind))return 2520
  if(o.kind==='rug'||o.kind==='doormat')return -1000
  if(o.kind==='chase'||o.kind==='reserve')return -500
  if(['sphere','sphereFront','tray','vacuum','pouf'].includes(o.kind))return 1330
  if(o.kind==='valve'||o.kind==='recess'||o.kind==='hatch')return 2050
  if(o.kind==='custom')return 5000
  return o.box[2]+(o.kind==='robot'?50:0)
}
function paint(){
  visible=objects.filter(o=>inRange(o)&&!hidden.has(o.layer)).sort((a,b)=>depth(a)-depth(b))
  $('drawing').innerHTML=visible.map(o=>{
    const i=objects.indexOf(o)
    return `<g id="o${i}" data-id="${i}" data-layer="${o.layer}" data-name="${esc(o.name)}" data-z-min="${o.box[2]}" data-z-max="${o.box[5]}" color="${ink}">${symbol(o,slice(o.parts,lo,hi))}</g>`
  }).join('')
  $('labels').innerHTML=showNames?names(revision,lo,hi):''
  if(showNames && revision>=4 && !hidden.has('pets')){
    if(lo===1438 && hi===1520){
      $('labels').innerHTML+=[['Вода',553],['Корм',728]].map(([name,y])=>
        L('M2835 '+y+'h127','#895334',4)+T(3060,y+17,name,53,'#703e22',600)
      ).join('')+T(2625,947,'+1 470 мм  ·  470 × 400',48,'#703e22',600)
    }
    if(lo===2132 && hi===2170){
      $('labels').innerHTML+=L(revision===6?'M2500 625H3030V160H8040M5135 160V840H6390V160':'M2500 625H3030V160H8135V840H5135V160','#895334',17,'none','46 30')
    }
  }
  if(revision===6 && extended && showNames && !hidden.has('furn') && lo<=455)$('labels').innerHTML+=sofaLines()
  $('dims').innerHTML=(showDims?dimensions():'')+(revision===6&&service?clearance(lo,hi)+(hidden.has('tech')?'':kitchenAccess(lo,hi)):'')
  clearHover()
  marks()
}
function renderLevels(){
  $('levels').innerHTML=levels.map((l,i)=>`<div class="row">
    <button data-level="${i}" aria-pressed="${l.lo===lo&&l.hi===hi}">${esc(l.name)}<small>${l.lo}–${l.hi}</small></button>
    <button data-delete="${i}" aria-label="Удалить диапазон ${esc(l.name)}">${icon('close')}</button></div>`).join('')
}
function saveLevels(){
  renderLevels()
  try{localStorage.setItem(levelStore,JSON.stringify(levels))}catch{msg('Не удалось сохранить диапазон в браузере')}
}
$('saveLevel').onclick=()=>{
  dialog('Слой высоты',`<form><label>Название<input name="label" placeholder="Например, кошачья галерея" required maxlength="32"></label>
    <div class="row">От ${lo} до ${hi} мм</div><button class="primary">Сохранить диапазон</button></form>`)
  const form=$('content').querySelector('form')
  form.onsubmit=e=>{
    e.preventDefault()
    levels.push({name:form.elements.label.value.trim()||'Слой',lo,hi})
    modal.close();saveLevels()
  }
}
$('levels').onclick=e=>{
  const button=e.target.closest('button')
  if(!button)return
  if(button.dataset.level!==undefined){
    const l=levels[+button.dataset.level];range(l.lo,l.hi)
  }else{levels.splice(+button.dataset.delete,1);saveLevels()}
}
function range(a,b){
  lo=clamp(Math.round(a),0,ceiling);hi=clamp(Math.round(b),lo,ceiling)
  $('lo').value=$('from').value=lo;$('hi').value=$('to').value=hi
  $('band').style.left='calc(7px + (100% - 14px) * '+lo/ceiling+')'
  $('band').style.right='calc(7px + (100% - 14px) * '+(1-hi/ceiling)+')'
  $('from').style.zIndex=hi===ceiling&&lo===hi?1:0
  document.querySelectorAll('[data-range]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.range===lo+','+hi))
  renderLevels();paint();panel()
}
$('ranges').onclick=e=>{
  if(!e.target.dataset.range)return
  const leavingPetView=revision>=4 && (lo===1438 && hi===1520 || lo===2132 && hi===2170)
  range(...e.target.dataset.range.split(',').map(Number))
  if(leavingPetView)fit()
}
$('petViews').onclick=e=>{
  if(!e.target.dataset.range)return
  hidden.delete('pets')
  range(...e.target.dataset.range.split(',').map(Number))
  center=lo===1438?[2600,590]:[5330,450]
  zoom=lo===1438?6:1.78
  view()
  main.classList.remove('show')
}
$('from').oninput=()=>range(Math.min(hi,+$('from').value),hi)
$('to').oninput=()=>range(lo,Math.max(lo,+$('to').value))
$('lo').onchange=()=>range(+$('lo').value,hi)
$('hi').onchange=()=>range(Math.min(lo,+$('hi').value),+$('hi').value)
document.querySelector('.slider').onclick=e=>{
  if(e.target.tagName==='INPUT')return
  const r=e.currentTarget.getBoundingClientRect(),v=(e.clientX-r.left-7)*ceiling/(r.width-14)
  if(v<(lo+hi)/2)range(v,hi);else range(lo,v)
}
function showPage(p){
  page=p;panel();document.querySelector('aside').scrollTop=0
  if(p==='list')$('search').focus()
}
function results(){
  const q=query.toLowerCase().trim()
  const rows=objects.filter(o=>(o.name+' '+roomName(o.room)+' '+layers[o.layer][0]).toLowerCase().includes(q))
    .sort((a,b)=>Number(visible.includes(b))-Number(visible.includes(a))||a.name.localeCompare(b.name,'ru'))
  $('results').innerHTML=rows.map(o=>`<button data-index="${objects.indexOf(o)}" title="${esc(o.name)} · ${pos(o)}">${badge(o.layer)}<span>${esc(o.name)}<small>${roomName(o.room)} · ${pos(o)}</small></span>${visible.includes(o)?'':icon('off')}</button>`).join('')||'<p>Ничего не найдено</p>'
}
const row=(label,val)=>`<div class="row"><small>${label}</small><b>${val}</b></div>`
function spec(o){
  const [x,y,z,X,Y,Z]=o.box
  return `<section><div class="row">${badge(o.layer)} <small>${roomName(o.room)}</small><button data-action="clear" aria-label="Снять выбор">${icon('close')}</button></div>
    <h3>${esc(o.name)}</h3><small>${layers[o.layer][0]} · ${visible.includes(o)?'габариты в мм':'вне видимых слоёв'}</small>
    <div class="spec">${['По X','По Y','Высота'].map((s,i)=>'<div><small>'+s+'</small><b>'+mm([X-x,Y-y,Z-z][i])+'</b></div>').join('')}</div>
    ${row('Низ / верх',mm(z)+' / '+mm(Z))}${row(Z>ceiling?'Выше потолка':'До потолка',mm(Math.abs(ceiling-Z)))}
    ${o.note?'<p class="projectNote">'+esc(o.note)+'</p>':''}
    <div class="row"><button class="link" data-action="focus">Приблизить</button><button class="link" data-action="level">По высоте</button></div>
    ${o.kind==='custom'?'<div class="row"><button class="link" data-action="edit">Изменить</button><button class="danger" data-action="remove">Удалить</button></div>':''}</section>`
}
function panel(){
  $('coach').innerHTML=tool==='add'?'Укажите место на плане':tool==='points'?'<kbd>Shift</kbd> ось　 <kbd>Alt</kbd> без привязки':
    tool==='hand'?'Перетащите план':second?'<kbd>Esc</kbd> сбросить замер':
    tool==='measure'?(first?'Выберите второй объект':'Выберите первый объект'):
    first?'<kbd>Shift</kbd> + клик закрепит расстояние':'Клик по объекту · размеры и расстояния'
  $('layersTab').setAttribute('aria-pressed',page==='layers')
  $('listTab').setAttribute('aria-pressed',page==='list')
  $('schemesTab')?.setAttribute('aria-pressed',page==='schemes')
  if(page==='schemes')return
  $('height').hidden=page==='list'
  if(page==='list'){
    pane.innerHTML=`<label class="search">${icon('search')}<input id="search" type="search" placeholder="Найти объект" aria-label="Поиск объекта"></label><div id="results" class="results"></div>`
    $('search').value=query;$('search').oninput=e=>{query=e.target.value;results()}
    results();return
  }
  if(page==='detail'&&first){
    pane.innerHTML=spec(first)+'<div id="comparison"></div>'
    compare();return
  }
  const all=hidden.size===0
  pane.innerHTML=`<div class="group"><div class="row"><b>Видимость</b><button class="link" data-action="all">${all?'Скрыть все':'Показать все'}</button></div>`+
    Object.entries(layers).map(([k,[label]])=>{
      const count=objects.filter(o=>o.layer===k&&inRange(o)).length
      if(k==='custom'&&!objects.some(o=>o.layer===k))return ''
      return `<button class="layer ${hidden.has(k)?'off':''}" data-layer="${k}" aria-label="${label}" aria-pressed="${!hidden.has(k)}" title="Показать или скрыть · Alt + клик — изолировать">${badge(k)}${label}<small>${count}</small>${icon(hidden.has(k)?'off':'eye')}</button>`
    }).join('')+'</div><div class="settings">'+[['names','Подписи комнат',showNames],['dims','Размерные линии',showDims]].map(([a,l,v])=>`<button data-action="${a}" aria-pressed="${v}">${l}<span class="switch"></span></button>`).join('')+
    `</div><button class="foot" data-action="sources">${icon('info')} Обмеры 02 · ${revision===2?'модель 02':'SVG 0'+revision}</button>`
}
function compare(){
  if(!$('comparison')||!first)return
  const other=second || (over!==first?over:null)
  if(!other){
    const rows=visible.includes(first)?Object.entries(neighbors(first,visible,lo,hi)):[]
    $('comparison').innerHTML='<section><b>Расстояние до объекта</b><p>Наведите на предмет. Shift + клик закрепит замер.</p><div class="neighbors">'+
      rows.map(([side,{o,distance}])=>`<button class="near" data-near="${objects.indexOf(o)}" title="${esc(o.name)}"><b>${side} · ${mm(distance)}</b><small>${esc(o.name)}</small></button>`).join('')+
      '</div><button class="primary wide" data-action="compare">Выбрать второй объект</button></section>'
    return
  }
  const g=gap(first.parts,other.parts)
  $('comparison').innerHTML=`<section class="pair"><div class="row"><small>${second?'Замер закреплён':'Расстояние до'}</small>${second?'<button data-action="unpin" aria-label="Открепить">'+icon('close')+'</button>':''}</div>
    <b>${esc(other.name)}</b><h2>${mm(g.flat)} мм на плане</h2>
    ${row('По X / Y',mm(Math.abs(g.X-g.x))+' / '+mm(Math.abs(g.Y-g.y)))}
    ${row('По высоте здесь',mm(g.rise)+' мм')}${row('Минимум в 3D',mm(g.spatial)+' мм')}
    <p>${g.flat===0?'Проекции соприкасаются или перекрываются. ':''}По габаритам деталей.</p>
    ${second?'<button class="link" data-action="swap">Поменять местами</button>':''}</section>`
}
function reveal(o){
  hidden.delete(o.layer)
  if(!inRange(o))range(o.box[2],o.box[5]);else paint()
}
function focus(o){
  const [x,y,,X,Y]=o.box
  center=[(x+X)/2,(y+Y)/2];zoom=clamp(4000/Math.max(X-x,Y-y),1,7);view()
}
function select(o,pin=false){
  if(!o){first=second=null;showPage('layers')}
  else if(first && first!==o && (pin||tool==='measure')){
    second=o;showPage('detail')
  }else{first=o;second=null;showPage('detail')}
  clearHover();marks()
  if(o&&mobile()&&(tool!=='measure'||second))main.classList.add('show')
  if(o&&mobile()&&tool==='measure'&&!second)main.classList.remove('show')
}
pane.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  const {layer,index,action,near}=b.dataset
  if(near!==undefined){select(objects[+near],true);return}
  if(layer){
    if(e.altKey)hidden=new Set(Object.keys(layers).filter(l=>l!==layer))
    else if(hidden.has(layer))hidden.delete(layer);else hidden.add(layer)
    paint();panel();return
  }
  if(index!==undefined){
    const o=objects[+index]
    reveal(o);select(o,e.shiftKey)
    if(!second)focus(o)
    else fit()
    return
  }
  switch(action){
    case 'all':hidden=hidden.size?new Set():new Set(Object.keys(layers));break
    case 'names':showNames=!showNames;break
    case 'dims':showDims=!showDims;break
    case 'focus':reveal(first);focus(first);break
    case 'level':hidden.delete(first.layer);range(first.box[2],first.box[5]);return
    case 'compare':second=null;mode('measure');return
    case 'clear':select(null);return
    case 'swap':[first,second]=[second,first];break
    case 'unpin':second=null;break
    case 'sources':help();return
    case 'edit':editor(first);return
    case 'remove':objects.splice(objects.indexOf(first),1);persist();select(null);break
  }
  paint();panel()
}
$('layersTab').onclick=()=>showPage('layers')
$('listTab').onclick=()=>showPage('list')
$('sidebar').onclick=()=>main.classList.toggle('show')
$('dismiss').onclick=()=>main.classList.remove('show')
const blue='#2758ee',orange='#cf521a'
function outline(o,color){
  const a=visible.includes(o)?slice(o.parts,lo,hi):o.parts
  return a.map(([x,y,,X,Y])=>R(x,y,X-x,Y-y,color+'16',0,color,1.8/scale)).join('')
}
function line(x,y,X,Y,label,color=blue,offset=0){
  const s=1/scale, len=Math.hypot(X-x,Y-y)
  const w=(label.length*7+15)*s
  const cx=(x+X)/2,cy=(y+Y)/2
  const tx=cx+(offset&&x===X?offset*s:0),ty=cy+(offset&&x!==X?offset*s:0)
  return L(`M${x} ${y}L${X} ${Y}`,color,1.6*s)+C(x,y,3*s,'white',color,1.6*s)+C(X,Y,3*s,'white',color,1.6*s)+
    R(tx-w/2,ty-10*s,w,20*s,color,5*s,'none')+T(tx,ty+4*s,label,12*s,'white',600)
}
function marks(){
  let out=''
  if(first){
    out+=outline(first,blue)
    const o=second || (over!==first?over:null)
    if(o){
      const g=gap(first.parts,o.parts)
      out+=outline(o,orange)
      out+=line(g.x,g.y,g.X,g.Y,g.flat?mm(g.flat)+' мм':g.rise?'↕ '+mm(g.rise)+' мм':'0 мм',blue,g.flat*scale<76?-19:0)
    }else{
      const [x,y,,X,Y]=first.box,m=22/scale
      if(visible.includes(first))for(const {distance,coords} of Object.values(neighbors(first,visible,lo,hi))){
        if(distance*scale>88)out+=line(...coords,mm(distance),'#58667e',18)
      }
      out+=line(x,y-m,X,y-m,mm(X-x))+line(X+m,y,X+m,Y,mm(Y-y))
    }
  }else if(over)out+=outline(over,blue)
  if(anchor){
    const [x,y]=anchor,[X,Y]=end||preview||anchor
    if(tool==='add')out+=R(Math.min(x,X),Math.min(y,Y),Math.abs(x-X),Math.abs(y-Y),'#8055bd24',0,'#8055bd',2/scale)
    else out+=line(x,y,X,Y,mm(Math.hypot(X-x,Y-y))+' мм',blue,-17)
  }
  if(tool==='points' && !end && preview)out+=C(...preview,5/scale,'white',blue,2/scale)
  $('marks').innerHTML=out
}
function clearHover(){
  $('tip').hidden=true;over=null;compare()
}
function mode(t){
  tool=t;anchor=end=preview=null;space=false
  if(t==='points'||t==='add')select(null)
  if(t==='measure')second=null
  svg.dataset.mode=t
  for(const b of document.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',b.dataset.tool===t || t==='points'&&b.dataset.tool==='measure')
  $('toolbox').hidden=['hand','pick'].includes(t)
  $('toolbox').innerHTML=t==='add'?'<span>Кликните или растяните прямоугольник</span>':
    `<button data-set="measure" aria-pressed="${t==='measure'}">Между объектами</button><button data-set="points" aria-pressed="${t==='points'}">По точкам</button>`
  main.classList.remove('show')
  clearHover();marks()
  if(t==='measure'&&first)showPage('detail')
  else panel()
}
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>mode(b.dataset.tool))
$('toolbox').onclick=e=>{if(e.target.dataset.set)mode(e.target.dataset.set)}
function snap(e){
  let [x,y]=at(e.clientX,e.clientY).map(Math.round)
  if(!e.altKey){
    let best=10/scale,near,corner,cornerDistance=6/scale
    for(const o of visible)for(const [a,b,,c,d] of slice(o.parts,lo,hi)){
      for(const [u,v] of [[a,b],[a,d],[c,b],[c,d]]){
        const len=Math.hypot(x-u,y-v)
        if(len<cornerDistance){corner=[u,v];cornerDistance=len}
      }
      for(const [u,v] of [[clamp(x,a,c),b],[clamp(x,a,c),d],[a,clamp(y,b,d)],[c,clamp(y,b,d)]]){
        const len=Math.hypot(x-u,y-v)
        if(len<best){near=[u,v];best=len}
      }
    }
    if(corner||near)[x,y]=corner||near
  }
  if(anchor&&e.shiftKey&&tool==='points'){
    if(Math.abs(x-anchor[0])>Math.abs(y-anchor[1]))y=anchor[1];else x=anchor[0]
  }
  return [x,y]
}
function objectAt(e,cycle=false){
  const choices=[]
  for(const el of document.elementsFromPoint(e.clientX,e.clientY)){
    const g=el.closest('[data-id]')
    if(!g)continue
    const o=objects[+g.dataset.id]
    if(!choices.includes(o))choices.push(o)
  }
  if(!choices.length)return null
  if(cycle)return choices[(choices.indexOf(first)+1)%choices.length]
  if(tool==='measure'&&choices[0]===first&&choices[1])return choices[1]
  return choices[0]
}
function tooltip(e,html){
  const el=$('tip'),r=stage.getBoundingClientRect()
  el.innerHTML=html;el.hidden=false
  el.style.left=clamp(e.clientX-r.left+15,5,r.width-el.offsetWidth-6)+'px'
  el.style.top=clamp(e.clientY-r.top+17,5,r.height-el.offsetHeight-8)+'px'
}
let drag,pinch
const fingers=new Map()
function gesture(){
  const [[x,y],[X,Y]]=fingers.values()
  return [(x+X)/2,(y+Y)/2,Math.hypot(x-X,y-Y)]
}
svg.onpointerdown=e=>{
  if(e.button>1)return
  if(mobile()&&main.classList.contains('show')){main.classList.remove('show');return}
  svg.setPointerCapture(e.pointerId)
  clearHover()
  fingers.set(e.pointerId,[e.clientX,e.clientY])
  if(fingers.size>1){cancelDrag();pinch=gesture();return}
  const move=space||tool==='hand'||e.button===1
  drag={x:e.clientX,y:e.clientY,c:center,move,id:e.pointerId}
  const o=objectAt(e)
  if(!move&&tool==='pick'&&o?.kind==='custom'&&!e.altKey&&!e.shiftKey){
    drag.item=o;drag.box=o.box
  }
  if(!move&&tool==='add')anchor=snap(e)
  marks()
}
svg.onpointermove=e=>{
  const x=e.clientX,y=e.clientY
  if(fingers.has(e.pointerId))fingers.set(e.pointerId,[x,y])
  if(pinch&&fingers.size>=2){
    const [a,b,d]=gesture(),[u,v,l]=pinch
    const fixed=at(u,v)
    magnify(zoom*d/Math.max(1,l),fixed)
    center=[center[0]+(u-a)/scale,center[1]+(v-b)/scale];pinch=[a,b,d];view();return
  }
  if(drag){
    if(e.pointerId!==drag.id)return
    const dx=x-drag.x,dy=y-drag.y
    if(drag.item && (drag.move||Math.hypot(dx,dy)>4)){
      drag.move=true
      const [x1,y1,z,x2,y2,Z]=drag.box
      const u=Math.round(dx/scale),v=Math.round(dy/scale)
      drag.item.parts=[[x1+u,y1+v,z,x2+u,y2+v,Z]]
      init(drag.item)
      first=drag.item;second=null
      paint()
      return
    }
    if(tool==='add'&&!drag.move){
      preview=snap(e);marks()
      tooltip(e,Math.abs(preview[0]-anchor[0])+' × '+Math.abs(preview[1]-anchor[1])+' мм');return
    }
    if(Math.hypot(dx,dy)>4)drag.move=true
    if(drag.move){
      svg.classList.add('panning')
      center=[drag.c[0]-dx/scale,drag.c[1]-dy/scale];view()
    }
    return
  }
  if(tool==='points'&&!end){preview=snap(e);marks();return}
  if(!['pick','measure'].includes(tool)||space)return
  const o=objectAt(e)
  if(over!==o){over=o;marks();compare()}
  if(!o){$('tip').hidden=true;return}
  const [a,b,z,A,B,Z]=o.box
  let text=esc(o.name)+'<span>'+mm(A-a)+' × '+mm(B-b)+' мм</span>'
  if(first&&o!==first&&!second){
    const g=gap(first.parts,o.parts)
    text+='<b>'+mm(g.flat)+' мм на плане · '+mm(g.rise)+' мм по высоте</b>'
  }
  tooltip(e,text)
}
svg.onpointerup=e=>{
  fingers.delete(e.pointerId)
  if(fingers.size<2)pinch=null
  svg.classList.remove('panning')
  if(!drag||e.pointerId!==drag.id)return
  const old=drag;drag=null;clearHover()
  if(old.move){
    if(old.item){persist();showPage('detail')}
    marks();return
  }
  if(tool==='points'){
    if(end||!anchor){end=null;anchor=snap(e)}
    else end=snap(e)
    preview=null;marks();return
  }
  if(tool==='add'){editor(null,anchor,snap(e));return}
  const o=objectAt(e,e.altKey)
  if(tool==='measure'&&second){first=second=null}
  select(o,e.shiftKey&&!e.altKey)
}
function cancelDrag(){
  if(drag?.item && drag.move){
    drag.item.parts=[drag.box];init(drag.item);paint()
  }
  drag=pinch=null;svg.classList.remove('panning')
}
svg.onpointercancel=e=>{fingers.delete(e.pointerId);cancelDrag()}
svg.onpointerleave=()=>{clearHover();preview=null;marks()}
svg.onwheel=e=>{e.preventDefault();magnify(zoom*Math.exp(-clamp(e.deltaY,-180,180)*.0025),at(e.clientX,e.clientY))}
$('plus').onclick=()=>magnify(zoom*1.25)
$('minus').onclick=()=>magnify(zoom/1.25)
$('percent').onclick=()=>magnify(1)
$('fit').onclick=fit
const modal=$('modal')
// Масштабируем обёртку, чтобы координаты чертежа и выгружаемый SVG не менялись.
function drawingViewport(root,focus=()=>[.5,.5]){
  const view=root.querySelector('.kViewport'),canvas=view.querySelector('.kCanvas')
  const button=root.querySelector('[data-enlarge]'),label=button.querySelector('span')||button
  let scale=1,x=0,y=0,drag=null,moved=false
  view.title='Колесо — масштаб, зажатая левая кнопка — перемещение'
  function paint(){
    // Смещения в долях окна. При изменении его размера сохраняем точку обзора.
    const box=canvas.querySelector('svg')?.viewBox.baseVal
    if(box?.width&&box.height){
      // Учитываем пустые поля вокруг SVG, вписанного с сохранением пропорций.
      const aspect=(box.width/box.height)/(view.clientWidth/view.clientHeight)
      const limit=(offset,ratio)=>{
        const half=scale*Math.min(1,ratio)/2
        const edge=Math.min(.25,half)-half
        return clamp(offset+scale/2,edge,1-edge)-scale/2
      }
      x=limit(x,aspect)
      y=limit(y,1/aspect)
    }
    canvas.style.transform=`translate(${x*100}%,${y*100}%) scale(${scale})`
    const changed=Math.abs(scale-1)+Math.abs(x)+Math.abs(y)>1e-6
    view.classList.toggle('enlarged',changed)
    button.setAttribute('aria-pressed',changed)
    label.textContent=changed?'Вписать':'Увеличить'
  }
  function fit(){
    scale=1
    x=y=0
    paint()
  }
  button.onclick=()=>{
    if(view.classList.contains('enlarged'))return fit()
    const [u,v]=focus()
    scale=matchMedia('(max-width:760px)').matches?2.35:1.9
    x=.5-u*scale
    y=.5-v*scale
    paint()
  }
  view.addEventListener('wheel',e=>{
    if(!e.deltaY)return
    e.preventDefault()
    const rect=view.getBoundingClientRect()
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?rect.height:1)
    const next=clamp(scale*Math.exp(-clamp(delta,-240,240)*.0025),.5,10)
    if(next===scale)return
    const ratio=next/scale
    x+=(1-ratio)*((e.clientX-rect.left)/rect.width-x)
    y+=(1-ratio)*((e.clientY-rect.top)/rect.height-y)
    scale=next
    paint()
  },{passive:false})
  view.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    moved=false
    if(e.pointerType==='touch'&&!view.classList.contains('enlarged'))return
    drag={id:e.pointerId,x:e.clientX,y:e.clientY}
    // Захват на исходном элементе сохраняет обычный клик по секции.
    e.target.setPointerCapture(e.pointerId)
  }
  view.onpointermove=e=>{
    if(drag?.id!==e.pointerId||!(e.buttons&1))return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!moved&&Math.hypot(dx,dy)<4)return
    moved=true
    view.classList.add('panning')
    x+=dx/view.clientWidth
    y+=dy/view.clientHeight
    drag.x=e.clientX
    drag.y=e.clientY
    paint()
  }
  view.onpointerup=view.onpointercancel=view.onlostpointercapture=e=>{
    if(drag?.id!==e.pointerId)return
    drag=null
    view.classList.remove('panning')
  }
  view.addEventListener('click',e=>{
    if(moved&&e.detail){e.preventDefault();e.stopPropagation()}
  },true)
  return fit
}

function dialog(title,html){
  $('title').textContent=title;$('content').innerHTML=html;modal.showModal()
}
$('close').onclick=()=>modal.close()
modal.onclose=()=>{if(tool==='add')mode('pick')}
function help(){
  dialog('Как пользоваться планом',`<p><b>V · Выбор.</b> Нажмите на предмет. Наведите на другой для замера, Shift + клик закрепит пару. Серые линии показывают соседей на той же высоте. Alt + клик перебирает предметы друг над другом. Клавиша / открывает поиск.</p>
  <p><b>M · Измерить.</b> Нажмите на два объекта или выберите «По точкам». У линейки есть привязка к граням. Alt отключает привязку, Shift фиксирует ось.</p>
  <p><b>Высота.</b> Задайте диапазон от чистого пола. Одинаковые границы показывают срез. Смените высоту между двумя выборами, чтобы сравнить ярусы. Alt + клик по слою оставляет только его.</p>
  <p><b>R · Объект.</b> Кликните на план или растяните прямоугольник, укажите размеры и высоту. Свои объекты можно перетащить. Они и слои «+ Слой» хранятся в этом браузере.</p>
  <p><b>Навигация.</b> Перетащите план или используйте H. Колесо и щипок меняют масштаб, 0 вписывает план. Esc сбрасывает выбор.</p>
  <p><b>Точность.</b> Обмеры 02, интерьер design-r02. Расстояния между габаритными прямоугольниками деталей, включая круглые предметы. Дуги дверей условные. В кабинете принят полный размер 3 035 вместо суммы 2 995. Справа сохранена невязка 15 мм. Высоты проёмов эскизные. Площади по внутреннему контуру модели.</p>`)
}
$('help').onclick=help
function persist(){
  try{localStorage.setItem(storage,JSON.stringify(objects.filter(o=>o.kind==='custom').map(o=>({name:o.name,box:o.box}))))}
  catch{msg('Браузер не разрешил сохранить изменения')}
}
function editor(o,a,b){
  let x,y,w,h,z,d
  if(o){[x,y,z,w,h,d]=o.box;w-=x;h-=y;d-=z}
  else{
    x=Math.min(a[0],b[0]);y=Math.min(a[1],b[1]);z=Math.min(ceiling-1,lo)
    w=Math.abs(a[0]-b[0])||600;h=Math.abs(a[1]-b[1])||400
    d= Math.max(1,Math.min(450,hi-z))
  }
  dialog(o?'Изменить объект':'Новый объект',`<form><label>Название<input name="label" required maxlength="54" value="${esc(o?.name||'Мой объект')}"></label>`+
   [['x','X слева',x],['y','Y сверху',y],['w','Ширина по X',w],['h','Длина по Y',h],['z','Низ от пола',z],['d','Высота',d]].map(([n,t,v],i)=>`<label>${t}, мм<input type="number" step="1" name="${n}" value="${v}" min="${i<2?-12000:i===4?0:1}" max="${i<4?16000:ceiling}" required></label>`).join('')+
   '<div class="row"><small>X вправо, Y вниз от осей модели. Верх до '+mm(ceiling)+' мм.</small></div><button class="primary">Сохранить</button></form>')
  const f=$('content').querySelector('form')
  f.elements.label.select()
  f.oninput=()=>f.elements.d.setCustomValidity('')
  f.onsubmit=e=>{
    e.preventDefault()
    const v=Object.fromEntries(new FormData(f))
    if(+v.z + +v.d>ceiling){f.elements.d.setCustomValidity('Верх выше потолка');f.reportValidity();return}
    const item=o||{room:0,layer:'custom',kind:'custom'}
    item.name=v.label.trim()||'Мой объект'
    item.parts=[[+v.x,+v.y,+v.z,+v.x + +v.w,+v.y + +v.h,+v.z + +v.d]]
    init(item)
    if(!o)objects.push(item)
    modal.close();mode('pick');persist();reveal(item);select(item)
  }
}
$('save').onclick=()=>{
  clearHover();marks()
  const clone=svg.cloneNode(true)
  const ns='http://www.inkscape.org/namespaces/inkscape'
  for(const [i,g] of Array.from(clone.children).entries()){
    g.setAttributeNS(ns,'inkscape:groupmode','layer')
    g.setAttributeNS(ns,'inkscape:label',['Основание','Объекты · '+lo+'–'+hi+' мм','Помещения','Размеры','Замер'][i])
  }
  clone.setAttribute('viewBox','-1190 -4530 12600 9520')
  clone.setAttribute('width','1260');clone.setAttribute('height','952')
  clone.setAttribute('font-family','Arial, sans-serif')
  downloadSVG(clone,'4C-'+(revision===2?'base02':'svg0'+revision)+(revision===6&&extended?'-double':'')+'-'+lo+'-'+hi+'.svg')
}
function downloadSVG(clone,filename){
  const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)],{type:'image/svg+xml;charset=utf-8'}))
  const a=document.createElement('a');a.href=url;a.download=filename;a.click()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
}
window.onkeydown=e=>{
  if(modal.open||e.ctrlKey||e.altKey||e.metaKey)return
  if(e.code==='Escape'){
    if(e.target.tagName==='INPUT')e.target.blur()
    cancelDrag();mode('pick');select(null);return
  }
  if(e.target.tagName==='INPUT')return
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();space=true;svg.dataset.mode='hand';return}
  const key={KeyV:'pick',KeyM:'measure',KeyH:'hand',KeyR:'add'}[e.code]
  if(key)mode(key)
  if(e.key==='?')help()
  else if(e.code==='Slash'){e.preventDefault();main.classList.add('show');showPage('list')}
  if(e.key==='0')fit()
  if(e.key==='+'||e.key==='=')magnify(zoom*1.25)
  if(e.key==='-')magnify(zoom/1.25)
}
window.onkeyup=e=>{if(e.code==='Space'){space=false;svg.dataset.mode=tool}}
window.onblur=()=>{space=false;cancelDrag();fingers.clear();svg.dataset.mode=tool}
$('floor').innerHTML=floors()
svg.setAttribute('font-family','Arial, sans-serif')
range(lo,hi);mode('pick');fit()
new ResizeObserver(view).observe(stage)

if(new URLSearchParams(location.search).get('v')==='6'){
  function openDrawing(){
    if(location.hash==='#entry')openEntry()
    if(['#entry-shoes','#entry-storage'].includes(location.hash))openEntry(1)
    if(location.hash==='#entry-care')openEntry(1,3)
    if(location.hash==='#entry-route')openEntry(2)
    if(location.hash==='#entry-small')openEntry(1,5)
    if(location.hash==='#entry-robot')openEntry(1,4)
    if(location.hash==='#entry-heights')openEntry()
    if(location.hash==='#rails')$('rails06').click()
    const kitchen=location.hash.match(/^#kitchen(?:-(views|front|storage|section|plan|lighting))?$/)
    if(kitchen)openKitchen(kitchen[1])
  }
  window.addEventListener('hashchange',openDrawing)
  openDrawing()
}
