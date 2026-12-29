import {inspect} from './modules/parametric/resolve.js'
import {loadProduct} from './product-data.js'

// Порядок SVG задаёт первый предмет. Внутри него смотрим сверху в пределах текущего среза.
const high=1350
function contains(box,{x,y}){
  return x>=box[0]&&x<=box[3]&&y>=box[1]&&y<=box[4]&&box[2]<high&&box[5]>0
}
async function pickPath(item,point){
  const lineage=furnitureLineage(item)
  const unit=lineage[0],product=products.find(p=>p.id===unit.id)
  const planPath=()=>lineage.map(n=>({id:n.id,name:n.name,box:n.box,size:furnitureSize(n),
    href:'viewer.html?v=6#item-'+n.id}))
  if(!product)return planPath()
  const model=await loadProduct(product.id)
  const nodes=inspect(model),frame=furnitureFrame(unit.box,unit.side)
  // Габарит на плане может включать выступающее наполнение. Задняя грань корпуса общая.
  const offset=frame.d-nodes.get(model.root.id).size[1]
  function describe(node){
    const {origin,size}=nodes.get(node.id)
    const start=[origin[0],origin[1]+offset,origin[2]]
    const box=frame.world([...start,...start.map((v,i)=>v+size[i])])
    return {id:node.id,name:node.name,box,size,
      href:'?page=furniture&room='+product.room+'&model='+product.id+'&drawing=1&part='+node.id}
  }
  const key=product.aliases?.[item.id]||item.id.replaceAll('/','__')
  function find(node){
    if(node.id===key)return [node]
    for(const child of node.children||[]){
      const branch=find(child)
      if(branch)return [node,...branch]
    }
  }
  const branch=find(model.root)
  if(!branch)return planPath()
  let parent=branch.at(-1)
  while(parent.children){
    let top=-Infinity,next
    for(const child of parent.children){
      const {box}=describe(child)
      const z=Math.min(high,box[5])
      if(z>=top&&contains(box,point)){
        top=z
        next=child
      }
    }
    if(!next)break
    branch.push(next)
    parent=next
  }
  return branch.map(describe)
}

export async function startMap(linkRooms,markFilter){
  const svg=$('map'),detail=$('detail'),modes=$('modes')
  const dims=[-1100,-4330,12400,9250],normal=[-660,-3840,11560,8490]
  let mode='furnished',selected=current,zoom=1,cx,cy
  const points=r=>r.polygon.map(p=>p.join(',')).join(' ')
  await loadKitchen()
  const plan=layout06(layout05(layout04(storagePlan(objects))))
  const catalog=furnitureCatalog(plan)
  const parts=catalog.items.map((o,index)=>({...o,index,parts:slice(o.parts,0,high)})).filter(o=>o.parts.length)
  const structure=parts.filter(o=>['walls','open'].includes(o.layer))
  const depth=o=>['rug','doormat','chase'].includes(o.kind)?-1:bounds(o.parts)[2]
  const drawing=items=>items.map(o=>'<g data-piece="'+o.index+'">'+symbol(o,o.parts)+'</g>').join('')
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
  let pick
  function render(){
    const zones=mode==='zones'
    const floor=roomList.map(r=>'<polygon points="'+points(r)+'" fill="'+(zones?r.tint:[6,7,10,11].includes(r.id)?'url(#tiles)':'url(#floor)')+'"/>')
    svg.innerHTML=floors+floor.join('')+'<g class="walls">'+walls+'</g>'+
      (zones?'':'<g class="fittings" opacity="'+(mode==='sizes' ? .42 : 1)+'">'+furniture+'</g>')+
      (mode==='sizes'?dimensions():'')+
      roomList.map(r=>'<polygon class="target" data-id="'+r.id+'" points="'+points(r)+'" tabindex="0" role="button" aria-label="'+r.name+'"/>').join('')+
      '<g class="label">'+names(6,0,high)+'</g><g class="badges">'+badges+'</g><g id="picked"></g>'
    for(const button of modes.children)button.setAttribute('aria-pressed',button.dataset.mode===mode)
    selectRoom(pick?null:selected)
    fit()
  }
  function roomContext(room){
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
  }
  const kitchenLink='<a href="?page=furniture&room=4&model=kitchen">'+icon('cube')+'Кухня в 3D</a>'
  function selectRoom(room){
    pick=null
    $('picked').replaceChildren()
    svg.classList.remove('hasPiece')
    roomContext(room)
    detail.hidden=!room
    detail.classList.remove('object')
    if(!room)return detail.replaceChildren()
    const id=room.id
    const count=products.filter(p=>p.room===id).length
    detail.innerHTML='<div><div><h2>'+room.name+'</h2><small>'+area(room.area)+'</small></div><button aria-label="Снять выбор">'+icon('close')+'</button></div>'+
      '<a href="viewer.html?v=6#room-'+id+'">'+icon('plan')+'Чертёж</a>'+
      (id===4?kitchenLink:'')+
      (count?'<a href="?page=furniture&room='+id+'">'+icon('chair')+'Мебель · '+count+'</a>':'')+
      '<a href="'+sceneURL('index',id)+'">'+icon('cube')+'Прогулка</a><a href="'+sceneURL('voxel',id)+'">'+icon('blocks')+'Воксели</a>'
    detail.querySelector('button').onclick=()=>selectRoom()
    if(matchMedia('(max-width:740px)').matches)$('work').scrollIntoView({block:'start'})
  }
  function showPick(){
    const {path,level}=pick
    const node=path[level],parent=path[level-1]
    const [x,y,,X,Y]=node.box
    $('picked').innerHTML=`<rect data-node="${esc(node.id)}" x="${x}" y="${y}" width="${X-x}" height="${Y-y}"/>`
    detail.hidden=false
    detail.classList.add('object')
    detail.innerHTML='<div><div><small>'+esc(parent?.name||selected?.name||'Планировка')+'</small>'+
      '<h2>'+esc(node.name)+'</h2><small>'+node.size.map(mm).join(' × ')+' мм</small></div>'+
      '<button aria-label="Снять выбор">'+icon('close')+'</button></div>'+
      '<a href="'+esc(node.href)+'">'+icon('ruler')+'Чертёж</a>'+
      (path[0].id==='kitchen'?kitchenLink:'')+
      '<button id="up">'+icon('layers')+(parent?'На уровень выше':selected?'К комнате':'Весь план')+'</button>'+
      (level+1<path.length?'<button id="deeper">Внутри · '+esc(path[level+1].name)+' →</button>':'')
    if($('deeper'))$('deeper').onclick=()=>{
      pick.level++
      showPick()
      const next=$('deeper')||$('up')
      next.focus({preventScroll:true})
    }
    detail.querySelector('button').onclick=()=>selectRoom()
    $('up').onclick=()=>{
      if(!level)return selectRoom(selected)
      pick.level--
      showPick()
      $('up').focus({preventScroll:true})
    }
  }
  async function pickAt(e){
    const {clientX:x,clientY:y}=e
    const matrix=svg.getScreenCTM()
    const point=new DOMPoint(x,y).matrixTransform(matrix.inverse())
    const piece=mode!=='zones'&&document.elementsFromPoint(x,y)
      .map(el=>el.closest('#map [data-piece]')).find(Boolean)
    if(!piece){
      const id=Number(e.target.dataset.id)
      selectRoom(!pick&&selected?.id===id?null:roomList.find(r=>r.id===id))
      return
    }
    const item=catalog.byItem.get(catalog.items[+piece.dataset.piece])
    const tolerance=e.pointerType==='touch'?6:3
    const same=pick?.item===item&&Math.hypot(point.x-pick.point.x,point.y-pick.point.y)*matrix.a<=tolerance
    if(same){
      if(pick.path&&pick.level+1===pick.path.length)return
      pick.level++
      if(pick.path)showPick()
      return
    }
    const request=pick={item,point,level:0}
    roomContext(roomList.find(r=>r.id===item.room))
    svg.classList.add('hasPiece')
    try{
      const path=await pickPath(item,point)
      if(request!==pick)return
      pick.path=path
      pick.level=Math.min(pick.level,path.length-1)
      showPick()
    }catch(error){
      if(request===pick)selectRoom(selected)
      console.error(error)
    }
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
      pickAt(press)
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
