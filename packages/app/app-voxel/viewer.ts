import * as T from 'three'
import {actionName,apartmentBlocks,cell,createDemo,createDevices,createFronts,createHome,
  eveningPass,litVoxels,objectView,voxelize,type Fixture} from './world'
import {$,clamp} from './dom'
import type {SiteContext} from '../../shared/context'
import type {VoxelProject} from './world'
import {gameMouse} from './mouse'

interface ViewerState {
  room:number
  inside:boolean
  cut:string
  seated:boolean
  hint:string
  notice:string
  help:string
  helpVisible:boolean
  loading:string
}

type Demo=ReturnType<typeof createDemo>
declare global {
  interface Window {
    apartmentLife: Pick<Demo,'state'|'objects'|'use'|'preview'|'reset'> & {
      focus(id:string):{ok:boolean,metres?:number,reason?:string}
    }
  }
}

export function startVoxels(canvas:HTMLCanvasElement,ui:ViewerState,
  openCatalog:(room:number,items:ReturnType<Demo['objects']>)=>void,{project,language}:SiteContext<VoxelProject>){
  const layers=$('layers'),tools=$('tools'),room=$('room')
  const scene=new T.Scene()
  let engine:T.WebGLRenderer
  try{engine=new T.WebGLRenderer({canvas,alpha:true,preserveDrawingBuffer:true})}
  catch{ui.loading='Для воксельного вида нужен WebGL 2. Проверьте аппаратное ускорение браузера.';return}
  const map=new T.OrthographicCamera(-1,1,1,-1,.1,950)
  const eye=new T.PerspectiveCamera(70,1,1,450)
  const parts=apartmentBlocks(project),home=createHome(parts),demo=createDemo(home)
  const fronts=createFronts(scene,home.fixtures,project.voxelPlan),devices=createDevices(scene),pass=eveningPass()
  const center=new T.Vector3(),offset=new T.Vector3()
  const keys=new Map<string|number,{code:string,at:number}>(),pointers=new Map<number,PointerEvent>()
  const inside=()=>layer==='inside'
  const modal=()=>!!document.querySelector('dialog[open]')
  const mouse=gameMouse(canvas,()=>inside() && !modal(),look,mouseChanged,change)
  type RoomView=[x:number,z:number,yaw:number,tilt:number]
  const kitchen:RoomView=[3287.5,2037.5,.58-Math.PI,-.12]
  const spots:Partial<Record<number,RoomView>>={
    1:[9510,-785,-1.02,-.29],2:[5300,-840,.8,-.16],3:[1720,-845,1.02,-.17],
    4:kitchen,6:[5445,2012,.80,-.4],
    7:[8445,670,1.48,-.28],8:[7490,490,-1.57,-.07],9:[6290,2740,-1.69,-.18],
    10:[460,-1850,-2.59,-.23],11:[585,-2405,-1.10,-.28]
  }
  let model:ReturnType<typeof litVoxels>,world:ReturnType<typeof voxelize>
  let layer='inside',scheduled=false,moveTime=0
  let yaw=kitchen[2],tilt=kitchen[3],zoom=1,roomId=4,previous={yaw,tilt,zoom},standing={yaw,tilt},filter:number|null=null
  let tap:PointerEvent|null=null,hinted:Fixture|undefined
  type Timer=ReturnType<typeof setTimeout>
  let helpTimer:Timer,noticeTimer:Timer,effectTimer:Timer
  const marker=new T.Mesh(new T.CircleGeometry(4,32),new T.MeshBasicMaterial({color:0xffa13b,depthTest:false}))
  marker.rotation.x=-Math.PI/2
  marker.renderOrder=2
  scene.add(marker)

  function notice(text:string){
    clearTimeout(noticeTimer)
    ui.notice=text
    noticeTimer=setTimeout(()=>ui.notice='',2300)
  }
  function change(){
    if(!scheduled){scheduled=true;requestAnimationFrame(draw)}
  }
  function build(){
    if(model){
      scene.remove(model)
      model.geometry.dispose();model.material.dispose()
    }
    world=voxelize(parts,inside()?0:ui.room,layer,home.fixtures)
    model=litVoxels(world,inside(),project.rooms)
    scene.add(model)
    const b=world.box
    center.set((b[0]+b[3])/2,(b[1]+b[4])/2,(b[2]+b[5])/2)
    canvas.dataset.faces=String(model.userData.faces)
    canvas.dataset.strips=String(model.geometry.index!.count/6)
    ui.inside=inside()
    document.body.classList.toggle('inside',ui.inside)
    scene.background=inside()?new T.Color(0x6f6689):null
    hinted=undefined
    fronts.highlight(undefined,model)
    ui.hint=''
    ui.helpVisible=false
    change()
  }
  function stand(){
    if(!demo.seat)return
    demo.use(demo.seat.id)
    ;({yaw,tilt}=standing)
    ui.room=roomId
    change()
  }
  function move(dx:number,dz:number){
    stand()
    filter=null
    demo.move((dx*Math.cos(yaw)-dz*Math.sin(yaw))*cell,(dx*Math.sin(yaw)+dz*Math.cos(yaw))*cell,Math.PI-yaw)
    const id=home.roomAt(demo.person)
    if(id && id!==roomId){roomId=id;ui.room=id}
  }
  // Учитываем и нажатия, целиком попавшие между двумя кадрами.
  function advanceKeys(now:number){
    const dt=clamp(now-moveTime,0,100)
    moveTime=now
    if(!keys.size || !inside())return false
    const codes=[...keys.values()].map(k=>k.code)
    const hit=(key:string)=>Number(codes.includes(key))
    const x=hit('KeyD')-hit('KeyA'),z=hit('KeyS')-hit('KeyW')
    if(!x && !z)return false
    const travel=dt*.024/Math.hypot(x,z)
    move(x*travel,z*travel)
    return true
  }
  function updateEye(){
    const {x,z}=demo.person
    const [a,b,h]=demo.seat?.pose||[x,z,1450]
    eye.position.set((a+500)/cell,(h+250)/cell,(b+3800)/cell)
    eye.rotation.set(tilt,-yaw,0,'YXZ')
    eye.updateMatrixWorld()
  }
  function draw(now:number){
    scheduled=false
    mouse.flush()
    const w=innerWidth,h=innerHeight
    if(advanceKeys(performance.now()))change()
    if(fronts.update(now,demo.values,model,layer,ui.room))change()
    clearTimeout(effectTimer)
    // В покое анимируем технику в текущей комнате. Движение камеры не ограничиваем.
    if(devices.update(demo.values,inside(),now/1000) && !modal() && !document.hidden &&
      home.fixtures.surfaces.some(f=>demo.values[f.id] && f.unit.room===roomId &&
        (f.type==='water' || f.type==='device' && f.id!=='hob'))){
      effectTimer=setTimeout(change,32)
    }
    marker.visible=!inside() && (!ui.room||ui.room===(demo.seat?.unit.room??roomId))
    ui.seated=inside() && !!demo.seat
    if(inside()){
      eye.aspect=w/h
      eye.fov=clamp(70/zoom*(h>w?1.22:1),32,97)
      eye.updateProjectionMatrix()
      updateEye()
      targetHint()
      engine.setRenderTarget(pass.target)
      engine.render(scene,eye)
      engine.setRenderTarget(null)
      engine.render(pass.quad,pass.camera)
    }else{
      const [x,z]=demo.seat?.pose||[demo.person.x,demo.person.z]
      marker.position.set((x+500)/cell,7,(z+3800)/cell)
      const b=world.box
      const c=Math.cos(yaw),s=Math.sin(yaw),t=Math.cos(tilt)
      const top=layers.getBoundingClientRect().bottom+12
      const bottom=tools.getBoundingClientRect().top-12
      const frameHeight=Math.max(110,bottom-top)
      const diagonal=Math.hypot(b[3]-b[0],b[5]-b[2])
      const scale=Math.max(diagonal/(w*.93),(diagonal+b[4]-b[1])*.72/frameHeight)/zoom
      const shift=(top+bottom-h)*scale/2
      map.left=-w*scale/2;map.right=-map.left
      map.top=h*scale/2+shift;map.bottom=-h*scale/2+shift
      const aim=center.clone().add(offset)
      map.position.set(s*t*400,Math.sin(tilt)*400,c*t*400).add(aim)
      map.lookAt(aim)
      map.updateProjectionMatrix()
      engine.render(scene,map)
    }
  }
  function resize(){
    const ratio=Math.min(devicePixelRatio,1.5,Math.sqrt(1100000/Math.max(1,innerWidth*innerHeight)))
    engine.setSize(Math.max(1,Math.round(innerWidth*ratio)),Math.max(1,Math.round(innerHeight*ratio)),false)
    const pixel=Math.min(1,670/innerHeight,1080/innerWidth)
    pass.target.setSize(Math.max(1,Math.round(innerWidth*pixel)),Math.max(1,Math.round(innerHeight*pixel)))
    change()
  }
  function go(id:number){
    const spot=spots[id]
    if(!spot){
      ui.room=roomId
      return
    }
    filter=null
    ui.notice=''
    const [x,z,a,b]=spot
    let best=Infinity,place
    for(let i=-32;i<=32;i++)for(let j=-32;j<=32;j++){
      const d=i*i+j*j
      if(d>=best)continue
      const p={x:x+i*25,z:z+j*25}
      if(!demo.can(p)||home.roomAt(p)!==id)continue
      best=d;place=p
    }
    if(place){
      demo.locate(place.x,place.z)
      roomId=id;yaw=a;tilt=b;zoom=1
    }else notice('Нет места для обзора. Закройте дверцы.')
    ui.room=roomId
    change()
  }
  function reset(){
    if(inside())go(roomId)
    else{yaw=-.53;tilt=.83;zoom=1;offset.set(0,0,0);change()}
  }
  function restore(){
    const {x,z}=demo.person
    stand()
    demo.reset()
    if(!demo.route(demo.person,{x,z}) || !demo.locate(x,z))go(4)
    notice('Предметы возвращены в исходное состояние')
    change()
  }
  function switchView(){
    stop()
    ui.notice=''
    if(inside()){
      previous={yaw,tilt,zoom}
      layer=ui.cut
      ui.room=0
      reset()
    }else{
      const id=ui.room
      layer='inside'
      if(id && id!==roomId)go(id)
      else{ui.room=demo.seat?.unit.room??roomId;({yaw,tilt,zoom}=previous)}
    }
    build()
    canvas.focus()
  }
  function selectRoom(){
    stop()
    if(inside())go(ui.room)
    else{build();reset()}
    canvas.focus()
  }
  function selectLayer(selected:string){
    if(selected===layer)return
    layer=ui.cut=selected
    stop()
    build()
    canvas.focus()
  }
  function rotate(x:number,y=0){
    if(inside()){yaw-=x*.53;tilt=clamp(tilt-y*.54,-1.53,1.53)}
    else{yaw+=x;tilt=clamp(tilt+y,.17,Math.PI/2-.001)}
    change()
  }
  function look(dx:number,dy:number){
    if(!dx && !dy)return
    const factor=.003*eye.fov/65
    yaw+=dx*factor
    tilt=clamp(tilt-dy*factor,-1.53,1.53)
  }
  function magnify(k:number){
    zoom=inside()?clamp(zoom*k,.74,2.2):clamp(zoom*k,.55,5)
    change()
  }
  function pan(x:number,y:number){
    if(inside())return
    const unit=(map.right-map.left)/innerWidth
    const delta=new T.Vector3(-x*unit,y*unit,0).applyQuaternion(map.quaternion)
    const b=world.box
    offset.add(delta).clampLength(0,Math.max(b[3]-b[0],b[5]-b[2])*.65)
    change()
  }
  function showObjects(){
    stop()
    openCatalog(filter??demo.seat?.unit.room??roomId,demo.objects())
  }
  function focus(id:string):{ok:boolean,metres?:number,reason?:string}{
    const item=demo.catalog.get(id)
    if(!item)return {ok:false,reason:'Предмет не найден'}
    if(!inside())switchView()
    const view=objectView(item,demo,fronts,world.grid,world.targets)
    if(!view){
      if(id==='shower' && !demo.values.showerDoor){
        const result=focus('showerDoor')
        if(result.ok)notice('Сначала откройте душевую')
        return {ok:false,reason:'Откройте душевую'}
      }
      notice('Обзор перекрыт. Закройте соседние дверцы.')
      return {ok:false,reason:'Обзор перекрыт'}
    }
    demo.locate(view.x,view.z)
    filter=item.unit.room
    roomId=home.roomAt(demo.person)||item.unit.room
    ui.room=roomId
    yaw=view.yaw;tilt=view.tilt;zoom=1
    canvas.focus()
    notice('Путь до точки обзора · '+view.metres.toFixed(1).replace('.',',')+' м')
    change()
    return {ok:true,metres:view.metres}
  }
  function mouseHint(failed=false){
    clearTimeout(helpTimer)
    ui.help=failed?'Тяните мышью для обзора · Esc для повтора захвата':
      matchMedia('(pointer:coarse)').matches?'Ведите пальцем для обзора · Коснитесь для действия':
      mouse.drag?'Тяните мышью · Клик для действия':'Клик — захват мыши · WASD — ходьба · E — действие'
    ui.helpVisible=true
    helpTimer=setTimeout(()=>ui.helpVisible=false,6500)
  }
  function mouseChanged(locked:boolean,failed:boolean){
    clearInput()
    document.body.classList.toggle('looking',locked)
    if(locked){canvas.focus();ui.helpVisible=false}
    else if(inside() && !modal())mouseHint(failed)
    change()
  }
  function pick(){
    const hit=fronts.pick(eye,world.grid,0,0,world.targets)
    return hit && demo.catalog.get(hit.id)
  }
  function targetHint(){
    const target=pick()
    if(target || pointers.size || keys.size || demo.seat)ui.helpVisible=false
    if(hinted!==target){
      hinted=target
      fronts.highlight(target,model)
    }
    if(!target){ui.hint='';return}
    const {t,text}=language
    const label=t('action',{action:text(actionName(target,demo.values[target.id])),target:text(target.label)})
    ui.hint=label
  }
  function use(id:string){
    const f=demo.catalog.get(id)
    if(f?.pose && !demo.seat)standing={yaw,tilt}
    const result=demo.use(id)
    if(!result.ok)notice(result.reason)
    else if(f?.pose){
      if(result.active){yaw=f.pose[3];tilt=f.pose[4]}
      else ({yaw,tilt}=standing)
      ui.room=demo.seat?.unit.room??roomId
    }
    change()
    return result
  }
  function interact(){
    if(!inside() || modal())return
    mouse.flush()
    updateEye()
    const target=pick()
    if(target)use(target.id)
  }
  canvas.onpointerdown=e=>{
    if(pointers.size===2)return
    canvas.focus()
    if(inside() && e.pointerType==='mouse' && !mouse.drag){
      e.preventDefault()
      if(e.button===0){
        if(mouse.locked())interact()
        else mouse.capture()
      }
      return
    }
    if(mouse.locked())return
    canvas.setPointerCapture(e.pointerId)
    tap=!pointers.size && e.button===0?e:null
    pointers.set(e.pointerId,e)
  }
  canvas.onpointermove=e=>{
    const old=pointers.get(e.pointerId)
    if(!old)return
    if(tap && Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)<6)return
    tap=null
    const x=e.clientX-old.clientX,y=e.clientY-old.clientY
    if(pointers.size===2){
      const pair=[...pointers.values()].find(p=>p!==old)
      if(!pair)return
      const gap=(p:PointerEvent)=>Math.max(1,Math.hypot(p.clientX-pair.clientX,p.clientY-pair.clientY))
      pan(x/2,y/2);magnify(gap(e)/gap(old))
    }else if(!inside() && (e.shiftKey || e.buttons&2))pan(x,y)
    else rotate(-x*.009,y*.008)
    pointers.set(e.pointerId,e)
  }
  canvas.onpointerup=e=>{
    if(inside() && tap?.pointerId===e.pointerId && Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)<6)interact()
    pointers.delete(e.pointerId)
    tap=null
  }
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(pointers.delete(e.pointerId))tap=null
  }
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-clamp(e.deltaY*(e.deltaMode ? .04 : .0016),-.6,.6)))}
  const movement=['KeyW','KeyA','KeyS','KeyD']
  function press(code:string,source:string|number=code){
    if(keys.has(source))return
    const now=performance.now()
    advanceKeys(now)
    keys.set(source,{code,at:now});change()
  }
  function release(source:string|number,canceled=false){
    const key=keys.get(source)
    if(!key)return
    if(!canceled)advanceKeys(Math.max(performance.now(),keys.size===1?key.at+30:0))
    keys.delete(source)
    change()
  }
  function pressArrow(event:PointerEvent,code:string){
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
    press(code,event.pointerId)
  }
  window.onkeydown=e=>{
    if(modal())return
    if(inside() && e.code==='Escape'){
      stop()
      if(!mouse.locked())mouseHint()
      return
    }
    if(inside() && e.code==='Space' && e.target===canvas){
      e.preventDefault()
      if(!e.repeat)stand()
      return
    }
    if(e.target===room||e.ctrlKey||e.metaKey||e.altKey)return
    if(!e.repeat && e.code==='KeyM'){switchView();return}
    if(!e.repeat && inside() && e.code==='KeyF'){showObjects();return}
    if(inside() && e.code==='KeyE'){
      if(!e.repeat)interact()
      return
    }
    if(inside() && movement.includes(e.code)){
      e.preventDefault();press(e.code);return
    }
    switch(e.key){
      case 'ArrowLeft':rotate(inside() ? .28 : -.14);break
      case 'ArrowRight':rotate(inside() ? -.28 : .14);break
      case 'ArrowUp':rotate(0,inside() ? -.2 : .1);break
      case 'ArrowDown':rotate(0,inside() ? .2 : -.1);break
      case '+':case '=':magnify(1.18);break
      case '-':magnify(1/1.18);break
      case 'Home':reset();break
      default:return
    }
    e.preventDefault()
  }
  window.onkeyup=e=>release(e.code)
  function clearInput(){keys.clear();pointers.clear();tap=null}
  function stop(){clearInput();mouse.release()}
  window.onblur=stop
  window.addEventListener('languagechange',change)
  window.onresize=resize
  for(const dialog of document.querySelectorAll('dialog'))dialog.onclose=change
  document.onvisibilitychange=()=>{if(document.hidden)stop();else change()}
  canvas.addEventListener('webglcontextlost',()=>{
    stop()
    clearTimeout(effectTimer)
    ui.loading='Ожидаю восстановления 3D…'
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    resize()
    ui.loading=''
  })
  window.apartmentLife={state:demo.state,objects:demo.objects,use,focus,preview:demo.preview,
    reset(){demo.reset();roomId=4;ui.room=4;if(!inside())switchView();go(4)}}
  build()
  const requested=Number(new URLSearchParams(location.search).get('room'))
  if(spots[requested])go(requested)
  resize()
  mouseHint()
  ui.loading=''
  return {focus,restore,showObjects,interact,stand,selectRoom,selectLayer,switchView,
    rotate,magnify,reset,stop,pressArrow,release}
}
