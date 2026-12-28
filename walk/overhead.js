'use strict'

// Карту и прогулку рисуем из одной сцены, у каждой своя камера.
const aerial=new T.OrthographicCamera(-1,1,1,-1,.1,400)
aerial.layers.enable(2)
let overhead=false, metres=0, rotation=0, labelsDirty=false, fittedMap=null
window.addEventListener('languagechange',()=>{if(overhead)labelsDirty=true})
function mode(enabled) {
  if(!active)return
  finishFlight()
  movingUntil=0
  overhead=enabled
  document.body.classList.toggle('overhead',enabled)
  $('overview').setAttribute('aria-pressed',String(enabled))
  $('overview').querySelector('span').textContent=enabled?'В 3D':'План'
  $('overview').setAttribute('aria-label',enabled?'Вернуться в 3D':'План сверху')
  $('labels').hidden=$('mapTools').hidden=$('scale').hidden=!enabled
  $('yard').hidden=!active.sky.labels
  if(enabled && !metres)frameMap(false)
  engine.shadowMap.needsUpdate=true
  redraw=true
  canvas.focus()
}
function frameMap(yard) {
  const {x,X,z,Z,y}=active.nav.bounds
  fittedMap=yard
  aerial.position.set((x+X)/2,y+170,(z+Z)/2-(yard?22:0))
  const c=Math.abs(Math.cos(rotation)),s=Math.abs(Math.sin(rotation))
  metres=yard ? 178/Math.min(innerWidth,innerHeight) :
    Math.max(((X-x)*c+(Z-z)*s)/(innerWidth*.9),((Z-z)*c+(X-x)*s)/Math.max(120,innerHeight-174))
  redraw=true
}
function pan(dx,dz) {
  fittedMap=null
  movingUntil=performance.now()+160
  const c=Math.cos(rotation),s=Math.sin(rotation)
  const {x,X,z,Z}=active.nav.bounds, padding=active.sky.labels?150:0
  const p=aerial.position
  p.x=clamp(p.x+dx*c+dz*s,x-padding,X+padding)
  p.z=clamp(p.z-dx*s+dz*c,z-padding,Z+padding)
  redraw=true
}
function zoom(factor,x=innerWidth/2,z=innerHeight/2) {
  const before=metres
  const size=Math.min(innerWidth,innerHeight)
  const {x:a,X,z:b,Z}=active.nav.bounds
  const limit=active.sky.labels?320:Math.hypot(X-a,Z-b)*2
  metres=clamp(before*factor,2/size,limit/size)
  pan((before-metres)*(x-innerWidth/2),(before-metres)*(z-innerHeight/2))
}
function renderMap() {
  if(!redraw && !labelsDirty)return
  const w=innerWidth,h=innerHeight,m=metres
  const c=Math.cos(rotation),s=Math.sin(rotation)
  aerial.up.set(-s,0,-c)
  aerial.lookAt(aerial.position.x,active.nav.y,aerial.position.z)
  aerial.right=w*m/2;aerial.left=-aerial.right
  aerial.top=h*m/2;aerial.bottom=-aerial.top
  aerial.updateProjectionMatrix()
  if(redraw)drawTour(active,aerial)
  labelsDirty=false
  const surface=$('labels'),ctx=surface.getContext('2d')
  const ratio=Math.min(devicePixelRatio,2)
  if(surface.width!==Math.round(w*ratio)||surface.height!==Math.round(h*ratio)){
    surface.width=Math.round(w*ratio)
    surface.height=Math.round(h*ratio)
  }
  ctx.setTransform(ratio,0,0,ratio,0,0)
  ctx.clearRect(0,0,w,h)
  ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='bold 14px system-ui'
  const project=(x,z)=>{
    const dx=x-aerial.position.x,dz=z-aerial.position.z
    return [w/2+(dx*c-dz*s)/m,h/2+(dx*s+dz*c)/m]
  }
  const inside=m*Math.min(w,h)<38 || !active.sky.labels
  $('mapHint').hidden=!inside||!!simulation
  $('flat').setAttribute('aria-pressed',String(inside))
  $('yard').setAttribute('aria-pressed',String(!inside))
  if(active.sky.labels && !inside){
    ctx.beginPath()
    for(const [x,z] of [[-.3,-3.58],[10.51,-3.58],[10.51,2.19],[7.04,2.19],[7.04,4.21],[-.3,4.21]])ctx.lineTo(...project(x,z))
    ctx.closePath();ctx.fillStyle='#d75e3985';ctx.strokeStyle='#fff';ctx.lineWidth=2
    ctx.fill();ctx.stroke()
    for(const [x,z,name] of active.sky.labels) {
      const [a,b]=project(x,z)
      if(name==='7' && m>.54)continue
      const length=ctx.measureText(name).width+16
      if(a<length/2+4 || a>w-length/2-4 || b<92 || b>h-93)continue
      ctx.beginPath();ctx.roundRect(a-length/2,b-12,length,24,8)
      ctx.fillStyle=name==='4С'?'#bf4824':'#173832de'
      ctx.fill();ctx.fillStyle='white';ctx.fillText(window.apartmentLanguage?.text(name)??name,a,b)
    }
  }else{
    const p=active.cam.position
    drawRoute(ctx,project,3)
    ctx.save()
    ctx.translate(...project(p.x,p.z));ctx.rotate(yaw+rotation)
    ctx.fillStyle='#e35b32';ctx.strokeStyle='white';ctx.lineWidth=2
    ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(9,10);ctx.lineTo(0,6);ctx.lineTo(-9,10)
    ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
  }
  const length=[.1,.2,.5,1,2,5,10,20,50,100].filter(n=>n/m<=108).pop() || .1
  $('scale').textContent=length<1?Math.round(length*100)+' см':length+' м'
  $('scale').style.width=length/m+'px'
  redraw=false
}

function showMap() {
  if($('mapBox').classList.contains('mini') || !$('roomPanel').matches(':popover-open'))return
  const {plan,px,pz}=active.nav, p=active.cam.position
  const ctx = map.getContext('2d')
  ctx.clearRect(0,0,map.width,map.height)
  ctx.drawImage(plan,0,0,map.width,map.height)
  drawRoute(ctx,(x,z)=>[px(x)*map.width/plan.width,pz(z)*map.height/plan.height],7)
  ctx.save()
  ctx.translate(px(p.x)*map.width/plan.width,pz(p.z)*map.height/plan.height)
  ctx.rotate(-active.cam.rotation.y)
  ctx.beginPath()
  ctx.moveTo(0,0);ctx.arc(0,0,72,-2.2,-.94);ctx.closePath()
  ctx.fillStyle='rgba(234,104,48,.4)';ctx.fill()
  ctx.beginPath();ctx.arc(0,0,13,0,Math.PI*2)
  ctx.fillStyle='#df5934';ctx.fill()
  ctx.lineWidth=4;ctx.strokeStyle='#fff';ctx.stroke()
  ctx.restore()
}

function collapsePlan(collapsed){
  $('mapBox').classList.toggle('mini',collapsed)
  $('roomList').hidden=!collapsed
  $('mapToggle').setAttribute('aria-expanded',String(!collapsed))
  if(!collapsed && active)showMap()
}

function placeCamera(pos){
  orbitFocus=false
  radius=0
  active.cam.position.copy(pos)
  pitch=-.07
  viewLabel(true)
  orient()
  canvas.focus()
}
function enterPlanAt(e){
  if(simulation||$('yard').getAttribute('aria-pressed')==='true')return
  const {px,pz,near}=active.nav
  const dx=(e.clientX-innerWidth/2)*metres,dz=(e.clientY-innerHeight/2)*metres
  const x=aerial.position.x+dx*Math.cos(rotation)+dz*Math.sin(rotation)
  const z=aerial.position.z-dx*Math.sin(rotation)+dz*Math.cos(rotation)
  const pos=near(px(x),pz(z))
  if(!pos||Math.hypot(pos.x-x,pos.z-z)>.55)return notice('Выберите свободное место на полу',1800)
  mode(false)
  placeCamera(pos)
}
function bindMap(){
  $('overview').onclick=()=>mode(!overhead)
  $('back').onclick=()=>mode(false)
  $('flat').onclick=()=>frameMap(false)
  $('yard').onclick=()=>frameMap(true)
  $('plus').onclick=()=>zoom(.65)
  $('minus').onclick=()=>zoom(1/.65)
  map.onclick=e=>{
    if(!active || simulation)return
    const r=map.getBoundingClientRect(),{plan,near}=active.nav
    const pos=near((e.clientX-r.left)*plan.width/r.width,(e.clientY-r.top)*plan.height/r.height)
    if(!pos)return
    $('roomPanel').hidePopover()
    placeCamera(pos)
  }
  $('mapToggle').onclick=()=>collapsePlan(!$('mapBox').classList.contains('mini'))
}
