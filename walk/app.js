'use strict'
const $ = id => document.getElementById(id)
const { Vector3: V, Color } = T
const canvas = $('view'), map = $('map'), places = $('places')
const compact=matchMedia('(max-width:760px), (max-height:550px)')
const touchScreen=matchMedia('(pointer:coarse)')
const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
const fieldOfView = () => clamp(88*innerHeight/innerWidth,59,84)
let post, engine, active, timer, pending = 0, local = false, version, fetching = false
let point=0, redraw=true
function notice(text, delay = 0) {
  clearTimeout(timer)
  $('toast').textContent = text
  $('toast').hidden = !text
  if (delay) timer = setTimeout(() => notice(''), delay)
}
function resize() {
  if (!engine) return
  if(!innerWidth || !innerHeight)return
  const gl=engine.getContext()
  const debug=gl.getExtension('WEBGL_debug_renderer_info')
  const soft=debug && /swiftshader|llvmpipe/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
  const mobile=touchScreen.matches
  const ratio=Math.min(devicePixelRatio,mobile?1.75:Infinity,Math.sqrt((soft?460000:mobile?850000:1850000)/(innerWidth*innerHeight)))
  engine.setSize(Math.round(innerWidth*ratio),Math.round(innerHeight*ratio),false)
  post.target.setSize(canvas.width,canvas.height)
  post.slow=soft || mobile
  const factor=Math.min(1,Math.sqrt((soft?110000:mobile?310000:850000)/(canvas.width*canvas.height)))
  post.motion.setSize(Math.max(1,Math.round(canvas.width*factor)),Math.max(1,Math.round(canvas.height*factor)))
  if(active) {
    if((active.cam.aspect>1)!==(innerWidth>innerHeight))resetInput()
    active.cam.aspect=innerWidth/innerHeight
    active.cam.fov=fieldOfView()
    active.cam.updateProjectionMatrix()
    if(fittedMap!==null)frameMap(fittedMap)
  }
  redraw = true
}

const minutes = $('minutes'), date = $('date'), bearing = $('bearing')
const localTime = () => new Date(Date.now() + 7*3600000)
date.value=localTime().toISOString().slice(0,10)
let validDate=date.value,validBearing=bearing.value
function illuminate() {
  if(!date.valueAsDate || !bearing.validity.valid || !bearing.value) {
    $('solar').textContent='Укажите дату и угол от 0 до 359°.'
    return
  }
  validDate=date.value
  validBearing=bearing.value
  const t=minutes.valueAsNumber
  const clock=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')
  $('clock').value=clock
  minutes.setAttribute('aria-valuetext',clock)
  $('lighting').querySelector('span').textContent=clock
  for(const b of $('presets').children) b.setAttribute('aria-pressed',String(t===Number(b.dataset.hour)*60))
  const angle=bearing.valueAsNumber
  const previous=rotation
  rotation=angle*Math.PI/180
  if(active && fittedMap===false && previous!==rotation)frameMap(false)
  const month=date.valueAsDate.getUTCMonth()
  for(const [i,button] of Array.from($('seasons').children).entries()) {
    const selected=Math.floor(((month+10)%12)/3)===i
    button.setAttribute('aria-pressed',String(selected))
    if(selected)$('seasonName').textContent=button.textContent
  }
  const {altitude,azimuth,direction}=sunPosition(date.valueAsDate,t,angle)
  const up=altitude>0
  $('north').setAttribute('transform','rotate('+(-angle)+')')
  $('sunDot').setAttribute('visibility',up?'visible':'hidden')
  $('sunDot').setAttribute('transform','rotate('+(azimuth-angle)+')')
  $('lighting').querySelector('use').setAttribute('href',up?'#sun':'#moon')
  $('solar').textContent=up ? 'Солнце · азимут '+Math.round(azimuth)%360+'° · высота '+Math.round(altitude)+'°'
    : (altitude>-6?'Сумерки':'Ночь')+' · солнце ниже горизонта'
  if(!active)return

  setSun(active,altitude,direction,t,month)
  redraw=true
}
$('presets').onclick=e=>{
  if (e.target.dataset.hour===undefined) return
  minutes.value=Number(e.target.dataset.hour)*60
  illuminate()
}
$('seasons').onclick=e=>{
  if(!e.target.dataset.date)return
  date.value=(date.valueAsDate || localTime()).getUTCFullYear()+'-'+e.target.dataset.date
  illuminate()
}
$('now').onclick=()=>{
  const now=localTime()
  date.value=now.toISOString().slice(0,10)
  minutes.value=now.getUTCHours()*60+now.getUTCMinutes()
  illuminate()
}
minutes.oninput=date.oninput=bearing.oninput=illuminate
$('extras').onbeforetoggle=e=>{if(e.newState==='open')resetInput()}
$('timePanel').ontoggle=()=>{
  $('timePanel').scrollTop=0
}
$('timePanel').onbeforetoggle=e=>{
  if(e.newState==='open')resetInput()
  if(e.newState==='closed' && (!date.valueAsDate || !bearing.validity.valid || !bearing.value)){
    date.value=validDate
    bearing.value=validBearing
    illuminate()
  }
}
$('examples').onclick=e=>{
  if(!active || e.target.tagName!=='BUTTON')return
  if(overhead)mode(false)
  const {view,time,date:photoDate}=e.target.dataset
  date.value=photoDate || (date.valueAsDate || localTime()).getUTCFullYear()+'-06-21'
  if(photoDate)bearing.value=bearing.defaultValue
  minutes.value=time
  go(active.spots.findIndex(s=>s.name===view))
  const pose=e.target.dataset.pose?.split(',').map(Number)
  if(pose && active.nav.can(pose[0],pose[1])) {
    const [x,z,azimuth,tilt]=pose
    active.cam.position.set(x,active.nav.y+1.57,z)
    yaw=azimuth
    pitch=tilt
    orient()
  }
  illuminate()
  $('timePanel').hidePopover()
  canvas.focus()
}
// Группируем неподвижные детали 4С в пределах метра по плану для отсечения за экраном.
// Исходные меши остаются для точного попадания луча и выбора центра вращения.
function batchInterior(scene,meshes){
  const groups=new Map(),center=new V()
  for(const mesh of meshes){
    const {geometry:g,material:m}=mesh
    if(mesh.layers.mask!==1 || mesh.children.length || mesh.isSkinnedMesh || mesh.isInstancedMesh ||
       mesh.morphTargetInfluences || m.transparent || mesh.matrixWorld.determinant()<=0 ||
       !g.index || !g.attributes.normal || Object.keys(g.attributes).length!==2)continue
    if(!g.boundingBox)g.computeBoundingBox()
    g.boundingBox.getCenter(center).applyMatrix4(mesh.matrixWorld)
    const key=[m.id,Math.floor(center.x),Math.floor(center.z)].join('/')
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(mesh)
  }
  for(const parts of groups.values()){
    if(parts.length<3)continue
    const geometry=T.mergeGeometries(parts.map(o=>o.geometry.clone().applyMatrix4(o.matrixWorld)))
    if(!geometry)continue
    const batch=new T.Mesh(geometry,parts[0].material)
    batch.castShadow=batch.receiveShadow=true
    scene.add(batch)
    for(const part of parts)part.visible=false
  }
}
function disposeScene(scene) {
  if(!scene)return
  const resources=new Set()
  scene.traverse(o=>{
    if(o.geometry)resources.add(o.geometry)
    if(o.isInstancedMesh)resources.add(o)
    if(o.shadow)resources.add(o.shadow)
    for(const m of [o.material].flat())if(m) {
      resources.add(m)
      for(const v of Object.values(m))if(v?.isTexture)resources.add(v)
    }
  })
  for(const r of resources)r.dispose()
}
function parseGLB(bytes){
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  if (bytes.length<20 || dv.getUint32(0,true)!==0x46546c67 || dv.getUint32(4,true)!==2 || dv.getUint32(8,true)!==bytes.length) throw Error('Выберите двоичный файл GLB 2.0.')
  const json=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+dv.getUint32(12,true))))
  if([...(json.buffers||[]),...(json.images||[])].some(x=>x.uri && !x.uri.startsWith('data:'))) throw Error('Упакуйте текстуры и геометрию внутри GLB.')
  if(json.extensionsUsed?.some(s=>/draco|meshopt|basisu/i.test(s))) throw Error('Нужен GLB без сжатия Draco, Meshopt и KTX2.')
  const buffer=bytes.byteLength===bytes.buffer.byteLength?bytes.buffer:bytes.slice().buffer
  return new T.GLTFLoader().parseAsync(buffer,'')
}
async function load(bytes,name,ticket,preserve=false) {
  let scene
  try {
    notice('Открываю '+name+'…')
    if(!engine) throw Error('Для просмотра нужен WebGL 2. Включите аппаратное ускорение браузера.')
    const gltf=bytes ? await parseGLB(bytes) : {scene:sceneFromPlan()}
    scene=new T.Scene()
    scene.add(gltf.scene)
    if(ticket!==pending){disposeScene(scene);return false}
    scene.updateMatrixWorld(true)
    const meshes=[],spots=[]
    let apartment=!bytes
    gltf.scene.traverse(o=>{
      if(o.isLight)o.visible=false
      if(o.isMesh && o.material.name==='Свет за окном'){
        o.visible=false
        apartment=true
      }
      if(o.isMesh && o.visible)meshes.push(o)
      if(!o.isPerspectiveCamera)return
      const v=o.getWorldDirection(new V())
      const pitch=Math.asin(clamp(v.y,-1,1))
      if(Math.abs(pitch)<1.4)spots.push({
        name:(o.userData.name||o.name).replace(/^\d+[_\s]+/,'').replaceAll('_',' '),
        p:o.getWorldPosition(new V()),yaw:Math.atan2(v.x,-v.z),pitch
      })
    })
    spots.sort((a,b)=>a.name.localeCompare(b.name,'ru'))
    if(apartment)fitWindows(gltf.scene,meshes)
    const nav=buildPlan(meshes)
    // В r05 камера офиса внутри купе, кухню от исходной камеры закрывают рейки.
    if(apartment){
      const office=spots.find(s=>s.name==='Офис')
      if(office && !nav.can(office.p.x,office.p.z)){
        office.p=nav.near(nav.px(office.p.x),nav.pz(office.p.z))
      }
      const kitchen=spots.find(s=>s.name==='Кухня')
      if(kitchen && Math.abs(kitchen.p.x-.38)<.01 && nav.can(5.16,2.77)){
        kitchen.p.set(5.16,nav.y+1.57,2.77)
        kitchen.yaw=-1.88
        kitchen.pitch=-.25
      }
      // В 06bw смотрим вдоль настила поверх перегородки у постирочной.
      const gallery=spots.find(s=>s.name==='Кошачья галерея')
      if(gallery && Math.abs(gallery.p.x-4.82)<.01 && nav.can(3.68,.67)){
        gallery.p.set(3.68,nav.y+2.32,.67)
        gallery.yaw=1.5
        gallery.pitch=-.09
      }
    }
    if(!spots.length)spots.push({name:'Начальная точка',p:nav.center.clone(),yaw:0,pitch:0})
    const cam=new T.PerspectiveCamera(65,innerWidth/innerHeight,.035,1100)
    cam.layers.enable(1)
    cam.layers.enable(3)
    const lights=setupLighting(scene,meshes,nav,apartment)
    const mirrors=setupMirrors(scene,meshes,spots,apartment)
    if(apartment)batchInterior(scene,meshes)
    const prev=active
    resetScenario()
    finishFlight()
    active={scene,cam,spots,nav,meshes,mirrors,...lights}
    $('fly').disabled=false
    $('overview').disabled=false
    $('simulate').disabled=false
    $('yard').hidden=!apartment
    if(!preserve || !!prev?.sky.labels!==apartment){
      fittedMap=null
      metres=0
      if(overhead)frameMap(apartment && !compact.matches)
    }
    $('orientation').hidden=!apartment
    for(const button of $('examples').querySelectorAll('button'))button.hidden=!spots.some(s=>s.name===button.dataset.view)
    if(!preserve) bearing.value=apartment ? bearing.defaultValue : 0
    map.height=Math.max(80,Math.round(map.width*nav.plan.height/nav.plan.width))
    places.replaceChildren(...spots.map((s,i)=>new Option(s.name,i)))
    $('name').textContent=name
    $('name').title=name
    let initial=spots.findIndex(s=>/^(старт|start)$/i.test(s.name))
    if(initial<0) initial=spots.findIndex(s=>{
      if(Math.abs(s.p.y-nav.y-1.58)>.35) return false
      for(let d=0;d<=1.8;d+=.04){
        if(!nav.can(s.p.x+d*Math.sin(s.yaw),s.p.z-d*Math.cos(s.yaw)))return false
      }
      return true
    })
    const same=preserve && prev && nav.can(prev.cam.position.x,prev.cam.position.z)
    const lastYaw=yaw,lastPitch=pitch
    go(Math.max(0,same?spots.findIndex(s=>s.name===prev.spots[point].name):initial))
    if(same) {
      cam.position.copy(prev.cam.position);cam.fov=prev.cam.fov
      cam.updateProjectionMatrix()
      yaw=lastYaw;pitch=lastPitch;orient()
    }
    disposeScene(prev?.scene)
    illuminate()
    notice('')
    return true
  } catch(e) {
    if(scene && active?.scene!==scene)disposeScene(scene)
    if(ticket===pending)notice(e.message?.length<130 ? e.message : 'Не удалось открыть GLB. Проверьте файл и масштаб.',active?6500:0)
    console.error(e)
    return false
  }
}
function updatePreview(dt){
  const moving=performance.now()<movingUntil
  if(moving && post.moving && dt>1/30)post.slow=true
  if(!moving && post.preview)redraw=true
  post.moving=moving
  post.preview=moving && (post.slow || !!flight)
}
function step(dt){
  if(!active)return
  if(simulation?.playing)setScenarioTime(scenarioElapsed())
  const {cam,mirrors}=active
  stepControls(dt)
  updatePreview(dt)
  if(overhead)return renderMap()
  if(redraw){
    for(const m of mirrors){
      m.visible=m.position.distanceToSquared(cam.position)<9
      const size=(flight || post.preview)?(touchScreen.matches?144:224):mirrorSize()
      if(m.visible)m.getRenderTarget().setSize(size,size)
    }
    drawTour(active)
    showMap()
    redraw=false
  }
}
function layoutControls(){
  $('extras').toggleAttribute('popover',compact.matches)
  collapsePlan(compact.matches)
}
bindControls()
bindMap()
bindSimulation()
layoutControls()
compact.addEventListener('change',layoutControls)
$('extras').onclick=()=>{if(compact.matches)$('extras').hidePopover()}
$('full').hidden=!document.fullscreenEnabled
$('prev').onclick=()=>go(point-1)
$('next').onclick=()=>go(point+1)
places.onchange=()=>{go(places.selectedIndex);canvas.focus()}
$('help').onclick=()=>{
  resetInput()
  $('guide').showModal()
  $('guide').scrollTop=0
}
$('close').onclick=()=>$('guide').close()
$('full').onclick=async()=>{
  try {
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{notice('Полный экран недоступен в этом браузере.',3000)}
}
$('open').onclick=()=>$('fileInput').click()
$('fileInput').onchange=e=>{openFile(e.target.files[0]);e.target.value=''}
window.ondragover=e=>{e.preventDefault();document.body.classList.add('drop')}
window.ondragleave=e=>{if(!e.relatedTarget)document.body.classList.remove('drop')}
window.ondrop=e=>{e.preventDefault();document.body.classList.remove('drop');openFile(e.dataTransfer.files[0])}
async function openFile(f) {
  if(!f)return
  if(f.size>150*1024*1024 || !/\.glb$/i.test(f.name))return notice('Выберите GLB размером до 150 МБ.',4800)
  // Последний выбор побеждает, даже если предыдущий файл дочитался позже.
  const ticket=++pending
  fetching=true
  try {
    const bytes=new Uint8Array(await f.arrayBuffer())
    if(ticket===pending && await load(bytes,f.name,ticket))local=true
  } catch {
    if(ticket===pending)notice('Не удалось прочитать файл.',4500)
  } finally {
    if(ticket===pending)fetching=false
  }
}
const embedded=$('snapshot')
const planOnly=typeof sceneFromPlan==='function'
function project(preserve=false) {
  const ticket=++pending
  fetching=true
  if(planOnly){
    load(null,'Эскиз по плану 06bw',ticket).then(ok=>{
      if(ticket!==pending)return
      if(ok)local=false
      fetching=false
    })
    return
  }
  const el=document.createElement('script')
  el.src='model.js?v='+Date.now()
  el.onload=async()=>{
    el.remove()
    try {
      const data=embedded?JSON.parse(embedded.textContent):window.tourSnapshot
      delete window.tourSnapshot
      if(ticket!==pending)return
      if(typeof data?.data!=='string' || !data.data)throw Error()
      let bytes
      if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(data.data)
      else{
        const raw=atob(data.data)
        bytes=new Uint8Array(raw.length)
        for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
      }
      if(await load(bytes,data.name,ticket,preserve)){
        version=data.version
        local=false
      }
    } catch {
      notice('Снимок проекта повреждён. Проверьте model.js или откройте GLB.',active?6500:0)
    } finally {if(ticket===pending)fetching=false}
  }
  el.onerror=()=>{
    el.remove()
    if(ticket!==pending)return
    fetching=false
    notice('Нет снимка проекта. Откройте GLB или запустите walk/start.py.')
  }
  if(embedded)el.onload()
  else document.head.append(el)
}
$('reset').onclick=()=>{$('guide').close();project()}
try {
  engine=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true,alpha:false})
  engine.shadowMap.enabled=true
  engine.shadowMap.type=T.PCFSoftShadowMap
  engine.shadowMap.autoUpdate=false
  engine.toneMapping=T.NeutralToneMapping
  post=makePass(engine)
  resize()
  canvas.addEventListener('webglcontextlost',()=>{
    suspendView()
    notice('Ожидаю восстановления 3D…')
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    engine.shadowMap.needsUpdate=true
    resize()
    notice('')
  })
  window.addEventListener('resize',resize)
  let last=performance.now()
  engine.setAnimationLoop(now=>{step(clamp((now-last)/1000,0,.16));last=now})
  project()
  if(!embedded && !planOnly && location.protocol.startsWith('http'))setInterval(async()=>{
    if(local || fetching || document.hidden)return
    try{
      const res=await fetch('/status',{cache:'no-store'})
      if(!res.ok)return
      const s=await res.json()
      if(local || fetching || document.hidden)return
      if(s.state==='ready' && s.version!==version)project(true)
      if(s.state==='error')notice('Не удалось обновить модель. Проверьте журнал экспорта.')
    }catch{}
  },3000)
}catch(e) {
  console.error(e)
  notice('Нет доступа к WebGL. Проверьте аппаратное ускорение браузера.')
}
setTimeout(()=>$('hint').style.opacity=0,7200)
