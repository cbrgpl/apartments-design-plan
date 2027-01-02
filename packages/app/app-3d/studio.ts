import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {parseGLB,disposeScene} from './tour'

export async function readModel(url:string,sha256:string,signal?:AbortSignal){
  const response=await fetch(url,{signal})
  if(!response.ok)throw Error('HTTP '+response.status+' · '+url)
  const buffer=await response.arrayBuffer()
  const digest=await crypto.subtle.digest('SHA-256',buffer)
  if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==sha256)throw Error('SHA-256 · '+url)
  return (await parseGLB(new Uint8Array(buffer))).scene
}

export function createStudio(canvas:HTMLCanvasElement){
  const studio=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.01,100)
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true})
  renderer.toneMapping=T.NeutralToneMapping
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const controls=new OrbitControls(camera,canvas)
  controls.enablePan=false
  controls.listenToKeyEvents(canvas)
  const room=new RoomEnvironment()
  const pmrem=new T.PMREMGenerator(renderer)
  const env=pmrem.fromScene(room,.04)
  studio.environment=env.texture
  studio.environmentIntensity=.78
  room.dispose()
  pmrem.dispose()
  const key=new T.DirectionalLight(0xfff6e6,1.85)
  key.position.set(-.5,1,.55)
  key.castShadow=true
  key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{left:-.65,right:.65,top:.65,bottom:-.65,near:.1,far:3})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias=.002
  key.shadow.radius=3
  const floor=new T.Mesh(new T.PlaneGeometry(5,5),new T.ShadowMaterial({color:0x463528,opacity:.19}))
  floor.rotation.x=-Math.PI/2
  floor.receiveShadow=true
  studio.add(floor,key,new T.HemisphereLight(0xfffcf7,0xcfbfa5,.55))
  function dispose(){
    controls.dispose()
    disposeScene(studio)
    env.dispose()
    renderer.dispose()
  }
  return {studio,camera,renderer,controls,dispose,key,floor}
}
