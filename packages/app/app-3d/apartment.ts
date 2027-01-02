import * as T from 'three'
import {actionOf,available,highlight} from './highlight'
import {assemble,type ApartmentProject} from './assembly'
import {buildTour,disposeScene,drawTour,makePass,setSun,sunPosition} from './tour'
import {waitingForClearance,type Control} from './interaction'
import type {KitchenState} from './kitchen-state'

const V=T.Vector3
const {clamp}=T.MathUtils
export async function apartment(canvas:HTMLCanvasElement,project:ApartmentProject,signal:AbortSignal,progress:(n:number)=>void,redraw:()=>void){
  const {tour:views,rules={}}=project.profile
  const {root,doors,controls,devices,fittings,spec}=await assemble(project,signal,progress)
  const scene=new T.Scene()
  scene.add(root)
  const renderer=new T.WebGLRenderer({canvas,alpha:false,preserveDrawingBuffer:true})
  renderer.toneMapping=T.NeutralToneMapping
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  const touch=matchMedia('(pointer:coarse)')
  touch.addEventListener('change',redraw,{signal})
  const pass=makePass(renderer,touch)
  pass.motion.depthTexture=new T.DepthTexture(1,1)
  function dispose(){
    disposeScene(scene)
    pass.target.dispose()
    pass.motion.dispose()
    renderer.dispose()
  }
  const tour=(()=>{
    try{return buildTour(pass,scene,root,project.profile.rooms[0],1,'',views,true)}
    catch(error){dispose();throw error}
  })()
  const {cam,nav,spots}=tour
  cam.near=.045
  cam.rotation.order='YXZ'
  const location=views.sun
  const day=location?new Date(location.date):new Date(),minute=location?.minute??720
  const sun=sunPosition(day,minute,location?.bearing??0,location??{lat:0,lon:0,utcMinutes:0})
  setSun(pass,tour,sun.altitude,sun.direction,minute,day.getUTCMonth())
  scene.add(doors.doors)
  // Ограничиваем число источников света на пиксель ближайшими к камере.
  const bulbs=Array.from({length:Math.min(3,fittings.length)},()=>new T.PointLight(0xffddaa,0,3.2,1.7))
  scene.add(...bulbs)
  if(tour.lights)tour.lights.lampTint.multiplyScalar(.26)
  const sizes=new T.Vector2()
  let dirty=true,preview=false
  function resize(){
    const width=canvas.clientWidth,height=canvas.clientHeight
    if(!width||!height)return
    renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(1000000/(width*height))))
    renderer.setSize(width,height,false)
    renderer.getDrawingBufferSize(sizes)
    pass.target.setSize(sizes.x,sizes.y)
    pass.motion.setSize(Math.round(sizes.x*.52),Math.round(sizes.y*.52))
    cam.aspect=width/height
    cam.fov=clamp(88/cam.aspect,63,86)
    cam.updateProjectionMatrix()
    dirty=true
    redraw()
  }
  const resizeObserver=new ResizeObserver(resize)
  resizeObserver.observe(canvas)
  resize()
  const ray=new T.Raycaster()
  ray.layers.enable(1)
  ray.far=4
  const pickable=tour.meshes.slice()
  doors.doors.traverse(o=>{if(o instanceof T.Mesh)pickable.push(o)})
  root.traverse(o=>{
    if(o instanceof T.Mesh&&o.userData.dynamic&&!pickable.includes(o))pickable.push(o)
  })
  const outline=highlight(renderer,cam,pickable,spec)
  let aim=''
  function pick(s:KitchenState,event?:PointerEvent){
    const point=new T.Vector2()
    if(event&&(touch.matches||event.pointerType!=='mouse')){
      const rect=canvas.getBoundingClientRect()
      point.set(2*(event.clientX-rect.left)/rect.width-1,1-2*(event.clientY-rect.top)/rect.height)
    }
    cam.updateMatrixWorld(true)
    ray.setFromCamera(point,cam)
    for(const hit of ray.intersectObjects(pickable,false)){
      const node=hit.object
      if(node.userData.dynamic&&(!node.visible||!node.parent?.visible))continue
      const id=actionOf(node)
      if(id===spec.kettle?.id&&s.place==='hand')continue
      return available(id,s,spec)
    }
    return ''
  }
  function go(room:number){
    const spot=spots.find(s=>s.name===views.roomViews[room])??spots[tour.initial]??spots[0]
    cam.position.copy(spot.p)
    const preset=views.preset?.[room]
    if(preset){
      cam.position.set(...preset.eye)
      cam.lookAt(...preset.target)
    }else cam.rotation.set(spot.pitch,-spot.yaw,0,'YXZ')
    dirty=true
  }
  function focus(c:Control){
    const target=c.kind==='kettle'?devices.center():c.center.clone()
    const eye=target.clone().addScaledVector(c.front,c.kind==='door'?1.22:c.kind==='kettle'?.84:1.14)
    eye.y=clamp(target.y+.36,1,1.76)
    const override=views.focus?.(c.key,c.room,target.toArray(),eye.toArray())
    if(override)eye.set(...override)
    cam.position.copy(eye)
    cam.lookAt(target)
    dirty=true
  }
  function turn(dx:number,dy:number){
    cam.rotation.y-=dx*.004
    cam.rotation.x=clamp(cam.rotation.x-dy*.004,-1.5,1.5)
    dirty=true
  }
  const local=new V()
  const solids=doors.leaves.map(node=>({node,box:new T.Box3().setFromObject(node,true).applyMatrix4(node.matrixWorld.clone().invert()).expandByScalar(.095)}))
  function can(x:number,z:number){
    return nav.can(x,z)&&!solids.some(({node,box})=>box.containsPoint(node.worldToLocal(local.set(x,1,z))))
  }
  function move(dx:number,dz:number){
    const step=new V(dx,0,dz).applyAxisAngle(new V(0,1,0),cam.rotation.y)
    const p=cam.position
    if(can(p.x+step.x,p.z))p.x+=step.x
    if(can(p.x,p.z+step.z))p.z+=step.z
    dirty=true
  }
  const values=new Map<string,number>()
  const closest=(node:T.Group)=>node.getWorldPosition(local).distanceToSquared(cam.position)
  function render(s:KitchenState,dt:number,fast=false,grip=''){
    let busy=devices.update(s,dt,cam)
    if(s.place==='hand'&&dirty)renderer.shadowMap.needsUpdate=true
    for(const control of controls){
      const {key,kind}=control
      const target=key===spec.light?.id?Number(s.light):s.open[key]??0
      const before=values.get(key)
      if(before===target)continue
      if(before!==undefined&&waitingForClearance(rules,values,key,target>before)){busy=true;continue}
      const step=dt*(kind==='extension'?1:2.25)
      const value=before===undefined||kind==='toggle'||key===grip?target:clamp(target,before-step,before+step)
      values.set(key,value)
      control.apply(value)
      busy||=value!==target
      dirty=true
    }
    if(!dirty&&!busy&&!preview)return false
    const lamps=fittings.filter(m=>m.on).sort((a,b)=>closest(a.node)-closest(b.node))
    bulbs.forEach((light,i)=>{
      const lamp=lamps[i]
      light.intensity=lamp?.on?.66:0
      if(lamp){
        lamp.node.getWorldPosition(light.position)
        light.position.y+=lamp.offset
      }
    })
    for(const mirror of tour.mirrors){
      mirror.visible=mirror.getWorldPosition(local).distanceToSquared(cam.position)<6
      mirror.getRenderTarget().setSize(192,192)
    }
    pass.preview=preview=fast||busy
    renderer.shadowMap.needsUpdate=!preview
    scene.updateMatrixWorld()
    aim=touch.matches?'':grip||pick(s)
    const highlighted=grip||aim
    drawTour(pass,tour,cam,highlighted?depth=>outline.draw(depth,highlighted,s):undefined)
    dirty=false
    return busy||preview
  }
  return {controls,spec,go,focus,turn,move,pick,render,get aim(){return aim},
    position(key:string){return values.get(key)},
    invalidate(){dirty=true},
    dispose(){resizeObserver.disconnect();outline.dispose();dispose()}}
}
