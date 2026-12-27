'use strict'
// Ортогональный контур обмера. Рёбра идут по часовой стрелке, помещение справа.
function roomModel(id,items=objects,catalog=null){
  const [,name,,,outline]=rooms.find(r=>r[0]===+id)
  const polygon=outline.split(' ').map(s=>s.split(',').map(Number))
  const xs=polygon.map(p=>p[0]),ys=polygon.map(p=>p[1])
  const x=Math.min(...xs),y=Math.min(...ys),X=Math.max(...xs),Y=Math.max(...ys)
  const area=polygon.reduce((sum,[a,b],i)=>{
    const [c,d]=polygon[(i+1)%polygon.length]
    return sum+a*d-b*c
  },0)/2e6
  // Собственные части соседней комнаты (например, мост над коридором)
  // попадают в лист по реальным координатам, а не по разделу каталога.
  const levels=[...new Set(ys)].sort((a,b)=>a-b)
  const strips=levels.slice(1).flatMap((b,i)=>{
    const t=levels[i],edges=polygon.filter(([,v],j)=>{
      const w=polygon[(j+1)%polygon.length][1]
      return Math.min(v,w)<=t&&Math.max(v,w)>=b
    }).map(([a])=>a).sort((u,v)=>u-v)
    return edges.filter((_,k)=>k%2===0).map((a,k)=>[a,t,edges[2*k+1],b])
  })
  const pieces=[],walls=[]
  for(const obj of items){
    if(obj.layer==='custom'||obj.kind==='custom')continue
    const [l,t,,r,b]=obj.box||bounds(obj.parts)
    if(obj.layer==='walls'||obj.layer==='open'){
      // Полосы стен и проёмов по границе. Торцы соседних стен не продлевают фасад.
      polygon.forEach(([a,c],i)=>{
        const [A,C]=polygon[(i+1)%polygon.length]
        const side=a<A?0:c<C?1:a>A?2:3
        const near=[b===c,l===a,t===c,r===a][side]
        if(!near&&!(obj.kind==='window'&&obj.room===+id&&side===3&&r<a))return
        const lo=side%2?Math.max(t,Math.min(c,C)):Math.max(l,Math.min(a,A))
        const hi=side%2?Math.min(b,Math.max(c,C)):Math.min(r,Math.max(a,A))
        if(hi<=lo)return
        walls.push({obj,side,lo,hi,at:side%2?a:c})
        if(obj.layer==='open'&&!pieces.includes(obj))pieces.push(obj)
      })
    }else if(obj.parts.some(([a,c,,A,C])=>strips.some(([u,v,U,V])=>a<U&&A>u&&c<V&&C>v)))pieces.push(obj)
  }
  // Первый ракурс смотрит со стороны, где высокая мебель меньше закрывает центр.
  const corner=({1:2,2:3,3:2,4:3,6:1,7:2,8:2,9:2,10:3,11:2})[id]??0
  return {id:+id,name,x,y,X,Y,area,polygon,walls,corner,catalog,source:items,items:pieces.map(o=>o.box?o:{...o,box:bounds(o.parts)})}
}

let roomSheetId=0
function roomDrawing(room,{view='plan',level=0,selected=-1,dims=true,turn=0,open=false,pose=null}={}){
  const {x,y,X,Y,polygon,walls,items}=room
  const plan=view==='plan',axon=view==='axon',angle=plan?0:turn
  const W=angle%2?Y-y:X-x,D=angle%2?X-x:Y-y,H=typeof ceiling==='number'?ceiling:2550
  const [lo,hi]=[[0,1350],[1350,H],[0,H],[0,300]][level]
  const uid='rd'+(++roomSheetId),line='#40595a',dim='#185f55',accent='#bf562c'
  const size=Math.max(W,plan||axon?D:0,plan?0:H)/(axon?25:30),pen=size*.072
  const xy=(a,b)=>[[a-x,b-y],[b-y,X-a],[X-a,Y-b],[Y-b,a-x]][angle]
  const pt=(u,v,z=0)=>plan?[u,v]:axon?[(u-v)*.79,(u+v)*.39-.84*z]:[u,H-z]
  const path=(points,fill,stroke=line,width=pen)=>'<polygon points="'+points.join(' ')+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linejoin="round"/>'
  const face=(points,fill,stroke,width)=>path(points.map(p=>pt(...p)),fill,stroke,width)
  const floor=polygon.map(p=>pt(...xy(...p)))
  const visible=o=>slice(o.parts,lo,hi)
  const clipped=([a,b,z,A,B,Z])=>[Math.max(x,a),Math.max(y,b),z,Math.min(X,A),Math.min(Y,B),Math.min(H,Z)]
  const ground=path(floor,'#fffcf5',line,pen*1.6)
  const windowPane=(k,w,h)=>{
    if(k==='window')return R(0,0,w,h,'#d8edf3',0,line,pen)+L(`M${w/2} 0V${h}`,'#67868c',pen*2)+
      L(`M${w*.1} ${h*.35}l${w*.2} ${-h*.22}M${w*.15} ${h*.45}l${w*.2} ${-h*.22}`,'#fff',pen*2)
    return R(0,0,w,h,k==='passage'?'#fffcf5':'#e6dfcf',0,line,pen)+
      (k==='door'?R(w*.15,h*.52,w*.12,22,'#927454',6,line,pen):'')
  }
  const plane=([u,v,z],du,dv,body)=>{
    const [a,b]=pt(u,v,z),[c,d]=pt(u+du,v+dv,z),[,e]=pt(u,v,z-1)
    return `<g transform="matrix(${c-a} ${d-b} 0 ${e-b} ${a} ${b})">${body}</g>`
  }
  const group=(i,body)=>i<0?body:`<g data-piece="${i}" style="cursor:pointer"><title>${esc(items[i].name)}</title>${body}</g>`
  let scene='',highlight='',scales=''
  const breaks=[[],[],[],[]],vertical=[]
  // Все наружные размеры лежат за полем рисунка. Надпись следует за осью.
  function measure(p,q,value,offset,fontsize=size){
    if(!dims||value<=0)return
    const [a,b]=p,[c,d]=q,len=Math.hypot(c-a,d-b)
    const deg=Math.atan2(d-b,c-a)*180/Math.PI
    const txt=mm(value),fs=Math.min(fontsize,len/(txt.length*.61+.2))
    scales+=`<g transform="translate(${a} ${b}) rotate(${deg})">`+
      L(`M0 0V${offset}H${len}V0`,'#8daba6',pen*.68)+
      L(`M0 ${offset}H${len}`+ [0,len].map(t=>`M${t-pen*1.9} ${offset+pen*2.7}l${pen*3.8} ${-pen*5.4}`).join(''),dim,pen)+
      `<g transform="translate(${len/2} ${offset+Math.sign(offset)*size*.67}) rotate(${Math.abs(deg)>=90?180:0})">`+
      T(0,fs*.33,txt,fs,dim,650)+'</g></g>'
  }
  function chain(points,end,project,offset){
    const cuts=[...new Set([0,end,...points.filter(n=>n>0&&n<end)])].sort((a,b)=>a-b)
    if(cuts.length<3)return
    for(let i=1;i<cuts.length;i++)measure(project(cuts[i-1]),project(cuts[i]),cuts[i]-cuts[i-1],offset,size*.81)
  }
  const pad=plan?size*.72:0
  for(const {obj,lo:l,hi:r,at,side} of walls){
    const index=items.findIndex(o=>o.name===obj.name&&o.kind===obj.kind)
    const facing=(side-angle+4)%4
    const [u,v]=side%2?xy(at,l):xy(l,at),[U,V]=side%2?xy(at,r):xy(r,at)
    const [,,z,,,Z]=obj.parts[0],top=Math.min(H,Z),opening=obj.layer==='open'
    if(opening){
      breaks[facing].push(...(facing%2?[v,V]:[u,U]))
      if(!facing)vertical.push(z,top)
    }
    if(plan){
      if(!opening&&obj.kind!=='wall'&&obj.kind!=='rail')continue
      const [dx,dy]=[[0,-pad],[pad,0],[0,pad],[-pad,0]][side]
      const fill=!opening?'#45575c':obj.kind==='window'?'#abd9e5':'#fffcf5'
      const frame=path([[u,v],[U,V],[U+dx,V+dy],[u+dx,v+dy]],fill,index===selected&&opening?accent:line,pen)
      scene+=group(index,frame)
      if(opening&&obj.kind==='door'&&visible(obj).length)
        scene+=group(index,`<g clip-path="url(#${uid})"><g transform="translate(${-x} ${-y})">${symbol(obj,obj.parts)}</g></g>`)
    }else if((facing===0||axon&&facing===3)&&top>z){
      const a=Math.min(u,U),b=Math.min(v,V),sideWall=facing===3
      const panel=opening?windowPane(obj.kind,r-l,top-z):R(0,0,r-l,top-z,sideWall?'#ebe5d8':'#f6f1e6',0,'#aea999',pen*.6)
      scene+=group(index,plane([a,b,top],sideWall?0:1,sideWall?1:0,panel))
      if(opening&&index===selected)highlight+=plane([a,b,top],sideWall?0:1,sideWall?1:0,R(0,0,r-l,top-z,'none',0,accent,pen*3))
    }
  }
  const solids=[]
  const frame=furnitureFrame([x,y,0,X,Y,H],angle)
  if(!plan)room.catalog??=furnitureCatalog(room.source)
  for(const [i,o] of items.entries()){
    if(o.layer==='open')continue
    const moved=pose?.byItem.get(o)
    const parts=visible(o)
    if(!parts.length)continue
    if(plan){
      const [a,b,,A,B]=clipped(bounds(parts))
      if(i===selected&&!pose)highlight+=R(a-x,b-y,A-a,B-b,'#ed75401f',8,accent,pen*3)
      const order=['rug','doormat'].includes(o.kind)?-1:
        level===0&&o.name==='Платформа лотка'?1349:
        level===0&&['sphere','sphereFront','washerLeft','vacuum','stickVac','pouf'].includes(o.kind)?1350:Math.min(...parts.map(p=>p[2]))
      const shown=moved&&['platform','vacuum'].includes(pose.part.kind)?moved.map(s=>s.box):parts
      solids.push({order,svg:group(i,symbol(o,shown).replaceAll('url(#hatch)','url(#'+uid+'H)'))})
      continue
    }
    const item=room.catalog.byItem.get(o)
    if(!item)continue
    const [u,v,z,U,V,top]=frame.local(clipped(o.box))
    if(!axon&&i!==selected&&D-V>Math.min(720,D*.48))continue
    const model=moved?null:furnitureScene(item,{open})
    for(const piece of moved||model.solids){
      const b=clipped(moved?piece.box:model.frame.world(piece.box))
      if(b[0]>=b[3]||b[1]>=b[4]||b[2]>=b[5]||!slice([b],lo,hi).length)continue
      const active=pose?piece.node.id===pose.part.id||piece.node.id.startsWith(pose.part.id+'/'):i===selected
      solids.push({...piece,box:frame.local(b),corners:piece.corners?.map(frame.local),piece:i,selected:active})
    }
    if(i===selected&&!pose)highlight+=face([[u,D-v,z],[U,D-v,z],[U,D-v,top],[u,D-v,top]],'none',accent,pen*1.5)
  }
  if(plan){
    if(pose){
      const [a,b,,A,B]=pose.box
      const shape=pose.corners?.map(([u,v])=>[u-x,v-y])||[[a-x,b-y],[A-x,b-y],[A-x,B-y],[a-x,B-y]]
      highlight+=path(shape,'#ea882b4f',accent,pen*2)
    }
    scene+=`<g clip-path="url(#${uid})"><g transform="translate(${-x} ${-y})">`+
      solids.sort((a,b)=>a.order-b.order).map(o=>o.svg).join('')+'</g></g>'
  }else{
    const camera=axon?{c:.79,s:-.79,h:.55,k:.84,near:[.59,-.59,.55]}:furnitureProjection({projection:'front'})
    camera.point=([u,v,z])=>pt(u,D-v,z)
    scene+=furniturePaint({frame,solids,side:angle,group,guides:[]},camera,size*.45,Math.min(pen*.46,4),uid)
  }
  if(axon){
    measure(pt(0,D),pt(W,D),W,size*1.75)
    measure(pt(W,0),pt(W,D),D,-size*1.75)
    measure(pt(0,D),pt(0,D,H),H,-size*1.65)
  }else{
    const h=plan?D:H
    const chosen=items[selected]
    const selectedBox=chosen&&visible(chosen).length?chosen.box:null
    const labels=[]
    if(!plan){
      if(selectedBox){
        const [a,b,,A,B]=clipped(selectedBox)
        labels.push(xy(a,b)[0],xy(A,B)[0])
      }else{
        // Основной ряд мебели по полу, без опор и накладок.
        for(const o of items){
          if(!visible(o).length||o.layer==='open'||o.name==='Пенал · нижние ящики'||o.kind==='sphere')continue
          const [a,b,z,A,B,top]=clipped(o.box)
          const [u,v]=xy(a,b),[U,V]=xy(A,B)
          if(z<100&&top>460&&Math.abs(U-u)>260&&Math.min(v,V)<Math.min(720,D*.48))labels.push(u,U)
        }
      }
    }
    measure([0,h],[W,h],W,size*4)
    measure([0,0],[0,h],h,size*4)
    chain(breaks[0],W,a=>[a,0],-size*1.7)
    const anchored=plan&&selectedBox&&chosen.layer!=='open'
    chain(anchored?[selectedBox[0]-x,selectedBox[3]-x]:plan?breaks[2]:labels,W,a=>[a,h],size*1.7)
    chain(plan?breaks[3]:selectedBox?[H-selectedBox[2],H-selectedBox[5]]:[],h,b=>[0,b],size*1.7)
    chain(anchored?[selectedBox[1]-y,selectedBox[4]-y]:plan?breaks[1]:vertical.map(v=>H-v),h,b=>[W,b],-size*1.7)
  }
  const margin=(dims?5.45:1.25)*size
  const viewport=axon?[-D*.79-margin,-H*.84-margin,(W+D)*.79+2*margin,(W+D)*.39+H*.84+2*margin]:
    [-margin,-margin,W+margin*2,(plan?D:H)+margin*2]
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(room.name)} · ${plan?'План':axon?'Аксонометрия':'Развёртка'} · мм" font-family="Arial,sans-serif" color="#40595a" viewBox="${viewport.join(' ')}">`+
    `<defs><clipPath id="${uid}">${path(floor,'white','none')}</clipPath><pattern id="${uid}H" width="62" height="62" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">${R(0,0,62,62,'#ede6d8',0,'none')}${L('M0 0V62','#d5cdbf',9)}</pattern></defs>`+
    R(...viewport,'#fffcf5',0,'none')+(plan||axon?ground:'')+scene+
    '<g pointer-events="none">'+highlight+scales+'</g></svg>'
}
