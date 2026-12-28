'use strict'

const furnitureIcons={
  remark:'M20 15a3 3 0 0 1-3 3h-6l-6 4v-4a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3ZM7 8h8M7 12h5',
  markup:'M4 9h16M4 15h16M10 3 7 21M17 3l-3 18',
  eye:'M2 12C6 3 18 3 22 12 18 21 6 21 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  alert:'M12 3 2 21h20L12 3Zm0 6v5m0 3v1',
  axon:'M12 2 2.5 7v10l9.5 5 9.5-5V7L12 2ZM2.5 7 12 12l9.5-5M12 12v10',
  front:'M3 4h18v16H3zM12 4v16M9 10v3m6-3v3',
  side:'M6 3h12v18H6zM6 9h12M6 15h12',
  top:'M3 5h18v14H3zM3 8h18M9 8v11',
  dissect:'M4 6h16v12H4zM13 3 8 21M8 6 5 17m12-11-3 12',
  split:'M12 2 2 7l10 5 10-5-10-5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  doors:'M3 4h18v16H3zM9 4v16m6-16v16M9 12h6M3 4l6 4m12-4-6 4',
  rotate:'M6 17C-4 13 3 7 12 7s16 6 6 10m-4-3 3 3-3 3m-4-17 3 4-3 3',
  size:'M3 5v14m18-14v14M3 12h18m-14-4-4 4 4 4m10-8 4 4-4 4',
  reset:'M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7',
  link:'M9 15l6-6m-4-2 3-3a4 4 0 0 1 6 6l-3 3m-4 4-3 3a4 4 0 0 1-6-6l3-3',
  turn:'M5 10 12 17 19 10',
  guide:'M12 6q-4-3-10-2v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
  shift:'M6 4h12v16H6zM2 12h20M5 9l-3 3 3 3m14-6 3 3-3 3',
  slider:'M4 7h6m4 0h6M4 17h10m4 0h2M10 5h4v4h-4zM14 15h4v4h-4z'
}
function fIcon(name){
  return furnitureIcons[name]?'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="'+furnitureIcons[name]+'"/></svg>':studioIcon(name)
}
function fButton(action,label,glyph,on=null,text=true){
  return `<button type="button" ${action} title="${esc(label)}" aria-label="${esc(label)}"${on===null?'':' aria-pressed="'+!!on+'"'}>${glyph?fIcon(glyph):''}${text?'<span>'+esc(label)+'</span>':''}</button>`
}
const fSize=n=>furnitureSize(n).map(mm).join(' × ')
const fNorm=t=>String(t).toLowerCase().replaceAll('ё','е').replace(/[^а-яa-z0-9]+/g,' ').trim()
function fWords(node){
  return fNorm(furnitureLineage(node).map(o=>o.name).join(' ')+' '+roomName(node.room)+' '+furnitureSize(node).join(' '))
}
function fFind(list,query){
  const terms=fNorm(query).split(' ')
  return list.filter(n=>{
    const words=fWords(n)
    return terms.every(t=>words.includes(t))
  }).sort((a,b)=>Number(fNorm(b.name).includes(terms.join(' ')))-Number(fNorm(a.name).includes(terms.join(' '))))
}
function furnitureLocate(item){
  if(!item)return
  modal.close()
  mode('pick');select(null);reveal(item);focus(item);select(item)
  main.classList.remove('show')
}

// Встроенный поиск открыт и на листах комнат, и на контекстных схемах.
function drawingSwitcher(root){
  const trigger=document.createElement('button')
  trigger.className='drawingPick'
  trigger.innerHTML=studioIcon('search')+'<span>Сменить объект</span>'
  trigger.title='Найти и открыть чертёж'
  trigger.setAttribute('aria-label','Сменить объект')
  trigger.setAttribute('aria-haspopup','dialog')
  $('close').before(trigger)
  trigger.onclick=()=>{
    const unfolded=root.dataset.unit==='sofa'?root.dataset.unfolded==='true':extended
    const sample=root.sample
    const catalog=sample?.catalog||furnitureCatalog(unfolded===extended?objects:layout06(revisions[5],unfolded))
    const finder=document.createElement('dialog')
    finder.className='fFinder'
    finder.setAttribute('aria-label','Выбрать чертёж')
    finder.innerHTML=`<div class="fFindHead">${studioIcon('search')}<input type="search" placeholder="Предмет, деталь или размер" aria-label="Найти объект" autocomplete="off">${fButton('data-cancel','Закрыть поиск','close',null,false)}</div>
      <div class="fFindFilter"><select aria-label="Помещение"><option value="">Вся квартира</option>${rooms.map(([id,label])=>'<option value="'+id+'">'+label+'</option>').join('')}<option value="0">Стены и проёмы</option></select><small></small></div>
      <div class="fFindScope" role="group" aria-label="Какие объекты искать">
        <button data-scope="groups">Комплекты</button><button data-scope="items">Предметы</button><button data-scope="parts">Детали</button>
      </div><div class="fResults"></div>`
    document.body.append(finder)
    const search=finder.querySelector('input'),filter=finder.querySelector('select'),results=finder.querySelector('.fResults')
    if(sample){
      filter.hidden=true
      finder.querySelector('.fFindScope').hidden=true
    }
    let scope=sample?'':'groups'
    function show(){
      const q=search.value.trim()
      const sets={groups:catalog.roots.filter(n=>!n.item),items:[...catalog.byItem.values()],parts:[...catalog.nodes.values()].filter(n=>n.parent&&!n.item)}
      const source=scope?sets[scope]:[...catalog.nodes.values()]
      for(const b of finder.querySelectorAll('[data-scope]'))b.setAttribute('aria-pressed',b.dataset.scope===scope)
      const found=source.filter(n=>!filter.value||n.room===+filter.value)
      const matches=q?fFind(found,q):found
      finder.querySelector('small').textContent=(q?'Найдено':'Всего')+' · '+matches.length
      results.innerHTML=matches.map(n=>{
        const title=[sample?'Образец':roomName(n.room),...furnitureLineage(n).slice(0,-1).map(p=>p.name)].join(' / ')
        return `<button data-jump="${n.id}">${fIcon(n.children?.length?'axon':'side')}<span><b>${esc(n.name)}</b><small>${esc(title)}</small></span><em>${fSize(n)}</em></button>`
      }).join('')||'<p>Ничего не найдено. Измените запрос или выберите другую комнату.</p>'
      results.scrollTop=0
    }
    search.oninput=()=>{scope=search.value||sample?'':'groups';show()}
    filter.onchange=()=>{
      if(!search.value&&filter.value&&!catalog.roots.some(n=>!n.item&&n.room===+filter.value))scope='items'
      show()
    }
    finder.onkeydown=e=>{
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        if(e.target===filter)return
        e.preventDefault()
        const next=e.key==='ArrowDown'?e.target===search?results.firstElementChild:e.target.nextElementSibling:e.target.previousElementSibling
        if(next?.matches('button[data-jump]'))next.focus()
        else search.focus()
      }else if(e.target===search&&e.key==='Enter')results.querySelector('button')?.click()
    }
    finder.onclick=e=>{
      const b=e.target.closest('button')
      if(b?.dataset.scope){scope=b.dataset.scope;show();return}
      if(e.target===finder||b)finder.close()
      if(sample&&b?.dataset.jump)return sample.choose(catalog.nodes.get(b.dataset.jump))
      if(b?.dataset.jump)openFurniture(b.dataset.jump,{unfolded:b.dataset.jump.startsWith('sofa')?unfolded:extended})
    }
    finder.onclose=()=>finder.remove()
    show();finder.showModal();search.focus()
  }
}
function furnitureRows(nodes,{visible,expanded,highlight,lens,spread}){
  const kitchen=nodes[0]?.parent?.key==='kitchen'
  let last
  return nodes.map((n,i)=>{
    const selected=highlight===n.id,show=expanded.has(n.id)
    let heading=''
    if(kitchen){
      const tier=n.module?.tier
      const name=tier==='base'?'Нижний ряд':tier==='upper'?'Навесные шкафы':tier?'Пенал и холодильник':'Столешница, приборы и свет'
      if(last!==name)heading='<h4 class="fKicker">'+name+'</h4>'
      last=name
    }
    return heading+`<div class="fRow${selected?' selected':''}">
      <input type="checkbox" aria-label="Показать ${esc(n.name)}" data-visible="${n.id}" ${visible.has(n.id)?'checked':''}${visible.size===1&&visible.has(n.id)?' disabled':''}>
      <button data-row="${n.id}" aria-expanded="${show}">${spread||lens==='markup'?'<em>'+(i+1)+'</em>':''}<span><b>${esc(n.name)}</b><small>${fSize(n)}</small></span>${fIcon('turn')}</button>
      <div class="fRowActions" ${show?'':'hidden'}>
        ${fButton('data-highlight="'+n.id+'"',selected?'Снять выделение':'Выделить','pin',selected)}
        ${fButton('data-pick="'+n.id+'"','Подробнее','go')}
      </div></div>`
  }).join('')
}
function furnitureExport(root,node,visible,csv){
  const members=node.children?.length?node.children.filter(x=>visible.has(x.id)):[node]
  const parts=members.flatMap(n=>furnitureLeaves(n).map(p=>[
    node===n?1:node.children.indexOf(n)+1,furnitureLineage(p).slice(0,-1).map(a=>a.name).join(' / '),p.name,...furnitureSize(p)
  ]))
  const headers=['Поз.','Узел','Деталь','Ширина, мм','Глубина, мм','Высота, мм']
  if(csv){
    const rows=[headers,...parts].map(row=>row.map(c=>'"'+String(c).replaceAll('"','""')+'"').join(';')).join('\r\n')
    return studyDownload('\uFEFF'+rows,'4С-'+node.name+'.csv','text/csv;charset=utf-8')
  }
  const guide=furnitureGuide(node)
  const clashes=members.flatMap(furnitureLeaves).filter(n=>n.conflicts?.length)
  const warning=clashes.map(n=>n.parent.name+' — '+n.conflicts.map(hit=>hit.item.name).join(', ')).join('. ')
  const titlePath=furnitureLineage(node).map(n=>n.name).join(' / ')
  const pages=['Объём','Спереди','Сбоку','Сверху'].map((title,i)=>({
    title:titlePath+' · '+title,sub:['Наружные размеры в сборе, мм. '+guide.why,guide.how,guide.check,'Ориентация как на общем плане квартиры. Наружные размеры в мм.'+(warning?' Проверить ход створок около светильников. '+warning:'')][i],
    body:furnitureDrawing(node,{projection:['axon','front','side','top'][i],visible})
  }))
  if(node.key==='corridor'&&members.length===node.children.length){
    const platform=members.find(n=>n.kind==='platform')
    pages.push({title:titlePath+' · без фасадов',sub:'Штанга на +1 980 мм. Открытая полка 656 × 300 × 16 мм. От верха полки до дна бельевого шкафа 150 мм.',
      body:furnitureDrawing(node,{projection:'front',open:true})},
      {title:titlePath+' · пример хранения',sub:'Вид от спальни. Одежда, стопки белья и короба показаны для примерки и в ведомость не входят.',
        body:corridorFace(node)},
      {title:titlePath+' · выкат на '+platform.travel+' мм',sub:furnitureGuide(platform).how+' Настил 16 мм и ролики 14 мм показаны условно. Проход при полном выкате 630 мм.',
        body:furnitureDrawing(node,{travel:platform.id})})
  }
  if(members.length>1){
    pages.push({title:titlePath+' · сборка',sub:'Номера соответствуют позициям ведомости. '+guide.how,
      body:furnitureDrawing(node,{spread:true,visible})})
  }
  const tr=(row,tag='td')=>'<tr>'+row.map(c=>'<'+tag+'>'+esc(c)+'</'+tag+'>').join('')+'</tr>'
  for(let i=0;i<parts.length;i+=16){
    pages.push({title:titlePath+' · состав',sub:'Эскизная ведомость наружных размеров. Не использовать как карту раскроя. '+guide.check,
      body:'<table>'+tr(headers,'th')+parts.slice(i,i+16).map(r=>tr(r)).join('')+'</table>'})
  }
  printSheets(root,pages)
}


function furnitureSwingPreview(door,progress){
  const [w,d]=furnitureSize(door),unit=w/24
  const left=door.hinge==='left',pivot=left?d/2:w-d/2
  const turn=furnitureHinge(door,progress*90)
  const arc=Array.from({length:31},(_,i)=>furnitureHinge(door,i*3).corners[left?1:0])
  const minX=Math.min(-unit*2,...door.conflicts.map(c=>c.cx-c.radius-unit))
  const maxX=Math.max(w+unit*2,...door.conflicts.map(c=>c.cx+c.radius+unit))
  const front=Math.min(-w-unit,...door.conflicts.map(c=>c.cy-c.radius-unit))
  const back=Math.max(unit*3,...door.conflicts.map(c=>c.cy+c.radius+unit))
  const lamps=door.conflicts.map(({cx,cy,radius})=>C(cx,cy,radius,turn.hits(cx,cy,radius)?'#ee976d':'#ffe0a9','#a86b33',unit*.12))
  const svg=kitchenSvg([minX,-back,maxX-minX,back-front].join(' '),'Условная траектория от планки до плафона',
    `<g transform="scale(1 -1)">${R(0,d,w,unit*1.35,'#dae6e1',unit*.12,'#81968b',unit*.09)}
    ${R(0,0,w,d,'#d2dcd9',0,'#677d76',unit*.08)}
    ${L('M'+pivot+' '+d/2+'L'+arc.join(' ')+'Z','#48857e',unit*.11,'#e1f0ea',unit*.35+' '+unit*.18)}
    ${lamps.join('')}<polygon points="${turn.corners.join(' ')}" stroke="#165e54" stroke-width="${unit*.14}" fill="#378779"/>${C(pivot,d/2,unit*.35,'#14544d','none',0)}</g>`)
  return svg
}

function drawerMount(drawer){
  const face=drawer.children[0],body=drawer.children[1]
  const width=furnitureSize(face)[0],outer=furnitureSize(body)[0],t=board06
  const origin=(width-outer)/2
  const opening=drawer.parent?furnitureSize(drawer.parent)[0]:width
  const margin=(opening-width)/2
  const panel=margin>0&&margin<=40?margin:drawer.load?18:board06
  const end=width-origin
  const view=kitchenSvg([-panel-8,-5,width+2*panel+16,158].join(' '),'Монтаж короба · фрагмент сверху',
    R(-panel,0,panel,142,'#dbbb8d',0,ink,2)+R(width,0,panel,142,'#dbbb8d',0,ink,2)+
    R(origin,0,outer,130,'#f4e7cf',0,'none')+R(origin,0,t,130,wood,0,ink,2)+R(end-t,0,t,130,wood,0,ink,2)+
    R(origin+t,130-t,outer-2*t,t,wood,0,ink,2)+R(0,130,width,t,green,0,ink,2)+
    [0,end].map(u=>R(u,7,origin,112,'#cd7441',1,'#874720',1)+
      L('M'+(u+origin/2)+' 15v96','#ffe9c4',3)).join('')+
    T(width/2,69,'Короб',25,ink,640))
  return '<div class="fMount">'+view+'<p>Рыжим показано место под направляющие, по '+mm(origin)+' мм с каждой стороны. Фасад внизу.</p></div>'
}


function openFurniture(id,initial={},origin=null){
  const alternate=initial.unfolded!==undefined&&initial.unfolded!==extended
  const sample=!!id?.children?.length
  const catalog=sample?furnitureIndex([id]):furnitureCatalog(alternate?layout06(revisions[5],initial.unfolded):objects)
  const target=sample?id:typeof id==='object'?catalog.byItem.get(id):furnitureNode(catalog,id)
  if(!target)return
  const unit=furnitureLineage(target)[0]
  const remarks=furnitureRemarks(unit,catalog,sample)
  const kitchen=unit.key==='kitchen',hall=unit.key==='entry',cats=unit.key==='cats'
  const tabs={drawing:'Чертёж'}
  if(kitchen||hall||cats)tabs.views='Ракурсы'
  if(kitchen||hall||unit.key==='corridor')tabs.storage='Хранение'
  if(kitchen)Object.assign(tabs,{plan:'Доступ',lighting:'Свет'})
  if(hall)tabs.robot='Робот'
  if(cats)Object.assign(tabs,{levels:'Уровни',tower:'Фасад',cabin:'Рубка',route:'Маршрут'})
  if(unit.room&&!sample)tabs.room='В комнате'
  const state={unfolded:extended,tab:'drawing',node:target,visible:new Set(),dims:true,projection:'axon',yaw:26,pitch:22,
    open:false,spread:false,cut:null,travel:'',progress:1,motions:{},tool:'',section:'parts',empty:false,marks:false,
    lens:'normal',highlight:'',expanded:new Set(),draft:'',editing:null,activeRemark:null,
    camera:kitchen?1:0,level:0,plane:0,access:'all',module:catalog.modules.findIndex(o=>o.index===1),
    drawer:0,place:0,lights:[100,100,100],deck:'',roomView:'plan',turn:0,...initial}
  if(!tabs[state.tab])state.tab='drawing'
  const {root,find:get,fit,canvas,side,caption:note}=openStudy(unit.name,{
    kind:'fStudy',label:'Раздел чертежа',back:origin?.open,
    views:Object.entries(tabs).map(([k,name])=>fButton('data-fview="'+k+'"',name,null,k===state.tab)).join(''),
    tools:'<div class="fModes"></div><div class="fBar"></div>',
    files:'<div class="fFiles">'+fButton('data-kit','Комплект А3','print')+fButton('data-bill','Ведомость CSV','save')+
      (unit.sheet&&typeof planCatalog!=='undefined'&&!location.pathname.includes('/history/')?fButton('data-sheet','Лист альбома','sheets'):'')+'</div>',
    board:'<div class="fTune" hidden></div>',
    side:'<div class="fSideHead"></div><div class="fSideBody"></div>'
  })
  root.dataset.unit=unit.key
  root.dataset.unfolded=state.unfolded
  if(sample)root.sample={catalog,choose}
  canvas.insertAdjacentHTML('afterend','<div class="fHover" hidden></div>')
  const up=get('[data-canvas-back]')
  const crumbs=document.createElement('div')
  crumbs.className='fCrumbs'
  crumbs.setAttribute('role','navigation')
  crumbs.setAttribute('aria-label','Путь чертежа')
  $('title').before(crumbs)
  const compact=()=>matchMedia('(max-width:960px)').matches
  if(!sample)get('#study-section').insertAdjacentHTML('beforeend',fButton('data-locate','На плане','pin'))
  const all=()=>state.node.children?.length?state.node.children:[state.node]
  const shown=()=>all().filter(n=>state.visible.has(n.id))
  const firstItem=n=>n.item||n.children?.map(firstItem).find(Boolean)
  const owner=n=>furnitureLineage(n).find(p=>p.item)?.item||firstItem(n)
  const labels={axon:'Объём',front:'Спереди',side:'Сбоку',top:'Сверху'}
  get('.fProjections').innerHTML=Object.entries(labels).map(([key,name])=>fButton('data-proj="'+key+'"',name,key)).join('')
  const ctx={state,catalog,unit,owner,kitchen,hall,cats}
  const hover=get('.fHover')
  const markerList=kitchen?kitchenPoints.map(({x,y,z,name},i)=>({box:[x,y,z,x,y,z],label:name,number:i+1})):
    hall?entryPoints.map(([name,label,,,edge],i)=>{
      const b=objects.find(o=>o.name===name).box
      const z=pointHeight(b,edge)
      return {box:[b[0],b[1],z,b[3],b[4],z],label,number:i+1}
    }):[]
  const enabled=new Set(markerList.map(p=>p.number))
  function availablePoints(){
    return markerList.filter(({box})=>shown().some(({box:[x,,z,X,,Z]})=>x<=box[0]&&box[0]<X&&box[2]>=z-20&&box[2]<=Z+20))
  }
  function selectNode(n){
    state.node=n
    state.visible=new Set(all().map(p=>p.id))
    state.motions={};state.highlight='';state.expanded=new Set()
    state.roomFocus='';state.draft='';state.editing=null;state.activeRemark=null
    state.travel='';state.open=false;state.spread=false;state.cut=null;state.tool='';state.progress=1;state.marks=false
    state.section=n.children?.length?'parts':'facts'
    const module=furnitureLineage(n).find(p=>p.module)?.module||
      (kitchen&&n!==unit&&catalog.modules.find(m=>m.bodies.some(b=>b.item===owner(n))))
    if(module){
      state.module=catalog.modules.indexOf(module)
      const drawer=furnitureLineage(n).find(p=>p.load)
      state.opened=drawer?.load
      state.place=drawer?module.spaces.indexOf(drawer.load):0
    }
    if(hall){
      const item=owner(n)
      state.drawer=item?.kind==='shoeDrawer'?3:item?.kind==='robotKit'?4:item?.name==='С3 · ящик для мелочей'?5:0
    }
  }
  function choose(n){
    if(!n)return
    state.tab='drawing'
    selectNode(n)
    if(compact())fit.panel(false)
    render(true)
  }
  function fitPath(){
    const trail=crumbs.querySelector('.fTrail')
    if(trail)crumbs.classList.toggle('short',trail.scrollWidth>crumbs.clientWidth)
  }
  function navigation(){
    const n=state.node
    if(crumbs.dataset.node===n.id)return
    crumbs.dataset.node=n.id
    const path=furnitureLineage(n)
    if(origin)path.unshift({id:'@room',name:origin.name})
    root.studyUp=n.parent?()=>choose(n.parent):null
    const parent=path.at(-2)
    up.title=parent?'Назад · '+parent.name+' (Esc)':'Закрыть чертёж (Esc)'
    if(!parent){crumbs.replaceChildren();return}
    const parents=path.slice(0,-1).map(o=>fButton('data-pick="'+o.id+'"',o.name,null)+fIcon('go')).join('')
    const options=path.map(o=>'<option value="'+o.id+'"'+(o===n?' selected':'')+'>'+esc(o.name)+'</option>').join('')
    crumbs.innerHTML=`<div class="fTrail">${parents}<b aria-current="page">${esc(n.name)}</b></div>
      <label class="fPath"><span><small>${esc(parent.name)}</small><b>${esc(n.name)}</b></span>${fIcon('turn')}
        <select aria-label="Уровень чертежа">${options}</select></label>`
    fitPath()
  }
  function follow(key){
    if(key==='@room')return origin.open()
    choose(catalog.nodes.get(key))
    up.focus({preventScroll:true})
  }
  crumbs.onclick=e=>{
    const pick=e.target.closest('[data-pick]')
    if(pick)follow(pick.dataset.pick)
  }
  crumbs.onchange=e=>follow(e.target.value)
  function siblings(n){
    const list=n.parent?.children
    if(!list||list.length<2)return ''
    return '<div class="fStep" role="group" aria-label="Соседние объекты">'+
      fButton('data-step="-1"','Предыдущий объект','back',null,false)+
      '<small>'+(list.indexOf(n)+1)+' / '+list.length+'</small>'+fButton('data-step="1"','Следующий объект','go',null,false)+'</div>'
  }
  function reach(o){
    return o.kind==='slide'?furnitureSlideReach(o):o.travel
  }
  const openCount=()=>Object.values(state.motions).filter(Boolean).length
  function showBranch(id){
    const branch=all().find(n=>id===n.id||id.startsWith(n.id+'/'))
    if(branch)state.visible.add(branch.id)
  }
  function motionName(o){
    const path=furnitureLineage(o)
    const group=o.hinge?o.parent:path.find(n=>n.module)||o.parent
    return (group&&group!==state.node&&group!==unit?group.name+' · ':'')+o.name
  }
  function motionText(o){
    return o.hinge&&o.kind!=='slide'?'Створка · '+Math.round(state.progress*90)+'°':(o.hinge?'Сдвиг ':'Вылет ')+mm(reach(o)*state.progress)+' мм'
  }
  function cutLength(){
    const [w,d,h]=furnitureSize({box:shown().length===all().length?state.node.box:bounds(shown().map(n=>n.box)),side:state.node.side})
    return state.projection==='top'?h:state.projection==='side'?w:d
  }
  function adjust(){
    const s=state
    const tool=get('.fTune')
    const slider=(name,label,value,min,max,suffix)=>`<label>${label}<input type="range" aria-label="${label}" data-adjust="${name}" min="${min}" max="${max}" value="${value}"><output>${value}${suffix}</output></label>`
    let html=''
    if(s.tool==='rotate'&&s.tab==='drawing')html=slider('yaw','Поворот',s.yaw,-180,180,'°')+slider('pitch','Наклон',s.pitch,4,78,'°')+fButton('data-neutral','Исходный угол','reset',null,false)
    if(s.cut!==null){
      const max=cutLength()
      html+=slider('cut',s.projection==='top'?'Сверху':s.projection==='side'?'Справа':'От фасада',Math.min(max-1,Math.round(s.cut*max/100)),0,max-1,' мм')
    }
    if(s.travel){
      const n=catalog.nodes.get(s.travel)
      const active=Object.keys(s.motions)
      if(active.length>1)html+='<select aria-label="Регулировать открывание" data-active-motion>'+active.map(id=>
        '<option value="'+id+'"'+(id===s.travel?' selected':'')+'>'+esc(motionName(catalog.nodes.get(id)))+'</option>').join('')+'</select>'
      html+=(reach(n)?slider('travel',n.hinge?'Сдвиг':'Вылет',Math.round(reach(n)*s.progress),0,reach(n),' мм'):slider('travel',n.hinge==='left'?'Петли слева':'Петли справа',Math.round(s.progress*90),0,90,'°'))+fButton('data-close-active','Закрыть','close',null,false)
    }
    if(s.tool==='points')html=availablePoints().map(({number,label})=>`<label><input type="checkbox" data-point="${number}" ${enabled.has(number)?'checked':''}>${number} · ${label}</label>`).join('')
    tool.innerHTML=html
    tool.hidden=!html
  }
  function geometryMenu(){
    const s=state
    const count=remarks.list(s.node).length
    const lenses={normal:['Обзор','eye'],markup:['Разметка','markup'],remarks:['Замечания','remark']}
    get('.fLenses').innerHTML=Object.entries(lenses).map(([id,[name,glyph]])=>
      `<button data-lens="${id}" aria-pressed="${id===s.lens}">${fIcon(glyph)}${name}${id==='remarks'&&count?'<em>'+count+'</em>':''}</button>`).join('')
    const label=(menu,name,glyph)=>{
      const b=get('[data-menu="'+menu+'"]')
      b.innerHTML=fIcon(glyph)+'<span>'+esc(name)+'</span>'
      b.title=(menu==='lens'?'Линза':'Проекция')+' · '+name
      b.setAttribute('aria-label',b.title)
    }
    label('lens',...lenses[s.lens])
    label('projection',labels[s.projection],s.projection)
    const leaves=shown().flatMap(furnitureLeaves)
    const doors=leaves.some(o=>['door','drawerFace','greenDoor','mirrorDoor','slide','service'].includes(o.kind))&&leaves.length>1
    const switches=[
      ['rotate','Поворот','rotate',s.tool==='rotate'],
      ['dims',s.lens==='markup'?'Размерные линии':'Размеры','size',s.dims&&!s.spread],
      ...(doors?[['open','Снять фасады','doors',s.open]]:[]),
      ['cut','Разрез','dissect',s.cut!==null],
      ...(shown().length>1?[['spread','Разнести детали','split',s.spread]]:[]),
      ...(availablePoints().length?[['marks','Точки','pin',s.marks]]:[])
    ]
    for(const b of root.querySelectorAll('[data-proj]'))b.setAttribute('aria-pressed',b.dataset.proj===s.projection)
    get('.fModes').innerHTML=switches.map(([key,name,icon,on])=>fButton('data-mode="'+key+'"',name,icon,on)).join('')
    adjust()
  }
  let narrow,stacked
  function paint(){
    const s=state
    narrow=canvas.clientWidth<620
    stacked=narrow&&canvas.clientHeight>canvas.clientWidth
    hover.hidden=true
    const marks=s.marks?availablePoints().filter(p=>enabled.has(p.number)):[]
    const sheet=furnitureDrawing(s.node,{...s,fixedAxon:true,markers:marks,compact:narrow,stacked,remarks:s.lens==='remarks'?remarks.list(s.node):[]})
    canvas.innerHTML=sheet
    if(s.lens==='remarks'){
      for(const b of side.querySelectorAll('[data-note]'))
        b.classList.toggle('missing',!canvas.querySelector('[data-remark="'+b.dataset.note+'"]'))
    }
    const pose=s.spread?'Детали разнесены':s.travel?motionText(catalog.nodes.get(s.travel)):
      s.cut!==null?'Срез · '+mm(s.cut*cutLength()/100)+' мм':s.open?'Без фасадов':s.projection==='top'?'Как на плане':labels[s.projection]
    const selected=s.lens==='markup'&&canvas.querySelector('[data-highlighted]')?catalog.nodes.get(s.highlight)?.name:''
    const caption=[selected,pose,openCount()>1?'Открыто · '+openCount():'',s.projection==='axon'?s.yaw+'° / '+s.pitch+'°':'',s.dims&&!s.spread?'мм':''].filter(Boolean).join(' · ')
    note.textContent=caption
    root.dataset.drawingId=s.node.id+'-'+s.projection
    root.dataset.figure=(s.node===unit?'':furnitureLineage(s.node).slice(1).map(p=>p.name).join(' / ')+' · ')+caption+(unit.key==='sofa'?s.unfolded?' · На двоих':' · Собран':'')
    root.dataset.selection=shown().length===all().length?'':shown().map(n=>n.name).join(', ')
  }
  function sidePanel(){
    const n=state.node
    const nodes=shown(),partial=nodes.length!==all().length
    const dimensions=partial?furnitureSize({box:bounds(nodes.map(n=>n.box)),side:n.side}):furnitureSize(n)
    const current=partial?'Выбрано · '+nodes.length:n.name
    const moving=[...catalog.nodes.values()].filter(p=>(p.travel||p.hinge)&&(p===n||n.id.startsWith(p.id+'/')||nodes.some(b=>p===b||p.id.startsWith(b.id+'/'))))
    const items=remarks.list(n)
    const sections=[]
    if(n.children?.length)sections.push(['parts','Состав','items'])
    sections.push(['facts','Характеристики','guide'])
    if(moving.length)sections.push(['opening','Открывание','doors'])
    sections.push(['remarks','Замечания','remark'])
    if(!sections.some(([key])=>key===state.section))state.section=sections[0][0]
    const section=state.lens==='remarks'?'remarks':state.section
    const step=siblings(n)
    get('.fSideHead').innerHTML=`${step?`<div class="fTitle"><h3>${esc(n.name)}</h3>${step}</div>`:''}
      <div class="fSeg" role="group" aria-label="Сведения об объекте">${sections.map(([key,name,icon])=>
        `<button data-info="${key}" aria-pressed="${section===key}">${fIcon(icon)}${name}${key==='remarks'&&items.length?'<em>'+items.length+'</em>':''}</button>`).join('')}</div>`
    const body=get('.fSideBody')
    if(section==='remarks'){
      body.innerHTML=remarks.panel(n,items,state)
    }else if(section==='parts'){
      body.innerHTML=`<div class="fCount"><b>Элементы · ${nodes.length} из ${all().length}</b><button data-all ${partial?'':'disabled'}>Показать все</button></div>
        <div class="fList">${furnitureRows(all(),state)}</div>`+
        (n.key==='corridor'?fButton('data-load-view','Посмотреть наполнение','layers')+fButton('data-rollout','Проверить выкат лотка','shift'):'')+
        (nodes.flatMap(furnitureLeaves).some(p=>p.shift)?fButton('data-loft-study','Купе · проверить доступ','doors'):'')
    }else if(section==='opening'){
      body.innerHTML=openingPanel(moving)
    }else{
      const status=state.spread?'В сборе':state.travel?'В закрытом виде':partial?'По крайним граням':n===unit&&n.children?.length?'Габарит комплекта':n.kind==='drawer'?'Вместе с фасадом':'Внешний размер'
      const summary=dimensions.map((d,i)=>'<div><small>'+['Ширина','Глубина','Высота'][i]+'</small><b>'+mm(d)+'</b></div>').join('')
      body.innerHTML=`<div class="fKicker">${status} · мм</div><div class="fStats">${summary}</div>${guide(n)}
        ${unit.key==='sofa'?fButton('data-sofa',state.unfolded?'Собрать диван':'Разложить диван','shift'):''}
        ${unit.room===7?fButton('data-pipes','Трубы и доступ','slider'):''}`
    }
  }
  function guide(n){
    const facts=furnitureGuide(n)
    const drawer=furnitureLineage(n).find(o=>o.kind==='drawer')
    const joints=furnitureJoints(n)
    const contacts=joints.length?'<div class="fJoints"><h4>Соседние грани</h4><p>Выберите, чтобы увидеть две детали вместе.</p>'+
      joints.map(({node,where})=>fButton('data-joint="'+node.id+'"',where+' · '+node.name,'layers')).join('')+'</div>':''
    return `<div class="fGuide"><h4>Назначение</h4><p>${esc(facts.why)}</p>
      <h4>Как собрать и использовать</h4><p>${esc(facts.how)}</p>${drawer?drawerMount(drawer):''}${contacts}</div>`
  }
  function openingPanel(moving){
    const hinge=catalog.nodes.get(state.travel)
    const total=openCount()
    let action=`<div class="fMechanisms"><div class="fCount"><b>Открыто · ${total} из ${moving.length}</b>
        <button data-close-all ${total?'':'disabled'}>Закрыть все</button></div>
        <p>Можно открыть несколько элементов. Ползунок регулирует выбранный.</p>
        ${moving.map(part=>{
          const active=!!state.motions[part.id]
          const length=reach(part)
          const value=Math.round((length||90)*(state.motions[part.id]??1))+(length?' мм':'°')
          return `<button data-motion="${part.id}" aria-pressed="${active}">${fIcon(part.hinge?'doors':'shift')}
            <span>${esc(motionName(part))}<small>${value}</small></span><i></i></button>`
        }).join('')}</div>`
    if(state.travel){
      action+='<small>На чертеже показан габарит с открытой частью. Сверьте ход по выбранной фурнитуре.</small>'
      if(tabs.room)action+=fButton('data-inspect','Проверить в комнате','rooms')
    }
    if(hinge?.conflicts){
      const warning=hinge.conflicts.length?'Оранжевым показан плафон. Проверьте сторону открывания, ось петли и зазор при движении.':'Петли показаны условно. Сверьте дугу с соседними фасадами и стеной.'
      action+='<div class="fSwing">'+furnitureSwingPreview(hinge,state.progress)+'</div><small>'+warning+'</small>'
    }
    return '<div class="fButtons">'+action+'</div>'
  }
  function showPassage({remaining,hit,travel}){
    let status=get('[data-passage]')
    if(!status){
      get('.fTune').insertAdjacentHTML('beforeend','<span data-passage role="status"></span>')
      status=get('[data-passage]')
    }
    status.textContent='Проход '+mm(remaining)+' мм'+(hit?' · Закройте дверь санузла':'')
    root.dataset.selection='Выкат '+mm(travel)+' мм · '+status.textContent
  }
  function render(reset=false){
    const drawing=state.tab==='drawing'
    root.dataset.view=state.tab
    for(const button of root.querySelectorAll('[data-fview]'))button.setAttribute('aria-pressed',state.tab===button.dataset.fview)
    navigation()
    hover.hidden=true
    get('.fSideHead').hidden=!drawing
    get('.sideTop b').textContent=state.tab==='room'?'Состав комнаты':drawing?'Панель объекта':tabs[state.tab]
    const toolbarLabel=drawing?'Инструменты':'Параметры'
    get('[data-menu=tools] span').textContent=toolbarLabel
    get('[data-menu=tools]').title=toolbarLabel
    get('[data-menu=tools]').setAttribute('aria-label',toolbarLabel)
    get('#study-tools').setAttribute('aria-label',toolbarLabel)
    if(drawing){
      get('.fBar').replaceChildren()
      geometryMenu();sidePanel();paint()
    }else{
      const scene=furnitureContext(ctx)
      if(state.tab==='room'&&state.travel)adjust()
      else get('.fTune').hidden=true
      get('.fBar').innerHTML=scene.controls
      get('.fSideBody').innerHTML=scene.info
      canvas.innerHTML=scene.svg
      note.textContent=scene.caption
      root.dataset.drawingId=state.node.id+'-'+state.tab
      root.dataset.figure=scene.caption
      root.dataset.selection=''
      if(scene.clearance)showPassage(scene.clearance)
      ctx.locate=scene.locate
      if(state.tab==='room'){
        bindRoomTree(root,ctx.room,state,(node,detail)=>{
          if(detail)return furnitureLineage(node)[0]===unit?choose(node):openFurniture(node.id)
          state.roomFocus=state.roomFocus===node.id?'':node.id
          render()
          if(compact())fit.panel(false)
        })
        if(state.roomFocus)ctx.locate=owner(catalog.nodes.get(state.roomFocus))
      }
    }
    if(reset){fit();side.scrollTop=0}
  }


  function syncMotion(){
    const part=catalog.nodes.get(state.travel)
    if(kitchen){
      const module=part&&furnitureLineage(part).find(n=>n.module)?.module
      if(module)state.module=catalog.modules.indexOf(module)
      state.opened=part?.kind==='cargo'?{cargo:module,travel:part.travel}:part?.load
      if(part?.load)state.place=module.spaces.indexOf(part.load)
    }else if(hall){
      state.drawer=part?Math.max(0,fEntryDrawers.indexOf(owner(part).name)):0
    }
  }
  function activate(id){
    state.travel=id||''
    state.progress=state.motions[id]??1
    syncMotion()
  }
  function move(id,progress){
    const part=catalog.nodes.get(id)
    if(part?.parent&&(state.node===part||state.node.id.startsWith(id+'/'))){
      const section=state.section
      selectNode(part.parent)
      state.section=section
    }
    const motions=state.motions
    for(const key of Object.keys(motions))if(!motions[key])delete motions[key]
    if(!id)state.motions={}
    else if(progress===0||progress==null&&id in motions)delete motions[id]
    else{
      showBranch(id)
      motions[id]=progress??1
    }
    activate(id in state.motions?id:state.travel in state.motions?state.travel:Object.keys(state.motions).at(-1))
    Object.assign(state,{cut:null,spread:false,tool:'',marks:false,open:false})
    if(id&&state.projection==='front')state.projection='axon'
    render()
    if(compact()&&state.section!=='opening')fit.panel(false)
    fit()
  }
  function changeMode(mode){
    const s=state
    if(mode==='rotate'){
      s.tool=s.tool==='rotate'?'':'rotate'
      s.projection='axon'
    }
    if(mode==='cut'||mode==='marks'||mode==='spread')s.tool=''
    if(mode==='dims'){
      s.dims=s.spread||!s.dims
      s.spread=false
    }
    if(mode==='open')s.open=!s.open
    if(mode==='spread'){
      s.spread=!s.spread
      if(s.spread){s.section='parts';s.open=false;s.projection='axon';s.cut=null;s.travel='';s.marks=false}
    }
    if(mode==='cut'){
      s.cut=s.cut===null?45:null
      s.spread=false;s.travel=''
    }
    if(mode==='marks'){
      s.marks=!s.marks
      if(s.marks){s.tool='points';s.spread=false}
    }
    if(s.tool==='points'){s.cut=null;s.travel=''}
    if(s.tool==='rotate'||mode==='cut'||mode==='spread')s.marks=false
    if(s.travel&&s.open)s.travel=''
    if(!s.travel)s.motions={}
    if((s.spread||s.marks)&&s.lens==='remarks'){s.lens='normal';s.highlight=''}
    if(mode!=='dims')syncMotion()
    render()
  }
  function showContext(tab){
    state.tab=tab
    if(compact())fit.panel(false)
    render(true)
  }
  root.oninput=e=>{
    if('draft' in e.target.dataset){
      state.draft=e.target.value
      get('[data-save-note]').disabled=!state.draft.trim()
      return
    }
    const name=e.target.dataset.adjust
    if(!name)return
    const value=e.target.valueAsNumber
    let suffix='°'
    if(name==='cut'){
      suffix=' мм'
      state.cut=100*value/cutLength()
    }else if(name==='travel'){
      const part=catalog.nodes.get(state.travel)
      const length=reach(part)
      if(length)suffix=' мм'
      const wasOpen=!!state.progress
      state.progress=value/(length||90)
      state.motions[state.travel]=state.progress
      if(state.tab==='drawing'){
        if(wasOpen!==!!value)sidePanel()
        const readout=get('[data-motion="'+state.travel+'"] small')
        if(readout)readout.textContent=value+suffix
        if(part.conflicts&&get('.fSwing'))get('.fSwing').innerHTML=furnitureSwingPreview(part,state.progress)
      }
    }else state[name]=value
    e.target.nextElementSibling.textContent=value+suffix
    if(state.tab==='room'){
      const scene=furnitureContext(ctx)
      canvas.innerHTML=scene.svg
      if(scene.clearance)showPassage(scene.clearance)
      get('.fSideBody p').textContent=scene.message
    }else paint()
  }
  root.onchange=e=>{
    const d=e.target.dataset
    if(d.visible){
      if(e.target.checked)state.visible.add(d.visible)
      else if(state.visible.size>1)state.visible.delete(d.visible)
      if(!e.target.checked){
        if(state.highlight===d.visible||state.highlight.startsWith(d.visible+'/'))state.highlight=''
        for(const id of Object.keys(state.motions))if(id===d.visible||id.startsWith(d.visible+'/'))delete state.motions[id]
        if(!(state.travel in state.motions))activate(Object.keys(state.motions).at(-1))
        if(!state.travel)state.section='parts'
      }
      state.spread=false;state.open=false
      if(!availablePoints().length){state.marks=false;state.tool=''}
      render();fit()
      get('[data-visible="'+d.visible+'"]')?.focus({preventScroll:true})
    }
    if(d.point){
      if(e.target.checked)enabled.add(+d.point)
      else enabled.delete(+d.point)
      paint()
    }
    if('activeMotion' in d){
      activate(e.target.value)
      render()
      get('[data-active-motion]')?.focus({preventScroll:true})
    }
    if('extra' in d)changeExtra(e.target.dataset.extra,e.target.value)
  }
  function changeExtra(key,value){
    const next=furnitureAction(ctx,key,value)
    if(next)return furnitureLineage(next)[0]===unit?choose(next):openFurniture(next.id)
    if(key==='bay')selectNode([unit,...unit.children][+value])
    if(kitchen&&['module','box','place'].includes(key)){
      const {opened,place,module}=state
      selectNode(kitchenSectionNode(unit,catalog.modules[module]))
      Object.assign(state,{opened,place})
      const moving=opened?.cargo?o=>o.kind==='cargo':o=>o.load&&o.load===opened
      const part=opened&&[...catalog.nodes.values()].find(moving)
      state.travel=part?.id||''
      if(state.travel)state.motions[state.travel]=1
    }
    if(hall&&key==='drawer'){
      const drawer=state.drawer
      const o=objects.find(o=>o.name===fEntryDrawers[drawer])
      const item=catalog.byItem.get(o)
      selectNode(item?.parent||unit)
      state.drawer=drawer
      state.travel=(item?.travel?item:item?.children.find(c=>c.travel))?.id||''
      if(state.travel)state.motions[state.travel]=1
    }
    render(true)
    if(compact()&&key!=='lamp')fit.panel(false)
  }
  function setLens(lens,fromPanel=false){
    if(state.lens==='remarks'&&lens!=='remarks')state.highlight=''
    state.lens=lens
    state.activeRemark=null
    if(lens!=='normal'){
      if(lens==='markup')state.section='parts'
      state.marks=false
      if(state.tool==='points')state.tool=''
    }
    if(lens==='remarks')state.spread=false
    if(lens==='markup')state.dims=true
    render()
    side.scrollTop=0
    fit.panel(fromPanel||!compact()||lens==='remarks')
    if(!fromPanel)get('[data-menu=lens]').focus({preventScroll:true})
  }
  function highlight(id,fromLabel){
    state.highlight=state.highlight===id?'':id
    state.visible.add(id)
    state.expanded.add(id)
    const section=catalog.nodes.get(state.highlight)?.module
    if(section&&section!==catalog.modules[state.module]){
      state.module=catalog.modules.indexOf(section)
      state.opened=null
      state.place=0
    }
    render()
    if(!fromLabel&&compact())fit.panel(false)
    if(!compact()&&root.classList.contains('showPanel')){
      get('[data-row="'+id+'"]')?.closest('.fRow')?.scrollIntoView({block:'nearest'})
    }
  }
  function markRemark(number,edit=false){
    const s=state,item=remarks.list(s.node)[number-1]
    s.highlight=item?.node.id||''
    s.activeRemark=number
    if(edit){
      s.editing=item?.index??null
      s.draft=item?.text||''
    }
    if(item){
      showBranch(item.node.id)
      s.open=false;s.cut=null
    }
    render()
    fit.panel(true)
    if(s.editing!=null&&edit){side.scrollTop=0;get('[data-draft]').focus()}
    else get('.fRemark.current')?.scrollIntoView({block:'nearest'})
  }
  function saveRemark(remove){
    const s=state
    if(remove!=null&&!confirm('Удалить это замечание?'))return
    const error=remove==null?remarks.save(s.editing,s.draft.trim()):remarks.save(remove)
    if(error){get('.fRemarks [role=status]').textContent=error;side.scrollTop=0;return}
    s.editing=null;s.draft='';s.activeRemark=null;s.highlight=''
    render()
    side.scrollTop=0
  }
  root.onclick=e=>{
    const button=e.target.closest('button,[data-remark],[data-part],[data-piece],[data-block],[data-module],[data-deck]')
    if(!button)return
    const d=button.dataset,s=state,n=s.node
    if(d.lens)return setLens(d.lens)
    if('closeAll' in d)return move('')
    if('closeActive' in d)return move(s.travel,0)
    if('inspect' in d)return showContext('room')
    if('loadView' in d)return showContext('storage')
    if('loftStudy' in d){
      const {node,...params}=s
      return openLoftStudy(()=>openFurniture(node.id,params,origin),'slide',hall)
    }
    if('rollout' in d){
      if(n!==unit)selectNode(unit)
      s.roomView='plan'
      s.roomFocus=''
      s.tab='room'
      move('corridor/platform',1)
      if(compact())fit.panel(false)
      return
    }
    if(d.fview)return showContext(d.fview)
    if('locate' in d){
      const source=s.tab==='drawing'?owner(shown()[0]):ctx.locate
      if(alternate){
        sofa(s.unfolded)
        return furnitureLocate(objects.find(o=>o.name===source?.name&&o.room===source.room))
      }
      return furnitureLocate(source||owner(n))
    }
    if(s.tab!=='drawing'){
      if(d.part&&unit.key==='corridor'&&s.tab==='storage'){
        const part=catalog.nodes.get(d.part)
        return changeExtra('bay',part===s.node?0:unit.children.indexOf(part)+1)
      }
      if(d.piece!==undefined){
        const o=s.tab==='room'?ctx.room.items[d.piece]:objects.find(p=>p.name===d.piece)
        const part=catalog.byItem.get(o)
        if(s.tab==='room'&&part){
          s.roomFocus=s.roomFocus===part.id?'':part.id
          render()
          return
        }
        if(!part)return
        return furnitureLineage(part)[0]===unit?choose(part):openFurniture(part.id)
      }
      if(d.block)return changeExtra('module',catalog.modules.findIndex(m=>m.id===d.block))
      if(d.module!==undefined)return changeExtra('module',d.module)
      if(d.deck!==undefined)return changeExtra('deck',d.deck)
      if(d.extra)return changeExtra(d.extra,button.value)
      return
    }
    if('kit' in d||'bill' in d)return furnitureExport(root,n,state.visible,'bill' in d)
    if('sheet' in d||'pipes' in d){
      const {node,opened,...params}=s
      const resume=()=>openFurniture(node.id,params,origin)
      if('pipes' in d)return openPlumbing(0,resume)
      const figure={sofa:s.unfolded?1:0,tv:2,bedroom:1,study:1,office:1,'study-closet':2,'office-closet':2,corridor:1,laundry:1,wc:1,shower:2,loggia:1}
      return openAlbumPage(unit.sheet,unit.name,figure[unit.key]||0,resume)
    }
    if('sofa' in d)return openFurniture('sofa',{unfolded:!s.unfolded,projection:s.projection},origin)
    if(d.row){
      if(s.expanded.has(d.row))s.expanded.delete(d.row)
      else s.expanded.add(d.row)
      button.setAttribute('aria-expanded',s.expanded.has(d.row))
      button.nextElementSibling.hidden=!s.expanded.has(d.row)
      if(!button.nextElementSibling.hidden)button.nextElementSibling.scrollIntoView({block:'nearest'})
      return
    }
    if(d.highlight||d.index&&s.lens==='markup'){
      highlight(d.highlight||d.part,!!d.index)
      if(!e.detail&&d.index)get('[data-index="'+d.index+'"]')?.focus({preventScroll:true})
      return
    }
    if(d.note||d.remark)return markRemark(+(d.note||d.remark))
    if('editNote' in d)return markRemark(+button.closest('.fRemark').querySelector('[data-note]').dataset.note,true)
    if('cancelNote' in d)return markRemark(null,true)
    if('saveNote' in d)return saveRemark()
    if('removeNote' in d)return saveRemark(+d.removeNote)
    if(d.part&&s.lens==='remarks'){
      s.highlight=s.highlight===d.part?'':d.part
      s.activeRemark=null
      sidePanel();paint()
      return
    }
    if(d.info){
      if(d.info==='remarks')setLens('remarks',true)
      else{
        s.section=d.info
        if(s.lens==='remarks')setLens('normal',true)
        else{sidePanel();side.scrollTop=0}
      }
      get('[data-info="'+d.info+'"]')?.focus({preventScroll:true})
      return
    }
    if('joint' in d){
      const peer=catalog.nodes.get(d.joint)
      selectNode(n.parent)
      state.visible=new Set([n.id,peer.id])
      state.tab='drawing'
      state.projection='axon'
      if(compact())fit.panel(false)
      render(true)
      return
    }
    if('testDoor' in d){
      s.lens='normal';s.section='opening';s.highlight=''
      move(d.testDoor,+d.angle/90)
      if(compact())fit.panel(false)
      else get('.fSwing')?.scrollIntoView({block:'center'})
      return
    }
    if('motion' in d){
      move(d.motion)
      if(!compact()||s.section==='opening')get('[data-motion="'+d.motion+'"]')?.focus({preventScroll:true})
      return
    }
    if('step' in d){
      const peers=n.parent.children
      return choose(peers[(peers.indexOf(n)+peers.length+Number(d.step))%peers.length])
    }
    if(d.part||d.pick){
      const next=catalog.nodes.get(d.pick||(e.altKey?d.detail:d.part))
      return choose(next===n?n.parent:next)
    }
    if('neutral' in d){s.yaw=26;s.pitch=22;adjust();paint();return}
    if(d.mode)return changeMode(d.mode)
    if(d.proj){s.projection=d.proj;if(s.tool==='rotate')s.tool='';s.spread=false;render(true);return}
    if('all' in d){s.visible=new Set(all().map(x=>x.id));render(true)}
  }
  const preview=e=>{
    if(state.tab!=='drawing'||e.pointerType==='touch'||e.buttons)return
    const part=e.target.closest('[data-part],[data-row]')
    const key=part?.dataset.part||part?.dataset.row
    const n=catalog.nodes.get(key)
    if(last===key)return
    last=key
    for(const b of canvas.querySelectorAll('[data-part]'))b.classList.toggle('fLit',b.dataset.part===key)
    for(const b of root.querySelectorAll('[data-row]'))b.classList.toggle('fLit',!!key&&b.dataset.row===key)
    hover.hidden=!n||n===state.node
    if(n)hover.textContent=n.name+' · '+fSize(n)+' мм'
  }
  let last
  root.onpointermove=preview
  root.onpointerleave=()=>{
    last=null
    hover.hidden=true
    for(const el of root.querySelectorAll('.fLit'))el.classList.remove('fLit')
  }
  canvas.onkeydown=e=>{
    if(!e.target.matches('.fMeasure')||!['Enter',' '].includes(e.key))return
    e.preventDefault()
    if(!e.repeat)e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))
  }
  const rotation={down:false}
  const view=get('.kViewport')
  view.addEventListener('pointerdown',e=>{
    if(e.target.closest('.fMeasure')||state.tab!=='drawing'||state.projection!=='axon'||!(e.shiftKey||state.tool==='rotate')||e.button!==0||e.pointerType==='touch')return
    e.stopImmediatePropagation()
    view.setPointerCapture(e.pointerId)
    Object.assign(rotation,{down:true,x:e.clientX,y:e.clientY,yaw:state.yaw,pitch:state.pitch})
  },true)
  view.addEventListener('pointermove',e=>{
    if(!rotation.down)return
    const yaw=Math.round(((rotation.yaw+(e.clientX-rotation.x)*.45+180)%360+360)%360-180)
    const pitch=clamp(Math.round(rotation.pitch-(e.clientY-rotation.y)*.25),4,78)
    if(yaw===state.yaw&&pitch===state.pitch)return
    Object.assign(state,{yaw,pitch})
    for(const name of ['yaw','pitch']){
      const input=get('[data-adjust='+name+']')
      if(!input)continue
      input.value=state[name]
      input.nextElementSibling.textContent=state[name]+'°'
    }
    paint()
  })
  view.addEventListener('lostpointercapture',()=>{rotation.down=false})
  const resize=new ResizeObserver(()=>{
    if(state.tab!=='drawing'||!canvas.clientWidth)return
    const small=canvas.clientWidth<620
    if(small!==narrow||state.lens==='markup'&&stacked!==(small&&canvas.clientHeight>canvas.clientWidth))paint()
  })
  resize.observe(canvas)
  const pathResize=new ResizeObserver(fitPath)
  pathResize.observe(crumbs)
  root.addEventListener('release-study',()=>{resize.disconnect();pathResize.disconnect();crumbs.remove()},{once:true})
  selectNode(target)
  Object.assign(state,initial)
  if(state.travel)syncMotion()
  if(!tabs[state.tab])state.tab='drawing'
  render(true)
}
