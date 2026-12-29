// Комнаты и их схемы в одном каталоге. Снимки открывают свои локальные ресурсы.
;(async()=>{
  const direct=!!$('scenarios')
  const studio=typeof roomModel==='function'&&revision===6
  const album=studio&&direct&&!$('revision').hidden
  const tabs=document.querySelector('.tabs')
  if(!studio){
    if(!$('experiment'))return
    if(!$('about'))return
    $('dismiss').insertAdjacentHTML('beforebegin','<button id="schemesTab">Схемы</button>')
    tabs.insertAdjacentHTML('afterend','<div id="schemeList"></div>')
    $('schemesTab').onclick=()=>showPage('schemes')
    $('schemeList').innerHTML='<button>Развёртки кухни</button>'
    $('schemeList').firstChild.onclick=()=>$('about').click()
    const show=()=>{
      if(location.hash!=='#schemes')return
      $('schemesTab').click()
      if(mobile())main.classList.add('show')
    }
    window.addEventListener('hashchange',show);show()
    return
  }
  await kitchenReady
  document.body.classList.add('studio')
  const current=document.querySelector('.current-plan b')
  if(current){
    current.title=current.textContent
    current.textContent='SVG 06 · Прямая кухня'
  }
  const order=[4,1,3,2,9,8,6,7,10,11]
  const index=order.map(id=>roomModel(id,objects))
  const entries={
    4:[['kitchen','Кухонный гарнитур','Модули, техника, хранение, свет'],['cats','Кошкин порт','Ярусы, миски, гамак и мосты'],
       ['lounge','Диван и ТВ','Два положения дивана'],['kitchen-wall','Кухня и техника','Фасад и открывание'],['storage','Верхние шкафы','Вентиляция и глубины'],['kitchen-light','Хранение и свет','Органайзеры и подсветка'],['pets','Маршрут кошки','От телевизора до спальни']],
    9:[['entry','Шкаф в прихожей','Секции, обувь, робот и розетки'],['entry-hall','План прихожей','Подключения и выезд робота'],['entry-views','Три ракурса','От входа, кухни и шкафа'],['entry-heights','Секции шкафа','Разрезы и размеры']],
    1:[['bedroom','Спальное место и шкаф','Проходы и туалетный столик']],
    2:[['office','Рабочая зона','Стол и шкаф-купе']],3:[['study','Рабочая зона','Мебель и выход на лоджию']],
    6:[['laundry-room','Техника и хранение','Стиральная машина, секция пылесоса и доступ к С1']],
    7:[['plumbing','Трубы и доступ','Канализация, ХВС и ГВС, уклон, сифон и ревизии'],['bathroom','Душ и сантехника','Полки, короба и ревизия'],['water-lines','Схемы труб','План разводки и панели · А3'],['pipe-check','Высоты и пересечения','Два разреза · А3']],
    8:[['corridor','Ниша и хранение','Кошачий лоток, выкат платформы и дверь санузла']],
    10:[['loggia','Лоджия и балкон','Выходы и скамья']],11:[['loggia','Лоджия и балкон','Выходы и скамья']]
  }
  const products=furnitureCatalog()
  // Печатные листы остаются доступны из карточки изделия и из альбома.
  const sheets={
    lounge:['sofa','sofa','tv'],pets:['cats','cats','cats','cats'],'laundry-room':['laundry','laundry'],
    bathroom:['basin','wc','shower'],'kitchen-wall':['kitchen','kitchen'],storage:['kitchen','kitchen','kitchen'],
    'kitchen-light':['kitchen','kitchen'],'entry-hall':['entry','entry','entry','entry'],
    'entry-views':['entry','entry','entry'],'entry-heights':['entry','entry'],
    bedroom:['bed','bedroom'],study:['study','study','study-closet'],office:['office','office','office-closet'],
    corridor:['corridor','corridor'],loggia:['loggia','loggia']
  }
  const specials=['kitchen','entry','cats','plumbing']
  const one=id=>index.find(r=>r.id===Number(id))
  const area=r=>r.area.toFixed(2).replace('.',',')+' м²'
  const label=id=>String(id).padStart(2,'0')
  const types={'plumbing':'water','kitchen':'furn','entry':'furn','cats':'pets'}
  const sections=r=>[
    ...(entries[r.id]||[]).filter(([key])=>specials.includes(key)),
    ...products.roots.filter(n=>!n.item&&n.room===r.id&&!specials.includes(n.key))
      .map(n=>['item-'+n.id,n.name]),
    ...(entries[r.id]||[]).filter(([key])=>album&&['water-lines','pipe-check'].includes(key))
  ]
  const item=([key,name,caption])=>'<button data-open="'+key+'">'+(types[key]?badge(types[key]):studioIcon('sheets'))+
    '<span><b>'+esc(name)+'</b>'+(caption?'<small>'+esc(caption)+'</small>':'')+'</span>'+studioIcon('go')+'</button>'
  const schemeCount=n=>n+' '+(n===1?'схема':n>=2&&n<=4?'схемы':'схем')
  const roomRow=r=>{
    const links=[['room-'+r.id,'Чертёж комнаты','План, объём и стены'],...sections(r)]
    return `<div class="roomItem">
      <details data-group="${r.id}">
        <summary><span class="roomNum">${label(r.id)}</span><span><b>${r.name}</b><small>${area(r)} · ${schemeCount(links.length)}</small></span></summary>
        ${links.map(item).join('')}
      </details>
      ${studioButton('focus="'+r.id+'"','Показать на плане · '+r.name,'pin')}
    </div>`
  }
  tabs.insertAdjacentHTML('afterbegin','<button id="schemesTab" aria-controls="schemeList">Комнаты и схемы</button>')
  $('schemesTab').onclick=showCatalog
  for(const [id,glyph] of [['schemes','rooms'],['layers','layers'],['list','items']]){
    const b=$(id+'Tab')
    b.innerHTML=studioIcon(glyph)+'<span>'+b.textContent+'</span>'
    b.addEventListener('click',e=>{
      if(mobile()&&main.classList.contains('show')&&b.getAttribute('aria-pressed')==='true'){
        e.stopImmediatePropagation();main.classList.remove('show')
      }else if(mobile())main.classList.add('show')
    },true)
  }
  tabs.insertAdjacentHTML('afterend','<div id="schemeList"></div>')
  const menu=$('schemeList')
  menu.innerHTML='<div class="catalogHead"><label class="search">'+studioIcon('search')+'<input type="search" placeholder="Комната, мебель, схема…" aria-label="Поиск по комнатам и схемам"></label>'+
    '<div class="roomHead"><button data-whole>'+studioIcon('fit')+'Весь план</button>'+
    (album?'<a class="toBook" target="_blank" rel="noopener" href="'+$('book').href+'">'+studioIcon('print')+'Альбом А3</a>':'')+'</div></div>'+
    index.map(roomRow).join('')+'<p role="status" hidden>Ничего не найдено. Попробуйте другое название.</p>'
  const field=menu.querySelector('input')
  const groups=Array.from(menu.querySelectorAll('details'))
  const aside=menu.closest('aside')
  const scroll=document.createElement('div')
  scroll.className='sideScroll'
  scroll.append(...Array.from(aside.children).filter(el=>el!==tabs))
  aside.append(scroll)
  let catalogTop=0
  scroll.addEventListener('scroll',()=>{if(page==='schemes')catalogTop=scroll.scrollTop})
  function showCatalog(){
    if(page==='schemes')return
    showPage('schemes')
    scroll.scrollTop=catalogTop
  }
  function revealGroup(group){
    const top=menu.querySelector('.catalogHead').getBoundingClientRect().bottom
    const rect=group.getBoundingClientRect()
    if(rect.top<top||rect.bottom>scroll.getBoundingClientRect().bottom)scroll.scrollTop+=rect.top-top
  }
  const words=new Map()
  for(const group of groups){
    const room=one(group.dataset.group)
    group.querySelector('summary').addEventListener('click',()=>{
      if(group.open||fNorm(field.value))return
      requestAnimationFrame(()=>revealGroup(group))
    })
    for(const b of group.querySelectorAll('[data-open]')){
      const node=products.nodes.get(b.dataset.open.replace(/^item-/,''))
      const extra=node?furnitureLeaves(node).map(o=>furnitureLineage(o).map(n=>n.name).join(' ')).join(' '):
        b.dataset.open.startsWith('room-')?room.items.map(o=>o.name).join(' '):''
      const labels=[label(room.id),room.name,b.querySelector('b').textContent,b.querySelector('small')?.textContent,extra].filter(Boolean)
      words.set(b,fNorm([...labels,...labels.map(s=>window.apartmentLanguage?.english(s)??s)].join(' ')))
    }
  }
  let saved=null
  field.oninput=()=>{
    const q=fNorm(field.value),terms=q.split(' ')
    if(q&&!saved)saved={open:groups.filter(g=>g.open),top:scroll.scrollTop}
    for(const group of groups){
      const links=group.querySelectorAll('[data-open]')
      let count=0
      for(const b of links){
        b.hidden=!terms.every(term=>words.get(b).includes(term))
        if(!b.hidden)count++
      }
      group.parentElement.hidden=!count
      group.open=q?count>0:saved?saved.open.includes(group):group.open
      group.querySelector('summary small').textContent=area(one(group.dataset.group))+' · '+schemeCount(count)
    }
    menu.querySelector('p').hidden=groups.some(g=>!g.parentElement.hidden)
    if(q)scroll.scrollTop=0
    else if(saved){scroll.scrollTop=saved.top;saved=null}
  }
  stage.addEventListener('pointerdown',e=>{
    if(mobile()&&main.classList.contains('show')){
      e.preventDefault();e.stopPropagation();main.classList.remove('show')
    }
  },true)
  const chip=document.createElement('div')
  chip.className='roomChip';chip.hidden=true;stage.append(chip)
  function focusRoom(id){
    const r=one(id)
    mode('pick');select(null)
    for(const k of Object.keys(layers))if(k!=='custom')hidden.delete(k)
    range(0,1350)
    center=[(r.x+r.X)/2,(r.y+r.Y)/2]
    const w=svg.clientWidth,h=svg.clientHeight
    zoom=clamp(Math.min((w-48)/(r.X-r.x+520),(h-140)/(r.Y-r.y+540))/Math.min((w-32)/12300,(h-104)/9320),1,12)
    view()
    chip.innerHTML='<button data-room="'+r.id+'">'+studioIcon('sheets')+r.name+' · чертёж</button>'+studioButton('whole','Весь план','close')
    chip.hidden=false
    for(const b of menu.querySelectorAll('[data-focus]'))b.setAttribute('aria-pressed',+b.dataset.focus===r.id)
    if(field.value){field.value='';field.oninput()}
    const group=groups.find(g=>+g.dataset.group===r.id)
    group.open=true
    showCatalog();revealGroup(group);main.classList.remove('show')
  }
  function clearFocus(){
    chip.hidden=true
    menu.querySelector('[data-focus][aria-pressed=true]')?.removeAttribute('aria-pressed')
  }
  for(const id of ['fit','whole','twoSofa','daySofa','zone'])$(id)?.addEventListener('click',clearFocus)
  svg.addEventListener('pointerdown',clearFocus)
  aside.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return
    if(e.target===field&&field.value){
      field.value='';field.oninput();e.stopPropagation()
    }else if(mobile()){main.classList.remove('show');e.stopPropagation()}
  })
  const choose=e=>{
    const b=e.target.closest('button')
    if(!b)return
    const d=b.dataset
    if('whole' in d){clearFocus();range(0,1350);fit();main.classList.remove('show')}
    if(d.focus)focusRoom(d.focus)
    if(d.room)openRoom(+d.room)
    if(d.open)openScheme(d.open)
  }
  chip.onclick=menu.onclick=choose
  function openScheme(key,figure,origin){
    if(key.startsWith('room-')&&one(key.slice(5)))return openRoom(+key.slice(5))
    if(key.startsWith('item-'))return openFurniture(key.slice(5),{},origin)
    const data=Object.values(entries).flat().find(row=>row[0]===key)
    if(!data)return
    if(key==='plumbing')return openPlumbing(0,origin?.open)
    if(specials.includes(key))return openFurniture(key,key==='cats'?{pins:true,level:5}:{},origin)
    const n=Number(figure)||0
    const target=sheets[key]?.[n]||sheets[key]?.[0]
    if(target){
      if(key==='lounge'&&n<2)return openFurniture('sofa',{unfolded:n===1,projection:'top'})
      if(n===0){
        const roomId={bedroom:1,office:2,study:3,'laundry-room':6,bathroom:7,corridor:8,loggia:10}[key]
        if(roomId)return openRoom(roomId)
        if(['kitchen-wall','entry-hall'].includes(key))return openFurniture(target,{projection:'front'})
      }
      if(key==='kitchen-wall'&&n===1)return openKitchen('plan')
      if(key==='kitchen-light')return openKitchen(n?'lighting':'storage')
      if(key==='entry-views')return openFurniture('entry',{tab:'views',camera:n})
      if(key==='entry-hall'&&n>=2)return openFurniture('entry',{tab:'robot',points:n===2})
      if(key==='entry-hall'&&n===1||key==='entry-heights'&&n===1)return openEntry(1)
      if(key==='storage')return openFurniture('kitchen',{tab:'plan',plane:n?5:4,module:n===1?3:4})
      if(key==='pets')return openCats([4,3,5,2][n]??3,0,3)
      if(key==='entry-heights')return openFurniture(target,{projection:'side',cut:6})
      if(key==='bathroom'&&n===2)return openRoom(7,'wall',1)
      return openFurniture(target,{projection:'front',open:key==='bedroom'||key==='corridor'})
    }
    if(key==='water-lines')return openPlumbing([0,1,3][n]??0)
    if(key==='pipe-check')return openPlumbing([2,4][n]??2)
    if(album)openAlbumPage(key,data[1],n)
  }
  function openRoom(id,view='plan',turn=0,previous){
    const catalog=furnitureCatalog(),room=roomModel(id,catalog.items,catalog)
    const options={view,turn,level:view==='plan'?0:2,dims:true,open:false,...previous}
    const origin={name:room.name,open:()=>openRoom(id,options.view,options.turn,options)}
    const {root,find:get,fit:fitRoom,canvas,side,caption}=openStudy(room.name,{
      kind:'roomStudy',label:'Вид комнаты',
      views:studyButtons('rv',['План','Объём','Стены']),
      files:`<button data-package>${studioIcon('print')}Комплект комнаты · А3</button>
        <button data-csv>${studioIcon('save')}Ведомость комнаты · CSV</button>`,
      tools:`<div class="eProjections" role="group" aria-label="Сторона обзора"></div>
        <div class="kPlanes" role="group" aria-label="Высота от пола">${studyButtons('height',['Мебель','Верх','Всё','У пола'])}</div>
        <div class="eSwitches"><button data-size aria-pressed="true">Размеры</button><button data-open-doors hidden>Снять фасады</button></div>`,
      board:'<button class="roomSelection" hidden></button>',
      side:`<div class="roomMeta">
          <div><h3>${area(room)}</h3><small>${mm(room.X-room.x)} × ${mm(room.Y-room.y)} мм</small></div>
          ${studioButton('locate','Показать на плане','pin','На плане')}
        </div>
        <div class="roomInfo"></div>
        <div class="eHead"><b>Состав комнаты</b><small>Ш × Г × В, мм</small></div>
        <div class="roomObjects"></div>
        <details class="roomHelp"><summary>Как читать чертёж</summary><p class="kHint"></p></details>`
    })
    const change=document.createElement('select')
    change.className='roomChange';change.setAttribute('aria-label','Выбрать комнату')
    for(const r of index)change.add(new Option(r.name,r.id,false,id===r.id))
    change.onchange=()=>openRoom(+change.value)
    $('title').after(change)
    root.addEventListener('release-study',()=>{options.scroll=side.scrollTop},{once:true})
    const related=sections(room)
    if(related.length){
      const jump=document.createElement('select')
      jump.className='related'
      jump.setAttribute('aria-label','Другие схемы комнаты')
      jump.add(new Option('Другие схемы комнаты',''))
      for(const [key,name] of related)jump.add(new Option(name,key))
      jump.onchange=()=>{if(jump.value)openScheme(jump.value,0,origin)}
      get('.roomObjects').after(jump)
    }
    const shown=i=>canvas.querySelector('[data-piece="'+i+'"]')&&slice([byId.get(options.roomFocus).box],...roomRange(options.level,ceiling)).length
    function pick(node,detail){
      if(detail)return openFurniture(node.id,{},origin)
      options.roomFocus=node.id
      if(!byId.get(node.id).indices.every(shown)){
        options.level=2
        if(node.item?.layer==='open')options.view='plan'
      }
      render(true)
      side.scrollTop=0
      if(matchMedia('(max-width:960px)').matches)fitRoom.panel(false)
    }
    let byId
    function render(reset){
      const {view,level,dims,turn,roomFocus}=options
      byId=bindRoomTree(root,room,options,pick)
      const selected=byId.get(roomFocus)
      const plan=view==='plan',wall=view==='wall'
      const directions=wall?['Верхняя','Правая','Нижняя','Левая']:['Справа снизу','Слева снизу','Слева сверху','Справа сверху']
      const proj=get('.eProjections')
      proj.hidden=plan
      if(proj.dataset.view!==view){
        proj.innerHTML=plan?'':studyButtons('turn',directions)
        proj.dataset.view=view
      }
      for(const [key,value] of Object.entries({rv:plan?0:wall?2:1,turn,height:level})){
        for(const b of root.querySelectorAll('[data-'+key+']'))b.setAttribute('aria-pressed',+b.dataset[key]===value)
      }
      get('[data-open-doors]').hidden=plan
      get('[data-open-doors]').setAttribute('aria-pressed',options.open)
      get('[data-size]').setAttribute('aria-pressed',dims)
      caption.textContent=['0–1 350','1 350–2 550','0–2 550','0–300'][level]+' мм'
      canvas.innerHTML=roomDrawing(room,{...options,focus:roomFocus})
      get('.kHint').textContent=wall?'Стороны по плану. Пристенная зона до '+Math.round(Math.min(720,(turn%2?room.X-room.x:room.Y-room.y)*.48))+' мм и выбранный предмет.':plan?'Выберите предмет, чтобы увидеть его положение относительно границ комнаты.':'Две ближние стены сняты, чтобы показать мебель.'
      const info=get('.roomInfo'),summary=get('.roomSelection')
      summary.hidden=!selected
      info.replaceChildren()
      if(selected){
        const {node,box}=selected
        const sizes=furnitureSize({box,side:node.side}).map(mm).join(' × ')+' мм'
        summary.innerHTML='<span>'+esc(node.name)+' · '+sizes+'</span><strong>'+floorLevel(box)+'</strong>'
        info.innerHTML='<div class="row"><b>'+esc(node.name)+'</b>'+studioButton('clear-piece','Снять выделение','close')+'</div>'+
          '<strong>'+sizes+'</strong><dl class="kStats">'+
          '<div><dt>Низ от пола</dt><dd>'+mm(box[2])+' мм</dd></div>'+
          '<div><dt>Верх от пола</dt><dd>'+mm(box[5])+' мм</dd></div>'+
          '<div><dt>От левого края</dt><dd>'+mm(box[0]-room.x)+' мм</dd></div>'+
          '<div><dt>От верхнего края</dt><dd>'+mm(box[1]-room.y)+' мм</dd></div></dl>'+
          (!selected.indices.some(shown)?'<p class="notInView">Вне текущего вида</p>':'')+
          (node.item?.note?'<details><summary>Примечание</summary><p>'+esc(node.item.note)+'</p></details>':'')+
          fButton('data-detail-object','Чертёж объекта','axon')
      }
      if(reset)fitRoom()
      if(proj.offsetWidth&&proj.scrollWidth>proj.clientWidth)proj.querySelector('[aria-pressed=true]')?.scrollIntoView({inline:'nearest',block:'nearest'})
    }
    root.onclick=e=>{
      const b=e.target.closest('button,[data-piece]')
      if(!b)return
      const d=b.dataset
      if(b.matches('.roomSelection')||'detailObject' in d)return openFurniture(options.roomFocus,{},origin)
      if('package' in d)return printRoom(root,room)
      if('csv' in d){
        const rows=roomSchedule(room).map((row,i)=>[i?studioVersion():'Редакция',i?room.name:'Комната',...row,i?room.items[i-1].note||'':'Примечание'])
        rows[0]=rows[0].map((text,i)=>i>=4&&i<=10?text+' (мм)':text)
        return studyDownload('\uFEFF'+rows.map(row=>row.map(t=>'"'+(window.apartmentLanguage?.text(String(t))??String(t)).replaceAll('"','""')+'"').join(';')).join('\r\n'),'4С-'+room.name+'.csv','text/csv;charset=utf-8')
      }
      if('locate' in d){
        modal.close();focusRoom(id)
        const obj=byId.get(options.roomFocus)?.owner
        if(obj){reveal(obj);select(obj);main.classList.remove('show')}
        return
      }
      if('rv' in d){
        options.view=['plan','axon','wall'][d.rv]
        options.turn=options.view==='axon'?room.corner:0
        options.level=+d.rv?2:0
      }else if('turn' in d)options.turn=+d.turn
      else if('height' in d)options.level=+d.height
      else if('openDoors' in d)options.open=!options.open
      else if('size' in d)options.dims=!options.dims
      else if('piece' in d||'clearPiece' in d){
        options.roomFocus='piece' in d?roomPick(room,b,e,options.roomFocus):null
        side.scrollTop=0
      }else return
      render('rv' in d||'turn' in d)
    }
    render(true)
    if(options.scroll){
      const restore=()=>{side.scrollTop=options.scroll}
      if(side.inert)get('[data-panel]').addEventListener('click',restore,{once:true})
      else restore()
    }
  }
  function route(){
    const hash=location.hash.slice(1)
    const serviceViews=['plumbing','plumbing-water','plumbing-height','plumbing-access','plumbing-cut']
    if(hash.startsWith('locate-')){
      const unfolded=new URLSearchParams(location.search).get('unfolded')==='1'
      return furnitureLocate(hash.slice(7),unfolded)
    }
    if(hash.startsWith('item-')){
      const id=hash.slice(5)
      if(modal.open&&modal.querySelector('.fCrumbs')?.dataset.node===id)return
      return openFurniture(id)
    }
    if(serviceViews.includes(hash))return openPlumbing(serviceViews.indexOf(hash))
    if(hash==='schemes'){
      if(modal.open)modal.close()
      main.classList.toggle('show',mobile());showCatalog()
    }else if(/^room-\d+$/.test(hash)&&one(hash.slice(5)))openRoom(+hash.slice(5))
    else if(hash.startsWith('sheet-'))openScheme(...hash.slice(6).split('~'))
  }
  window.addEventListener('hashchange',route)
  showCatalog()
  route()
})()
