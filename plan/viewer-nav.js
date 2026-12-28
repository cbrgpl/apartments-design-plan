// Общая история для рабочих страниц и сохранённых копий. Ссылки считаются от корня plan/.
;(()=>{
  const home=new URL('library.html',document.currentScript.src)
  const folder=location.pathname.split('/').at(-2)
  const params=new URLSearchParams(location.search)
  const frozen=folder==='history'
  // Подключаем локализацию из общей навигации, не переписывая снимки.
  if(!window.apartmentLanguage){
    const style=document.createElement('link')
    style.rel='stylesheet'
    style.href=new URL('language.css',home)
    document.head.append(style)
    for(const file of ['english.js','language.js']){
      const script=document.createElement('script')
      script.async=false
      script.src=new URL(file,home)
      document.head.append(script)
    }
  }
  const mainViewer=!!document.getElementById('revision')
  const hash=location.pathname.split('/').pop().split('.')[0]
  const id=mainViewer?'r0'+(Number(params.get('v'))||6):folder
  const item=frozen ? planCatalog.find(p=>p.commit===hash) :
    planCatalog.find(p=>p.id===id) || (mainViewer&&latestPlan('straight'))
  if(!item)return
  const head=latestPlan(item.group)
  const versions=planCatalog.filter(p=>p.group===item.group).sort((a,b)=>b.updated.localeCompare(a.updated))
  const parent=versions.find(p=>p.commit===item.parent)
  const group=planGroups[item.group]
  const wide=matchMedia('(min-width:1150px)')
  const absolute=path=>new URL(path,home)
  const escText=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const glyph=path=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>'
  const clock=glyph('M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2')
  const closeIcon=glyph('M6 6l12 12M6 18 18 6')
  const title=p=>p.label+' · '+p.title
  const badge=p=>p.branch==='island'?'Ветка · остров':p===head?'Последняя':''
  if(mainViewer){
    changeRevision(Number(item.id.slice(1)))
    const book=document.getElementById('book')
    book.href=absolute(item.id==='r06'?'storage06.html':'storage.html')
    document.getElementById('revision').hidden=!(item===head||item.id==='r05')
  }
  document.body.classList.add('versioned')
  document.title=title(item)+' · '+group+' · 4С'
  try{localStorage.setItem('4c.lastPlan',item.commit)}catch{}
  const brand=document.querySelector('.brand')
  const back=document.createElement('a')
  back.href=home.href
  if(document.referrer){
    const from=new URL(document.referrer)
    if(from.origin===home.origin && from.pathname===home.pathname)back.href=from.href
    if(mainViewer && from.origin===home.origin && [new URL('index.html',home).pathname,new URL('.',home).pathname].includes(from.pathname)){
      back.href=from.href
      back.dataset.project=from.searchParams.get('page')==='furniture'?'Мебель':'Планировка'
    }
  }
  back.title=back.dataset.project||'Библиотека планировок'
  back.setAttribute('aria-label',back.title)
  back.className='to-library'
  back.innerHTML=glyph('M20 12H4m7-7-7 7 7 7')+'<span>'+(back.dataset.project||'Библиотека')+'</span>'
  const status=document.getElementById('status')
  const details=document.createElement('div')
  details.className='current-plan'
  details.innerHTML='<b>'+escText(title(item))+'</b><time datetime="'+item.updated+'">'+
    (item===head?'Изменено ':item.branch==='island'?'Ветка · ':'Архив · ')+planDate(item)+'</time>'
  details.title=group+' · '+item.note
  status.hidden=true
  const toggle=document.createElement('button')
  toggle.id='showLog'
  toggle.setAttribute('aria-controls','versionLog')
  toggle.setAttribute('aria-label','История изменений')
  toggle.innerHTML=clock+'История'
  brand.replaceChildren(back,details,toggle,status)

  const panel=document.createElement('dialog')
  panel.id='versionLog'
  panel.setAttribute('aria-label','История изменений')
  panel.innerHTML='<div class="logHeader"><h2>История изменений</h2><button aria-label="Закрыть историю">'+closeIcon+'</button></div>'+
    '<div class="logSummary">'+group+' · <span aria-live="polite"></span></div>'+
    '<label class="logSearch">'+glyph('M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0')+
    '<input type="search" placeholder="Поиск по изменениям" aria-label="Поиск по изменениям, дате или коду"></label>'+
    '<div class="logTools"></div><div class="commits"></div>'
  document.body.append(panel)
  const tools=panel.querySelector('.logTools')
  if(item!==head){
    const go=document.createElement('a')
    go.textContent='К последней версии'
    go.href=absolute(head.url)
    tools.append(go)
  }
  if(parent){
    const compare=document.createElement('button')
    compare.textContent='Сравнить с предыдущей'
    compare.onclick=()=>comparePlans(parent,item)
    tools.append(compare)
  }
  const list=panel.querySelector('.commits')
  const search=panel.querySelector('input')
  const total=panel.querySelector('.logSummary span')
  const normal=value=>value.toLowerCase().replaceAll('ё','е')
  for(const version of versions){
    const link=document.createElement('a')
    link.href=absolute(planURL(version))
    link.className='commit'+(version.branch==='island'?' fork':'')
    if(version===item)link.setAttribute('aria-current','page')
    const mark=badge(version)
    link.innerHTML='<div class="commitCard"><div class="logLine"><strong>'+version.label+'</strong>'+
      (mark?'<span>'+mark+'</span>':'')+'<code>'+version.commit.slice(0,7)+'</code></div>'+
      '<b>'+escText(version.title)+'</b><p>'+escText(version.note)+'</p>'+
      '<time datetime="'+version.updated+'">'+planDate(version)+'</time></div>'
    const terms=[version.label,version.title,version.note,version.commit,planDate(version),mark]
    link.dataset.terms=normal([...terms,...terms.map(s=>window.apartmentLanguage?.english(s)??s)].join(' '))
    list.append(link)
  }
  const empty=document.createElement('p')
  empty.textContent='Ничего не найдено. Измените запрос.'
  list.append(empty)
  function filter(){
    const words=normal(search.value).trim().split(/\s+/)
    let found=0
    for(const a of list.querySelectorAll('.commit')){
      a.hidden=!words.every(word=>a.dataset.terms.includes(word))
      if(!a.hidden)found++
    }
    total.textContent=search.value.trim()?'Найдено '+found+' из '+versions.length:planCount(item.group)
    empty.hidden=!!found
    const here=list.querySelector('[aria-current]')
    list.scrollTop=search.value.trim()?0:Math.max(0,here.offsetTop-list.clientHeight/3)
  }
  search.oninput=filter
  function display(open){
    if(panel.open)panel.close()
    document.body.classList.toggle('log-open',open)
    toggle.setAttribute('aria-expanded',open)
    const url=new URL(location.href)
    if(open)url.searchParams.set('history','1')
    else url.searchParams.delete('history')
    if(url.href!==location.href&&url.protocol!=='file:')history.replaceState(null,'',url)
    if(!open)return
    for(const a of panel.querySelectorAll('a')){
      const target=new URL(a.href)
      if(wide.matches)target.searchParams.set('history','1')
      else target.searchParams.delete('history')
      a.href=target
    }
    if(wide.matches)panel.show()
    else panel.showModal()
    filter()
  }
  panel.onclick=e=>{
    if(e.target.closest('.logHeader button,[aria-current]')||e.target===panel){
      e.preventDefault()
      display(false)
    }
  }
  panel.oncancel=e=>{e.preventDefault();display(false)}
  toggle.onclick=()=>display(!panel.open)
  wide.onchange=()=>{if(panel.open)display(true)}
  function comparePlans(a,b){
    const dialog=document.createElement('dialog')
    dialog.id='versionDiff'
    dialog.setAttribute('aria-label','Сравнение версий')
    dialog.innerHTML='<div class="logHeader"><h2>Сравнение версий</h2><button aria-label="Закрыть сравнение">'+closeIcon+'</button></div>'+
      '<div class="diffViews"><button data-scope="full">Вся квартира</button><button data-scope="kitchen">Кухня</button>'+
      '<div class="diffZoom" role="group" aria-label="Масштаб обоих планов">'+
      '<button data-zoom="out" aria-label="Отдалить">−</button><button data-zoom="fit" title="Вписать оба плана" aria-label="Вписать оба плана">100%</button>'+
      '<button data-zoom="in" aria-label="Приблизить">+</button></div></div>'+
      '<div class="pairViews">'+[a,b].map((p,i)=>'<div><small>'+(i?'Выбрано':'До изменения')+' · '+planDate(p)+'</small><b>'+
        escText(title(p))+'</b><div class="diffMap" tabindex="0" aria-label="Перемещение стрелками"><img draggable="false" alt="'+p.label+'"></div></div>').join('')+'</div>'+
      '<p>'+escText(b.note)+'</p>'
    const maps=[...dialog.querySelectorAll('.diffMap')]
    const fit=dialog.querySelector('[data-zoom=fit]')
    let zoom=1,x=0,y=0,aspect
    function paint(){
      // Уменьшаем предел смещения по оси, на которой SVG оставляет поля.
      const ratio=maps[0].clientWidth/(maps[0].clientHeight||1)||1
      const limit=(value,fill)=>{
        const max=Math.max(0,(Math.min(1,fill)*zoom-1)/2)
        return Math.min(max,Math.max(-max,value))
      }
      x=limit(x,aspect/ratio)
      y=limit(y,ratio/aspect)
      for(const map of maps){
        map.firstChild.style.transform='translate('+x*100+'%,'+y*100+'%) scale('+zoom+')'
        map.classList.toggle('enlarged',zoom>1)
      }
      fit.textContent=Math.round(zoom*100)+'%'
      dialog.querySelector('[data-zoom=out]').disabled=zoom===1
      dialog.querySelector('[data-zoom=in]').disabled=zoom===8
    }
    function scale(next,u=0,v=0){
      const z=Math.min(8,Math.max(1,next))
      x=u+(x-u)*z/zoom
      y=v+(y-v)*z/zoom
      zoom=z
      paint()
    }
    function scope(key){
      aspect=key==='kitchen'?7870/4640:11500/8330
      maps.forEach((map,i)=>map.firstChild.src=absolute('history/'+[a,b][i].commit+'.svg'+(key==='kitchen'?'#kitchen':'')))
      for(const btn of dialog.querySelectorAll('[data-scope]'))btn.setAttribute('aria-pressed',btn.dataset.scope===key)
      scale(1)
    }
    for(const map of maps){
      map.addEventListener('wheel',e=>{
        if(e.ctrlKey||!e.deltaY)return
        e.preventDefault()
        const r=map.getBoundingClientRect()
        scale(zoom*(e.deltaY>0?0.8:1.25),(e.clientX-r.left)/r.width-.5,(e.clientY-r.top)/r.height-.5)
      },{passive:false})
      map.onpointerdown=e=>{
        if(zoom===1||e.button!==0||!e.isPrimary)return
        map.setPointerCapture(e.pointerId)
        const startX=x,startY=y
        map.onpointermove=m=>{
          if(m.pointerId!==e.pointerId)return
          x=startX+(m.clientX-e.clientX)/map.clientWidth
          y=startY+(m.clientY-e.clientY)/map.clientHeight
          paint()
        }
      }
      map.onlostpointercapture=()=>map.onpointermove=null
      map.onkeydown=e=>{
        if(!e.key.startsWith('Arrow'))return
        e.preventDefault()
        x+=e.key==='ArrowRight'?-0.12:e.key==='ArrowLeft'?0.12:0
        y+=e.key==='ArrowDown'?-0.12:e.key==='ArrowUp'?0.12:0
        paint()
      }
    }
    dialog.onclick=e=>{
      if(e.target.closest('.logHeader button'))dialog.close()
      const {scope:key,zoom:action}=e.target.dataset
      if(key)scope(key)
      if(action)scale(action==='fit'?1:zoom*(action==='in'?1.5:1/1.5))
    }
    const resize=new ResizeObserver(paint)
    resize.observe(maps[0])
    dialog.onclose=()=>{resize.disconnect();dialog.remove()}
    document.body.append(dialog)
    scope('full')
    dialog.showModal()
  }
  document.addEventListener('keydown',e=>{
    if(e.target===search&&e.key==='Escape'&&search.value){
      e.preventDefault()
      search.value=''
      filter()
      e.stopPropagation()
    }else if(document.getElementById('versionDiff')||panel.matches(':modal')||(e.target===search&&e.key!=='Escape')){
      e.stopPropagation()
    }else if(panel.open&&e.key==='Escape'&&!document.querySelector('#modal[open]')){
      e.stopPropagation()
      display(false)
    }
  })
  display(params.get('history')==='1')
})()
