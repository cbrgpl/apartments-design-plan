// Общая история для рабочих страниц и сохранённых копий. Ссылки считаются от корня plan/.
;(()=>{
  const home=new URL('index.html',document.currentScript.src)
  const folder=location.pathname.split('/').at(-2)
  const params=new URLSearchParams(location.search)
  const frozen=folder==='history'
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
    if(from.origin===home.origin && [home.pathname,new URL('.',home).pathname].includes(from.pathname))back.href=from.href
  }
  back.title='Библиотека планировок'
  back.setAttribute('aria-label',back.title)
  back.className='to-library'
  back.innerHTML=glyph('M20 12H4m7-7-7 7 7 7')+'<span>Библиотека</span>'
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
    '<div class="logSummary">'+group+' · '+planCount(item.group)+'</div>'+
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
    list.append(link)
  }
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
    const here=list.querySelector('[aria-current]')
    list.scrollTop=Math.max(0,here.offsetTop-list.clientHeight/3)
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
      '<div class="diffViews"><button data-scope="kitchen">Кухня</button><button data-scope="full">Вся квартира</button></div>'+
      '<div class="pairViews">'+[a,b].map((p,i)=>'<div><small>'+(i?'Выбрано':'До изменения')+' · '+planDate(p)+'</small><b>'+
        escText(title(p))+'</b><img alt="'+p.label+'"></div>').join('')+'</div>'+
      '<p>'+escText(b.note)+'</p>'
    function scope(key){
      dialog.querySelectorAll('img').forEach((img,i)=>img.src=absolute('history/'+[a,b][i].commit+'.svg'+(key==='kitchen'?'#kitchen':'')))
      for(const btn of dialog.querySelectorAll('[data-scope]'))btn.setAttribute('aria-pressed',btn.dataset.scope===key)
    }
    dialog.onclick=e=>{
      if(e.target.closest('.logHeader button'))dialog.close()
      if(e.target.dataset.scope)scope(e.target.dataset.scope)
    }
    dialog.onclose=()=>dialog.remove()
    document.body.append(dialog)
    scope('kitchen')
    dialog.showModal()
  }
  document.addEventListener('keydown',e=>{
    if(document.getElementById('versionDiff')||panel.matches(':modal')){
      e.stopPropagation()
    }else if(panel.open&&e.key==='Escape'&&!document.querySelector('#modal[open]')){
      e.stopPropagation()
      display(false)
    }
  },true)
  display(params.get('history')==='1')
})()
