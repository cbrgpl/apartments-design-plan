'use strict'
const $=id=>document.getElementById(id)
const paths={
  plan:'M3 3h18v18H3zM3 13h7m6 0h5M14 3v10M9 17v4',
  chair:'M5 11V7q0-3 3-3h8q3 0 3 3v4M3 18v-6a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v6ZM5 18v2m14-2v2',
  cube:'M12 2 3 7v10l9 5 9-5V7Zm0 20V12L3 7m9 5 9-5',
  blocks:'M12 2 7 5v5l5 3 5-3V5ZM7 5l5 3 5-3m-5 3v5L7 16l-5-3 5-3m-5 3v6l5 3 5-3v-6l5 3 5-3-5-3m5 3v6l-5 3-5-3m5-3v6M7 16v6',
  history:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  file:'M5 3h9l5 5v13H5ZM14 3v6h5M9 13h6m-6 4h4',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  ruler:'M3 16 16 3l5 5L8 21ZM7 12l2 2m1-5 3 3m0-6 2 2',
  close:'M6 6l12 12M6 18 18 6',minus:'M5 12h14',plus:'M5 12h14M12 5v14',
  fit:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
  bed:'M3 20V5h18v15M3 17h18M3 12h18M6 12V9h4v3m4 0V9h4v3',
  work:'M3 4h18v12H3ZM12 16v4m-5 0h10',
  desk:'M3 10h18v3H3Zm2 3v8m14-8v8M9 13v4H5M13 4h5v6h-5Z',
  bath:'M3 12h18v2q0 5-5 5H8q-5 0-5-5zM5 12V6a3 3 0 0 1 6 0M9 6h4M7 19v2m10-2v2',
  washer:'M5 2h14v20H5zM5 7h14M8 4.5h1m2 0h1M16 14a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  door:'M3 21h18M6 21V3h12v18m-4-9h1',
  hall:'M3 3h18v18H3zM8 17V7h8v10zM3 3l5 4m13-4-5 4M3 21l5-4m13 4-5-4',
  sun:'M12 2v3m7 0-2 2M5 5l2 2m-5 6h20M6 17h12M9 21h6M7 13a5 5 0 0 1 10 0',
  leaf:'M4 20 16 8M6 18C-3 4 16 6 20 3c0 13-2 18-14 15Z'
}
const icon=name=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>'
for(const el of document.querySelectorAll('[data-icon]'))el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon))
const params=new URLSearchParams(location.search)
if(params.has('view'))location.replace('library.html'+location.search+location.hash)
const page=params.get('page'), hardware=page==='hardware', library=hardware||page==='furniture'
const localPlan=location.port==='8766'&&['localhost','127.0.0.1'].includes(location.hostname)
function sceneURL(file,id){
  const url=new URL((location.protocol==='file:'?'../':'')+'walk/'+file+'.html',location.href)
  if(localPlan)url.port=8765
  if(id)url.searchParams.set('room',id)
  return url
}
const layout=layout06(layout05(layout04(storagePlan(objects))))
let products,current
const roomList=[4,1,3,2,9,8,7,6,10,11].map((id,i)=>{
  const room=roomModel(id,[])
  room.tint=['#cce6d9','#f6dfc5','#d8e6fa','#e5dcf6','#f5d6c8','#e3e7e8','#cde9ef','#f5eabf','#dbeace','#d2e7e5'][i]
  room.icon=['chair','bed','work','desk','door','hall','bath','washer','sun','leaf'][i]
  return room
})
const area=n=>n.toFixed(2).replace('.',',')+' м²'
async function start(){
  products=await fetch('products.json').then(response=>response.json())
  current=roomList.find(r=>r.id===Number(params.get('room'))&&(!library||products.some(p=>p.room===r.id)))
  const allArea=area(roomList.reduce((sum,r)=>sum+r.area,0))
  const {bind,t}=window.apartmentLanguage
  const title=hardware?'hardware':library?'furniture':'plan'
  bind(document.querySelector('h1'),title)
  bind($('eyebrow'),hardware?'fittings':library?'library':'draft')
  function heading(){
    document.title=t(title)+' · '+t('project')
    $('summary').textContent=hardware?t('methods'):library?t('sets',{count:products.length}):
      t('rooms',{count:roomList.length})+' · '+window.apartmentLanguage.text(allArea)
  }
  heading()
  window.addEventListener('languagechange',heading)
  $('work').hidden=library
  $('library').hidden=!library
  document.body.classList.toggle('catalog',library)
  const navigation=document.querySelector('nav').children
  navigation[hardware?2:library?1:0].setAttribute('aria-current','page')
  function linkRooms(room){
    const id=room?.id
    navigation[0].href=id?'?room='+id:'index.html'
    navigation[1].href='?page=furniture'+(id?'&room='+id:'')
    navigation[3].href=sceneURL('index',id)
    navigation[4].href=sceneURL('voxel',id)
  }
  linkRooms(current)
  function filterLink(href,name,count,id='',glyph='plan',tint='#e4efec'){
    return '<a href="'+href+'" data-filter="'+id+'"><b style="--tint:'+tint+'">'+icon(glyph)+'</b>'+name+'<span>'+count+'</span></a>'
  }
  function markFilter(id){
    for(const link of $('filters').children){
      if(link.dataset.filter===String(id??''))link.setAttribute('aria-current','true')
      else link.removeAttribute('aria-current')
    }
  }
  if(!hardware){
    const href=library?'?page=furniture':'index.html'
    $('filters').innerHTML=filterLink(href,library?'Вся мебель':'Вся квартира',library?products.length:allArea)+roomList.map(r=>{
      const count=products.filter(p=>p.room===r.id).length
      if(library&&!count)return ''
      return filterLink(library?href+'&room='+r.id:'?room='+r.id,r.name,library?count:area(r.area),r.id,r.icon,r.tint)
    }).join('')
    markFilter(current?.id)
    if(library&&current)$('filters').querySelector('[aria-current]').scrollIntoView({block:'nearest',inline:'center'})
  }
  if(library){
    const search=document.querySelector('input[type=search]')
    search.placeholder=hardware?'Название крепления…':'Мебель или комната…'
    const filter=()=>{
      const q=search.value.toLowerCase().trim()
      let shown=0
      for(const card of $('cards').children){
        card.hidden=!card.dataset.search.includes(q)&&card.dataset.code?.toLowerCase()!==q
        if(!card.hidden)shown++
      }
      bind($('count'),shown?'results':'empty',{count:shown})
    }
    search.oninput=filter
    if(location.protocol==='file:'){
      location.replace('http://127.0.0.1:8765/'+location.search)
      return
    }
    const modal=$('model')
    let instance
    $('closeModel').onclick=()=>modal.close()
    modal.onclose=()=>{
      instance?.dispose()
      instance=null
      $('widget').replaceChildren()
      const url=new URL(location.href)
      if(url.searchParams.has('model')){
        url.searchParams.delete('model')
        url.searchParams.delete('drawing')
        url.searchParams.delete('part')
        history.replaceState(null,'',url)
      }
    }
    async function showModel(key,drawing=false){
      $('study').hidden=hardware
      $('study').href='viewer.html?v=6#item-'+key
      modal.showModal()
      const url=new URL(location.href)
      url.searchParams.set('model',key)
      if(drawing)url.searchParams.set('drawing','1')
      history.replaceState(null,'',url)
      $('widget').textContent=t('loading')
      try{
        const {show,loadProduct}=await import('./models.js')
        const product=hardware?null:await loadProduct(key)
        if(!modal.open||new URL(location.href).searchParams.get('model')!==key)return
        $('widget').replaceChildren()
        instance=show($('widget'),key,()=>modal.close(),product,drawing,url.searchParams.get('part'))
      }catch(error){
        $('widget').textContent=t('modelUnavailable')
        console.error(error)
      }
    }
    $('cards').onclick=e=>{
      const button=e.target.closest('[data-model],[data-drawing]')
      if(button)showModel(button.dataset.model||button.dataset.drawing,!!button.dataset.drawing)
    }
    const {directory,furniture}=await import('./models.js')
    if(hardware)directory($('cards'),$('filters'),filterLink,markFilter,filter)
    else await furniture($('cards'),products.filter(p=>!current||p.room===current.id))
    filter()
    const key=params.get('model')
    if(key&&[...$('cards').querySelectorAll('[data-model]')].some(b=>b.dataset.model===key))showModel(key,params.get('drawing')==='1')
  }else{
    const {startMap}=await import('./map.js')
    startMap(linkRooms,markFilter)
  }
}
start().catch(error=>{
  console.error(error)
  $(library?'cards':'work').textContent=window.apartmentLanguage.t('projectUnavailable')
})
