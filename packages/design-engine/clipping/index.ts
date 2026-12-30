import {add,axes,corners,cross,dot,epsilon,center,radius,transform,length,scale,segmentPlane,sub,unit,type Body,type Vec3} from '../geometry/index.ts'

/** Оставляемые точки удовлетворяют min ≤ normal · p ≤ max. */
export type Cut=({axis:'x'|'y'|'z'}|{normal:Vec3}) & {
  /** Начало диапазона или плоскость разреза. */
  min:number
  /** Конец диапазона. */
  max:number
}
export function cutNormal(cut:Cut){
  if(!Number.isFinite(cut.min)||!Number.isFinite(cut.max)||cut.min>cut.max)throw new RangeError('invalid section range')
  if('normal' in cut)return unit(cut.normal)
  const i=['x','y','z'].indexOf(cut.axis)
  if(i===-1)throw new RangeError('invalid section axis')
  return axes[i]
}
export function intersects(body:Body,cut:Cut){
  const n=cutNormal(cut),d=dot(center(body),n),r=radius(body,n)
  return cut.min===cut.max?d-r<=cut.min&&d+r>cut.min:d-r<cut.max&&d+r>cut.min
}

/** Контур сечения. Для круглых тел плоскость переносится в единичный цилиндр или шар. */
export function section(body:Body,normal:Vec3,offset:number){
  const points:Vec3[]=[]
  function push(p:Vec3){
    if(!points.some(q=>length(sub(p,q))<epsilon))points.push(p)
  }
  if(body.shape==='ellipsoid'||body.shape==='cylinder'){
    const half=scale(body.size,.5)
    const component=(i:number)=>dot(body.axes[i],normal)*half[i]
    const n:Vec3=[component(0),component(1),component(2)]
    const d=offset-dot(center(body),normal)
    const vertex=([x,y,z]:Vec3)=>push(transform(body,[(1+x)*half[0],(1+y)*half[1],(1+z)*half[2]]))
    if(body.shape==='ellipsoid'){
      const k=d/length(n)
      if(Math.abs(k)>=1)return []
      const axis=unit(n),r=Math.sqrt(1-k*k)
      const u=unit(cross(axis,Math.abs(axis[2])>.9?axes[0]:axes[2])),v=cross(axis,u)
      for(let i=0;i<48;i++){
        const t=i*Math.PI/24
        vertex(add(scale(axis,k),add(scale(u,r*Math.cos(t)),scale(v,r*Math.sin(t)))))
      }
    }else{
      const [a,b,c]=n,r=Math.hypot(a,b)
      if(Math.abs(c)>epsilon)for(let i=0;i<48;i++){
        const t=i*Math.PI/24,x=Math.cos(t),y=Math.sin(t),z=(d-a*x-b*y)/c
        if(Math.abs(z)<=1)vertex([x,y,z])
      }
      if(r>epsilon)for(const z of [-1,1]){
        const k=(d-c*z)/r
        if(Math.abs(k)>1)continue
        for(const sign of [-1,1]){
          const angle=Math.atan2(b,a)+sign*Math.acos(k)
          vertex([Math.cos(angle),Math.sin(angle),z])
        }
      }
    }
  }else{
    const vertices=corners(body)
    for(let i=0;i<8;i++)for(const mask of [1,2,4]){
      if(i&mask)continue
      const p=segmentPlane(vertices[i],vertices[i|mask],normal,offset)
      if(p)push(p)
    }
  }
  if(points.length<3)return []
  const c=scale(points.reduce(add),1/points.length)
  const u=unit(sub(points[0],c)),v=cross(normal,u)
  const angle=(p:Vec3)=>Math.atan2(dot(sub(p,c),v),dot(sub(p,c),u))
  return points.sort((a,b)=>angle(a)-angle(b))
}
