import {contains,pose,toMm,transform,type Annotation,type Body,type SceneIndex,type Vec2,type Vec3} from '@apartments/design-engine'
import {roomShell} from './room-shell.ts'

function footprint(body:Body){
  const [w,d]=body.size
  const corners:Vec2[]=body.shape==='cylinder'||body.shape==='ellipsoid'?Array.from({length:64},(_,i)=>{
    const a=i*Math.PI/32
    return [w*(1+Math.cos(a))/2,d*(1+Math.sin(a))/2]
  }):[[0,0],[w,0],[w,d],[0,d]]
  return corners.map(([x,y]):Vec2=>{
    const [u,v]=transform(body,[x,y,0])
    return [u,v]
  })
}

// У непересекающихся отрезков хотя бы одна ближайшая точка лежит на конце.
function nearest(path:Vec2[],outline:Vec2[]){
  let from=path[0],to=outline[0],distance=Infinity
  function project(p:Vec2,a:Vec2,b:Vec2,reverse:boolean){
    const dx=b[0]-a[0],dy=b[1]-a[1]
    const t=Math.min(1,Math.max(0,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)))
    const q:Vec2=[a[0]+dx*t,a[1]+dy*t]
    const gap=Math.hypot(p[0]-q[0],p[1]-q[1])
    if(gap<distance){
      distance=gap
      from=reverse?q:p
      to=reverse?p:q
    }
  }
  const overlap=(p:Vec2)=>({from:p,to:p,distance:0})
  if(contains(outline,from))return overlap(from)
  if(path.length>2&&contains(path,to))return overlap(to)
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b[0]-a[0],dy=b[1]-a[1]
    for(const [j,c] of outline.entries()){
      const d=outline[(j+1)%outline.length],u=d[0]-c[0],v=d[1]-c[1]
      const det=dx*v-dy*u,x=c[0]-a[0],y=c[1]-a[1]
      if(det){
        const t=(x*v-y*u)/det,s=(x*dy-y*dx)/det
        if(t>=0&&t<=1&&s>=0&&s<=1)return overlap([a[0]+t*dx,a[1]+t*dy])
      }
      project(a,c,d,false)
      project(b,c,d,false)
      project(c,a,b,true)
    }
  }
  return {from,to,distance}
}

/** Горизонтальные зазоры до других объектов на высоте механизма. Дуги измеряются по контуру зоны. */
export function accessClearances(scene:SceneIndex,zone:Annotation,roomId?:string){
  const result=new Map<string,{id:string,mm:number,points:Vec3[]}>()
  if(!zone.owner||!scene.nodes.has(zone.owner)||zone.points.length<2)return []
  const closed=pose(scene),source=closed.get(zone.owner)!,owner=scene.path(zone.owner)[0]
  const walls=roomId?roomShell(scene,roomId,closed):undefined
  const path=zone.points.map(([x,y]):Vec2=>[x,y])
  const z=zone.points[0][2],bottom=source.origin[2],top=bottom+source.size[2]
  for(const node of scene.leaves){
    const id=scene.path(node.id)[0],root=scene.nodes.get(id)!
    if(id===owner||node.reference||root.reference||root.role==='rug')continue
    if(roomId&&root.roomId&&root.roomId!==roomId)continue
    const body=(root.layer==='walls'&&walls?walls:closed).get(node.id)
    if(!body||body.origin[2]>=top||body.origin[2]+body.size[2]<=bottom)continue
    const {distance,from,to}=nearest(path,footprint(body))
    const mm=toMm(distance)
    if(!result.has(id)||result.get(id)!.mm>mm)result.set(id,{id,mm,points:[[...from,z],[...to,z]]})
  }
  return [...result.values()].sort((a,b)=>a.mm-b.mm).slice(0,3)
}
