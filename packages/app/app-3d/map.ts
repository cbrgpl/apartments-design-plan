import type {Vector3} from 'three'
import {drawTour} from './tour'
import {site,walk, ui, aerial, $, canvas, map, notice} from './state'
import {mode,orient} from './camera'

function drawRoute(ctx:CanvasRenderingContext2D,project:(x:number,z:number)=>[number,number],width:number){
  if(!walk.simulation?.sample)return
  const {path}=walk.simulation.sample
  ctx.save()
  ctx.lineJoin=ctx.lineCap='round'
  ctx.beginPath()
  for(const p of path)ctx.lineTo(...project(p.x,p.z))
  ctx.lineWidth=width+2
  ctx.strokeStyle='white'
  ctx.stroke()
  ctx.lineWidth=width
  ctx.strokeStyle='#007963'
  ctx.stroke()
  const goal=path[path.length-1]
  ctx.beginPath()
  ctx.arc(...project(goal.x,goal.z),width*1.5,0,2*Math.PI)
  ctx.fillStyle='white'
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

export function renderMap() {
  if(!walk.active || !walk.post || (!walk.redraw && !walk.labelsDirty))return
  const w=innerWidth,h=innerHeight,m=walk.metres
  const c=Math.cos(walk.rotation),s=Math.sin(walk.rotation)
  aerial.up.set(-s,0,-c)
  aerial.lookAt(aerial.position.x,walk.active.nav.y,aerial.position.z)
  aerial.right=w*m/2;aerial.left=-aerial.right
  aerial.top=h*m/2;aerial.bottom=-aerial.top
  aerial.updateProjectionMatrix()
  if(walk.redraw)drawTour(walk.post,walk.active,aerial)
  walk.labelsDirty=false
  const surface=$<HTMLCanvasElement>('labels'),ctx=surface.getContext('2d')
  if(!ctx)return
  const ratio=Math.min(devicePixelRatio,2)
  if(surface.width!==Math.round(w*ratio)||surface.height!==Math.round(h*ratio)){
    surface.width=Math.round(w*ratio)
    surface.height=Math.round(h*ratio)
  }
  ctx.setTransform(ratio,0,0,ratio,0,0)
  ctx.clearRect(0,0,w,h)
  ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='bold 14px system-ui'
  const project=(x:number,z:number):[number,number]=>{
    const dx=x-aerial.position.x,dz=z-aerial.position.z
    return [w/2+(dx*c-dz*s)/m,h/2+(dx*s+dz*c)/m]
  }
  const area=walk.active.profile?.environment
  const inside=m*Math.min(w,h)<38 || !walk.active.sky.labels
  ui.mapInside=inside
  if(area && walk.active.sky.labels && !inside){
    ctx.beginPath()
    for(const [x,z] of area.boundary)ctx.lineTo(...project(x,z))
    ctx.closePath();ctx.fillStyle='#d75e3985';ctx.strokeStyle='#fff';ctx.lineWidth=2
    ctx.fill();ctx.stroke()
    for(const [x,z,name] of walk.active.sky.labels) {
      const [a,b]=project(x,z)
      if(m>area.hideAt[name])continue
      const length=ctx.measureText(name).width+16
      if(a<length/2+4 || a>w-length/2-4 || b<92 || b>h-93)continue
      ctx.beginPath();ctx.roundRect(a-length/2,b-12,length,24,8)
      ctx.fillStyle=name===area.highlight?'#bf4824':'#173832de'
      ctx.fill();ctx.fillStyle='white';ctx.fillText(site.language.text(name),a,b)
    }
  }else{
    const p=walk.active.cam.position
    drawRoute(ctx,project,3)
    ctx.save()
    ctx.translate(...project(p.x,p.z));ctx.rotate(walk.yaw+walk.rotation)
    ctx.fillStyle='#e35b32';ctx.strokeStyle='white';ctx.lineWidth=2
    ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(9,10);ctx.lineTo(0,6);ctx.lineTo(-9,10)
    ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
  }
  const length=[.1,.2,.5,1,2,5,10,20,50,100].filter(n=>n/m<=108).pop() || .1
  ui.scaleText=length<1?Math.round(length*100)+' см':length+' м'
  ui.scaleWidth=length/m
  walk.redraw=false
}

export function showMap() {
  if(!walk.active || ui.mini || !$('roomPanel').matches(':popover-open'))return
  const {plan,px,pz}=walk.active.nav, p=walk.active.cam.position
  const ctx = map.getContext('2d')
  if(!ctx)return
  ctx.clearRect(0,0,map.width,map.height)
  ctx.drawImage(plan,0,0,map.width,map.height)
  drawRoute(ctx,(x,z)=>[px(x)*map.width/plan.width,pz(z)*map.height/plan.height],7)
  ctx.save()
  ctx.translate(px(p.x)*map.width/plan.width,pz(p.z)*map.height/plan.height)
  ctx.rotate(-walk.active.cam.rotation.y)
  ctx.beginPath()
  ctx.moveTo(0,0);ctx.arc(0,0,72,-2.2,-.94);ctx.closePath()
  ctx.fillStyle='rgba(234,104,48,.4)';ctx.fill()
  ctx.beginPath();ctx.arc(0,0,13,0,Math.PI*2)
  ctx.fillStyle='#df5934';ctx.fill()
  ctx.lineWidth=4;ctx.strokeStyle='#fff';ctx.stroke()
  ctx.restore()
}

export function collapsePlan(collapsed:boolean){
  ui.mini=collapsed
  if(!collapsed && walk.active)showMap()
}

function placeCamera(pos:Vector3){
  if(!walk.active)return
  walk.orbitFocus=false
  walk.radius=0
  walk.active.cam.position.copy(pos)
  walk.pitch=-.07
  ui.free=true
  orient()
  canvas.focus()
}
export function enterPlanAt(e:PointerEvent){
  if(!walk.active||walk.simulation||!ui.mapInside)return
  const {px,pz,near}=walk.active.nav
  const dx=(e.clientX-innerWidth/2)*walk.metres,dz=(e.clientY-innerHeight/2)*walk.metres
  const x=aerial.position.x+dx*Math.cos(walk.rotation)+dz*Math.sin(walk.rotation)
  const z=aerial.position.z-dx*Math.sin(walk.rotation)+dz*Math.cos(walk.rotation)
  const pos=near(px(x),pz(z))
  if(!pos||Math.hypot(pos.x-x,pos.z-z)>.55)return notice('Выберите свободное место на полу',1800)
  mode(false)
  placeCamera(pos)
}

export function selectMapPosition(e:MouseEvent) {
    if(!walk.active || walk.simulation)return
    const r=map.getBoundingClientRect(),{plan,near}=walk.active.nav
    const pos=near((e.clientX-r.left)*plan.width/r.width,(e.clientY-r.top)*plan.height/r.height)
    if(!pos)return
    $('roomPanel').hidePopover()
    placeCamera(pos)
}
