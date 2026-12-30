import {sub,type DesignEngine,type Vec2,type Vec3} from '@apartments/design-engine'

/** Координаты передаются в CSS-пикселях относительно конкретного холста. */
export function gestures(canvas:HTMLCanvasElement,engine:DesignEngine,click:(at:Vec2,multiple:boolean,touch:boolean)=>void,
  interactive:{canDrag:(id:string)=>boolean,drag:(id:string,delta:Vec3)=>void,fit:()=>void}){
  const active=new Map<number,Vec2>()
  let drag:{id:string,anchor:Vec3,offset:Vec3}|undefined
  let start:Vec2=[0,0],dragged=false,panKey=false
  const point=(event:MouseEvent):Vec2=>{
    const rect=canvas.getBoundingClientRect()
    return [event.clientX-rect.left,event.clientY-rect.top]
  }
  function down(e:PointerEvent){
    clearHover()
    canvas.focus({preventScroll:true})
    canvas.setPointerCapture(e.pointerId)
    start=point(e)
    active.set(e.pointerId,start)
    dragged=active.size>1||e.button!==0
    panKey=!dragged&&e.pointerType==='mouse'&&e.ctrlKey
    if(drag){engine.scene.offsets(new Map());drag=undefined}
    if(!dragged&&!panKey&&!e.shiftKey&&!e.altKey&&!engine.renderer.overlay){
      const hit=engine.renderer.pick(...start)
      if(hit&&interactive.canDrag(hit.id))drag={id:hit.id,anchor:hit.point,offset:[0,0,0]}
    }
  }
  const distance=(a:Vec2,b:Vec2)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  function clearHover(){
    engine.renderer.overlay?.hover?.()
    canvas.style.cursor=''
  }
  function move(e:PointerEvent){
    const prev=active.get(e.pointerId)
    if(!prev){
      if(engine.renderer.overlay&&e.pointerType==='mouse'){
        const id=engine.renderer.pickOverlay(...point(e),2)
        engine.renderer.overlay.hover?.(id)
        canvas.style.cursor=id?'pointer':''
      }else if(canvas.style.cursor)clearHover()
      return
    }
    const p=point(e)
    if(!dragged&&distance(start,p)<5)return
    dragged=true
    active.set(e.pointerId,p)
    if(drag){
      const point=engine.renderer.unproject(...p,drag.anchor[2])
      if(point){
        const delta=sub(point,drag.anchor)
        drag.offset=[Math.round(delta[0]),Math.round(delta[1]),0]
        engine.scene.offsets(new Map([[drag.id,drag.offset]]))
      }
      return
    }
    const [dx,dy]=[p[0]-prev[0],p[1]-prev[1]]
    const other=[...active].find(([id])=>id!==e.pointerId)?.[1]
    if(other){
      const before=distance(other,prev),after=distance(other,p)
      if(before>1&&after>1)engine.camera.zoom(after/before,[(other[0]+p[0])/2,(other[1]+p[1])/2])
      engine.camera.pan(dx/2,dy/2)
    }else if(panKey){
      engine.camera.pan(-dx,-dy)
    }else{
      const view=engine.camera.snapshot().view
      const rotate=(view==='iso'||view==='free')!==e.altKey
      if(rotate&&!engine.lenses.active?.fixedView&&!e.shiftKey&&e.buttons===1)engine.camera.orbit(-dx*.008,dy*.008)
      else engine.camera.pan(dx,dy)
    }
  }
  function up(e:PointerEvent){
    if(!active.delete(e.pointerId))return
    if(drag){
      const {id,offset}=drag
      drag=undefined
      if(dragged){
        engine.scene.offsets(new Map())
        if(e.type==='pointerup')interactive.drag(id,offset)
      }
    }
    if(e.type==='pointerup'&&!dragged&&!active.size&&distance(start,point(e))<5)click(point(e),e.ctrlKey||e.metaKey,e.pointerType==='touch')
    if(active.size)dragged=true
  }
  function wheel(e:WheelEvent){
    e.preventDefault()
    const amount=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1)
    engine.camera.zoom(Math.exp(-Math.min(240,Math.max(-240,amount))*.0018),point(e))
  }
  function keyboard(e:KeyboardEvent){
    if(e.ctrlKey||e.metaKey)return
    const m:Record<string,Vec2>={KeyA:[30,0],KeyD:[-30,0],KeyW:[0,30],KeyS:[0,-30],ArrowLeft:[30,0],ArrowRight:[-30,0],ArrowUp:[0,30],ArrowDown:[0,-30]}
    if(Object.hasOwn(m,e.code))engine.camera.pan(...m[e.code])
    else if(e.key==='+'||e.key==='=')engine.camera.zoom(1.2)
    else if(e.key==='-')engine.camera.zoom(1/1.2)
    else if(e.key==='Home')interactive.fit()
    else if(e.key==='Backspace')engine.selection.parent()
    else return
    e.preventDefault()
  }
  const abort=new AbortController(),options={signal:abort.signal}
  canvas.addEventListener('pointerdown',down,options)
  canvas.addEventListener('pointermove',move,options)
  canvas.addEventListener('pointerleave',clearHover,options)
  for(const name of ['pointerup','pointercancel','lostpointercapture'] as const)canvas.addEventListener(name,up,options)
  canvas.addEventListener('wheel',wheel,{...options,passive:false})
  canvas.addEventListener('keydown',keyboard,options)
  canvas.addEventListener('contextmenu',e=>e.preventDefault(),options)
  return ()=>{abort.abort();active.clear()}
}
