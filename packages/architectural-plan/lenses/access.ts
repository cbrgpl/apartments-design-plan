import {add,movementFrame,pose,scale,transform,type Annotation,type Body,type SceneIndex,type Vec3} from '@apartments/design-engine'

const color='#b45309',fill='#f59e0b40'

/** Полоса, которую занимает передняя грань при выдвижении. */
function strip(body:Body,a:Vec3,b:Vec3,travel:Vec3):Annotation[]{
  const world=(point:Vec3)=>transform(body,point)
  const mid=scale(add(a,b),.5)
  return [
    {points:[a,b,add(b,travel),add(a,travel),a].map(world),color,fill,weight:1.3},
    {points:[world(mid),world(add(mid,travel))],color,arrow:true,weight:1.6}
  ]
}

/** Дополнительное место перед диваном от закрытой до полной глубины в единицах движка. */
export function unfoldedAccess(body:Body,depth:number):Annotation[]{
  const [w,d]=body.size
  return depth>d?strip(body,[0,d,0],[w,d,0],[0,depth-d,0]):[]
}

type AccessZone=Annotation&{sliding?:boolean}
/** Проекция полного хода из закрытого положения, независимо от текущего состояния просмотра. */
export function furnitureAccess(scene:SceneIndex,roomId?:string):AccessZone[]{
  const closed=pose(scene),result:AccessZone[]=[],filled=new Set<string>()
  for(const [owner,motion] of scene.movements){
    const node=scene.nodes.get(owner)!,root=scene.nodes.get(scene.path(owner)[0])!
    if(root.layer!=='furniture'||roomId&&root.roomId!==roomId)continue
    const body=closed.get(owner)!,[w,d,h]=body.size
    let traces:AccessZone[]
    if('offset' in motion){
      const [dx,dy]=motion.offset
      if(dx&&(node.role==='facade'||node.role==='door')){
        const mid=scale(body.size,.5)
        traces=[{points:[transform(body,mid),transform(body,add(mid,motion.offset))],color:'#036c77',weight:2,arrow:true,sliding:true}]
      }else if(dx){
        const x=dx<0?0:w
        traces=strip(body,[x,0,0],[x,d,0],motion.offset)
      }else{
        const y=dy<0?0:d
        traces=strip(body,[0,y,0],[w,y,0],motion.offset)
      }
    }else{
      const [x,y,z]=motion.pivot
      if(motion.axis[2]){
        // Свободный край створки может идти вдоль X или Y у бокового фасада.
        const edge:Vec3=w>=d?[x<w/2?w:0,y,z]:[x,y<d/2?d:0,z]
        const hinge=transform(body,motion.pivot)
        const steps=Math.ceil(Math.min(360,Math.abs(motion.angle))/3.75)
        const arc=Array.from({length:steps+1},(_,i)=>transform(body,transform(movementFrame(motion,i/steps),edge)))
        traces=[{points:[hinge,...arc,hinge],color,fill,weight:1.3}]
      }else{
        // У откидной дверцы край может достигнуть максимального вылета до конца хода.
        const edge:Vec3=[0,d,motion.angle<0?h:0]
        const peak=Math.atan2(Math.abs(edge[2]-z),d-y)*180/Math.PI
        const reach=transform(movementFrame(motion,Math.min(1,peak/Math.abs(motion.angle))),edge)[1]
        traces=unfoldedAccess(body,reach)
      }
    }
    for(const trace of traces){
      // Совпадающие в плане ящики разных ярусов должны иметь одну плотность заливки.
      if(trace.fill){
        const key=trace.points.map(([x,y])=>[Math.round(x),Math.round(y)]).join(';')
        if(filled.has(key))delete trace.fill
        filled.add(key)
      }
      result.push({...trace,owner})
    }
  }
  return result
}
