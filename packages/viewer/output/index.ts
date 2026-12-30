import {drawTraces,type Trace} from '../viewport/index.ts'
import {type DesignEngine,createDesignEngine,dimensionLines,mm,toMm,type DesignScene,type Style,type Cut,type Preview,type View} from '@apartments/design-engine'

/** Опции ортографического снимка. */
export interface Picture {
  /** Изолированная ветвь. */
  root?:string
  /** Область кадрирования без изоляции. */
  focus?:string
  /** Направление камеры. */
  view:View
  /** Оформление. */
  style?:Style
  /** Диапазон сечения. */
  cut?:Cut
  /** Слои плана. */
  layers?:string[]
  /** Части, снятые на конкретном виде. */
  hidden?:string[]
  /** Наглядное изображение предметной линзы. */
  preview?:Preview
  /** Вертикальный охват наглядного примера. */
  span?:number
  /** Доступная печатная область в мм. При отсутствии создаётся миниатюра. */
  paper?:[number,number]
  /** Минимальный знаменатель масштаба комплекта. */
  denominator?:number
  /** Подписать внешние грани модели. */
  dimensions?:boolean
  /** Трассы и обозначения из того же вида. */
  traces?:Trace[]
  /** Настроить тематический ракурс до вычисления масштаба. */
  prepare?:(engine:DesignEngine)=>Trace[]
}
/** Выбирает следующий стандартный масштаб, при котором весь вид помещается на лист. */
export function printScale(span:number,height:number){
  if(span<=0||height<=0||!Number.isFinite(span+height))throw new RangeError('invalid sheet')
  const ratio=toMm(span)/height
  return [1,2,2.5,4,5,10,15,20,25,40,50,75,100,125,150,200,250,500,1000].find(x=>x>=ratio)??Math.ceil(ratio)
}
/** Один WebGL-контекст на весь комплект. Переключение не меняет интерактивный вид. */
export function createPictures(){
  const canvas=document.createElement('canvas')
  const engine=createDesignEngine({canvas,ownsCanvas:true,reducedMotion:true})
  let current:DesignScene|undefined
  function picture(scene:DesignScene,options:Picture){
    const {root,focus,view,cut,style='materials',layers,hidden,paper,preview}=options
    if(current!==scene){engine.scene.load(scene);current=scene}
    const [w,h]=paper??[160,100],pixels=paper?Math.min(8,3200/w):3
    engine.renderer.resize(Math.round(w*pixels),Math.round(h*pixels),1)
    engine.renderer.setStyle(style)
    engine.renderer.preview(preview)
    engine.scene.isolate(root)
    engine.scene.region(focus&&engine.scene.index?.nodes.get(focus)?.outline?focus:undefined)
    engine.scene.layers(layers)
    engine.scene.hide(hidden??[])
    engine.camera.setView(view)
    engine.camera.fit(root??focus,1.13)
    engine.clipping.set(cut)
    if(engine.motion.snapshot().size)engine.motion.reset()
    const traces=options.prepare?.(engine)??options.traces??[]
    const camera=engine.camera.snapshot()
    const scale=paper?Math.max(options.denominator??1,printScale(camera.span,h)):0
    if(paper)camera.span=mm(h*scale)
    if(preview){
      camera.target=[0,0,0]
      camera.span=options.span??camera.span
    }
    engine.camera.restore(camera)
    engine.renderer.render()
    let result=canvas
    if(paper){
      result=document.createElement('canvas')
      result.width=canvas.width;result.height=canvas.height
      const ctx=result.getContext('2d')!
      ctx.drawImage(canvas,0,0)
      drawTraces(ctx,engine,traces,pixels/4)
      ctx.strokeStyle=ctx.fillStyle='#253f45'
      ctx.lineWidth=.26*pixels
      ctx.font='500 '+(3.8*pixels)+'px system-ui'
      ctx.textAlign='center';ctx.textBaseline='middle'
      if(options.dimensions&&root)for(const {a,b,normal:[nx,ny],value} of dimensionLines(engine.scene.body(root),p=>engine.renderer.project(p)!)){
        const margin=8*pixels,dx=margin*nx,dy=margin*ny
        const x=a[0]+dx,y=a[1]+dy,X=b[0]+dx,Y=b[1]+dy
        ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(x,y);ctx.lineTo(X,Y);ctx.lineTo(...b)
        for(const [u,v] of [[x,y],[X,Y]]){
          ctx.moveTo(u-nx*pixels,v-ny*pixels);ctx.lineTo(u+nx*pixels,v+ny*pixels)
        }
        ctx.stroke()
        ctx.save();ctx.translate((x+X)/2,(y+Y)/2)
        const angle=Math.atan2(Y-y,X-x)
        ctx.rotate(Math.abs(angle)>Math.PI/2?angle+Math.PI:angle)
        const label=String(toMm(value)),pad=ctx.measureText(label).width/2+pixels
        ctx.fillStyle='white';ctx.fillRect(-pad,-3*pixels,pad*2,6*pixels)
        ctx.fillStyle='#253f45';ctx.fillText(label,0,0)
        ctx.restore()
      }
    }
    return {src:result.toDataURL('image/png'),scale,width:w,height:h}
  }
  return {picture,dispose:engine.dispose}
}
