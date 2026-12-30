import {mm,type Vec3,type Annotation} from '@apartments/design-engine'
import type {ResolvedPlan} from '../resolver/index.ts'

/** Условное положение открытых полотен и рама на общем плане. */
export function openingGuides(plan:ResolvedPlan){
  const result:Annotation[]=[]
  for(const item of plan.openings){
    const wall=plan.walls.find(w=>w.id===item.wallRef)!
    const {start,ux,uy,thickness}=wall
    const local=(u:number,v:number):Vec3=>[
      mm(start.x+(item.offset+u)*ux-v*uy),mm(start.y+(item.offset+u)*uy+v*ux),mm(item.bottom)
    ]
    const w=item.width,d=thickness/2
    const window=item.kind==='window'
    result.push({owner:item.id,lens:'architecture',color:window?'#19658a':'#a46b32',fill:window?'#b2e5f9ed':'#ffe4ac99',
      points:[local(0,-d),local(w,-d),local(w,d),local(0,d),local(0,-d)]})
    if(window){
      for(const y of [-d*.27,d*.27])result.push({owner:item.id,points:[local(0,y),local(w,y)],color:'#54788b'})
      result.push({owner:item.id,points:[local(w/2,-d),local(w/2,d)],color:'#54788b'})
    }else if(item.swing){
      const side=item.swing.side==='right'?1:-1,dir=item.swing.hinge==='start'?1:-1
      const hinge=dir===1?0:w
      const arc=Array.from({length:25},(_,i)=>{
        const a=i*Math.PI/48
        return local(hinge+dir*w*Math.cos(a),side*(d+w*Math.sin(a)))
      })
      result.push({owner:item.id,points:arc,dashed:true,color:'#7c9199'},
        {owner:item.id,points:[local(hinge,side*d),arc.at(-1)!],color:'#718994',weight:2})
    }
  }
  return result
}
