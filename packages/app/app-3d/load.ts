import {assemble} from './assembly'
import {MathUtils, NeutralToneMapping, PCFSoftShadowMap, Scene, WebGLRenderer, Vector3 as V} from 'three'
import {buildTour,disposeScene,drawTour,makePass,mirrorSize,parseGLB} from './tour'
import {site,walk, ui, $, canvas, map, aerial, touchScreen, date, minutes, bearing, notice, initElements} from './state'
import {
  fieldOfView,finishFlight,frameMap,go,mode,orient,resetInput,stepControls,
  forward,target,keys,touches,locked
} from './camera'
import {bindControls,suspendView} from './controls'
import {apartmentSim,resetScenario,scenarioElapsed,setScenarioTime} from './simulation'
import {illuminate,initTime} from './sun'
import {renderMap,showMap} from './map'

const {clamp}=MathUtils
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
let pending=0

function resize() {
  if (!walk.engine || !walk.post) return
  if(!innerWidth || !innerHeight)return
  const gl=walk.engine.getContext()
  const debug=gl.getExtension('WEBGL_debug_renderer_info')
  const soft=debug && /swiftshader|llvmpipe/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
  const mobile=touchScreen.matches
  const ratio=Math.min(devicePixelRatio,mobile?1.75:Infinity,Math.sqrt((soft?460000:mobile?850000:1850000)/(innerWidth*innerHeight)))
  walk.engine.setSize(Math.round(innerWidth*ratio),Math.round(innerHeight*ratio),false)
  walk.post.target.setSize(canvas.width,canvas.height)
  walk.post.slow=soft || mobile
  const factor=Math.min(1,Math.sqrt((soft?110000:mobile?310000:850000)/(canvas.width*canvas.height)))
  walk.post.motion.setSize(Math.max(1,Math.round(canvas.width*factor)),Math.max(1,Math.round(canvas.height*factor)))
  if(walk.active) {
    if((walk.active.cam.aspect>1)!==(innerWidth>innerHeight))resetInput()
    walk.active.cam.aspect=innerWidth/innerHeight
    walk.active.cam.fov=fieldOfView()
    walk.active.cam.updateProjectionMatrix()
    if(walk.fittedMap!==null)frameMap(walk.fittedMap)
  }
  walk.redraw = true
}

function stepLofts(dt:number){
  if(!walk.active || !walk.engine)return
  for(const {loft} of walk.active.spots){
    if(!loft||loft.position===loft.goal)continue
    const step=reduceMotion.matches?2:dt/.45
    loft.position+=clamp(loft.goal-loft.position,-step,step)
    loft.front.position.x=loft.x+loft.left*Math.min(0,loft.position)
    loft.rear.position.x=loft.X+loft.right*Math.max(0,loft.position)
    walk.movingUntil=performance.now()+100
    walk.engine.shadowMap.needsUpdate=true
    walk.redraw=true
  }
}
async function load(bytes:Uint8Array<ArrayBuffer>|null,name:string,ticket:number) {
  let scene:Scene|undefined
  try {
    notice({id:'opening',values:{name}})
    if(!walk.engine || !walk.post) throw Error('Для просмотра нужен WebGL 2. Включите аппаратное ускорение браузера.')
    scene=new Scene()
    const model=bytes?await parseGLB(bytes):await assemble(site.project,new AbortController().signal,()=>{},undefined,true)
    const assembly='root' in model?model:null
    const group='root' in model?model.root:model.scene
    scene.add(group)
    if(assembly){
      // Расчёт освещения и управление антресолями используют мировые координаты.
      for(const [id,item] of assembly.models){
        if(site.project.profile.tour.calibration?.worldModels.some(prefix=>id.startsWith(prefix))){
          for(const part of [...item.children[0].children])group.attach(part)
        }
      }
      for(const {prefix} of site.project.profile.tour.lofts??[])for(const side of ['Front','Rear']){
        const leaf=group.getObjectByName(prefix+side)
        if(leaf)group.attach(leaf)
      }
    }
    if(ticket!==pending){disposeScene(scene);return false}

    const requested=Number(new URLSearchParams(location.search).get('room'))
    const tour=buildTour(walk.post,scene,group,requested,innerWidth/innerHeight,location.hash,assembly?site.project.profile.tour:undefined)
    if(assembly)scene.add(assembly.doors.doors)
    const {nav,apartment,initial}=tour
    const prev=walk.active
    resetScenario()
    finishFlight()
    walk.active=ui.model=tour
    walk.fittedMap=null
    walk.metres=0
    if(walk.overhead)frameMap(false)
    bearing.value=apartment?bearing.defaultValue:'0'
    map.height=Math.max(80,Math.round(map.width*nav.plan.height/nav.plan.width))
    ui.name=name
    go(Math.max(0,initial))
    disposeScene(prev?.scene)
    illuminate()
    notice('')
    return true
  } catch(e) {
    if(scene && walk.active?.scene!==scene)disposeScene(scene)
    if(ticket===pending)notice(e instanceof Error && e.message.length<130 ? e.message : 'Не удалось открыть GLB. Проверьте файл и масштаб.',walk.active?6500:0)
    console.error(e)
    return false
  }
}
function updatePreview(dt:number){
  if(!walk.post)return
  const moving=performance.now()<walk.movingUntil
  if(moving && walk.post.moving && dt>1/30)walk.post.slow=true
  if(!moving && walk.post.preview)walk.redraw=true
  walk.post.moving=moving
  walk.post.preview=moving && (walk.post.slow || !!walk.flight)
}
function step(dt:number){
  if(!walk.active || !walk.post)return
  if(walk.simulation?.playing)setScenarioTime(scenarioElapsed())
  const {cam,mirrors}=walk.active
  stepControls(dt)
  stepLofts(dt)
  updatePreview(dt)
  if(walk.overhead)return renderMap()
  if(walk.redraw){
    for(const m of mirrors){
      m.visible=m.position.distanceToSquared(cam.position)<9
      const size=(walk.flight || walk.post.preview)?(touchScreen.matches?144:224):mirrorSize(walk.post)
      if(m.visible)m.getRenderTarget().setSize(size,size)
    }
    drawTour(walk.post,walk.active)
    showMap()
    walk.redraw=false
  }
}
export async function openFile(f?:Pick<File,'size'|'name'|'arrayBuffer'>) {
  if(!f)return
  if(f.size>150*1024*1024 || !/\.glb$/i.test(f.name))return notice('Выберите GLB размером до 150 МБ.',4800)
  // Последний выбор побеждает, даже если предыдущий файл дочитался позже.
  const ticket=++pending
  walk.fetching=true
  try {
    const bytes=new Uint8Array(await f.arrayBuffer())
    if(ticket===pending && await load(bytes,f.name,ticket)){walk.local=ui.local=true}
  } catch {
    if(ticket===pending)notice({id:'fileError'},4500)
  } finally {
    if(ticket===pending)walk.fetching=false
  }
}
export async function project() {
  const ticket=++pending
  walk.fetching=true
  try{
    notice({id:'loading'})
    if(await load(null,site.language.text('Интерактивная квартира')+' · '+site.revision,ticket)){
      walk.local=ui.local=false
    }
  }catch{
    if(ticket===pending)notice({id:'modelError'},walk.active?6500:0)
  }finally{if(ticket===pending)walk.fetching=false}
}

function diagnostics(){
  return {
    walk,canvas,aerial,keys,touches,locked,forward,target,orient,step,illuminate,openFile,date,minutes,bearing,V,$,
    drawTour:()=>{if(walk.post && walk.active)drawTour(walk.post,walk.active)}
  }
}
export type WalkDiagnostics=ReturnType<typeof diagnostics>

export function startWalk(){
  initElements()
  initTime()
  bindControls()
  window.apartmentSim=apartmentSim
  if(navigator.webdriver)document.dispatchEvent(new CustomEvent('walk-ready',{detail:diagnostics()}))
  window.addEventListener('languagechange',()=>{if(walk.overhead)walk.labelsDirty=true})
  window.addEventListener('hashchange',()=>{
    if(!walk.active)return
    const index=walk.active.spots.findIndex(spot=>spot.loft?.hash===location.hash)
    if(index<0)return
    resetScenario()
    mode(false)
    go(index)
  })
  window.ondragover=e=>{e.preventDefault();document.body.classList.add('drop')}
  window.ondragleave=e=>{if(!e.relatedTarget)document.body.classList.remove('drop')}
  window.ondrop=e=>{e.preventDefault();document.body.classList.remove('drop');openFile(e.dataTransfer?.files[0])}
  try {
    walk.engine=new WebGLRenderer({canvas,preserveDrawingBuffer:true,alpha:false})
    walk.engine.shadowMap.enabled=true
    walk.engine.shadowMap.type=PCFSoftShadowMap
    walk.engine.shadowMap.autoUpdate=false
    walk.engine.toneMapping=NeutralToneMapping
    walk.post=makePass(walk.engine,touchScreen)
    resize()
    canvas.addEventListener('webglcontextlost',()=>{
      suspendView()
      notice({id:'restoring'})
    })
    canvas.addEventListener('webglcontextrestored',()=>{
      if(walk.engine)walk.engine.shadowMap.needsUpdate=true
      resize()
      notice('')
    })
    window.addEventListener('resize',resize)
    let last=performance.now()
    walk.engine.setAnimationLoop(now=>{step(clamp((now-last)/1000,0,.16));last=now})
    project()
  }catch(e) {
    console.error(e)
    notice({id:'webgl'})
  }
  setTimeout(()=>$('hint').style.opacity='0',7200)
}
