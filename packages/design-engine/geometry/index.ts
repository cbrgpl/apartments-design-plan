/** Точка или вектор в порядке X вправо, Y вниз по плану, Z вверх. */
export type Vec3=[x:number,y:number,z:number]
/** Вершина контура. */
export type Vec2=[x:number,y:number]
/** Ортонормированная система координат, включая отражения. */
export interface Frame {
  /** Начало в координатах родителя. */
  origin:Vec3
  /** Направления локальных X, Y, Z. */
  axes:[Vec3,Vec3,Vec3]
}
/** Границы вдоль мировых осей. */
export interface Bounds {
  /** Нижний угол. */
  min:Vec3
  /** Верхний угол. */
  max:Vec3
}
/** Ориентированный параллелепипед от начала локальной системы до size. */
export interface Body extends Frame {
  /** Три положительных размера. */
  size:Vec3
  /** Реальная форма внутри габарита. */
  shape?:'box'|'cylinder'|'ellipsoid'
}
/** Численный допуск вычислений в единицах движка, не монтажный зазор. */
export const epsilon=1e-6
export const axes:Frame['axes']=[[1,0,0],[0,1,0],[0,0,1]]
export const add=(a:Vec3,b:Vec3):Vec3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
export const sub=(a:Vec3,b:Vec3):Vec3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const scale=(a:Vec3,s:number):Vec3=>[a[0]*s,a[1]*s,a[2]*s]
export const dot=(a:Vec3,b:Vec3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const cross=(a:Vec3,b:Vec3):Vec3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const length=(a:Vec3)=>Math.hypot(...a)
export function unit(v:Vec3){
  const n=length(v)
  if(!Number.isFinite(n)||n<1e-12)throw new RangeError('degenerate direction')
  return scale(v,1/n)
}
export function direction({axes:[x,y,z]}:Frame,v:Vec3):Vec3 {
  return add(add(scale(x,v[0]),scale(y,v[1])),scale(z,v[2]))
}
export const transform=(frame:Frame,p:Vec3)=>add(frame.origin,direction(frame,p))
export function local(frame:Frame,p:Vec3):Vec3 {
  const d=sub(p,frame.origin)
  return [dot(d,frame.axes[0]),dot(d,frame.axes[1]),dot(d,frame.axes[2])]
}
export function compose(parent:Frame,child:Frame):Frame {
  const [x,y,z]=child.axes
  return {origin:transform(parent,child.origin),axes:[direction(parent,x),direction(parent,y),direction(parent,z)]}
}
/** Положительный угол вокруг Z направлен по часовой стрелке на плане. */
export function rotation(axis:Vec3,degrees:number,pivot:Vec3=[0,0,0]):Frame {
  if(!Number.isFinite(degrees))throw new RangeError('invalid angle')
  const n=unit(axis),r=degrees*Math.PI/180
  const snap=(v:number)=>Math.abs(v)<1e-14?0:v
  const c=snap(Math.cos(r)),s=snap(Math.sin(r))
  const turn=(v:Vec3)=>add(add(scale(v,c),scale(cross(n,v),s)),scale(n,dot(n,v)*(1-c)))
  return {origin:sub(pivot,turn(pivot)),axes:[turn(axes[0]),turn(axes[1]),turn(axes[2])]}
}
export const translation=(origin:Vec3):Frame=>({origin,axes})
export const center=(b:Body)=>transform(b,scale(b.size,.5))
export function corners(b:Body):Vec3[]{
  const [w,d,h]=b.size
  return Array.from({length:8},(_,i)=>transform(b,[i&1?w:0,i&2?d:0,i&4?h:0]))
}
export function bounds(points:Iterable<Vec3>):Bounds{
  const min:Vec3=[Infinity,Infinity,Infinity],max:Vec3=[-Infinity,-Infinity,-Infinity]
  for(const p of points)for(let i=0;i<3;i++){
    min[i]=Math.min(min[i],p[i]);max[i]=Math.max(max[i],p[i])
  }
  if(![...min,...max].every(Number.isFinite))throw new RangeError('empty or invalid bounds')
  return {min,max}
}
/** Половина проекции тела на ось. */
export function radius(box:Body,n:Vec3){
  const [x,y,z]=box.axes.map((v,i)=>Math.abs(dot(v,n))*box.size[i]/2)
  return box.shape==='ellipsoid'?Math.hypot(x,y,z):box.shape==='cylinder'?Math.hypot(x,y)+z:x+y+z
}
export function extent(b:Body):Bounds{
  const c=center(b)
  const r:Vec3=[radius(b,axes[0]),radius(b,axes[1]),radius(b,axes[2])]
  return {min:sub(c,r),max:add(c,r)}
}
/** Преобразование для Three.js. Масштаб уже применён на входе в модель. */
export const world=([x,y,z]:Vec3):Vec3=>[x,z,y]
export function segmentPlane(a:Vec3,b:Vec3,n:Vec3,offset:number){
  const d=sub(b,a),den=dot(n,d)
  if(Math.abs(den)<1e-12)return
  const t=(offset-dot(n,a))/den
  if(t>=-epsilon&&t<=1+epsilon)return add(a,scale(d,t))
}
const orientation=(a:Vec2,b:Vec2,c:Vec2)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
export function onSegment(a:Vec2,b:Vec2,p:Vec2){
  return Math.abs(orientation(a,b,p))<epsilon && p.every((x,i)=>x>=Math.min(a[i],b[i])-epsilon&&x<=Math.max(a[i],b[i])+epsilon)
}
/** Площадь простого многоугольника без повторной конечной вершины. */
export function polygonArea(points:Vec2[]){
  let area=0
  const next=(i:number)=>points[(i+1)%points.length]
  for(const [i,a] of points.entries()){
    const b=next(i)
    if(!a.every(Number.isFinite)||a[0]===b[0]&&a[1]===b[1])throw new RangeError('degenerate edge')
    if(onSegment(a,b,next(i+1))||onSegment(b,next(i+1),a))throw new RangeError('overlapping edges')
    area+=a[0]*b[1]-a[1]*b[0]
    for(let j=i+2;j<points.length;j++){
      if(i===0&&j===points.length-1)continue
      const c=points[j],d=next(j)
      if(onSegment(a,b,c)||onSegment(a,b,d)||onSegment(c,d,a)||onSegment(c,d,b)||
        orientation(a,b,c)*orientation(a,b,d)<0&&orientation(c,d,a)*orientation(c,d,b)<0)
        throw new RangeError('self-intersection')
    }
  }
  if(!Number.isFinite(area)||Math.abs(area)<epsilon)throw new RangeError('degenerate polygon')
  return Math.abs(area)/2
}
/** Проверяет точку вместе с границей контура. */
export function contains(points:Vec2[],p:Vec2){
  let inside=false
  for(const [i,a] of points.entries()){
    const b=points[(i+1)%points.length]
    if(onSegment(a,b,p))return true
    if((a[1]>p[1])!==(b[1]>p[1]) && p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside
  }
  return inside
}
