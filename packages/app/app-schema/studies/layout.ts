import type {DesignEngine,SceneNode,Trace,Vec3} from '@apartments/viewer'
import {drawerSpace,shelfSpaces} from '@apartments/furniture-lib'
import type {Guides} from '../project'

/** Перевод координат примера в физическое положение детали вместе с её предками. */
function point(engine:DesignEngine,id:string){
  const {origin,axes}=engine.scene.body(id)
  return (x:number,y:number,z:number):Vec3=>{
    const component=(i:number)=>origin[i]+x*axes[0][i]+y*axes[1][i]+z*axes[2][i]
    return [component(0),component(1),component(2)]
  }
}
function solid(p:ReturnType<typeof point>,x:number,y:number,z:number,w:number,d:number,h:number):Trace[]{
  const lower=[p(x,y,z),p(x+w,y,z),p(x+w,y+d,z),p(x,y+d,z)]
  const upper=[p(x,y,z+h),p(x+w,y,z+h),p(x+w,y+d,z+h),p(x,y+d,z+h)]
  const outline=(points:Vec3[])=>({points:[...points,points[0]],color:'#996023',fill:'#ffcb765c',weight:1})
  return [outline(lower),outline(upper),...lower.map((v,i)=>({points:[v,upper[i]],color:'#996023',weight:1}))]
}
function fill(e:DesignEngine,n:SceneNode,g:Guides,space:{size:Vec3,low:Vec3},container:SceneNode){
  const [name,a,b,c,limit=8]=g.storage[n.localId!]??g.storage.default
  const [w,d,h]=[Number(a)*10,Number(b)*10,Number(c)*10]
  if(![w,d,h,Number(limit)].every(v=>v>0&&Number.isFinite(v))||!Number.isInteger(limit))throw new Error(n.id+'.storage')
  const [W,D,H]=space.size,[x,y,z]=space.low
  const cols=Math.floor(W/w),count=h<=H?Math.min(8,Number(limit),cols*Math.floor(D/d)):0
  const p=point(e,container.id)
  const traces=Array.from({length:count},(_,i)=>solid(p,x+(i%cols)*w,y+D-(1+Math.floor(i/cols))*d,z,w,d,h)).flat()
  return {name:String(name),size:[a,b,c],count,traces}
}
export function sampleLoad(e:DesignEngine,n:SceneNode,g:Guides){
  const space=drawerSpace(n)
  if(!space)return
  return {space,...fill(e,n,g,space,space.box)}
}
/** Пример наполнения существует только на схеме и не создаёт деталей изделия. */
export function cabinetLoads(e:DesignEngine,instance:string,g:Guides){
  const loads=[]
  for(const part of e.scene.index!.nodes.values()){
    if(part.instanceId!==instance)continue
    const drawer=sampleLoad(e,part,g)
    if(drawer)loads.push(drawer)
    for(const space of shelfSpaces(part))loads.push({space,...fill(e,part,g,space,part)})
  }
  return loads
}
export function lightStudy(e:DesignEngine,g:Guides,power:number[]):Trace[]{
  const {min:[left],max:[right,,z]}=e.scene.bounds(g.taskSurface)
  return g.lightRefs.flatMap((id,i)=>{
    if(!power[i])return []
    const {min:[x,y,h],max:[X]}=e.scene.bounds(id)
    return [{color:'#e4a134',weight:1,fill:'rgba(255,196,72,'+power[i]*.005+')',
      points:[[x,y,h],[X,y,h],[Math.min(right,X+1100),y,z],[Math.max(left,x-1100),y,z],[x,y,h]] as Vec3[]}]
  })
}
export function storageExamples(e:DesignEngine,g:Guides,unit:SceneNode){
  const traces:Trace[]=[],p=point(e,unit.id)
  const depth=unit.size[1]
  for(const [u,v,z,U,V,Z] of g.entryLoftBins06)traces.push(...solid(p,u*10,depth-V*10,z*10,(U-u)*10,(V-v)*10,(Z-z)*10))
  for(const id of g.shoePositions){
    const root=e.scene.index?.nodes.get(id)
    for(const n of root?.children??[])traces.push(...solid(point(e,n.id),0,0,0,...n.size))
  }
  return traces
}
/** Проверка движения выкатной платформы относительно прохода и дуги двери. */
export function platformAccess(e:DesignEngine,g:Guides['portal']){
  const p=e.scene.body(g.platform),door=e.scene.bounds(g.door)
  const {min}=e.scene.bounds(g.hall)
  const x=p.origin[0],y=p.origin[1]-p.size[1]
  const width=(door.max[1]-door.min[1])
  return {gap:(y-min[1])/10,hit:Math.hypot(door.min[0]-x,y-door.min[1])<width}
}
/** Условные оси прежних вариантов антресоли. Утверждённые створки изделия не изменяются. */
export function loftStudy(e:DesignEngine,leaf:SceneNode,mode:string,degrees:number){
  const group=e.scene.index!.parents.get(leaf.id)!
  const p=point(e,group)
  const [w,d,h]=e.scene.body(group).size
  const t=leaf.size[1],a=degrees*Math.PI/180
  const gap=100,span=h-gap-20
  const color='#c85d24'
  if(mode==='lift'){
    const end=d+span*Math.sin(a)
    return {reach:(end-d-Math.min(0,t*Math.cos(a)))/10,hit:gap+span*Math.cos(a)<0,
      traces:[{points:[p(w/2,d,h-gap),p(w/2,end,h-gap-span*Math.cos(a))],color}]}
  }
  const seam=leaf.at[0]+leaf.size[0]
  const reach=(w-seam)*Math.sin(a),joint=w-(w-seam)*Math.cos(a)
  const free=joint-Math.sqrt(Math.max(0,seam**2-reach**2))
  const traces=mode==='fold'?[
    {points:[p(free,d,h),p(joint,d+reach,h),p(w,d,h)],color}
  ]:[
    {points:[p(0,d,h),p(seam*Math.cos(a),d+seam*Math.sin(a),h)],color},
    {points:[p(w,d,h),p(joint,d+reach,h)],color}
  ]
  return {reach:Math.max(reach,mode==='fold'?0:seam*Math.sin(a))/10,hit:false,traces}
}
