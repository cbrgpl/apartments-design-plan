'use strict'
function startVoxels(){
  const $=id=>document.getElementById(id)
  const canvas=$('scene'),scene=new T.Scene()
  let engine
  try{engine=new T.WebGLRenderer({canvas,alpha:true,preserveDrawingBuffer:true})}
  catch{$('loading').textContent='Для воксельного вида нужен WebGL 2. Проверьте аппаратное ускорение браузера.';return}
  const map=new T.OrthographicCamera(-1,1,1,-1,.1,950)
  const eye=new T.PerspectiveCamera(70,1,.24,450)
  const parts=apartmentBlocks(),center=new T.Vector3(),offset=new T.Vector3()
  const game=createGame(parts,scene,change,switchView,reset,stop)
  const fronts=createFronts(scene,game.fixtures,game.props)
  const pass=eveningPass()
  let model,box,grid,targets,layer='inside',yaw,tilt,zoom,scheduled=false
  const keys=new Map(),pointers=new Map()
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
  const dialogOpen=()=>!!document.querySelector('dialog[open]')
  const mouse=gameMouse(canvas,()=>game.active && !dialogOpen(),look,mouseChanged,change)
  const spots={
    0:[4560,510,-2.62,-.085,1260],1:[9510,-710,-1.02,-.29],2:[5300,-840,.8,-.16],
    3:[1720,-820,1.02,-.17],4:[3120,810,2.52,-.14],6:[5420,2610,.29,-.44],
    7:[8170,670,1.48,-.28],8:[7490,490,-1.57,-.07],9:[6480,2780,-1.69,-.18],
    10:[460,-1850,-2.59,-.23],11:[660,-2530,-1.10,-.28]
  }
  function can(x,z){
    if(game.doorOpen && x>ix(3750)-2 && x<ix(4350)+2 && z>iz(2750)-2 && z<iz(3350)+2)return false
    if(!fronts.clear(x,z))return false
    for(const dx of [-2,0,2])for(const dz of [-2,0,2]){
      const p=Math.floor(z+dz)*width+Math.floor(x+dx)
      if(!grid[4*plane+p])return false
      for(let y=8;y<38;y++)if(grid[y*plane+p])return false
    }
    return true
  }
  function move(dx,dz){
    const p=eye.position
    const x=p.x+dx*Math.cos(yaw)-dz*Math.sin(yaw)
    const z=p.z+dx*Math.sin(yaw)+dz*Math.cos(yaw)
    if(game.active){
      freeLook=true
      game.move((x-p.x)*cell,(z-p.z)*cell,Math.PI-yaw)
      return
    }
    if(can(x,p.z))p.x=x
    if(can(p.x,z))p.z=z
  }
  let last=0,stage,freeLook=false,moveTime=0
  // Учитываем и нажатия, целиком попавшие между двумя кадрами.
  function advanceKeys(now){
    const dt=clamp(now-moveTime,0,100)
    moveTime=now
    if(!keys.size || layer!=='inside')return false
    const codes=[...keys.values()].map(k=>k.code)
    const hit=(a,b)=>Number(codes.includes(a)||codes.includes(b))
    const x=hit('KeyD','ArrowRight')-hit('KeyA','ArrowLeft'),z=hit('KeyS','ArrowDown')-hit('KeyW','ArrowUp')
    if(!x && !z)return false
    const travel=dt*.024/Math.hypot(x,z)
    move(x*travel,z*travel)
    return true
  }
  const destination=new T.Vector3()
  function firstPerson(frame,dt,steering){
    const {view}=frame
    const fresh=stage===undefined
    if(stage!==frame.stage && !mouse.locked() && !pointers.size && !steering)freeLook=false
    stage=frame.stage
    destination.set((view.x+500)/cell,(view.y+250)/cell,(view.z+3800)/cell)
    const smooth=!fresh && game.running && dt<300
    const blend=smooth?1-Math.exp(-dt/90):1
    if(smooth && eye.position.distanceTo(destination)<27 && Math.abs(eye.position.y-destination.y)>.05){
      eye.position.lerp(destination,blend)
    }else eye.position.copy(destination)
    if(!freeLook){
      const delta=view.yaw-yaw
      yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*blend
      tilt+=(view.tilt-tilt)*blend
    }
  }
  function draw(now){
    scheduled=false
    mouse.flush()
    const w=innerWidth,h=innerHeight
    const dt=Math.max(0,now-last)
    last=now
    const steering=advanceKeys(performance.now())
    if(steering)change()
    const frame=game.update(now,Number($('room').value),layer==='inside',steering)
    model.material.uniforms.night.value=game.active?clamp(Math.cos(frame.hour*Math.PI/12)*2+.25,0,1):0
    if(fronts.update(now,layer==='inside' && frame.fixtures,model))change()
    if(layer==='inside'){
      eye.aspect=w/h
      eye.fov=clamp(70/zoom*(h>w?1.22:1),32,97)
      eye.near=game.active?2.2:.24
      if(game.active)firstPerson(frame,dt,steering)
      eye.updateProjectionMatrix()
      eye.rotation.set(tilt,-yaw,0,'YXZ')
      eye.updateMatrixWorld()
      targetHint(frame)
      engine.setRenderTarget(pass.target)
      engine.render(scene,eye)
      engine.setRenderTarget(null)
      engine.render(pass.quad,pass.camera)
    }else{
      const size=new T.Vector3(box[3]-box[0],box[4]-box[1],box[5]-box[2])
      const c=Math.cos(yaw),s=Math.sin(yaw),t=Math.cos(tilt)
      const top=$('layers').getBoundingClientRect().bottom+12
      const bottom=$('tools').getBoundingClientRect().top-12
      const frameHeight=Math.max(110,bottom-top)
      const scale=Math.max(Math.hypot(size.x,size.z)/(w*.93),
        (Math.hypot(size.x,size.z)*.72+size.y*.72)/frameHeight)/zoom
      const shift=(top+bottom-h)*scale/2
      map.left=-w*scale/2;map.right=-map.left
      map.top=h*scale/2+shift;map.bottom=-h*scale/2+shift
      const aim=center.clone().add(offset)
      map.position.set(s*t*400,Math.sin(tilt)*400,c*t*400).add(aim)
      map.lookAt(aim)
      map.updateProjectionMatrix()
      engine.render(scene,map)
    }
    if(game.running)change()
  }
  function change(){
    if(!game.active)$('help').style.opacity=0
    if(!scheduled){scheduled=true;requestAnimationFrame(draw)}
  }
  function reset(){
    yaw=-.53;tilt=.83
    zoom=1;offset.set(0,0,0)
    stage=undefined;freeLook=false
    if(game.active)return
    if(layer!=='inside')return
    const [x,z,angle,slope,elevation=1460]=spots[$('room').value]
    yaw=angle;tilt=slope
    const a=ix(x)+.5,b=iz(z)+.5
    let best=Infinity
    for(let u=-18;u<=18;u++)for(let v=-18;v<=18;v++){
      const distance=u*u+v*v
      if(distance>=best || !can(a+u,b+v))continue
      best=distance
      eye.position.set(a+u,iy(elevation)+.5,b+v)
    }
  }
  function build(){
    const world=voxelize(parts,Number($('room').value),layer,game.fixtures)
    grid=world.grid;box=world.box;targets=world.targets
    if(model){
      scene.remove(model)
      model.geometry.dispose();model.material.dispose()
    }
    model=litVoxels(world,layer==='inside')
    scene.add(model)
    center.set((box[0]+box[3])/2,(box[1]+box[4])/2,(box[2]+box[5])/2)
    canvas.dataset.faces=model.userData.faces
    canvas.dataset.strips=model.geometry.index.count/6
    document.body.classList.toggle('inside',layer==='inside')
    scene.background=layer==='inside'?new T.Color(0x6f6689):null
  }
  let savedView
  function switchView(on){
    stop()
    hinted=null
    fronts.highlight(null)
    $('interact').hidden=true
    $('reticle').classList.remove('ready')
    if(on)mouseHint()
    const reuse=model && layer==='inside'
    if(on){
      savedView=model && {room:$('room').value,layer,yaw,tilt,zoom,position:eye.position.clone(),offset:offset.clone()}
      $('room').value='0'
      layer='inside'
      reset()
    }else if(savedView){
      $('room').value=savedView.room
      ;({layer,yaw,tilt,zoom}=savedView)
      eye.position.copy(savedView.position)
      offset.copy(savedView.offset)
    }else layer='inside'
    if(!reuse || layer!=='inside')build()
    if(!on && layer==='inside' && (!savedView || !can(eye.position.x,eye.position.z)))reset()
    canvas.focus()
  }
  function resize(){
    const ratio=Math.min(devicePixelRatio,1.5,Math.sqrt(1100000/Math.max(1,innerWidth*innerHeight)))
    engine.setSize(Math.max(1,Math.round(innerWidth*ratio)),Math.max(1,Math.round(innerHeight*ratio)),false)
    const pixel=Math.min(1,670/innerHeight,1080/innerWidth)
    pass.target.setSize(Math.max(1,Math.round(innerWidth*pixel)),Math.max(1,Math.round(innerHeight*pixel)))
    if(!scheduled)draw(performance.now())
  }
  for(const [id,name] of rooms)$('room').add(new Option(name,id))
  $('room').onchange=()=>{stop();if(layer!=='inside')build();reset();change();canvas.focus()}
  $('layers').onclick=e=>{
    const selected=e.target.dataset.layer
    if(!selected || selected===layer)return
    const switchView=selected==='inside' || layer==='inside'
    layer=selected
    stop()
    for(const b of $('layers').children)b.setAttribute('aria-pressed',b.dataset.layer===layer)
    build()
    if(switchView)reset()
    change()
    canvas.focus()
  }
  function rotate(x,y=0){
    if(layer==='inside'){
      freeLook=true
      yaw-=x*.53
      tilt=clamp(tilt-y*.54,-1.53,1.53)
    }else{
      yaw+=x;tilt=clamp(tilt+y,.17,Math.PI/2-.001)
    }
    change()
  }
  function look(dx,dy){
    if(!dx && !dy)return
    const factor=.003*eye.fov/65
    freeLook=true
    yaw+=dx*factor
    tilt=clamp(tilt-dy*factor,-1.53,1.53)
  }
  function magnify(k){
    zoom=layer==='inside'?clamp(zoom*k,.74,2.2):clamp(zoom*k,.55,5)
    change()
  }
  function pan(x,y){
    if(layer==='inside')return
    const unit=(map.right-map.left)/innerWidth
    const delta=new T.Vector3(-x*unit,y*unit,0).applyQuaternion(map.quaternion)
    offset.add(delta).clampLength(0,Math.max(box[3]-box[0],box[5]-box[2])*.65)
    change()
  }
  $('left').onclick=()=>rotate((layer==='inside'?1:-1)*Math.PI/4)
  $('right').onclick=()=>rotate((layer==='inside'?-1:1)*Math.PI/4)
  $('minus').onclick=()=>magnify(.8)
  $('plus').onclick=()=>magnify(1.25)
  $('reset').onclick=()=>{reset();change()}
  const hint=$('interact'),help=$('help'),reticle=$('reticle')
  let tap,hinted,contextual={},activity,helpTimer
  function mouseHint(failed=false){
    clearTimeout(helpTimer)
    help.textContent=failed?'Тяните мышью для обзора · Esc для повтора захвата':
      matchMedia('(pointer:coarse)').matches?'Ведите пальцем · Коснитесь для действия':
      mouse.drag?'Тяните мышью · Клик для действия':'Нажмите на сцену для захвата мыши'
    help.style.opacity=1
    helpTimer=setTimeout(()=>help.style.opacity=0,6000)
  }
  function mouseChanged(locked,failed){
    clearInput()
    document.body.classList.toggle('looking',locked)
    if(locked){
      canvas.focus()
      help.style.opacity=0
    }else if(game.active)mouseHint(failed)
    change()
  }
  function pick(){
    const hit=fronts.pick(eye,grid,0,0,targets)
    if(hit?.order && orderId(hit)===activity)return
    return hit
  }
  const orderId=target=>contextual[target.order]||target.order
  function targetHint(frame){
    if(!game.active)return
    contextual=frame.contextual;activity=frame.action
    const target=pick()
    if(target || game.running || pointers.size || keys.size)help.style.opacity=0
    if(hinted!==target){
      hinted=target
      fronts.highlight(target)
      reticle.classList.toggle('ready',!!target)
    }
    hint.hidden=!target
    if(!target)return
    const on=frame.fixtures[target.id]
    const action=target.type==='switch'?(on?'Выключить':'Включить'):(on?'Закрыть':'Открыть')
    const label=target.order?activities[orderId(target)].label:action+' · '+target.label
    if(hint.textContent!==label)hint.textContent=label
  }
  function interact(){
    if(!game.active || dialogOpen())return
    // Между последним движением и кликом кадр мог ещё не отрисоваться.
    mouse.flush()
    eye.rotation.set(tilt,-yaw,0,'YXZ')
    eye.updateMatrixWorld()
    const target=pick()
    if(!target)return
    if(target.order)game.order(orderId(target))
    else game.use(target.id)
  }
  hint.onclick=interact
  canvas.onpointerdown=e=>{
    if(pointers.size===2)return
    canvas.focus()
    if(game.active && e.pointerType==='mouse' && !mouse.drag){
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
      const gap=p=>Math.max(1,Math.hypot(p.clientX-pair.clientX,p.clientY-pair.clientY))
      pan(x/2,y/2);magnify(gap(e)/gap(old))
    }else if(layer!=='inside' && (e.shiftKey || e.buttons&2))pan(x,y)
    else rotate(-x*.009,y*.008)
    pointers.set(e.pointerId,e)
  }
  canvas.onpointerup=e=>{
    if(game.active && tap?.pointerId===e.pointerId && Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)<6)interact()
    pointers.delete(e.pointerId)
    tap=null
  }
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(pointers.delete(e.pointerId))tap=null
  }
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-clamp(e.deltaY*(e.deltaMode ? .04 : .0016),-.6,.6)))}
  const movement=['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
  function press(code,source=code){
    if(keys.has(source))return
    const now=performance.now()
    advanceKeys(now)
    keys.set(source,{code,at:now});change()
  }
  function release(source,canceled=false){
    const key=keys.get(source)
    if(!key)return
    if(!canceled)advanceKeys(Math.max(performance.now(),keys.size===1?key.at+30:0))
    keys.delete(source)
    change()
  }
  for(const button of $('pad').children){
    button.onpointerdown=e=>{
      e.preventDefault();button.setPointerCapture(e.pointerId);press(button.dataset.key,e.pointerId)
    }
    button.onpointerup=e=>release(e.pointerId)
    button.onpointercancel=button.onlostpointercapture=e=>release(e.pointerId,true)
  }
  window.onkeydown=e=>{
    if(dialogOpen())return
    if(game.active && e.code==='Escape'){
      stop()
      if(!mouse.locked())mouseHint()
      return
    }
    if(game.active && e.code==='Space' && e.target===canvas){
      e.preventDefault()
      if(!e.repeat)game.toggle()
      return
    }
    if(e.target===$('room')||e.ctrlKey||e.metaKey||e.altKey)return
    if(game.active && ['KeyB','KeyR','KeyP'].includes(e.code)){
      if(!e.repeat)game.menu(e.code==='KeyB'?'shop':e.code==='KeyP'?'planner':'recipes')
      return
    }
    if(game.active && e.code==='KeyE'){
      if(!e.repeat)interact()
      return
    }
    if(layer==='inside' && movement.includes(e.code) && (!game.active || e.code.startsWith('Key'))){
      e.preventDefault();press(e.code);return
    }
    switch(e.key){
      case 'ArrowLeft':rotate(game.active ? .28 : -.14);break
      case 'ArrowRight':rotate(game.active ? -.28 : .14);break
      case 'ArrowUp':rotate(0,game.active ? -.2 : .1);break
      case 'ArrowDown':rotate(0,game.active ? .2 : -.1);break
      case '+':case '=':magnify(1.18);break
      case '-':magnify(1/1.18);break
      case 'Home':$('reset').click();break
      default:return
    }
    e.preventDefault()
  }
  window.onkeyup=e=>release(e.code)
  function clearInput(){keys.clear();pointers.clear();tap=null}
  function stop(){clearInput();mouse.release()}
  window.onblur=stop
  window.onresize=resize
  document.onvisibilitychange=()=>{if(document.hidden)stop()}
  canvas.addEventListener('webglcontextlost',()=>{
    stop()
    game.blur()
    $('loading').textContent='Ожидаю восстановления 3D…'
    $('loading').hidden=false
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    resize()
    $('loading').hidden=true
  })
  if(new URLSearchParams(location.search).has('play'))game.enter(true)
  else{build();reset()}
  resize()
  $('loading').hidden=true
  if(!game.active)helpTimer=setTimeout(()=>help.style.opacity=0,6000)
}
startVoxels()
