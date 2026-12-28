import { Raycaster, Vector3 } from 'three'

const escapeText=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const number = new Intl.NumberFormat('ru-RU',{useGrouping:false,maximumFractionDigits:3})
export const mm = value => number.format(value)

export function sectionParts(parts, plane) {
  return parts.filter(part=>{
    const half=part.geometry.parameters.depth/2
    const z=part.getWorldPosition(new Vector3()).z
    return plane<=z+half && plane>z-half
  })
}

// Рёбра проецируем камерой виджета, а числа берём из модели до проекции.
export function dimensionLines(vectors, sizes, center, labels=[]) {
  let result=''
  for(const i of [0,1,2]){
    let [dx,dy]=vectors[i]
    const length=Math.hypot(dx,dy)
    if(length<.1) continue
    if(dx<-.001 || (Math.abs(dx)<.001 && dy>0)){dx=-dx;dy=-dy}
    const angle=Math.atan2(dy,dx)
    const normal=[-dy/length,dx/length]
    const sign=i===1 ? -1 : 1
    const mid=center.slice()
    // Опорное ребро на внешней границе проекции параллелепипеда.
    vectors.forEach(([x,y],j)=>{
      if(j===i) return
      const side=Math.sign(x*normal[0]+y*normal[1])*sign
      mid[0]+=side*x/2
      mid[1]+=side*y/2
    })
    const text=mm(sizes[i]), width=8*text.length+6
    const short=length<width+20
    const offset=sign*24
    const labelY=offset-9
    const x=mid[0]+normal[0]*labelY,y=mid[1]+normal[1]*labelY
    const rx=(Math.abs(dx)*width+Math.abs(dy)*16)/length/2
    const ry=(Math.abs(dy)*width+Math.abs(dx)*16)/length/2
    if(labels.some(l=>Math.abs(l.x-x)<rx+l.rx && Math.abs(l.y-y)<ry+l.ry)) continue
    labels.push({x,y,rx,ry})
    if(Math.abs(dx)<.01 || Math.abs(dy)<.01) {
      labels.push({x:mid[0]+normal[0]*offset,y:mid[1]+normal[1]*offset,rx:Math.abs(dx)/2,ry:Math.abs(dy)/2,line:true})
    }
    const half=length/2, end=half+(short?13:0)
    result+='<g data-axis="'+['u','z','v'][i]+'" transform="translate('+mid.join(' ')+') rotate('+angle*180/Math.PI+')">'
    result+='<path d="M'+(-end)+' '+offset+'H'+end+'"/>'
    for(const side of [-1,1]){
      const tip=side*half, base=tip+side*(short?8:-8)
      result+='<path d="M'+tip+' '+sign*2+'V'+(offset+sign*4)+'"/>'
      result+='<path fill="currentColor" stroke="none" d="M'+tip+' '+offset+'L'+base+' '+(offset-1.6)+'V'+(offset+1.6)+'Z"/>'
    }
    result+='<text y="'+labelY+'">'+text+'</text></g>'
  }
  return result
}

function crosses(a,b,c,d) {
  const side=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x)
  return side(a,b,c)*side(a,b,d)<0 && side(c,d,a)*side(c,d,b)<0
}

// Отрезок и прямоугольник проверяем по проекциям на оси экрана и нормаль отрезка.
function through(a,b,rect) {
  const {x,y,rx,ry}=rect
  const dx=b.x-a.x, dy=b.y-a.y
  return Math.abs((a.x+b.x)/2-x)<Math.abs(dx)/2+rx &&
    Math.abs((a.y+b.y)/2-y)<Math.abs(dy)/2+ry &&
    Math.abs(dx*(y-a.y)-dy*(x-a.x))<Math.abs(dx)*ry+Math.abs(dy)*rx
}

function positionLabels(camera,w,h,parts,project,section,labels,{top=0,bottom=0,active,focused,hidden},numbers) {
  if(!parts.length) return ''
  const selectedPart=part=>focused?.has(part.name) ?? (part.name===active)
  const ray=new Raycaster()
  const view=camera.getWorldDirection(new Vector3())
  const [cx,cy]=project(0,0,0)
  const axes=[[1,0,0],[0,1,0],[0,0,1]].map(v=>project(...v).map((n,i)=>n-[cx,cy][i]))
  let halfW=0,halfH=0
  const candidates=parts.map(part=>{
    const {width:a,height:b,depth:c}=part.geometry.parameters
    const center=part.getWorldPosition(new Vector3())
    const [x,y]=project(center.x,center.y,center.z)
    const lengths=[a,b,c]
    const span=i=>axes.reduce((sum,v,j)=>sum+Math.abs(v[i])*lengths[j]/2,0)
    halfW=Math.max(halfW,Math.abs(x-cx)+span(0))
    halfH=Math.max(halfH,Math.abs(y-cy)+span(1))
    const area=section?a*b:b*c*Math.abs(view.x)+a*c*Math.abs(view.y)+a*b*Math.abs(view.z)
    return {part,x,y,lengths,area}
  }).sort((a,b)=>Number(selectedPart(b.part))-Number(selectedPart(a.part)) || b.area-a.area)

  const lines=[]
  let result=''
  const font=w<500?11:12
  for(const {part,x,y,lengths} of candidates){
    const selected=selectedPart(part)
    if(hidden?.has(part.name) || (!numbers && !selected)) continue
    const name=globalThis.apartmentLanguage?.text(part.userData.label)??part.userData.label
    const size=[lengths[0],lengths[2],lengths[1]].map(mm).join('×')
    const limit=Math.max(9,Math.floor(size.length*font*.62/7.3))
    const title=name.length>limit?name.slice(0,limit-1).trimEnd()+'…':name
    const rx=Math.max(title.length*3.65,size.length*font*.31)+5, ry=17
    const radiusX=Math.min(cx-rx-9,w-cx-rx-9,halfW+rx+Math.max(65,halfW*.9))
    const radiusY=Math.min(cy-top,h-bottom-cy,halfH+ry+Math.max(54,halfH*.7))-ry-2
    if(radiusX<=0 || radiusY<=0) continue
    const points=[{x,y}]
    for(const [i,[dx,dy]] of axes.entries()){
      const k=lengths[i]*.32
      if(Math.hypot(dx,dy)*k>10) points.push({x:x+dx*k,y:y+dy*k},{x:x-dx*k,y:y-dy*k})
    }
    const start=points.find(p=>{
      if(p.x<5 || p.x>w-5 || p.y<top || p.y>h-bottom) return false
      if(lines.some(l=>Math.hypot(l.start.x-p.x,l.start.y-p.y)<7)) return false
      if(section || part.name===active) return true
      ray.setFromCamera({x:2*p.x/w-1,y:1-2*p.y/h},camera)
      const hits=ray.intersectObjects(parts,false)
      const visible=selected ? hits.find(hit=>selectedPart(hit.object)) : hits[0]
      return visible?.object===part
    })
    if(!start) continue

    // Ищем ближайшее свободное место на овале за габаритом проекции.
    let best, cost=Infinity
    for(let i=0;i<96;i++){
      const angle=i*Math.PI/48
      const x=cx+radiusX*Math.cos(angle), y=cy+radiusY*Math.sin(angle)
      if(Math.abs(x-cx)<halfW+rx+5 && Math.abs(y-cy)<halfH+ry+5) continue
      if(!selected && (y-cy)*(start.y-cy)<0 && Math.abs(start.y-cy)>halfH*.28 && Math.abs(y-cy)>halfH) continue
      if(!selected && (x-cx)*(start.x-cx)<0 && Math.abs(start.x-cx)>halfW*.12 && Math.abs(x-cx)>halfW) continue
      const length=Math.hypot(start.x-x,start.y-y)
      if(length>=cost || labels.some(l=>Math.abs(l.x-x)<l.rx+rx+4 && Math.abs(l.y-y)<l.ry+ry+4)) continue
      const k=1/Math.max(Math.abs(start.x-x)/rx,Math.abs(start.y-y)/ry)
      const end={x:x+(start.x-x)*k,y:y+(start.y-y)*k}
      if(labels.some(l=>!l.line && through(start,end,l))) continue
      if(lines.some(l=>crosses(l.start,l.end,start,end) || through(l.start,l.end,{x,y,rx,ry}))) continue
      best={x,y,rx,ry,end}
      cost=length
    }
    if(!best) continue
    labels.push(best)
    const {end}=best
    const state=selected?' active':active?' muted':''
    lines.push({start,end,state})
    result+='<g class="callout'+state+'" role="button" tabindex="0" aria-pressed="'+selected+'" data-id="'+part.name+'" transform="translate('+best.x+' '+best.y+')">'+
      '<rect x="'+(-rx)+'" y="-17" width="'+2*rx+'" height="34" rx="5"/>'+
      '<text class="position" data-part="'+part.name+'" y="-7">'+escapeText(title)+'</text>'+
      '<text class="partSize" style="font-size:'+font+'px" y="8">'+size+'</text><title>'+escapeText(name)+'</title></g>'
  }
  return lines.map(({start,end,state})=>'<g class="leader'+state+'"><path stroke-dasharray="4 3" d="M'+start.x+' '+start.y+'L'+end.x+' '+end.y+'"/>'+
    '<circle cx="'+start.x+'" cy="'+start.y+'" r="2.2"/></g>').join('')+result
}

export function drawingMarkup(camera,w,h,parts,size,cut,dimensions,numbers=false,options={}) {
  const project=(x,y,z)=>{
    const p=new Vector3(x,y,z).project(camera)
    return [(p.x+1)*w/2,(1-p.y)*h/2]
  }
  const center=project(0,0,0)
  const [width,depth,height]=size
  const vectors=[[width,0,0],[0,height,0],[0,0,-depth]].map(v=>project(...v).map((n,i)=>n-center[i]))
  const labels=[]
  let body=''
  if(cut!==null){
    parts=sectionParts(parts,depth/2-cut)
    body+='<defs><pattern id="slice" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6L6 0" stroke="currentColor" stroke-width=".85"/></pattern></defs>'
    for(const part of parts){
      const {width:a,height:b}=part.geometry.parameters
      const {x,y}=part.getWorldPosition(new Vector3())
      const [left,top]=project(x-a/2,y+b/2,0)
      const [right,bottom]=project(x+a/2,y-b/2,0)
      const style=part.userData.kind==='panel' ? 'fill="url(#slice)"' : 'fill="none" stroke-dasharray="4 2"'
      const state=options.active===part.name || options.focused?.has(part.name)?'active':options.active?'muted':''
      body+='<rect class="slicePart '+state+'" data-id="'+part.name+'" x="'+left+'" y="'+top+'" width="'+(right-left)+'" height="'+(bottom-top)+'" '+style+' stroke-width="1.35"/>'
    }
    if(!parts.length) body+='<text x="'+center[0]+'" y="'+center[1]+'">Сечение пусто</text>'
  } else if(dimensions){
    body+=dimensionLines(vectors,[width,height,depth],center,labels)
  }
  if(options.obstacle) labels.push(options.obstacle)
  if(numbers || options.active) body+=positionLabels(camera,w,h,parts,project,cut!==null,labels,options,numbers)
  return body
}
