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
  const pass=eveningPass()
  let model,box,grid,layer='inside',yaw,tilt,zoom,scheduled=false
  const keys=new Set(),pointers=new Map()
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
  const spots={
    0:[4560,510,-2.62,-.085,1260],1:[9510,-710,-1.02,-.29],2:[5300,-840,.8,-.16],
    3:[1720,-820,1.02,-.17],4:[3120,810,2.52,-.14],6:[5420,2610,.29,-.44],
    7:[8170,670,1.48,-.28],8:[7490,490,-1.57,-.07],9:[6480,2780,-1.69,-.18],
    10:[460,-1850,-2.59,-.23],11:[660,-2530,-1.10,-.28]
  }
  function can(x,z){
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
    if(can(x,p.z))p.x=x
    if(can(p.x,z))p.z=z
  }
  let last=0
  function draw(now){
    scheduled=false
    const w=innerWidth,h=innerHeight
    if(layer==='inside'){
      const hit=(a,b)=>Number(keys.has(a)||keys.has(b))
      const x=hit('KeyD','ArrowRight')-hit('KeyA','ArrowLeft'),z=hit('KeyS','ArrowDown')-hit('KeyW','ArrowUp')
      if(x||z){
        const travel=clamp(now-last,0,64)*.024/Math.hypot(x,z)
        move(x*travel,z*travel)
        change()
      }
      last=now
      eye.rotation.set(tilt,-yaw,0,'YXZ')
      eye.aspect=w/h
      eye.fov=clamp(70/zoom*(h>w?1.22:1),32,97)
      eye.updateProjectionMatrix()
      engine.setRenderTarget(pass.target)
      engine.render(scene,eye)
      engine.setRenderTarget(null)
      engine.render(pass.quad,pass.camera)
    }else{
      const size=new T.Vector3(box[3]-box[0],box[4]-box[1],box[5]-box[2])
      const c=Math.cos(yaw),s=Math.sin(yaw),t=Math.cos(tilt)
      const top=$('layers').getBoundingClientRect().bottom+12
      const bottom=$('tools').getBoundingClientRect().top-12
      const scale=Math.max(Math.hypot(size.x,size.z)/(w*.93),
        (Math.hypot(size.x,size.z)*.72+size.y*.72)/Math.max(110,bottom-top))/zoom
      const shift=(top+bottom-h)*scale/2
      map.left=-w*scale/2;map.right=w*scale/2
      map.top=h*scale/2+shift;map.bottom=-h*scale/2+shift
      map.position.set(s*t*400,Math.sin(tilt)*400,c*t*400).add(center).add(offset)
      map.lookAt(center.clone().add(offset))
      map.updateProjectionMatrix()
      engine.render(scene,map)
    }
  }
  function change(){
    $('help').style.opacity=0
    if(!scheduled){scheduled=true;requestAnimationFrame(draw)}
  }
  function reset(){
    yaw=-.53;tilt=.83;zoom=1;offset.set(0,0,0)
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
    const world=voxelize(parts,Number($('room').value),layer)
    grid=world.grid;box=world.box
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
  function resize(){
    const ratio=Math.min(devicePixelRatio,1.5,Math.sqrt(1100000/Math.max(1,innerWidth*innerHeight)))
    engine.setSize(Math.max(1,Math.round(innerWidth*ratio)),Math.max(1,Math.round(innerHeight*ratio)),false)
    const pixel=Math.min(1,670/innerHeight,1080/innerWidth)
    pass.target.setSize(Math.max(1,Math.round(innerWidth*pixel)),Math.max(1,Math.round(innerHeight*pixel)))
    draw(performance.now())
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
      yaw-=x*.53
      tilt=clamp(tilt-y*.54,-1.53,1.53)
    }else{
      yaw+=x;tilt=clamp(tilt+y,.17,Math.PI/2-.001)
    }
    change()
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
  canvas.onpointerdown=e=>{
    if(pointers.size===2)return
    canvas.focus()
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,e)
  }
  canvas.onpointermove=e=>{
    const old=pointers.get(e.pointerId)
    if(!old)return
    const x=e.clientX-old.clientX,y=e.clientY-old.clientY
    if(pointers.size===2){
      const pair=[...pointers.values()].find(p=>p!==old)
      const gap=p=>Math.max(1,Math.hypot(p.clientX-pair.clientX,p.clientY-pair.clientY))
      pan(x/2,y/2);magnify(gap(e)/gap(old))
    }else if(layer!=='inside' && (e.shiftKey || e.buttons&2))pan(x,y)
    else rotate(-x*.009,y*.008)
    pointers.set(e.pointerId,e)
  }
  canvas.onpointercancel=canvas.onlostpointercapture=canvas.onpointerup=e=>pointers.delete(e.pointerId)
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-clamp(e.deltaY*(e.deltaMode ? .04 : .0016),-.6,.6)))}
  const movement=['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
  function press(code){
    if(!keys.size)last=performance.now()
    keys.add(code);change()
  }
  for(const button of $('pad').children){
    button.onpointerdown=e=>{
      e.preventDefault();button.setPointerCapture(e.pointerId);press(button.dataset.key)
    }
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=()=>keys.delete(button.dataset.key)
  }
  window.onkeydown=e=>{
    if(e.target===$('room')||e.ctrlKey||e.metaKey||e.altKey)return
    if(layer==='inside'&&movement.includes(e.code)){e.preventDefault();press(e.code);return}
    switch(e.key){
      case 'ArrowLeft':rotate(-.14);break
      case 'ArrowRight':rotate(.14);break
      case 'ArrowUp':rotate(0,.1);break
      case 'ArrowDown':rotate(0,-.1);break
      case '+':case '=':magnify(1.18);break
      case '-':magnify(1/1.18);break
      case 'Home':reset();change();break
      default:return
    }
    e.preventDefault()
  }
  window.onkeyup=e=>keys.delete(e.code)
  function stop(){keys.clear();pointers.clear()}
  window.onblur=stop
  window.onresize=resize
  document.onvisibilitychange=()=>{if(document.hidden)stop()}
  canvas.addEventListener('webglcontextlost',()=>{
    stop()
    $('loading').textContent='Ожидаю восстановления 3D…'
    $('loading').hidden=false
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    resize()
    $('loading').hidden=true
  })
  build();reset();resize()
  $('loading').hidden=true
  setTimeout(()=>$('help').style.opacity=0,6000)
}
startVoxels()
