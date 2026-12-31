import {add,sub,center,dimensionLines,measure,callouts,toMm,type Annotation,type DesignEngine,type Vec3,type Vec2} from '@apartments/design-engine'
import {format,label,type Locale} from '../localization/index.ts'

/** Подпись точки в системе модели. */
export interface Pin {
  /** Связанный узел. */
  id:string
  /** Точка в единицах движка. */
  at:Vec3
  /** Текст на текущем языке. */
  title:string
  /** Дополнительная строка. */
  detail?:string
}
/** Ломаная для инженерной схемы или маршрута. */
export type Trace=Annotation&{
  /** Точка модели, соединённая с фактическим положением подписи. */
  leader?:Vec3
}
interface Rect {x:number,y:number,width:number,height:number}

/** Ищет ближайшее место у границ препятствий. Координаты заданы в CSS-пикселях. */
export function placeCaption(occupied:Rect[],width:number,height:number,anchor:Vec2,w:number,h:number):Vec2{
  const [u,v]=anchor
  const x=Math.max(2,Math.min(width-w-2,u-w/2)),y=Math.max(2,Math.min(height-h-2,v-h/2))
  const free=(a:number,b:number)=>occupied.every(r=>a+w+2<=r.x||b+h+2<=r.y||a>=r.x+r.width+2||b>=r.y+r.height+2)
  let left=x,top=y
  if(!free(x,y)){
    const xs=[x],ys=[y]
    for(const r of occupied){
      xs.push(r.x-w-2,r.x+r.width+2)
      ys.push(r.y-h-2,r.y+r.height+2)
    }
    let best=Infinity
    for(const a of xs)for(const b of ys){
      if(a<2||b<2||a+w>width-2||b+h>height-2)continue
      const d=(a-x)**2+(b-y)**2
      if(d<best&&free(a,b)){left=a;top=b;best=d}
    }
  }
  occupied.push({x:left,y:top,width:w,height:h})
  return [left+w/2,top+h/2]
}

/** Попадание в заливку или линию в текущей проекции, включая совпадающие контуры. */
export function traceHits(canvas:HTMLCanvasElement,engine:DesignEngine,traces:Trace[],at:Vec2,touch:boolean){
  const ctx=canvas.getContext('2d')!,hits=new Set<string>()
  ctx.save()
  ctx.resetTransform()
  ctx.lineWidth=touch?16:8
  ctx.lineCap='round'
  for(const {owner,points} of traces){
    if(!owner||points.length<2||hits.has(owner))continue
    const path=new Path2D()
    for(const point of points)path.lineTo(...engine.renderer.project(point)!)
    if(ctx.isPointInPath(path,...at)||ctx.isPointInStroke(path,...at))hits.add(owner)
  }
  ctx.restore()
  return [...hits]
}

export function drawTraces(ctx:CanvasRenderingContext2D,engine:DesignEngine,traces:Trace[],scale=1,occupied?:Rect[]){
  ctx.save()
  const project=(p:Vec3)=>engine.renderer.project(p)!
  const captions:{text:string,point:Vec2,angle:number,color:string,leader?:Vec2}[]=[]
  const paths:Trace[]=[...engine.scene.annotations(),...traces]
  for(const trace of paths){
    if(trace.points.length===1&&trace.label){
      captions.push({text:trace.label,point:project(trace.points[0]),angle:0,color:trace.color,leader:trace.leader&&project(trace.leader)})
      continue
    }
    if(trace.points.length<2)continue
    const points=trace.points.map(project)
    const [x,y]=points[0],[X,Y]=points.at(-1)!
    ctx.strokeStyle=trace.color;ctx.lineWidth=(trace.weight??(trace.owner?1.15:3))*scale;ctx.lineJoin='round'
    ctx.setLineDash(trace.dashed?[5*scale,4*scale]:[])
    ctx.beginPath();ctx.moveTo(x,y)
    for(const p of points.slice(1))ctx.lineTo(...p)
    if(trace.fill){ctx.fillStyle=trace.fill;ctx.fill()}
    ctx.stroke()
    if(!trace.dimension&&!trace.arrow&&!trace.label)continue
    ctx.save()
    ctx.setLineDash([])
    ctx.fillStyle=trace.color
    if(trace.arrow){
      const [u,v]=points.at(-2)!
      ctx.save();ctx.translate(X,Y);ctx.rotate(Math.atan2(Y-v,X-u))
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-10*scale,4*scale);ctx.lineTo(-10*scale,-4*scale)
      ctx.closePath();ctx.fill();ctx.restore()
    }
    const a=Math.atan2(Y-y,X-x),length=Math.hypot(X-x,Y-y)
    const angle=Math.abs(a)>Math.PI/2?a+Math.PI:a
    const point:Vec2=[(x+X)/2,(y+Y)/2]
    ctx.translate(...point);ctx.rotate(angle)
    if(trace.dimension){
      ctx.beginPath()
      for(const at of [-length/2,length/2]){
        ctx.moveTo(at,-4*scale);ctx.lineTo(at,4*scale)
      }
      ctx.stroke()
    }
    const text=trace.label??(trace.dimension?String(toMm(measure(trace.points[0],trace.points.at(-1)!).distance)):'')
    if(text){
      ctx.font='600 '+(11.5*scale)+'px system-ui'
      if(length<ctx.measureText(text).width+8*scale){
        point[0]+=Math.sin(angle)*9*scale
        point[1]-=Math.cos(angle)*9*scale
      }
      captions.push({text,point,angle,color:trace.color})
    }
    ctx.restore()
  }
  ctx.setLineDash([])
  ctx.font='600 '+(11.5*scale)+'px system-ui'
  ctx.textAlign='center';ctx.textBaseline='middle'
  for(const {text,point,angle,color,leader} of captions){
    const w=ctx.measureText(text).width+5*scale,h=14*scale
    let at=point
    if(occupied){
      const width=ctx.canvas.clientWidth,height=ctx.canvas.clientHeight
      const c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle))
      if(point[0]<-width/2||point[0]>width*1.5||point[1]<-height/2||point[1]>height*1.5)continue
      at=placeCaption(occupied,width,height,point,w*c+h*s,w*s+h*c)
    }
    if(leader||Math.hypot(at[0]-point[0],at[1]-point[1])>2){
      ctx.save()
      if(occupied)ctx.globalCompositeOperation='destination-over'
      ctx.strokeStyle=color;ctx.lineWidth=.85*scale;ctx.beginPath();ctx.moveTo(...(leader??point));ctx.lineTo(...at);ctx.stroke()
      ctx.restore()
    }
    ctx.save();ctx.translate(...at);ctx.rotate(angle)
    ctx.fillStyle='#ffffffed';ctx.fillRect(-w/2,-h/2,w,h)
    ctx.fillStyle=color;ctx.fillText(text,0,0)
    ctx.restore()
  }
  ctx.restore()
}
export interface Overlay {
  locale:Locale
  dimensions:boolean
  labels:boolean
  filter:string
  omitted:ReadonlySet<string>
  points:Vec3[]
  pins:Pin[]
  traces:Trace[]
  translate:(s:string)=>string
}
function controls(canvas:HTMLCanvasElement):Rect[]{
  const frame=canvas.getBoundingClientRect()
  const blocks=canvas.parentElement?.querySelectorAll('.dv-lens,.dv-zoom,.dv-bar,.dv-inspector,.dv-measure,.dv-pop,[data-viewer-control]')??[]
  return Array.from(blocks,el=>{
    const r=el.getBoundingClientRect()
    return {x:r.left-frame.left,y:r.top-frame.top,width:r.width,height:r.height}
  }).filter(r=>r.width&&r.height)
}
export function overlay(canvas:HTMLCanvasElement,engine:DesignEngine,options:Overlay){
  const width=canvas.clientWidth,height=canvas.clientHeight
  const ratio=Math.min(2,devicePixelRatio||1)
  const w=Math.round(width*ratio),h=Math.round(height*ratio)
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const ctx=canvas.getContext('2d')!
  ctx.setTransform(ratio,0,0,ratio,0,0)
  ctx.clearRect(0,0,width,height)
  const project=(p:Vec3)=>engine.renderer.project(p)!
  const {locale,points}=options
  const captions:{x:number,y:number,width:number,height:number}[]=[]
  const fmt=(value:number)=>format(toMm(value),locale)
  function line(a:Vec2,b:Vec2){
    ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()
  }
  function note(text:string,x:number,y:number,color='#21454a'){
    ctx.font='600 12px system-ui'
    ctx.textBaseline='middle';ctx.textAlign='center'
    ctx.fillStyle='#ffffffec'
    const length=ctx.measureText(text).width+12
    if(options.labels){
      const m=ctx.getTransform(),p=m.transformPoint({x,y})
      const w=Math.abs(m.a)*length+Math.abs(m.c)*18,h=Math.abs(m.b)*length+Math.abs(m.d)*18
      captions.push({x:(p.x-w/2)/ratio,y:(p.y-h/2)/ratio,width:w/ratio,height:h/ratio})
    }
    ctx.fillRect(x-length/2,y-9,length,18)
    ctx.fillStyle=color;ctx.fillText(text,x,y)
  }
  const avoid=options.labels||options.traces.length?controls(canvas):[]
  drawTraces(ctx,engine,options.traces,1,avoid)
  const target=engine.selection.ids[0]??engine.scene.root
  if(options.dimensions&&target){
    const body=engine.scene.body(target)
    for(const {a,b,normal:[nx,ny],value} of dimensionLines(body,project)){
      const off=23
      ctx.strokeStyle='#285460'
      const c:Vec2=[a[0]+off*nx,a[1]+off*ny],d:Vec2=[b[0]+off*nx,b[1]+off*ny]
      line(a,c);line(b,d);line(c,d)
      for(const [x,y] of [c,d])line([x-4*nx,y-4*ny],[x+4*nx,y+4*ny])
      const angle=Math.atan2(b[1]-a[1],b[0]-a[0])
      ctx.save()
      ctx.translate((c[0]+d[0])/2,(c[1]+d[1])/2)
      ctx.rotate(Math.abs(angle)>Math.PI/2?angle+Math.PI:angle)
      note(fmt(value),0,0)
      ctx.restore()
    }
  }
  if(points.length){
    ctx.fillStyle=ctx.strokeStyle='#c65822';ctx.lineWidth=2
    for(const p of points){
      ctx.beginPath();ctx.arc(...project(p),4,0,Math.PI*2);ctx.fill()
    }
    if(points.length===2){
      line(project(points[0]),project(points[1]))
      const {distance,middle}=measure(points[0],points[1])
      note(fmt(distance)+' '+label('units',locale),...project(middle),'#a8441b')
    }
  }
  const placed:Vec2[]=[]
  for(const pin of options.pins){
    const [x,y]=project(pin.at)
    if(x<25||y<10||x>width-24||y>height-10||placed.some(([u,v])=>Math.abs(u-x)<87&&Math.abs(v-y)<36))continue
    placed.push([x,y])
    note(pin.title,x,y-(pin.detail?7:0))
    if(pin.detail)note(pin.detail,x,y+9,'#607175')
  }
  if(!options.labels)return []
  const query=options.filter.trim().toLowerCase()
  avoid.push(...captions)
  const seen=new Set<string>()
  const items=engine.scene.visible().flatMap(item=>{
    const id=item.node.contentId
    if(!id)return [item]
    if(seen.has(id))return []
    seen.add(id)
    const node=engine.scene.index!.nodes.get(id)!,body=engine.scene.body(id)
    const shift=sub(item.body.origin,engine.scene.body(item.node.id).origin)
    return [{...item,node,body:{...body,origin:add(body.origin,shift)}}]
  })
  const place=(w:number)=>callouts(items,project,width,height,w,42,avoid,item=>
    !options.omitted.has(item.node.id)&&(!query||[item.node.number,options.translate(item.node.name)].join(' ').toLowerCase().includes(query)))
  let labels=place(Math.min(142,Math.ceil(width*.38)))
  const compact=!labels.length&&width<600
  if(compact)labels=place(48)
  for(const {end,anchor,active} of labels){
    ctx.setLineDash([4,3]);ctx.lineWidth=active?2:1
    ctx.strokeStyle=active?'#b44813':'#5576789c'
    line(end,anchor)
  }
  ctx.setLineDash([])
  return labels.map(label=>({...label,compact}))
}
export function projectedCenter(engine:DesignEngine,id:string){
  return engine.renderer.project(center(engine.scene.body(id)))
}
