import type {ApartmentProject} from './assembly'
import type {SiteContext} from '../../shared/context'

import {shallowReactive} from 'vue'
import {OrthographicCamera, type Vector3, type WebGLRenderer} from 'three'
import type {RenderPass, RoutePlan, Tour, sampleScenario} from './tour'

export let site:SiteContext<ApartmentProject>
export function configure(context:typeof site){site=context}

type Pose = {p:Vector3, yaw:number, pitch:number, radius?:number}
type Flight = Pose & {
  control:string,frameYaw:number,framePitch:number,rawFrame?:boolean,rawTime?:number,lookPending?:boolean
}
type Playback = {
  plan:RoutePlan, day:number, minute?:number, offset:number, started:number,
  playing:boolean, rate:number, sample?:ReturnType<typeof sampleScenario>
  original:Pose & {minute:string,date:string,overhead:boolean,metres:number,fittedMap:boolean|null,map:Vector3}
}

// Объекты Three.js и координаты каждого кадра остаются вне реактивного графа Vue.
export const walk={
  engine:null as WebGLRenderer|null, post:null as RenderPass|null, active:null as Tour|null,
  fetching:false, local:false, redraw:true, point:0, movingUntil:0,
  yaw:0,pitch:0,radius:0,orbitFocus:false, speed:1.5, flight:null as Flight|null,
  stickPointer:null as number|null, stickX:0, stickZ:0,
  overhead:false, metres:0, rotation:0, labelsDirty:false, fittedMap:null as boolean|null,
  simulation:null as Playback|null
}

export const ui=shallowReactive({
  toast:'Подготовка модели…' as string|{id:string,values?:Record<string,string>},
  model:null as Tour|null, name:'Локальная модель', local:false, point:0, free:false, loftGoal:0,
  mapInside:true,mini:true,scaleText:'',scaleWidth:0,bearing:0,sunBearing:0,
  overhead:false, clock:'14:00', sunUp:true, sunText:'', lightTitle:'Свет и время суток',
  season:-1, hour:14, speed:'', simulating:false, simTitle:'', simDetail:'', simTime:'', simPlay:'Пуск', done:false
})

export const aerial=new OrthographicCamera(-1,1,1,-1,.1,400)
aerial.layers.enable(2)
export const touchScreen=matchMedia('(pointer:coarse)')
export const $=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E
export let canvas:HTMLCanvasElement, map:HTMLCanvasElement, places:HTMLSelectElement
export let minutes:HTMLInputElement, date:HTMLInputElement, bearing:HTMLInputElement

export function initElements(){
  canvas=$('view')
  map=$('map')
  places=$('places')
  minutes=$('minutes')
  date=$('date')
  bearing=$('bearing')
}

let timer:ReturnType<typeof setTimeout>
export function notice(text:string|{id:string,values?:Record<string,string>}, delay = 0) {
  clearTimeout(timer)
  ui.toast=text
  if (delay) timer = setTimeout(() => notice(''), delay)
}
