import {add,center,corners,length,scale,sub,type Body,type Vec2,type Vec3} from '../geometry/index.ts'
import type {Instance} from '../renderer/index.ts'

/** Измерение двух точек модели без экранного масштаба. */
export function measure(start:Vec3,end:Vec3){
  const delta=sub(end,start)
  return {start,end,delta,distance:length(delta),middle:scale(add(start,end),.5)}
}
/** Занимает свободные поля вокруг проекции с учётом панелей управления. */
export function callouts(items:Instance[],project:(p:Vec3)=>Vec2,width:number,height:number,boxWidth=142,boxHeight=42,
  avoid:{x:number,y:number,width:number,height:number}[]=[],include:(i:Instance)=>boolean=()=>true){
  const occupied=items.map(({body})=>{
    const projected=corners(body).map(project),xs=projected.map(([x])=>x),ys=projected.map(([,y])=>y)
    const x=Math.min(...xs),y=Math.min(...ys)
    return {x,y,width:Math.max(...xs)-x,height:Math.max(...ys)-y}
  }).concat(avoid)
  const candidates=items.flatMap(({node,body,active},i)=>{
    if(!node.number||!include(items[i]))return []
    const anchor=project(center(body)),[x,y]=anchor
    if(x<0||x>width||y<0||y>height)return []
    return [{id:node.id,number:node.number,name:node.name,size:node.size,anchor,active,area:occupied[i].width*occupied[i].height}]
  })
  const slots:Vec2[]=[]
  const columns=Math.max(1,Math.floor((width-6)/(boxWidth+6)))
  for(let column=0;column<columns;column++){
    const x=6+column*(width-boxWidth-12)/Math.max(1,columns-1)
    for(let y=6;y+boxHeight<height-4;y+=boxHeight){
      if(occupied.every(r=>r.x>x+boxWidth+5||r.x+r.width<x-5||r.y>y+boxHeight+5||r.y+r.height<y-5))slots.push([x,y])
    }
  }
  const count=Math.min(slots.length,Math.ceil((width+height)/(boxWidth+boxHeight)*1.5))
  const order=candidates.sort((a,b)=>Number(b.active)-Number(a.active)||b.area-a.area)
  const numbers=new Set<string>()
  const distinct=order.filter(c=>{
    if(!c.active&&numbers.has(c.number))return false
    numbers.add(c.number)
    return true
  })
  return (order.length<=count?order:distinct).slice(0,count).map(candidate=>{
    const [u,v]=candidate.anchor
    const distance=([x,y]:Vec2)=>Math.hypot(x+boxWidth/2-u,y+boxHeight/2-v)
    const best=slots.reduce((a,b)=>distance(a)<distance(b)?a:b)
    slots.splice(slots.indexOf(best),1)
    const [x,y]=best
    const end:Vec2=[Math.max(x,Math.min(u,x+boxWidth)),Math.max(y,Math.min(v,y+boxHeight-4))]
    return {...candidate,x,y,end}
  })
}
/** Представление видимых рёбер с фактической длиной, независимо от разнесения. */
export function dimensionLines(body:Body,project:(p:Vec3)=>Vec2){
  const points=corners(body).map(project),[cx,cy]=project(center(body))
  return [1,2,4].flatMap((mask,axis)=>{
    let best=0,edge
    for(let i=0;i<8;i++){
      if(i&mask)continue
      const a=points[i],b=points[i|mask],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)
      if(len<2)continue
      const side=(dy*(a[0]-cx)-dx*(a[1]-cy))/len
      if(Math.abs(side)<=best)continue
      best=Math.abs(side)
      const normal:Vec2=[Math.sign(side)*dy/len,-Math.sign(side)*dx/len]
      edge={a,b,normal,axis,value:body.size[axis]}
    }
    return edge?[edge]:[]
  })
}
