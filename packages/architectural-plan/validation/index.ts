import {mm,epsilon,type Diagnostic,type Vec3} from '@apartments/design-engine'
import type {ResolvedPlan,Sizes} from '../resolver/index.ts'

/** Выявляет незамкнутые стыки, расхождения границ, уровней и высот. Ничего не перемещает. */
export function inspectArchitecture(plan:ResolvedPlan,sizes:Sizes={}){
  const result:Diagnostic[]=[]
  function distance(x:number,y:number,wall:ResolvedPlan['walls'][number]){
    const dx=x-wall.start.x,dy=y-wall.start.y
    const u=dx*wall.ux+dy*wall.uy,v=dy*wall.ux-dx*wall.uy
    const side=Math.abs(v)-wall.thickness/2
    return {u,side,gap:Math.hypot(Math.max(-u,u-wall.length,0),Math.max(0,side))}
  }
  for(const wall of plan.walls){
    for(const {x,y} of [wall.start,wall.end]){
      const other=plan.walls.filter(w=>w!==wall&&w.bottom<=wall.bottom+wall.height&&wall.bottom<=w.bottom+w.height)
        .map(w=>({id:w.id,d:distance(x,y,w).gap})).sort((a,b)=>a.d-b.d)[0]
      if(other&&other.d>wall.thickness/2+epsilon)result.push({ids:[wall.id,other.id],code:'junction',
        point:[mm(x),mm(y),mm(wall.bottom)],actual:mm(other.d),expected:0})
    }
  }
  const shared=new Map<string,ResolvedPlan['rooms'][number]>()
  for(const room of plan.rooms){
    for(const [i,p] of room.outline.entries()){
      const q=room.outline[(i+1)%room.outline.length]
      const key=[[p.x,p.y].join(','),[q.x,q.y].join(',')].sort().join('/')
      const other=shared.get(key)
      const x=(p.x+q.x)/2,y=(p.y+q.y)/2
      const point:Vec3=[mm(x),mm(y),mm(room.floor)]
      if(other&&room.floor!==other.floor)result.push({ids:[room.id,other.id],point,code:'floor-step',expected:mm(other.floor),actual:mm(room.floor)})
      shared.set(key,room)
      for(const w of plan.walls){
        const {u,side}=distance(x,y,w)
        if(u<=0||u>=w.length||Math.abs((q.x-p.x)*w.uy-(q.y-p.y)*w.ux)>epsilon)continue
        if(side< -epsilon)result.push({ids:[room.id,w.id],point,code:'outline',expected:0,actual:mm(side)})
      }
    }
  }
  for(const item of plan.furniture){
    const room=plan.rooms.find(r=>r.id===item.roomRef)!
    const size=sizes[item.id]
    if(size&&item.z+size[2]>room.ceiling+epsilon)result.push({code:'above-ceiling',ids:[item.id,room.id],
      point:[mm(item.x),mm(item.y),mm(item.z+size[2])],expected:mm(room.ceiling),actual:mm(item.z+size[2])})
    if(item.z<room.floor)result.push({code:'below-floor',ids:[item.id,room.id],point:[mm(item.x),mm(item.y),mm(item.z)],expected:mm(room.floor),actual:mm(item.z)})
  }
  return result
}
