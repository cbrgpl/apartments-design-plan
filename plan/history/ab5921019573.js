// Общий список для вкладок «Комнаты» и «Схемы». Снимки открывают свои локальные ресурсы.
;(()=>{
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
      .map(n=>['item-'+n.id,n.name,n.children.length>1?'Чертёж и детали':'Чертёж и устройство']),
    ...(entries[r.id]||[]).filter(([key])=>album&&['water-lines','pipe-check'].includes(key))
  ]
  const item=([key,name,caption])=>'<button data-open="'+key+'">'+(types[key]?badge(types[key]):studioIcon('sheets'))+
    '<span><b>'+name+'</b><small>'+caption+'</small></span>'+studioIcon('go')+'</button>'
  const roomRow=r=>'<div class="roomItem"><button data-focus="'+r.id+'" title="Приблизить на плане"><span class="roomNum">'+label(r.id)+'</span><b>'+r.name+'</b><small>'+area(r)+'</small></button>'+
    studioButton('room="'+r.id+'"','Чертёж · '+r.name,'sheets')+'</div>'
  tabs.prepend(...['rooms','schemes'].map((key,i)=>{
    const b=document.createElement('button')
    b.id=key+'Tab';b.textContent=i?'Схемы':'Комнаты'
    b.setAttribute('aria-controls',i?'schemeList':'roomList')
    b.onclick=()=>showPage(key)
    return b
  }))
  for(const [i,id] of ['rooms','schemes','layers','list'].entries()){
    const b=$(id+'Tab')
    b.innerHTML=studioIcon(['rooms','sheets','layers','items'][i])+'<span>'+b.textContent+'</span>'
    b.addEventListener('click',e=>{
      if(mobile()&&main.classList.contains('show')&&b.getAttribute('aria-pressed')==='true'){
        e.stopImmediatePropagation();main.classList.remove('show')
      }else if(mobile())main.classList.add('show')
    },true)
  }
  tabs.insertAdjacentHTML('afterend','<div id="schemeList"></div><div id="roomList"></div>')
  const menu=$('schemeList'),roomsList=$('roomList')
  roomsList.innerHTML='<div class="roomHead"><b>Помещения</b><button data-whole>'+studioIcon('fit')+'Весь план</button></div>'+
    index.map(roomRow).join('')+'<p class="roomFoot">'+studioIcon('sheets')+'Открыть чертёж комнаты</p>'
  menu.innerHTML='<div class="catalogHead"><label class="search">'+studioIcon('search')+'<input type="search" placeholder="Комната, мебель, лист…" aria-label="Найти схему"></label>'+
    (album?'<a class="toBook" target="_blank" rel="noopener" href="'+$('book').href+'">'+studioIcon('print')+'Альбом А3'+studioIcon('go')+'</a>':'')+'</div>'+
    index.map(r=>'<details data-group="'+r.id+'" '+(r.id===4?'open':'')+'><summary><span class="roomNum">'+label(r.id)+'</span>'+r.name+
      '<small>'+(sections(r).length+1)+'</small></summary>'+
      item(['room-'+r.id,'Чертёж комнаты','План, объём и стены'])+sections(r).map(item).join('')+'</details>').join('')+
    '<p hidden>Нет подходящих схем. Попробуйте другое название.</p>'
  const field=menu.querySelector('input')
  const groups=Array.from(menu.querySelectorAll('details'))
  // При раскрытии комнаты её заголовок остаётся под строкой поиска.
  for(const group of groups)group.querySelector('summary').addEventListener('click',()=>{
    if(group.open||field.value)return
    for(const other of groups)if(other!==group)other.open=false
    requestAnimationFrame(()=>{
      const aside=menu.closest('aside')
      const top=menu.querySelector('.catalogHead').getBoundingClientRect().bottom
      const delta=group.getBoundingClientRect().top-top
      if(delta<0||group.getBoundingClientRect().bottom>aside.getBoundingClientRect().bottom)aside.scrollTop+=delta
    })
  })
  let saved=null
  const norm=t=>t.toLowerCase().replaceAll('ё','е').trim()
  field.oninput=()=>{
    const q=norm(field.value)
    if(q&&!saved)saved=groups.filter(g=>g.open)
    for(const group of groups){
      const match=norm(group.querySelector('summary').textContent).includes(q)
      const row=one(group.dataset.group)
      for(const b of group.querySelectorAll('button')){
        const node=products.nodes.get(b.dataset.open.replace(/^item-/,''))
        const extra=node?furnitureLeaves(node).map(o=>furnitureLineage(o).map(n=>n.name).join(' ')).join(' '):
          b.dataset.open.startsWith('room-')?row.items.map(o=>o.name).join(' '):''
        b.hidden=!match&&!norm(b.textContent+' '+extra).includes(q)
      }
      group.hidden=!group.querySelector('button:not([hidden])')
      group.open=q?!group.hidden:saved?.includes(group)
    }
    if(!q)saved=null
    menu.querySelector('p').hidden=groups.some(g=>!g.hidden)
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
    for(const b of roomsList.querySelectorAll('[data-focus]'))b.setAttribute('aria-pressed',+b.dataset.focus===r.id)
    if(field.value){field.value='';field.oninput()}
    for(const g of groups)g.open=+g.dataset.group===r.id
    showPage('rooms');main.classList.remove('show')
  }
  function clearFocus(){
    chip.hidden=true
    roomsList.querySelector('[data-focus][aria-pressed=true]')?.removeAttribute('aria-pressed')
  }
  for(const id of ['fit','whole','twoSofa','daySofa','zone'])$(id)?.addEventListener('click',clearFocus)
  svg.addEventListener('pointerdown',clearFocus)
  document.querySelector('aside').addEventListener('keydown',e=>{
    if(e.key==='Escape'&&mobile()){main.classList.remove('show');e.stopPropagation()}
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
  for(const section of [chip,menu,roomsList])section.onclick=choose
  function openScheme(key,figure){
    if(key.startsWith('room-')&&one(key.slice(5)))return openRoom(+key.slice(5))
    if(key.startsWith('item-'))return openFurniture(key.slice(5))
    const data=Object.values(entries).flat().find(row=>row[0]===key)
    if(!data)return
    if(key==='plumbing')return openPlumbing()
    if(key==='kitchen')return openKitchen()
    if(key==='entry')return openEntry()
    if(key==='cats')return openCats()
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
  function openRoom(id,view='plan',turn=0){
    const room=roomModel(id,objects,furnitureCatalog())
    const options={view,turn,level:view==='plan'?0:2,dims:true,selected:-1,open:false}
    const titles=['План','Объём','Стены']
    const btns=(attr,texts)=>texts.map((t,i)=>'<button data-'+attr+'="'+i+'">'+t+'</button>').join('')
    dialog(room.name,`<div class="kitchenStudy roomStudy">
      <div class="kTabs" role="group" aria-label="Вид комнаты">${btns('rv',titles)}</div>
      <div class="kBody"><div class="kBoard">
        <div class="kTools"><span></span></div>
        <div class="eProjections" role="group" aria-label="Сторона обзора"></div>
        <div class="kPlanes" role="group" aria-label="Высота от пола">${btns('height',['Мебель','Верх','Всё','У пола'])}</div>
        <button class="roomSelection" hidden></button>
        <div class="kViewport"><div class="kCanvas"></div></div>
        <p class="kHint"></p>
      </div><div class="kSide">
        <div class="roomMeta"><h3>${area(room)}</h3><small>Габарит ${mm(room.X-room.x)} × ${mm(room.Y-room.y)} мм</small></div>
        <div class="eSwitches"><button data-size aria-pressed="true">Размеры</button><button data-open-doors hidden>Снять фасады</button><button data-locate>На плане ↗</button></div>
        <div class="roomInfo"></div>
        <button class="printRoom" data-package>${studioIcon('print')}Комплект комнаты · А3</button>
        <div class="eHead"><b>Объекты · ${room.items.length}</b><button data-csv title="Скачать ведомость комнаты">↓ CSV</button></div>
        <div class="roomObjects"></div>
      </div></div></div>`)
    const root=modal.querySelector('.roomStudy'),get=s=>root.querySelector(s)
    const fitRoom=drawingViewport(root)
    const change=document.createElement('select')
    change.className='roomChange';change.setAttribute('aria-label','Выбрать комнату')
    for(const r of index)change.add(new Option(r.name,r.id,false,id===r.id))
    change.onchange=()=>openRoom(+change.value)
    $('title').after(change)
    const side=get('.kSide'),list=get('.roomObjects')
    const related=sections(room)
    if(related.length){
      const jump=document.createElement('select')
      jump.className='related'
      jump.setAttribute('aria-label','Другие схемы комнаты')
      jump.add(new Option('Другие схемы комнаты',''))
      for(const [key,name] of related)jump.add(new Option(name,key))
      jump.onchange=()=>{if(jump.value)openScheme(jump.value)}
      side.querySelector('.printRoom').after(jump)
    }
    get('.eHead').insertAdjacentHTML('afterend','<label class="search">'+studioIcon('search')+'<input type="search" placeholder="Найти в комнате" aria-label="Фильтр ведомости"></label>')
    get('.search input').oninput=e=>{
      const q=norm(e.target.value)
      for(const b of list.querySelectorAll('button'))b.hidden=!norm(b.textContent).includes(q)
      get('.eHead b').textContent='Объекты · '+list.querySelectorAll('button:not([hidden])').length
    }
    const sizes=o=>o.box.slice(3).map((v,i)=>v-o.box[i])
    list.innerHTML=room.items.map((o,i)=>'<button data-object="'+i+'"><span>'+esc(o.name)+'</span><small>'+sizes(o).join(' × ')+'</small></button>').join('')||'<p>В комнате нет предметов.</p>'
    side.insertBefore(get('.kHint'),get('.eHead'))
    function render(reset){
      const {view,level,selected,dims,turn}=options
      const plan=view==='plan',wall=view==='wall'
      const directions=wall?['Верхняя','Правая','Нижняя','Левая']:['Справа снизу','Слева снизу','Слева сверху','Справа сверху']
      const proj=get('.eProjections')
      proj.hidden=plan
      if(proj.dataset.view!==view){
        proj.innerHTML=plan?'':btns('turn',directions)
        proj.dataset.view=view
      }
      for(const [key,value] of Object.entries({rv:plan?0:wall?2:1,turn,height:level,object:selected})){
        for(const b of root.querySelectorAll('[data-'+key+']'))b.setAttribute('aria-pressed',+b.dataset[key]===value)
      }
      get('[data-open-doors]').hidden=plan
      get('[data-open-doors]').setAttribute('aria-pressed',options.open)
      get('[data-size]').setAttribute('aria-pressed',dims)
      get('.kTools>span').textContent=['0–1 350','1 350–2 550','0–2 550','0–300'][level]+' мм'
      get('.kCanvas').innerHTML=roomDrawing(room,options)
      get('.kHint').textContent=(wall?'Стороны по плану. Пристенная зона до '+Math.round(Math.min(720,(turn%2?room.X-room.x:room.Y-room.y)*.48))+' мм и выбранный предмет. ':plan?'Выберите предмет для привязки к габаритам комнаты. ':'Две ближние стены сняты. ')+'Размеры по X × Y × высота, мм.'
      const obj=room.items[selected]
      const summary=get('.roomSelection')
      summary.hidden=!obj
      if(obj)summary.textContent=obj.name+' · '+sizes(obj).join(' × ')+' мм'
      const shown=get('.kCanvas').querySelector('[data-piece="'+selected+'"]')
      get('.roomInfo').innerHTML=obj?'<div class="row"><b>'+esc(obj.name)+'</b>'+studioButton('clear-piece','Снять выделение','close')+'</div><strong>'+sizes(obj).map(mm).join(' × ')+' мм</strong><p>От пола '+mm(obj.box[2])+'–'+mm(obj.box[5])+' мм</p><p>От левого края '+mm(obj.box[0]-room.x)+' мм, от верхнего '+mm(obj.box[1]-room.y)+' мм</p>'+
        (!shown?'<p class="notInView">Вне текущего вида</p>':'')+(obj.note?'<p>'+esc(obj.note)+'</p>':''):''
      if(obj)get('.roomInfo .row').insertAdjacentHTML('afterend',fButton('data-detail-object','Чертёж объекта','axon'))
      if(reset)fitRoom()
      if(proj.offsetWidth&&proj.scrollWidth>proj.clientWidth)proj.querySelector('[aria-pressed=true]')?.scrollIntoView({inline:'nearest',block:'nearest'})
    }
    root.onclick=e=>{
      const b=e.target.closest('button,[data-piece]')
      if(!b)return
      const d=b.dataset
      if(b.matches('.roomSelection'))return openFurniture(room.items[options.selected])
      if('detailObject' in d)return openFurniture(room.items[options.selected])
      if('package' in d)return printRoom(root,room)
      if('csv' in d){
        const rows=roomSchedule(room).map((row,i)=>[i?studioVersion():'Редакция',i?room.name:'Комната',...row,i?room.items[i-1].note||'':'Примечание'])
        rows[0]=rows[0].map((text,i)=>i>=4&&i<=10?text+' (мм)':text)
        return studyDownload('\uFEFF'+rows.map(row=>row.map(t=>'"'+String(t).replaceAll('"','""')+'"').join(';')).join('\r\n'),'4С-'+room.name+'.csv','text/csv;charset=utf-8')
      }
      if('locate' in d){
        modal.close();focusRoom(id)
        const obj=room.items[options.selected]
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
      else if('piece' in d||'object' in d||'clearPiece' in d){
        const i=Number(d.piece??d.object??-1)
        options.selected=options.selected===i?-1:i
        if(options.selected>=0&&'object' in d&&!get('.kCanvas').querySelector('[data-piece="'+i+'"]')){
          options.level=2
          if(room.items[i].layer==='open')options.view='plan'
        }
        side.scrollTop=0
      }else return
      render('rv' in d||'turn' in d)
    }
    render(true)
  }
  function route(){
    const hash=location.hash.slice(1)
    const serviceViews=['plumbing','plumbing-water','plumbing-height','plumbing-access','plumbing-cut']
    if(hash.startsWith('item-'))return openFurniture(hash.slice(5))
    if(serviceViews.includes(hash))return openPlumbing(serviceViews.indexOf(hash))
    if(hash==='rooms'||hash==='schemes'){
      showPage(hash);if(mobile())main.classList.add('show')
      if(!mobile())main.classList.remove('show')
    }else if(/^room-\d+$/.test(hash)&&one(hash.slice(5)))openRoom(+hash.slice(5))
    else if(hash.startsWith('sheet-'))openScheme(...hash.slice(6).split('~'))
  }
  window.addEventListener('hashchange',route)
  showPage('rooms')
  route()
})()
