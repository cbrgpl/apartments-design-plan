'use strict'
function startMap(linkRooms,markFilter){
  const svg=$('map'),detail=$('detail'),modes=$('modes')
  const dims=[-1100,-4330,12400,9250],normal=[-660,-3840,11560,8490]
  let mode='furnished',selected=current,zoom=1,cx,cy
  const points=r=>r.polygon.map(p=>p.join(',')).join(' ')
  const parts=layout.map(o=>({...o,parts:slice(o.parts,0,1350)})).filter(o=>o.parts.length)
  const structure=parts.filter(o=>['walls','open'].includes(o.layer))
  const depth=o=>['rug','doormat','chase'].includes(o.kind)?-1:bounds(o.parts)[2]
  const drawing=items=>items.map(o=>symbol(o,o.parts)).join('')
  const walls=drawing(structure)
  const furniture=drawing(parts.filter(o=>!structure.includes(o)&&o.layer!=='light').sort((a,b)=>depth(a)-depth(b)))
  const floors='<defs><pattern id="floor" width="1600" height="340" patternUnits="userSpaceOnUse">'+
    R(0,0,1600,340,'#fcf6eb',0,'none')+L('M0 0H1600M0 170H1600M360 0V170M1190 170V340','#eee4d4',7)+'</pattern>'+
    '<pattern id="tiles" width="330" height="330" patternUnits="userSpaceOnUse">'+R(0,0,330,330,'#eaf0ef',0,'#cedddb',8)+'</pattern>'+
    '<pattern id="hatch" width="36" height="36" patternUnits="userSpaceOnUse">'+R(0,0,36,36,'#ecdfcd',0,'none')+L('M0 0L36 36','#d6c5ab',6)+'</pattern></defs>'
  const badges=roomList.map(r=>{
    const [,,x,y]=rooms.find(([id])=>id===r.id)
    return '<g data-badge="'+r.id+'" transform="translate('+x+' '+y+')">'+C(0,0,305,r.tint)+
      '<path d="'+paths[r.icon]+'" transform="translate(-192 -192) scale(16)" fill="none" stroke="#294641" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>'
  }).join('')
  function render(){
    const zones=mode==='zones'
    const floor=roomList.map(r=>'<polygon points="'+points(r)+'" fill="'+(zones?r.tint:[6,7,10,11].includes(r.id)?'url(#tiles)':'url(#floor)')+'"/>')
    svg.innerHTML=floors+floor.join('')+'<g class="walls">'+walls+'</g>'+
      (zones?'':'<g class="fittings" opacity="'+(mode==='sizes' ? .42 : 1)+'">'+furniture+'</g>')+
      (mode==='sizes'?dimensions():'')+
      roomList.map(r=>'<polygon class="target" data-id="'+r.id+'" points="'+points(r)+'" tabindex="0" role="button" aria-label="'+r.name+'"/>').join('')+
      '<g class="label">'+names(6,0,1350)+'</g><g class="badges">'+badges+'</g>'
    for(const button of modes.children)button.setAttribute('aria-pressed',button.dataset.mode===mode)
    selectRoom(selected)
    fit()
  }
  function selectRoom(room){
    selected=room
    const id=room?.id
    if(room)document.querySelector('aside').scrollTop=0
    for(const badge of svg.querySelectorAll('[data-badge]'))badge.classList.toggle('active',+badge.dataset.badge===id)
    linkRooms(room)
    markFilter(id)
    for(const target of svg.querySelectorAll('.target')){
      const active=+target.dataset.id===id
      target.classList.toggle('selected',active)
      target.setAttribute('aria-pressed',active)
    }
    const url=new URL(location.href)
    if(id)url.searchParams.set('room',id)
    else url.searchParams.delete('room')
    if(url.href!==location.href)history.replaceState(null,'',url)
    detail.hidden=!room
    if(!room)return
    const count=products.filter(p=>p.room===id).length
    detail.innerHTML='<div><div><h2>'+room.name+'</h2><small>'+area(room.area)+'</small></div><button aria-label="Снять выбор">'+icon('close')+'</button></div>'+
      '<a href="viewer.html?v=6#room-'+id+'">'+icon('plan')+'Чертёж</a>'+
      (count?'<a href="?page=furniture&room='+id+'">'+icon('chair')+'Мебель · '+count+'</a>':'')+
      '<a href="'+sceneURL('index',id)+'">'+icon('cube')+'Прогулка</a><a href="'+sceneURL('voxel',id)+'">'+icon('blocks')+'Воксели</a>'
    detail.querySelector('button').onclick=()=>selectRoom()
    if(matchMedia('(max-width:740px)').matches)$('work').scrollIntoView({block:'start'})
  }
  $('filters').onclick=e=>{
    const link=e.target.closest('a')
    if(!link||e.metaKey||e.ctrlKey)return
    e.preventDefault()
    const room=roomList.find(r=>r.id===+link.dataset.filter)
    selectRoom(room)
    $('work').scrollIntoView({block:'start'})
    fit()
  }
  modes.onclick=e=>{
    const button=e.target.closest('button')
    if(!button||mode===button.dataset.mode)return
    mode=button.dataset.mode
    render()
  }
  function fit(){
    const [x,y,w,h]=mode==='sizes'?dims:normal
    cx=x+w/2;cy=y+h/2;zoom=1
    update()
  }
  function update(){
    const [x,y,w,h]=mode==='sizes'?dims:normal
    cx=Math.max(x,Math.min(cx,x+w))
    cy=Math.max(y,Math.min(cy,y+h))
    svg.setAttribute('viewBox',[cx-w/zoom/2,cy-h/zoom/2,w/zoom,h/zoom].join(' '))
    $('percent').textContent=Math.round(zoom*100)+'%'
    const px=svg.getScreenCTM().a
    svg.classList.toggle('compact',px<.056)
    const unit=[2000,1000,500,200,100,50].find(n=>n*px<=Math.min(110,svg.clientWidth*.26))||50
    $('scale').textContent=unit>=1000?unit/1000+' м':unit+' мм'
    $('scale').style.width=unit*px+'px'
  }
  function magnify(factor,x,y){
    const next=Math.min(8,Math.max(.65,zoom*factor))
    if(x!==undefined){
      const point=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM().inverse())
      cx+=(point.x-cx)*(1-zoom/next)
      cy+=(point.y-cy)*(1-zoom/next)
    }
    zoom=next
    update()
  }
  $('zoom').onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    if(b.dataset.icon==='plus')magnify(1.25)
    else if(b.dataset.icon==='minus')magnify(.8)
    else fit()
  }
  svg.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0015),e.clientX,e.clientY)}
  const pointers=new Map()
  let press
  const distance=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
  svg.onpointerdown=e=>{
    if(e.button!==0)return
    svg.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,e)
    press=pointers.size===1?e:null
  }
  svg.onpointermove=e=>{
    const old=pointers.get(e.pointerId)
    if(!old)return
    if(press&&distance(e,press)<5)return
    press=null
    pointers.set(e.pointerId,e)
    if(pointers.size===1){
      const scale=svg.getScreenCTM().a
      cx-=(e.clientX-old.clientX)/scale
      cy-=(e.clientY-old.clientY)/scale
      update()
    }else{
      const other=[...pointers.values()].find(p=>p!==e)
      magnify(distance(other,e)/Math.max(1,distance(other,old)),(e.clientX+other.clientX)/2,(e.clientY+other.clientY)/2)
    }
  }
  svg.onpointercancel=svg.onpointerup=e=>{
    pointers.delete(e.pointerId)
    if(press&&e.type==='pointerup'&&distance(e,press)<5){
      const id=Number(press.target.dataset.id)
      selectRoom(selected?.id===id?null:roomList.find(r=>r.id===id))
    }
    press=null
  }
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return
    if(e.key==='Escape')selectRoom()
    if(e.key==='0')fit()
    if(e.key==='+'||e.key==='=')magnify(1.25)
    if(e.key==='-')magnify(.8)
    if(e.target.matches('.target')&&['Enter',' '].includes(e.key)){
      e.preventDefault()
      selectRoom(roomList.find(r=>r.id===+e.target.dataset.id))
    }
  })
  render()
  new ResizeObserver(update).observe(svg)
}
