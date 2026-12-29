// Окно чертежа одно для комнат, изделий и отдельных иллюстраций альбома.
const studioIcon=name=>'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="'+({
  axon:'M12 2 2 7v10l10 5 10-5V7L12 2ZM2 7l10 5L22 7M12 12v10',
  eye:'M2 12C6 3 18 3 22 12 18 21 6 21 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  slider:'M4 7h6m4 0h6M4 17h10m4 0h2M10 5h4v4h-4zM14 15h4v4h-4z',
  rooms:'M3 21V3h18v18H3ZM3 11h8V3m0 18v-5m0-5h5',sheets:'M4 4h16v13H4zM7 20h10M8 8h8M8 12h4',
  layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',items:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
  panel:'M3 4h18v16H3zM14 4v16M17 8h1m-1 4h1',print:'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1',
  expand:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',fit:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5M9 9h6v6H9z',
  less:'M5 12h14',more:'M5 12h14M12 5v14',save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  go:'M9 5l7 7-7 7',back:'M15 5l-7 7 7 7',pin:'M12 2v4m0 12v4M2 12h4m12 0h4M5 12a7 7 0 1 0 14 0 7 7 0 0 0-14 0M12 12h.1',
  close:'M6 6l12 12M6 18 18 6',search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6'
})[name]+'"/></svg>'
function studioButton(key,title,glyph,label=''){
  return '<button type="button" data-'+key+' title="'+title+'" aria-label="'+title+'">'+studioIcon(glyph)+(label?'<span>'+label+'</span>':'')+'</button>'
}
function studioVersion(root){
  if(root?.sample)return 'Отдельный образец'
  const p=planCatalog.find(v=>location.pathname.endsWith('/'+v.commit+'.html'))||latestPlan('straight')
  const mode=(root?.dataset.unit==='sofa'?root.dataset.unfolded==='true':extended)?'Диван разложен':'Диван собран'
  return [p.label,mode,planDate(p),p.commit].filter(Boolean).join(' · ')
}
function studyDownload(content,name,type){
  const url=URL.createObjectURL(new Blob([content],{type}))
  const a=document.createElement('a')
  a.href=url;a.download=name;a.click()
  setTimeout(()=>URL.revokeObjectURL(url),2500)
}
function outputDrawing(root,print){
  const original=root.querySelector('.kCanvas svg')
  if(!original)return
  const drawing=original.cloneNode(true)
  if(drawing.dataset.tightViewBox){
    drawing.setAttribute('viewBox',drawing.dataset.tightViewBox)
    delete drawing.dataset.tightViewBox
  }
  const selectors='#study-section button,.eProjections button,.kPlanes button'
  const details=[...root.querySelectorAll(selectors)].filter(b=>!b.closest('[hidden]')&&b.matches('[aria-pressed=true]')).map(b=>b.textContent)
  const flags=[...root.querySelectorAll('.eSwitches button[aria-pressed=true]')].filter(b=>!b.closest('[hidden]')).map(b=>b.textContent)
  const figure=root.querySelector('.kPicker:not([hidden]) select')?.selectedOptions[0]?.textContent
  const object=root.querySelector('.roomInfo b')?.textContent
  const title=[...new Set([$('title').textContent,...details,figure,object,root.dataset.figure].filter(Boolean))].join(' · ')
  const sub=[root.dataset.selection,original.getAttribute('aria-label'),root.dataset.figure?'':root.querySelector('.kTools>span')?.textContent,root.querySelector('.roomInfo strong')?.textContent,flags.join(', ')].filter(Boolean).join(' · ')
  const revisionLine=studioVersion(root)
  const note='Эскиз · размеры в мм · перед изготовлением проверить по месту'
  drawing.setAttribute('font-family',original.getAttribute('font-family')||'Arial, sans-serif')
  drawing.querySelectorAll('[data-module]:not(.chosen),[data-remarks]').forEach(el=>el.remove())
  // При просмотре часть узоров берётся из общего плана. Автономному SVG нужны свои определения.
  for(const id of ['hatch','tile']){
    if(drawing.querySelector('[fill="url(#'+id+')"]')&&!drawing.querySelector('#'+id)){
      const pattern=document.getElementById(id)
      if(pattern){
        const defs=document.createElementNS('http://www.w3.org/2000/svg','defs')
        defs.append(pattern.cloneNode(true))
        drawing.prepend(defs)
      }
    }
  }
  const desc=document.createElementNS('http://www.w3.org/2000/svg','desc')
  desc.textContent=[title,sub,revisionLine,note].join('\n')
  drawing.prepend(desc)
  window.apartmentLanguage?.localize(drawing)
  if(!print){
    const box=drawing.viewBox.baseVal
    if(box.width>0&&box.height>0){
      drawing.setAttribute('width',Math.round(box.width));drawing.setAttribute('height',Math.round(box.height))
    }
    const file=((root.sample?'':'4С-')+revisionLine.split(' · ').at(-1)+'-'+(root.dataset.drawingId||title)).replace(/[^\p{L}\d]+/gu,'-').slice(0,108)
    return studyDownload(new XMLSerializer().serializeToString(drawing),file+'.svg','image/svg+xml;charset=utf-8')
  }
  printSheets(root,[{title,sub,body:drawing}])
}

function printSheets(root,pages){
  const frame=document.createElement('iframe')
  frame.title='Печать чертежа'
  frame.style='position:fixed;inset:0;width:1px;height:1px;border:0;opacity:0'
  root.append(frame)
  const doc=frame.contentDocument
  doc.documentElement.lang=document.documentElement.lang
  doc.title=pages[0].title
  doc.body.innerHTML=`<style>
    @page{size:A3 landscape;margin:0}
    *{box-sizing:border-box}
    body{margin:0;font:12pt Arial,sans-serif;color:#19323a;print-color-adjust:exact}
    section{width:420mm;height:296mm;break-after:page;padding:12mm 15mm;display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:5mm}
    section:last-child{break-after:auto}
    h1{font-size:19pt;margin:0}p{margin:2mm 0 0;font-size:11pt}
    main{display:grid;place-items:center;min-height:0}
    main>svg{display:block;width:100%;height:100%}
    header,footer{display:flex;justify-content:space-between;align-items:center;gap:5mm}
    header{border-bottom:1px solid #8baca6;padding-bottom:3mm}
    footer{border-top:1px solid #8baca6;padding-top:3mm;font-size:10pt}
    header>b{white-space:nowrap;font-size:14pt;color:#116354}
    table{border-collapse:collapse;width:100%;align-self:start;font-size:11pt;font-variant-numeric:tabular-nums}
    th,td{text-align:right;border-bottom:1px solid #cadbd6;padding:2.2mm 2mm}
    th{background:#eaf2ed}td:nth-child(2),th:nth-child(2){text-align:left}
    </style>`
  pages.forEach(({title,sub,body,scale},i)=>{
    const page=doc.createElement('section')
    page.innerHTML='<header><div><h1>'+esc(title)+'</h1><p>'+esc(sub)+'</p></div><b>4С　 /　'+String(i+1).padStart(2,'0')+'　из　'+pages.length+'</b></header><main></main>'+
      '<footer><span>'+esc(studioVersion(root))+'</span><b>'+(scale?'А3 · 1:'+scale+' при печати 100%':'А3 · без масштаба')+'</b><span>Эскиз · размеры в мм · проверить по месту</span></footer>'
    const main=page.querySelector('main')
    if(typeof body==='string')main.innerHTML=body
    else main.append(doc.importNode(body,true))
    if(scale){
      const svg=main.querySelector('svg'),box=svg.viewBox.baseVal
      svg.style.width=box.width/scale+'mm';svg.style.height=box.height/scale+'mm'
    }
    doc.body.append(page)
  })
  window.apartmentLanguage?.localize(doc.documentElement)
  frame.contentWindow.onafterprint=()=>setTimeout(()=>frame.remove(),0)
  frame.contentWindow.print()
}

// В ведомости оси общие для всех предметов, включая выступающие за контур проёмы.
function roomSchedule(room){
  return [['№','Объект','X₀','Y₀','По X','По Y','Высота','Низ','Верх'],...room.items.map(({name,box:[x,y,z,X,Y,Z]},i)=>
    [i+1,name,x-room.x,y-room.y,X-x,Y-y,Z-z,z,Z])]
}
function printRoom(root,room){
  const pages=[]
  function add(title,sub,options){
    const body=roomDrawing(room,options)
    const [,w,h]=body.match(/viewBox="[^ ]+ [^ ]+ ([^ ]+) ([^"]+)"/)
    const scale=options.view==='axon'?null:[10,15,20,25,30,40,50,75,100].find(d=>w/d<380&&h/d<225)
    pages.push({title:room.name+' · '+title,sub,body,scale})
  }
  add('План мебели','От пола до 1 350 мм. Контур стен показан условно. Размерные цепи даны по граням проёмов.',{view:'plan'})
  add('Верхний ярус','Срез от 1 350 мм до потолка. Проёмы служат ориентирами.',{view:'plan',level:1})
  add('Общий вид','Аксонометрия габаритов. Две ближние стены условно сняты.',{view:'axon',level:2,turn:room.corner})
  for(const [turn,name] of ['Верхняя','Правая','Нижняя','Левая'].entries())
    add(name+' стена','Вид из комнаты. Стороны обозначены по плану. Показаны предметы в пристенной зоне до '+Math.round(Math.min(720,(turn%2?room.X-room.x:room.Y-room.y)*.48))+' мм.',{view:'wall',turn,level:2})
  if(room.id===7){
    const data=bathStudy(objects)
    const notes=[
      'Слив у входа. Стрелки направлены к С2. Разные отметки подключения условны. Нужны проверка фитингов и доступ к прочистке.',
      'Узел ввода в зоне А условный. Линии к Г ниже ниш. Промежуточные соединения в недоступной зашивке не предусмотрены.',
      'Высота борта приведена для сравнения. Уточнить по отметкам С2, сифону, опорам и узлу примыкания поддона.',
      'А — арматура и ревизия. Б — после снятия WC. В — обслуживание через накладку. Задник под раковиной на правой стене снимается.',
      'Пример. Необходимы привязки всех раструбов и ревизии. В расчёте глубины 41 мм отведён на обшивку и облицовку.'
    ]
    bathTabs.forEach((label,i)=>pages.push({title:'Санузел · '+label,body:bathDrawing(data,i),sub:notes[i]}))
  }
  const [head,...rows]=roomSchedule(room)
  const tr=(cells,t)=>'<tr>'+cells.map(v=>'<'+t+'>'+esc(v)+'</'+t+'>').join('')+'</tr>'
  for(let i=0;i<rows.length;i+=21){
    const body='<table>'+tr(head,'th')+rows.slice(i,i+21).map(row=>tr(row,'td')).join('')+'</table>'
    pages.push({title:room.name+' · ведомость',sub:'X₀ и Y₀ от верхнего левого угла габарита комнаты вправо и вниз. Высоты от чистого пола. Габариты предметов указаны целиком, без личных пометок.',body})
  }
  printSheets(root,pages)
}

// Один временный шаг на окно. Переключение соседей и видов не засоряет историю.
function drawingHistory(root,back){
  // Ссылка меняется вместе с выбранной деталью. Запоминаем точный адрес возврата,
  // чтобы отличить кнопку «Назад» от перехода к другому чертежу по ссылке.
  let address=history.state?.study||location.href
  function enter(){
    if(history.state?.study)return
    address=location.href
    history.pushState({...history.state,study:address},'',root.studyURL||address)
  }
  function clearLink(){
    if(location.href!==address)return
    const url=new URL(address)
    if(!['#rooms','#schemes'].includes(url.hash))url.hash=''
    for(const key of ['model','drawing','part'])url.searchParams.delete(key)
    if(url.href!==address)history.replaceState(history.state,'',url)
  }
  function pop(){
    if(location.href!==address||history.state?.study||!modal.open)return
    back()
    if(modal.open)enter()
    else clearLink()
  }
  function close(){
    if(modal.open)return
    if(!history.state?.study)return clearLink()
    window.addEventListener('popstate',clearLink,{once:true})
    history.back()
  }
  // Firefox пропускает шаг, созданный при загрузке прямой ссылки до первого действия.
  if(navigator.userActivation.hasBeenActive)enter()
  else{
    modal.addEventListener('pointerup',enter,{once:true,capture:true})
    document.addEventListener('keydown',enter,{once:true,capture:true})
  }
  window.addEventListener('popstate',pop)
  modal.addEventListener('close',close)
  return ()=>{
    modal.removeEventListener('pointerup',enter,true)
    document.removeEventListener('keydown',enter,true)
    window.removeEventListener('popstate',pop)
    modal.removeEventListener('close',close)
  }
}

function studyButtons(key,labels){
  return labels.map((text,i)=>`<button type="button" data-${key}="${i}">${esc(text)}</button>`).join('')
}

// Фрагменты разметки задаёт сам лист. Данные внутри них экранируются при подстановке.
function openStudy(title,{kind='',label='Разделы',views='',tools='',files='',board='',side='',back}={}){
  dialog(title,`<div class="kitchenStudy ${esc(kind)}">
    <div class="kTabs" role="group" aria-label="${esc(label)}">${views}</div>
    <div class="kBody"><div class="kBoard">
      <div class="kTools"><span></span></div>
      <div class="studySurface">
        <div class="kViewport"><div class="kCanvas"></div></div>
        <div class="studyOverlay">${studioButton('canvas-back','Назад по схеме','back','Назад')}${board}</div>
      </div>
    </div><div class="kSide">${side}</div></div>
  </div>`)
  const root=modal.querySelector('.kitchenStudy')
  const find=s=>root.querySelector(s)
  const closeMenu=studyToolbar(root,tools,files)
  const fit=drawingViewport(root,back,closeMenu)
  return {root,find,fit,canvas:find('.kCanvas'),caption:find('.kTools>span'),side:find('.kSide')}
}

function studyToolbar(root,controls,files){
  const find=s=>root.querySelector(s),bar=find('.kTabs')
  const views=[...bar.children]
  const menu=(key,label,icon)=>{
    const group=document.createElement('div')
    group.className='studyGroup'
    group.dataset.groupKey=key
    group.innerHTML=studioButton('menu="'+key+'"',label,icon,label)+
      '<div class="studyOptions" id="study-'+key+'" role="group" aria-label="'+label+'"></div>'
    const button=group.firstElementChild
    button.setAttribute('aria-controls','study-'+key)
    button.setAttribute('aria-expanded','false')
    bar.append(group)
    return group.lastElementChild
  }
  let open
  function close(restore=false){
    if(!open)return false
    open.setAttribute('aria-expanded','false')
    if(restore)open.focus({preventScroll:true})
    open=null
    return true
  }
  function outside(e){
    if(!open||open.parentElement.contains(e.target))return
    close()
  }
  bar.addEventListener('change',e=>{if(e.target.matches('select'))close(true)})
  bar.addEventListener('click',e=>{
    const button=e.target.closest('button,a')
    if(!button)return
    if(button.dataset.menu){
      if(button===open){close();return}
      close()
      open=button
      open.setAttribute('aria-expanded','true')
    }else if(!button.closest('.studyZoom')||button.hasAttribute('data-expand'))close(true)
  },true)
  document.addEventListener('pointerdown',outside,true)
  document.addEventListener('focusin',outside,true)
  function update(){
    const current=views.find(b=>b.getAttribute('aria-pressed')==='true')
    if(!current)return
    const button=find('[data-menu=section]')
    button.querySelector('span').textContent=current.textContent
    button.title='Раздел · '+current.textContent
    button.setAttribute('aria-label',button.title)
  }
  const observer=new MutationObserver(update)
  if(views.length){
    const sections=menu('section','Раздел','sheets')
    sections.append(...views)
    observer.observe(sections,{attributes:true,attributeFilter:['aria-pressed'],subtree:true})
    update()
  }
  const picker=find('.kPicker')
  if(picker)bar.append(picker)
  const tools=menu('tools','Инструменты','slider')
  tools.innerHTML=controls
  const zoom=document.createElement('div')
  zoom.className='studyZoom'
  zoom.innerHTML=studioButton('zoom-out','Отдалить','less')+'<button data-reset title="Вписать в окно" aria-label="Вписать в окно">100%</button>'+
    studioButton('zoom-in','Приблизить','more')+studioButton('expand','Только чертёж','expand')
  const exports=menu('file','Экспорт','save')
  exports.innerHTML=studioButton('export','Скачать вид в SVG','save','Скачать SVG')+studioButton('print','Печать или PDF','print','Печать или PDF')+files
  bar.insertAdjacentHTML('beforeend',studioButton('panel','Открыть или скрыть панель','panel','Панель'))
  for(const [key,text] of [['lens','Линза'],['tools','Вид'],['file','Файл']]){
    const button=find('[data-menu="'+key+'"]')
    if(button)button.dataset.compact=text
  }
  find('[data-panel]').dataset.compact='Панель'
  const small=matchMedia('(max-width:740px)')
  function placeZoom(){
    close()
    if(small.matches)tools.prepend(zoom)
    else exports.parentElement.before(zoom)
  }
  placeZoom()
  small.addEventListener('change',placeZoom)
  root.addEventListener('release-study',()=>{
    observer.disconnect()
    small.removeEventListener('change',placeZoom)
    document.removeEventListener('pointerdown',outside,true)
    document.removeEventListener('focusin',outside,true)
  },{once:true})
  return close
}

function drawingViewport(root,returnTo,closeMenu){
  const find=s=>root.querySelector(s),view=find('.kViewport'),canvas=find('.kCanvas'),board=find('.kBoard'),side=find('.kSide')
  drawingSwitcher(root)
  const panel=find('[data-panel]'),compact=matchMedia('(max-width:960px)')
  function setPanel(open){
    root.classList.toggle('showPanel',open)
    panel.setAttribute('aria-expanded',open)
    panel.title=open?'Скрыть панель':'Показать панель'
    panel.setAttribute('aria-label',panel.title)
    side.inert=!open
  }
  setPanel(!compact.matches)
  panel.onclick=e=>{e.stopPropagation();setPanel(!root.classList.contains('showPanel'))}
  side.insertAdjacentHTML('afterbegin','<div class="sideTop"><b>Параметры и сведения</b>'+studioButton('collapse','Закрыть панель','close')+'</div>')
  find('[data-collapse]').onclick=e=>{e.stopPropagation();setPanel(false);panel.focus()}
  board.addEventListener('pointerdown',e=>{
    if(compact.matches&&!e.target.closest('[data-panel]')&&root.classList.contains('showPanel'))setPanel(false)
  })
  for(const key of ['print','export'])find('[data-'+key+']').onclick=e=>{
    e.stopPropagation()
    outputDrawing(root,key==='print')
  }
  const pts=new Map()
  let scale=1,x=0,y=0,moved=false
  view.tabIndex=0
  view.title='Колесо или щипок — масштаб. Перетащите чертёж для перемещения.'
  view.setAttribute('aria-label','Чертёж. Плюс и минус меняют масштаб, стрелки перемещают, 0 вписывает')
  let insetX=0,insetY=0
  function fitAroundBack(){
    const box=canvas.querySelector('svg')?.viewBox.baseVal
    const w=view.clientWidth,h=view.clientHeight
    if(!box?.width||!box.height||!w||!h)return
    const left=canvasBack.offsetLeft+canvasBack.offsetWidth+4
    const top=canvasBack.offsetTop+canvasBack.offsetHeight+4
    // Из двух областей выбираем ту, где масштаб больше. Сначала используем свободные поля.
    const ratio=box.width/box.height
    const right=Math.min(w-left,h*ratio)>=Math.min(w,(h-top)*ratio)
    insetX=right?clamp(2*left-w+h*ratio,0,left):0
    insetY=right?0:clamp(2*top-h+w/ratio,0,top)
    canvas.style.padding=insetY+'px 0 0 '+insetX+'px'
  }
  function paint(){
    const box=canvas.querySelector('svg')?.viewBox.baseVal
    if(box?.width&&box.height&&view.clientHeight&&view.clientWidth){
      const ratio=(box.width/box.height)/(view.clientWidth/view.clientHeight)
      const limit=(offset,r,pad,other)=>{
        const half=scale*Math.min(1-pad,r*(1-other))/2,edge=Math.min(.25,half)-half
        const center=scale*(1+pad)/2
        return clamp(offset+center,edge,1-edge)-center
      }
      const dx=insetX/view.clientWidth,dy=insetY/view.clientHeight
      x=limit(x,ratio,dx,dy);y=limit(y,1/ratio,dy,dx)
    }
    canvas.style.transform='translate('+x*100+'%,'+y*100+'%) scale('+scale+')'
    find('[data-reset]').textContent=Math.round(scale*100)+'%'
    find('[data-zoom-in]').disabled=scale>=10
    find('[data-zoom-out]').disabled=scale<=.5
  }
  function fit(){scale=1;x=y=0;paint()}
  function zoomAt(factor,u=.5,v=.5){
    const next=clamp(scale*factor,.5,10)
    x+=(1-next/scale)*(u-x);y+=(1-next/scale)*(v-y)
    scale=next;paint()
  }
  const btn=(key,fn)=>find('[data-'+key+']').onclick=e=>{e.stopPropagation();fn()}
  btn('zoom-in',()=>zoomAt(1.3));btn('zoom-out',()=>zoomAt(1/1.3))
  btn('reset',fit)
  function expand(){
    const on=root.classList.toggle('focusSheet')
    find('[data-expand]').setAttribute('aria-pressed',on)
    find('[data-expand]').title=on?'Вернуть управление':'Только чертёж'
    if(on)canvasBack.focus({preventScroll:true})
    requestAnimationFrame(paint)
  }
  btn('expand',expand)
  view.onkeydown=e=>{
    if(e.target!==view)return
    const step={ArrowUp:[0,.09],ArrowDown:[0,-.09],ArrowLeft:[.09,0],ArrowRight:[-.09,0]}[e.key]
    if(step){x+=step[0];y+=step[1];paint()}
    else if(['+','='].includes(e.key))zoomAt(1.3)
    else if(e.key==='-')zoomAt(1/1.3)
    else if(e.key==='0')fit()
    else return
    e.preventDefault()
  }
  view.addEventListener('wheel',e=>{
    if(!e.deltaY)return
    e.preventDefault()
    const r=view.getBoundingClientRect()
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?r.height:1)
    zoomAt(Math.exp(-clamp(delta,-240,240)*.0025),(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)
  },{passive:false})
  view.ondblclick=e=>{
    if(scale>1)return fit()
    const r=view.getBoundingClientRect()
    zoomAt(2,(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)
  }
  const gesture=()=>{
    const [a,b=a]=pts.values()
    return [(a.x+b.x)/2,(a.y+b.y)/2,Math.hypot(b.x-a.x,b.y-a.y)]
  }
  view.onpointerdown=e=>{
    if(e.button!==0||pts.size>=2)return
    moved=!!pts.size
    pts.set(e.pointerId,{x:e.clientX,y:e.clientY})
    e.target.setPointerCapture(e.pointerId)
  }
  view.onpointermove=e=>{
    if(!pts.has(e.pointerId))return
    const [u,v,d]=gesture()
    if(!moved&&Math.hypot(e.clientX-u,e.clientY-v)<4)return
    pts.set(e.pointerId,{x:e.clientX,y:e.clientY})
    const [U,V,D]=gesture(),r=view.getBoundingClientRect()
    moved=true;view.classList.add('panning')
    x+=(U-u)/r.width;y+=(V-v)/r.height
    zoomAt(d&&D?D/d:1,(U-r.left)/r.width,(V-r.top)/r.height)
  }
  view.onpointerup=view.onpointercancel=view.onlostpointercapture=e=>{
    pts.delete(e.pointerId)
    if(!pts.size)view.classList.remove('panning')
  }
  view.addEventListener('click',e=>{
    if(moved&&e.detail){e.preventDefault();e.stopPropagation()}
  },true)
  root.addEventListener('click',e=>{
    if(e.target.closest('#study-section button[aria-pressed],.kPlanes button,.eProjections button')){
      fit();side.scrollTop=0
      if(compact.matches)setPanel(false)
    }
    if(compact.matches&&e.target.closest('.roomObjects button'))setPanel(false)
    const control=e.target.closest('.kBoard button[aria-pressed]')
    if(control&&control.parentElement.scrollWidth>control.parentElement.clientWidth)
      control.scrollIntoView({block:'nearest',inline:'nearest'})
  })
  const mq=()=>setPanel(!compact.matches)
  compact.addEventListener('change',mq)
  const canvasBack=find('[data-canvas-back]')
  canvasBack.onpointerdown=e=>e.stopPropagation()
  btn('canvas-back',back)
  const resizing=new ResizeObserver(fitAroundBack)
  resizing.observe(view)
  resizing.observe(canvasBack)
  const redrawing=new MutationObserver(fitAroundBack)
  redrawing.observe(canvas,{childList:true})
  modal.releaseStudy?.()
  canvasBack.dataset.up=''
  canvasBack.title=returnTo?'Назад к чертежу (Esc)':'Закрыть чертёж (Esc)'
  canvasBack.setAttribute('aria-keyshortcuts','Escape Alt+ArrowLeft')
  function back(){
    const finder=document.querySelector('.fFinder[open]')
    if(finder)finder.close()
    else if(closeMenu(true))return
    else if(root.classList.contains('focusSheet'))expand()
    else if(compact.matches&&root.classList.contains('showPanel')){setPanel(false);panel.focus()}
    else if(root.studyUp)root.studyUp()
    else if(returnTo)returnTo()
    else modal.close()
  }
  // После перерисовки фокус может оказаться на body. Повторный cancel у dialog
  // бывает неотменяемым, поэтому для клавиатуры обрабатываем сам Escape.
  const key=e=>{
    if(!modal.open||e.defaultPrevented||document.querySelector('.fFinder[open]'))return
    if(e.key==='Escape'&&e.target.closest?.('.productWidget'))return
    if(e.key!=='Escape'&&e.key!=='BrowserBack'&&!(e.altKey&&e.key==='ArrowLeft'))return
    e.preventDefault()
    e.stopPropagation()
    if(!e.repeat)back()
  }
  const cancel=e=>{e.preventDefault();back()}
  modal.addEventListener('cancel',cancel)
  const unbind=drawingHistory(root,back)
  document.addEventListener('keydown',key,true)
  modal.releaseStudy=event=>{
    // Событие close приходит асинхронно, когда в этом же dialog уже может быть новый чертёж.
    if(event&&modal.open)return
    unbind()
    resizing.disconnect()
    redrawing.disconnect()
    root.dispatchEvent(new Event('release-study'))
    document.removeEventListener('keydown',key,true)
    compact.removeEventListener('change',mq)
    modal.removeEventListener('cancel',cancel)
    modal.removeEventListener('close',modal.releaseStudy)
    modal.releaseStudy=null
  }
  modal.addEventListener('close',modal.releaseStudy)
  fit()
  fit.panel=setPanel
  return fit
}

// Отдельные рисунки печатного альбома.
function openAlbumPage(id,title,current=0,back=null){
  const sheet=makeAlbum(revisions[5]).getElementById(id)
  const figures=Array.from(sheet.querySelectorAll('svg'),svg=>{
    const block=svg.parentElement.parentElement
    const heading=svg.parentElement.previousElementSibling
    return {svg,name:heading?.matches('h2,h3')?heading.textContent:svg.getAttribute('aria-label')||title,
      notes:[...block.querySelectorAll(':scope>p')].map(p=>p.textContent)}
  })
  const url=new URL('storage06.html?sheet='+id,document.baseURI).href
  const {find,fit,canvas,caption}=openStudy(title,{
    kind:'figureStudy',back,
    files:`<a class="fSheet" href="${esc(url)}" target="_blank" rel="noopener">Лист A3 ↗</a>`,
    board:`<div class="kPicker"><button data-prev aria-label="Предыдущая иллюстрация">‹</button>
        <select aria-label="Иллюстрация">${figures.map((f,i)=>'<option>'+(i+1)+' · '+esc(f.name)+'</option>').join('')}</select>
        <button data-next aria-label="Следующая иллюстрация">›</button></div>`,
    side:'<div class="kNotes"></div>'
  })
  const select=find('.kPicker select')
  function render(i){
    current=(i+figures.length)%figures.length
    const f=figures[current]
    canvas.replaceChildren(document.importNode(f.svg,true))
    find('.kNotes').innerHTML='<h3>'+esc(f.name)+'</h3>'+f.notes.map(t=>'<p>'+esc(t)+'</p>').join('')
    caption.textContent=(current+1)+' из '+figures.length+' · мм'
    select.selectedIndex=current;fit()
  }
  select.onchange=()=>render(select.selectedIndex)
  find('[data-prev]').onclick=()=>render(current-1)
  find('[data-next]').onclick=()=>render(current+1)
  if(back)modal.querySelector('[data-up]').dataset.resume=''
  render(+current||0)
}
