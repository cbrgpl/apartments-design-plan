import {createRenderer,type Style,type Preview,type Instance,type SceneOverlay} from './renderer/index.ts'
import {add,center,extent,length,sub,transform,type Vec2,type Vec3,type Body,type Bounds} from './geometry/index.ts'
import {indexScene,pose,envelope,exploded,type DesignScene,type SceneIndex} from './scene/index.ts'
import {cameraView,fit,orbit,pan,validateCamera,type Camera,type Projection,type View} from './camera/index.ts'
import {cutNormal,intersects,type Cut} from './clipping/index.ts'
import {nextSelection} from './selection/index.ts'
import {canMove} from './animation/index.ts'
import {lensRegistry,type Lens} from './lenses/index.ts'
import {collisions,sweep,type CollisionOptions} from './collision/index.ts'

export {mm,toMm,toMetres,toSquareMetres,type PrecisionLoss} from './units/index.ts'
export {axes,add,sub,scale,dot,cross,unit,length,transform,local,compose,rotation,translation,center,corners,
  extent,bounds,world,polygonArea,contains,onSegment,segmentPlane,epsilon} from './geometry/index.ts'
export type {Body,Frame,Bounds,Vec2,Vec3} from './geometry/index.ts'
export {indexScene,pose,exploded,envelope,type SceneNode,type Annotation,type DesignScene,type SceneIndex,type Connection} from './scene/index.ts'
export {checkConstraints,planeDistance,type Constraint,type Diagnostic} from './constraints/index.ts'
export {collisions,signedGap,contact,sweep,type CollisionOptions} from './collision/index.ts'
export {movementFrame,canMove,type Movement} from './animation/index.ts'
export {measure,callouts,dimensionLines} from './annotations/index.ts'
export {section,intersects,cutNormal,type Cut} from './clipping/index.ts'
export {nextSelection} from './selection/index.ts'
export {views,type Camera,type Projection,type View} from './camera/index.ts'
export type {Lens} from './lenses/index.ts'
export type {Style,Preview,Instance,SceneOverlay} from './renderer/index.ts'

/** Уведомления одного экземпляра. */
export type EventName='selectionChange'|'sceneChange'|'cameraChange'|'motionChange'|'viewChange'|'contextChange'|'frame'
export interface DesignEvent {
  /** Команда, вызвавшая событие. */
  reason:string
  /** Затронутые узлы. */
  ids:string[]
  /** ID, снятые с выбора, в том числе при замене сцены. */
  removed?:string[]
}
/** Настройки одного экземпляра. Без холста все вычисления работают в Node. */
export interface EngineOptions {
  /** Владелец холста управляет его размерами и подписками ввода. */
  canvas?:HTMLCanvasElement
  /** Холст удаляется вместе с движком, поэтому его WebGL-контекст можно освободить сразу. */
  ownsCanvas?:boolean
  /** Ограничить анимацию для пользователя, предпочитающего уменьшенное движение. */
  reducedMotion?:boolean
}
/** Изолированный программный интерфейс сцены. */
export function createDesignEngine({canvas,ownsCanvas=false,reducedMotion=false}:EngineOptions={}){
  const listeners=new Map<EventName,Set<(change:DesignEvent)=>void>>()
  let disposed=false,frame=0,last=0,dirty=false
  function emit(type:EventName,reason:string,ids:string[]=[],removed?:string[]){
    for(const handle of listeners.get(type)??[])handle({reason,ids,removed})
  }
  function on(type:EventName,handle:(event:DesignEvent)=>void){
    if(disposed)throw new Error('disposed')
    if(!listeners.has(type))listeners.set(type,new Set())
    const set=listeners.get(type)!
    set.add(handle)
    return ()=>{set.delete(handle)}
  }
  let region:{id:string,bounds:Bounds,polygon:Vec2[]}|undefined
  let index:SceneIndex|undefined,base=new Map<string,Body>(),physical=new Map<string,Body>()
  let selection:string[]=[],root:string|undefined,hidden=new Set<string>(),layers:Set<string>|undefined
  let style:Style='materials',cut:Cut|undefined,spread=0,depth=1000,turn=0
  let preview:Preview|undefined,offsets=new Map<string,Vec3>(),visible:Instance[]=[]
  let overlay:SceneOverlay|undefined
  const positions=new Map<string,number>(),goals=new Map<string,number>(),registry=lensRegistry()
  const view:Camera={...cameraView('iso'),target:[0,0,0],span:10000,projection:'orthographic'}
  const output=canvas?createRenderer(canvas,lost=>{
    emit('contextChange',lost?'lost':'restored')
    if(!lost)invalidate()
  }):undefined
  const aspect=()=>output?output.width/output.height:1
  const snapshot=()=>structuredClone(view)
  function check(id:string){
    if(!index?.nodes.has(id))throw new Error('unknown node: '+id)
    return id
  }
  function box(id=root,mode:'design'|'physical'='design'){
    if(!index)throw new Error('empty scene')
    const bodies=mode==='physical'?physical:base
    return id?extent(bodies.get(check(id))!):envelope(index.scene.roots.map(item=>bodies.get(item.id)!))
  }
  function fitted(bounds:Bounds,padding?:number){
    fit(view,bounds,aspect(),padding)
    emit('cameraChange','fit')
    invalidate(false)
  }
  function display(){
    const items:Instance[]=[]
    if(!index)return items
    const anchor=root?center(base.get(root)!):undefined
    const lens=registry.active
    const cropped=region&&lens?.regionBodies?.(index,region.id,physical)
    // Отдельно показываем закрытый габарит предмета, сохраняя ходы сборки при возврате.
    const bodies=cropped??(root&&index.nodes.get(root)?.contentId?base:physical)
    output?.setRegion(cropped?undefined:region?.polygon)
    const chosen=new Set(lens?.hideSelection?[]:selection)
    for(const node of index.leaves){
      const path=index.path(node.id)
      if(root&&!path.includes(root)||path.some(id=>hidden.has(id)))continue
      const layer=node.layer??index.nodes.get(path[0])!.layer
      if(layer&&(layers&&!layers.has(layer)||lens?.layers&&!lens.layers.includes(layer)))continue
      let body=bodies.get(node.id)
      if(!body)continue
      if(region&&!cropped){
        const {min,max}=extent(body)
        const area=region.bounds
        if(max[0]<=area.min[0]||min[0]>=area.max[0]||max[1]<=area.min[1]||min[1]>=area.max[1])continue
      }
      if(cut&&!node.outline&&!intersects(body,cut))continue
      if(cut&&node.outline&&'axis' in cut&&cut.axis==='z'&&(body.origin[2]<cut.min||body.origin[2]>cut.max))continue
      if(spread)body=exploded(body,anchor??center(base.get(path[0])!),spread,node.contentId?bodies.get(node.contentId):body)
      const offset=offsets.get(node.id)
      if(offset)body={...body,origin:add(body.origin,offset)}
      const active=path.some(id=>chosen.has(id))
      items.push({node,body,active,muted:!!chosen.size&&!active&&!!root})
    }
    return items
  }
  function render(){
    if(disposed)return
    if(dirty){visible=display();dirty=false}
    if(!preview)overlay?.update()
    output?.draw(visible,view,overlay?'xray':style,depth,cut,preview)
    emit('frame','draw')
  }
  function advance(fraction:number){
    if(fraction<0||!Number.isFinite(fraction))throw new RangeError('invalid time')
    if(!index||!goals.size)return false
    const ids=[...goals.keys()]
    for(const [key,target] of goals){
      const value=positions.get(key)??0
      const next=Math.abs(target-value)<=fraction?target:value+Math.sign(target-value)*fraction
      positions.set(key,next)
      if(next===target)goals.delete(key)
    }
    physical=pose(index,positions)
    dirty=true
    emit('motionChange','advance',ids)
    return goals.size>0
  }
  function tick(now:number){
    frame=0
    const moving=advance(last?Math.min(1,(now-last)/450):0)
    last=moving?now:0
    render()
    if(moving)invalidate()
  }
  function invalidate(rebuild=true){
    if(rebuild)dirty=true
    if(output&&!frame&&!disposed)frame=requestAnimationFrame(tick)
  }
  function changed(reason:string,ids:string[]=[]){
    invalidate()
    emit('viewChange',reason,ids)
  }
  function select(ids:string[],reason='select'){
    const next=[...new Set(ids.map(check))]
    if(next.length===selection.length&&next.every((key,i)=>selection[i]===key))return
    const removed=selection.filter(id=>!next.includes(id))
    selection=next
    invalidate()
    emit('selectionChange',reason,[...selection],removed)
  }
  function unload(){
    registry.activate(undefined)
    goals.clear();positions.clear();hidden.clear();offsets.clear()
    base.clear();physical.clear();index=undefined
    root=undefined;cut=undefined;spread=0;layers=undefined;preview=undefined;visible=[];turn=0;last=0
    region=undefined;overlay=undefined
    output?.reset()
    select([],'removed')
    invalidate()
  }
  function load(scene:DesignScene){
    if(disposed)throw new Error('disposed')
    const next=indexScene(scene),bodies=pose(next)
    const bounds=envelope(bodies.values())
    unload()
    index=next
    base=bodies;physical=new Map(bodies)
    depth=Math.max(1,length(sub(bounds.max,bounds.min))*2)
    fitted(bounds)
    emit('sceneChange','load',[scene.id])
  }
  function isolate(id?:string){
    if(id)check(id)
    if(registry.active?.accepts&&index&&!registry.active.accepts(index,id))registry.activate(index)
    root=id
    const angle=id?base.get(id)?.axes[0]:undefined
    turn=angle?Math.atan2(angle[1],angle[0]):0
    if(id&&selection.some(key=>!index!.path(key).includes(id)))select([],'isolate')
    changed('isolate',id?[id]:[])
  }
  function setView(value:View){
    Object.assign(view,cameraView(value,turn))
    emit('cameraChange','view')
    invalidate(false)
  }
  function move(id:string,target:number,animate=false){
    check(id)
    if(!Number.isFinite(target)||target<0||target>1)throw new RangeError('invalid progress')
    if(!available(id,target))return false
    goals.set(id,target)
    if(!animate||reducedMotion) {
      positions.set(id,target)
      goals.delete(id)
      physical=pose(index!,positions)
      emit('motionChange','move',[id])
    }
    changed('move',[id])
    return true
  }
  function available(id:string,value:number){
    return Number.isFinite(value)&&value>=0&&value<=1&&!!index&&canMove(id,value,index.movements,positions,goals)
  }
  function register(lens:Lens){
    if(!lens.id||registry.lenses.has(lens.id))throw new Error('duplicate lens '+lens.id)
    registry.lenses.set(lens.id,lens)
    return ()=>{
      if(registry.active===lens){registry.activate(index);changed('lens')}
      registry.lenses.delete(lens.id)
    }
  }
  function cameraChange(reason:string){invalidate(false);emit('cameraChange',reason)}
  return {
    on,
    scene:{
      load,unload(){unload();emit('sceneChange','unload')},isolate,
      get index(){return index},get root(){return root},
      bounds:box,
      region(id?:string){
        const polygon=id?index?.nodes.get(check(id))?.outline:undefined
        if(id&&!polygon)throw new Error('region must be a polygon')
        region=id&&polygon?{id,bounds:box(id),polygon:polygon.map(([x,y]):Vec2=>{
          const p=transform(base.get(id)!,[x,y,0])
          return [p[0],p[1]]
        })}:undefined
        changed('region')
      },
      body(id:string,mode:'design'|'physical'='physical'){return (mode==='design'?base:physical).get(check(id))!},
      visible(){if(dirty)visible=display();return visible},
      annotations(){
        if(view.view!=='top'||root||preview||!index?.scene.annotations)return []
        const shown=new Set((dirty?display():visible).map(i=>i.node.id))
        return index.scene.annotations.filter(a=>(!a.lens||a.lens===registry.active?.id)&&(!a.owner||shown.has(a.owner)))
      },
      hide(ids:string[]){hidden=new Set(ids.map(check));changed('hide',ids)},
      get hidden(){return [...hidden]},
      layers(keys?:string[]){layers=keys?new Set(keys):undefined;changed('layers')},
      explode(amount:number){
        if(!Number.isFinite(amount)||amount<0||amount>1)throw new RangeError('invalid spread')
        spread=amount;changed('explode')
      },
      get spread(){return spread},
      offsets(values:Map<string,Vec3>){offsets=new Map(values);changed('offsets')},
      collisions(options?:CollisionOptions){return index?collisions(index,physical,options):[]},
      sweep(to:ReadonlyMap<string,number>,steps?:number,options?:CollisionOptions){return index?sweep(index,positions,to,steps,options):[]}
    },
    camera:{
      setView,
      setProjection(value:Projection){view.projection=value;cameraChange('projection')},
      fit(id?:string,padding?:number){fitted(box(id),padding)},
      /** Высота кадра, необходимая для вписывания при текущих пропорциях холста. */
      fitSpan(id?:string){
        const camera=snapshot()
        fit(camera,box(id),aspect(),1)
        return camera.span
      },
      frame:fitted,
      snapshot,
      restore(value:Camera){validateCamera(value);Object.assign(view,structuredClone(value));cameraChange('restore')},
      zoom(factor:number,at?:[number,number]){
        if(!Number.isFinite(factor)||factor<=0)throw new RangeError('invalid zoom')
        const old=view.span
        view.span=Math.max(.1,Math.min(1e8,old/factor))
        if(at&&output){
          const delta=1-old/view.span
          pan(view,(at[0]-output.width/2)*delta,(at[1]-output.height/2)*delta,output.height)
        }
        cameraChange('zoom')
      },
      pan(x:number,y:number){pan(view,x,y,output?.height??1);cameraChange('pan')},
      orbit(azimuth:number,elevation:number){orbit(view,azimuth,elevation);cameraChange('orbit')}
    },
    selection:{
      select,get ids(){return [...selection]},
      pick(id:string,multiple=false){
        if(!index)return
        const next=multiple?(index.nodes.get(id)?.contentId??id):nextSelection(index,id,selection[0],root)
        if(next)select(multiple?selection.includes(next)?selection.filter(key=>key!==next):[...selection,next]:[next],'pick')
      },
      parent(){
        const parent=index?.parents.get(selection[0])
        if(parent&&selection[0]!==root)select([parent],'parent')
      }
    },
    motion:{
      move,advance,available,
      progress:(id:string)=>positions.get(id)??0,
      goal:(id:string)=>goals.get(id)??positions.get(id)??0,
      reset(){goals.clear();positions.clear();physical=new Map(base);emit('motionChange','reset');changed('reset')},
      restore(values:ReadonlyMap<string,number>){
        if(!index)throw new Error('empty scene')
        const bodies=pose(index,values)
        goals.clear();positions.clear()
        for(const [id,value] of values)positions.set(id,value)
        physical=bodies
        emit('motionChange','restore',[...positions.keys()])
        changed('restore')
      },
      snapshot:()=>new Map(positions)
    },
    clipping:{set(value?:Cut){if(value)cutNormal(value);cut=value;changed('cut')},get current(){return cut}},
    lenses:{register,activate(id?:string){registry.activate(index,id,root);changed('lens')},get active(){return registry.active}},
    renderer:{
      setOverlay(value?:SceneOverlay){
        overlay=value
        output?.setOverlay(value)
        invalidate()
      },
      get overlay(){return overlay},
      get height(){return output?.height??1},
      pickOverlay(x:number,y:number,radius?:number){return output?.pickOverlay(x,y,radius)},
      setStyle(value:Style){style=value;changed('style')},get style(){return style},
      preview(value?:Preview){preview=value;changed('preview')},
      resize(w?:number,h?:number,ratio?:number){output?.resize(w,h,ratio);invalidate(false)},
      render,get aspect(){return aspect()},project:(p:Vec3)=>output?.project(p),pick:(x:number,y:number)=>output?.pick(x,y),
      unproject:(x:number,y:number,z?:number)=>output?.unproject(x,y,z)
    },
    dispose(){
      if(disposed)return
      disposed=true
      if(frame)cancelAnimationFrame(frame)
      unload();registry.lenses.clear();listeners.clear();output?.dispose(ownsCanvas)
    }
  }
}
export type DesignEngine=ReturnType<typeof createDesignEngine>
