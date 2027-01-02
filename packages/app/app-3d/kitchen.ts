import type {Devices} from '../../shared/walk'
import * as T from 'three'
import {createStudio,readModel} from './studio'
import {checkDimensions,disposeScene} from './tour'
import {bindOpenings,hinge,type KitchenProject,type KitchenState} from './kitchen-state'

function interior(scene:T.Scene,{tiles,wall}:KitchenProject['studio']){
  // Стенд вокруг комплекта, без изменения геометрии квартиры.
  const panel=(w:number,h:number,x:number,y:number,z:number,color:number,horizontal=false)=>{
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({color}))
    if(horizontal)m.rotation.x=-Math.PI/2
    m.receiveShadow=true
    m.position.set(x,y,z)
    scene.add(m)
  }
  panel(40,20,0,6,wall,0xc8b9a4)
  panel(40,40,0,-.003,0,0xa78a71,true)
  for(let i=0;i<22;i++)panel(40,.598,0,0,i*.6,0xd3b69a,true)
  const {start:[x,y,z],columns,rows,step,width,height}=tiles
  panel(width,height,x+(columns-1)*step/2,y-step/2+height/2,z-.001,0xb9aea0)
  const tile=new T.InstancedMesh(new T.PlaneGeometry(step-.002,step-.002),new T.MeshStandardMaterial({color:0xede4d5}),columns*rows)
  for(let i=0;i<tile.count;i++)tile.setMatrixAt(i,new T.Matrix4().makeTranslation(x+i%columns*step,y+Math.floor(i/columns)*step,z))
  tile.receiveShadow=true
  scene.add(tile)
}

export function appliances(root:T.Group,models:Map<string,T.Group>,spec:Devices){
  const item=(id:string)=>{
    const model=models.get(id)
    if(!model)throw Error('model: '+id)
    return model
  }
  const light=(x:number,y:number,z:number,range:number)=>{
    const bulb=new T.PointLight(0xffcc87,0,range,1.6)
    bulb.position.set(x,y,z)
    root.add(bulb)
    return bulb
  }
  const glow=(object:T.Object3D,color:number)=>{
    if(!(object instanceof T.Mesh))throw Error(object.name)
    const mat=object.material=object.material.clone()
    mat.emissive.setHex(color)
    return mat
  }
  const updates:((s:KitchenState)=>void)[]=[]
  for(const {model,bulbs} of spec.light?.strips??[]){
    const strip=item(model)
    strip.userData.action=spec.light!.id
    const mat=glow(strip.children[0].children[0],0xffda91)
    const lamps=bulbs.map(([x,y,z])=>light(strip.position.x+x,y,z,.86))
    updates.push(s=>{
      for(const bulb of lamps)bulb.intensity=s.light?.145:0
      mat.emissiveIntensity=s.light?2:0
    })
  }
  const oven=spec.oven
  if(oven){
    const ovenLight=light(...oven.bulb,.53)
    const ovenParts=item(oven.model).children[0].children
    const display=ovenParts.find(o=>o.name.startsWith(oven.display))!
    for(const node of ovenParts){
      if(node===display||oven.panel.some(id=>node.name.startsWith(id)))node.userData.action='power'
    }
    const indicator=glow(display,0xff5615)
    const glass=glow(root.getObjectsByProperty('isMesh',true).find(o=>o.name.startsWith(oven.glass))!,0xff6819)
    glass.transparent=true
    glass.opacity=.58
    glass.depthWrite=false
    updates.push(s=>{
      ovenLight.intensity=s.oven?.12:0
      indicator.emissiveIntensity=s.oven?2:0
      glass.emissiveIntensity=s.oven?.06:0
    })
  }
  const device=spec.kettle
  if(!device)return {center:()=>new T.Vector3(),update(s:KitchenState){for(const fn of updates)fn(s);return false}}
  const pot=item(device.model)
  const part=(name:string)=>pot.getObjectByName(name)!
  const lid=hinge(pot,[part(device.lid)],new T.Vector3(...device.pivot))
  const jug=hinge(pot,[...device.body.map(part),lid],new T.Vector3())
  jug.userData.action=device.id
  part(device.base).userData.action='base'
  item(device.table).userData.action='counter'
  // В исходном GLB корпус закрыт плоской гранью даже под поднятой крышкой.
  const water=new T.Mesh(new T.CircleGeometry(device.radius,40),new T.MeshStandardMaterial({color:0x386570,roughness:.18,metalness:.38}))
  water.rotation.x=-Math.PI/2
  water.position.set(...device.water)
  jug.add(water)
  const handle=glow(part(device.indicator),0xff4411)
  const base=pot.position.clone().add(new T.Vector3(...device.baseCenter))
  const counter=new T.Vector3(...device.counter)
  const targets={base:new T.Vector3(),counter:counter.clone().sub(pot.position).setY(device.drop),hand:new T.Vector3()}
  const up=new T.Vector3(0,1,0)
  const rings=[base,counter].map((center,i)=>{
    const ring=new T.Mesh(new T.RingGeometry(.112,.128,48),new T.MeshBasicMaterial({color:0x0aaca1,side:T.DoubleSide}))
    ring.position.copy(center).setY(i?pot.position.y+.003:pot.position.y-device.drop+.003)
    ring.rotation.x=-Math.PI/2
    ring.userData.action=i?'counter':'base'
    root.add(ring)
    return ring
  })
  let last:KitchenState['place']|undefined
  let progress=1,angle=0
  const start=new T.Vector3()
  return {center:()=>jug.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.14,0)),
    update(s:KitchenState,dt:number,eye?:T.PerspectiveCamera){
      if(s.place==='hand'){
        // Переносим вертикально даже при наклоне взгляда.
        const hand=targets.hand
        if(eye)root.worldToLocal(hand.set(Math.min(.26,eye.aspect*.21),-.4,-.65).applyAxisAngle(up,eye.rotation.y).add(eye.position))
        else hand.set(...device.hand)
        hand.sub(pot.position)
      }
      if(last!==s.place){
        start.copy(jug.position)
        progress=last===undefined?1:0
        last=s.place
      }
      progress=Math.min(1,progress+dt*1.65)
      const dest=targets[s.place]
      const t=T.MathUtils.smoothstep(progress,0,1)
      jug.position.lerpVectors(start,dest,t)
      jug.position.y+=.085*Math.sin(t*Math.PI)
      angle=T.MathUtils.clamp(Number(s.lid),angle-dt*3,angle+dt*3)
      lid.rotation.z=T.MathUtils.degToRad(device.angle)*T.MathUtils.smoothstep(angle,0,1)
      water.visible=angle>.01
      for(const r of rings)r.visible=s.place==='hand'
      for(const update of updates)update(s)
      handle.emissiveIntensity=s.heat?2:0
      return progress<1||angle!==Number(s.lid)
    }}
}

export async function kitchenScene(canvas:HTMLCanvasElement,project:KitchenProject,signal:AbortSignal){
  const root=new T.Group(),models=new Map<string,T.Group>()
  const loaded=await Promise.allSettled(project.items.map(async row=>{
    const model=await readModel(project.base+row.assetRef+'/model.glb',row.sha256,signal)
    root.add(model)
    checkDimensions(model,row.sizeMm)
    model.position.fromArray(row.position)
    model.rotation.y=T.MathUtils.degToRad(row.yaw)
    models.set(row.id,model)
  }))
  const failure=loaded.find(r=>r.status==='rejected')
  if(failure||signal.aborted){disposeScene(root);throw failure?.reason??signal.reason}
  const motions=bindOpenings(root,models,project.actions).map(m=>({...m,value:0}))
  root.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true})
  const devices=appliances(root,models,project.devices)
  const {studio,camera,renderer,controls,key,floor,dispose}=createStudio(canvas)
  studio.add(root)
  floor.visible=false
  interior(studio,project.studio)
  key.position.set(-3,5,4)
  key.target.position.set(0,1,0)
  studio.add(key.target)
  Object.assign(key.shadow.camera,{left:-3.6,right:3.6,top:3.6,bottom:-3.6,far:13})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias=.004
  key.intensity=1.38
  studio.environmentIntensity=.57
  camera.near=.08
  camera.far=60
  camera.fov=42
  controls.stopListenToKeyEvents()
  controls.minPolarAngle=.58
  controls.maxPolarAngle=1.58
  controls.minAzimuthAngle=-1.16
  controls.maxAzimuthAngle=1.16
  controls.minDistance=.68
  function draw(){
    renderer.render(studio,camera)
  }
  const ray=new T.Raycaster()
  function pick(x:number,y:number){
    ray.setFromCamera(new T.Vector2(x,y),camera)
    for(const hit of ray.intersectObject(root)){
      let o:T.Object3D|null=hit.object
      if(!o.visible)continue
      while(o){
        if(o.userData.action)return o.userData.action as string
        o=o.parent
      }
      break
    }
    return ''
  }
  function frame(id=''){
    const center=id===project.devices.kettle.id?devices.center():motions.find(m=>m.key===id)?.center
    controls.enabled=true
    camera.fov=42
    controls.target.copy(center??new T.Vector3(...project.studio.center))
    const near=id===project.devices.kettle.id
    const drawer=project.actions.find(a=>a.key===id)?.offset
    const distance=center?Math.max(near?1.02:2.2,(near?.72:1.76)/camera.aspect):Math.max(canvas.clientHeight<540?6.1:4.98,7.1/camera.aspect)
    controls.maxDistance=Math.max(8,distance*1.4)
    camera.position.set(center?(center.x>0?-.27:.27):.105,near?.37:drawer?.55:.13,1).multiplyScalar(distance).add(controls.target)
    camera.updateProjectionMatrix()
    controls.update()
    draw()
  }
  const resize=new ResizeObserver(()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(1350000/(w*h))))
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    if(controls.enabled)frame()
    else draw()
  })
  resize.observe(canvas)
  controls.addEventListener('change',draw)
  return {frame,pick,camera,controls,
    render(s:KitchenState,dt:number){
      let moving=devices.update(s,dt,controls.enabled?undefined:camera)
      for(const m of motions){
        const end=s.open[m.key]??0
        m.value=T.MathUtils.clamp(end,m.value-dt*2.35,m.value+dt*2.35)
        m.apply(m.value)
        moving||=m.value!==end
      }
      draw()
      return moving
    },
    dispose(){resize.disconnect();dispose()}
  }
}
