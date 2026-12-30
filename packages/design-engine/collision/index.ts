import {radius,add,axes,center,cross,direction,dot,epsilon,extent,length,scale,sub,unit,type Body,type Vec3} from '../geometry/index.ts'
import {pose,type SceneIndex} from '../scene/index.ts'
import type {Diagnostic} from '../constraints/index.ts'

function support(body:Body,n:Vec3){
  const r=scale(body.size,.5)
  const d=body.axes.map((axis,i)=>dot(axis,n)*r[i])
  const p:Vec3=[Math.sign(d[0])*r[0],Math.sign(d[1])*r[1],Math.sign(d[2])*r[2]]
  if(body.shape==='cylinder'||body.shape==='ellipsoid'){
    const count=body.shape==='cylinder'?2:3
    const norm=Math.hypot(...d.slice(0,count))
    for(let i=0;i<count;i++)p[i]=norm?r[i]*d[i]/norm:0
  }
  return add(center(body),direction(body,p))
}

// Ближайшая к началу координат точка симплекса Минковского, включая грани и рёбра.
function closest(points:Vec3[]){
  let point=points[0],simplex=[point],best=dot(point,point)
  function take(p:Vec3,face:Vec3[]){
    const dd=dot(p,p)
    if(dd<best){best=dd;point=p;simplex=face}
  }
  for(const [i,a] of points.entries()){
    take(a,[a])
    for(let j=i+1;j<points.length;j++){
      const b=points[j],u=sub(b,a)
      const t=-dot(u,a)/dot(u,u)
      if(t>0&&t<1)take(add(a,scale(u,t)),[a,b])
      for(let k=j+1;k<points.length;k++){
        const c=points[k],v=sub(c,a),n=cross(u,v),nn=dot(n,n)
        if(nn<1e-20)continue
        const x=dot(cross(v,a),n)/nn,y=dot(cross(a,u),n)/nn
        if(x>0&&y>0&&x+y<1)take(scale(n,dot(n,a)/nn),[a,b,c])
      }
    }
  }
  if(points.length===4){
    const [a,b,c,d]=points,u=sub(b,a),v=sub(c,a),w=sub(d,a),det=dot(u,cross(v,w))
    if(Math.abs(det)>1e-15){
      const x=-dot(a,cross(v,w))/det,y=-dot(u,cross(a,w))/det,z=-dot(u,cross(v,a))/det
      if(Math.min(x,y,z)>=0&&x+y+z<=1)best=0
    }
  }
  return {point,simplex,distance:Math.sqrt(best)}
}

function distance(a:Body,b:Body,inset=0){
  const vertex=(n:Vec3)=>sub(sub(support(a,n),support(b,scale(n,-1))),scale(n,inset))
  let state=closest([vertex(axes[0])])
  for(let i=0;i<96&&state.distance>epsilon;i++){
    const n=scale(state.point,-1/state.distance),next=vertex(n)
    if(dot(next,n)+state.distance<epsilon*.1)break
    state=closest([...state.simplex,next])
  }
  return state.distance
}

/** Точное разделение коробок по 15 осям. Для криволинейных деталей используются опорные точки тела. */
export function signedGap(a:Body,b:Body){
  const delta=sub(center(a),center(b))
  let separation=-Infinity
  for(const v of [...a.axes,...b.axes,...a.axes.flatMap(x=>b.axes.map(y=>cross(x,y)))]){
    if(length(v)<1e-10)continue
    const n=unit(v),d=Math.abs(dot(n,delta))-radius(a,n)-radius(b,n)
    separation=Math.max(separation,d)
  }
  if(separation>epsilon)return distance(a,b)
  if((!a.shape||a.shape==='box')&&(!b.shape||b.shape==='box'))return Math.abs(separation)<epsilon?0:separation
  const gap=distance(a,b)
  if(gap>epsilon)return gap
  // Совпавшая опорная плоскость исключает проникновение даже при касании цилиндром грани.
  if(separation>=-epsilon||distance(a,b,epsilon*4)>epsilon)return 0
  let lo=0,hi=-separation
  for(let i=0;i<48&&hi-lo>epsilon;i++){
    const d=(lo+hi)/2
    if(distance(a,b,d)>epsilon)hi=d
    else lo=d
  }
  return -lo
}
/** Касание при нулевом требуемом зазоре допустимо. */
export function contact(a:Body,b:Body,expected=0){
  if(expected<0||!Number.isFinite(expected))throw new RangeError('invalid clearance')
  const actual=signedGap(a,b)
  const code=actual < -epsilon?'intersection':actual+epsilon<expected?'clearance':actual<=epsilon?'touch':'gap'
  const first=extent(a),second=extent(b)
  const middle=(i:number)=>(Math.max(first.min[i],second.min[i])+Math.min(first.max[i],second.max[i]))/2
  const point:Vec3=[middle(0),middle(1),middle(2)]
  return {code,expected,actual,point}
}
export interface CollisionOptions {
  /** Требуемый зазор. */
  clearance?:number
  /** Включать разрешённые касания в результат. */
  touches?:boolean
  /** Отбор пар по правилам конкретного изделия. */
  include?:(a:string,b:string)=>boolean
}
/** Отсечение по интервалам X и габаритам предшествует точной проверке тел. */
export function collisions(index:SceneIndex,bodies:ReadonlyMap<string,Body>,options:CollisionOptions={}){
  const candidates=index.leaves.filter(n=>!n.reference&&!n.outline).map(({id})=>{
    const body=bodies.get(id)!
    return {body,id,...extent(body)}
  }).sort((a,b)=>a.min[0]-b.min[0])
  const result:Diagnostic[]=[],gap=options.clearance??0
  if(gap<0||!Number.isFinite(gap))throw new RangeError('invalid clearance')
  for(const [i,a] of candidates.entries())for(let j=i+1;j<candidates.length;j++){
    const b=candidates[j]
    if(b.min[0]>a.max[0]+gap+epsilon)break
    if([1,2].some(k=>b.min[k]>a.max[k]+gap+epsilon||a.min[k]>b.max[k]+gap+epsilon))continue
    if(options.include&&!options.include(a.id,b.id))continue
    const hit=contact(a.body,b.body,gap)
    if(hit.code==='intersection'||hit.code==='clearance'||options.touches&&hit.code==='touch')result.push({ids:[a.id,b.id],...hit})
  }
  return result
}
/** Совместный ход с линейной интерполяцией долей. Число интервалов явно задаёт точность проверки. */
export function sweep(index:SceneIndex,from:ReadonlyMap<string,number>,to:ReadonlyMap<string,number>,steps=32,options:CollisionOptions={}){
  if(!Number.isSafeInteger(steps)||steps<2)throw new RangeError('invalid sample count')
  const hits:Diagnostic[]=[]
  const active=new Set([...from.keys(),...to.keys()])
  for(const id of active)if(!index.movements.has(id))throw new Error('unknown movement: '+id)
  const moving=new Set(index.leaves.filter(item=>index.path(item.id).some(id=>active.has(id))).map(item=>item.id))
  for(let i=0;i<=steps;i++){
    const t=i/steps,positions=new Map(from)
    for(const [id,end] of to)positions.set(id,(from.get(id)??0)*(1-t)+end*t)
    const result=collisions(index,pose(index,positions),{...options,include:(a,b)=>(moving.has(a)||moving.has(b))&&(!options.include||options.include(a,b))})
    for(const hit of result)hits.push({...hit,progress:t})
  }
  return hits
}
