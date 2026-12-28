'use strict'

// Разносим узлы целиком. При вложенных габаритах (например, общая столешница)
// простой сдвиг от центра мог загнать один узел внутрь другого.
function furnitureOffsets(parts,frame,envelope,spacing){
  const placed=[],offsets=new Map(),gap=spacing*.12
  const axes=[0,1,2]
  const offset=(b,d)=>b.map((x,i)=>x+d[i%3])
  for(const part of parts){
    const b=frame.local(part.box)
    const wanted=axes.map(i=>spacing*(b[i]+b[i+3]-envelope[i]-envelope[i+3])/Math.max(1,envelope[i+3]-envelope[i]))
    const fits=delta=>{
      const q=offset(b,delta)
      return placed.every(a=>axes.some(i=>q[i]>=a[i+3]+gap-.001||a[i]>=q[i+3]+gap-.001))
    }
    let delta=wanted
    if(!fits(wanted)){
      const candidates=[]
      for(const i of axes)for(const a of placed){
        for(const move of [a[i]-gap-b[i+3],a[i+3]+gap-b[i]]){
          const shift=wanted.slice()
          shift[i]=move
          candidates.push({shift,extra:Math.abs(move-wanted[i])})
        }
      }
      delta=candidates.sort((a,b)=>a.extra-b.extra).find(p=>fits(p.shift)).shift
    }
    offsets.set(part,delta)
    placed.push(offset(b,delta))
  }
  return offsets
}

// Координаты только для отрисовки. Положение детали, её паспорт и выгрузка не меняют план.
function furnitureScene(node,{visible,travel,progress=1,motions,highlight,open=false,spread=false,projection='axon',cut=null}={}){
  const side=projection==='top'?0:node.side
  const frame=furnitureFrame(node.box,side)
  const solids=[],guides=[]
  const pieces=node.children?.length?node.children:[node]
  const chosen=pieces.filter(o=>!visible||visible.has(o.id))
  const envelope=chosen.length===pieces.length?frame.local(node.box):bounds(chosen.map(o=>frame.local(o.box)))
  const offsetBox=(b,delta)=>b.map((n,i)=>n+delta[i%3])
  const hiddenFaces=['door','greenDoor','mirrorDoor','slide','drawerFace','service']
  const removeDoors=open&&chosen.flatMap(furnitureLeaves).some(n=>!hiddenFaces.includes(n.kind))
  const along=projection==='top'?2:projection==='side'?0:1
  const sign=along===1?1:-1
  const at=cut===null?null:envelope[along+(sign>0?0:3)]+sign*(envelope[along+3]-envelope[along])*cut/100
  const max=Math.max(...furnitureSize(node))
  const expansion=spread?Math.max(max*.17,60):0
  const offsets=spread?furnitureOffsets(chosen,frame,envelope,expansion):null
  // Контур детали до среза и без фурнитуры. Переносим его вместе с самой деталью.
  let selected
  function draw(n,branch,delta){
    const fraction=motions?.[n.id]??(n.id===travel?progress:0)
    if(fraction&&n.hinge){
      const {w,d,h,world}=furnitureFrame(n.box,n.side)
      const left=n.hinge==='left'
      if(n.kind==='slide'){
        const a=(left?1:-1)*furnitureSlideReach(n)*fraction
        const box=world([a,0,0,w+a,d,h])
        if(n.id===highlight)selected={box:frame.local(box)}
        emit(n,{kind:n.kind,box},branch,delta)
      }else{
        const hinge=furnitureHinge(n,fraction*90)
        const corners=hinge.world.map(c=>frame.local(offsetBox(c,delta)))
        if(n.id===highlight)selected={size:furnitureSize(n),corners}
        solids.push({node:n,branch,box:frame.local(offsetBox(hinge.box,delta)),corners,section:-1})
      }
      return
    }
    if(fraction&&n.travel){
      const shifts=[[0,1,0],[-1,0,0],[0,-1,0],[1,0,0]]
      const shift=shifts[n.side].map(v=>v*n.travel*fraction)
      delta=delta.map((v,i)=>v+shift[i])
    }
    if(n.id===highlight)selected={box:frame.local(offsetBox(n.box,delta))}
    if(n.children?.length){
      // В монтажном резерве показан условный профиль, не карта сверления.
      if(n.kind==='drawerBody'&&node!==n&&!spread&&(node!==n.parent||chosen.length===pieces.length)){
        const {w,d,h,world}=furnitureFrame(n.box,n.side)
        const height=Math.min(h*.4,36)
        for(const x of [-runner06,w]){
          const rail=world([x,5,h*.25,x+runner06,d-5,h*.25+height])
          emit(n,{kind:'runner',box:rail},branch,delta)
        }
      }
      for(const part of n.children)draw(part,branch,delta)
      return
    }
    if(removeDoors&&hiddenFaces.includes(n.kind))return
    for(const shape of furnitureShapes(n))emit(n,shape,branch,delta)
  }
  function emit(n,shape,branch,delta){
    const box=frame.local(offsetBox(shape.box,delta))
    if(offsets){
      const shift=offsets.get(branch)
      for(let i=0;i<6;i++)box[i]+=shift[i%3]
    }
    let section=-1
    if(at!==null){
      if(sign>0?box[along+3]<=at:box[along]>=at)return
      if(box[along]<at&&at<box[along+3]){
        section=along
        box[along+(sign>0?0:3)]=at
      }
    }
    solids.push({node:shape===n?n:{...n,kind:shape.kind},branch,box,section})
  }
  for(const branch of chosen){
    const first=solids.length
    draw(branch,branch,[0,0,0])
    if(expansion&&solids.length>first){
      const b=frame.local(branch.box),a=bounds(solids.slice(first).map(s=>s.box))
      const center=box=>box.slice(0,3).map((v,i)=>(v+box[i+3])/2)
      guides.push([center(b),center(a)])
    }
  }
  const extent=bounds([envelope,...solids.map(o=>o.box)])
  return {frame,side,solids,guides,envelope,extent,chosen,along,at,selected}
}

function furnitureProjection({projection='axon',yaw=26,pitch=22}={}){
  const radians=Math.PI/180
  const a=(projection==='axon'?yaw:projection==='side'?-90:0)*radians
  const e=(projection==='axon'?pitch:projection==='top'?90:0)*radians
  const exact=v=>Math.abs(v)<1e-8?0:v
  const c=exact(Math.cos(a)),s=exact(Math.sin(a)),h=exact(Math.sin(e)),k=exact(Math.cos(e))
  return {point:([u,v,z])=>[c*u-s*v,-h*(s*u+c*v)-k*z],near:[-s*k,-c*k,h],s,c,h,k}
}
function furnitureCorners([x,y,z,X,Y,Z]){
  return [x,X].flatMap(a=>[y,Y].flatMap(b=>[z,Z].map(c=>[a,b,c])))
}

// Если две проекции пересекаются, заднюю деталь определяет разделяющая плоскость,
// а не расстояние от камеры до центра длинной полки.
function furnitureOrder(solids,{point,near}){
  const faces=solids.map(s=>{
    const vertices=furnitureCorners(s.box).map(point)
    const xs=vertices.map(p=>p[0]),ys=vertices.map(p=>p[1])
    const depth=near.reduce((sum,n,i)=>sum+n*(s.box[i]+s.box[i+3]),0)
    return {s,depth,left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys),behind:[]}
  }).sort((a,b)=>a.depth-b.depth)
  for(const [i,a] of faces.entries())for(let j=i+1;j<faces.length;j++){
    const b=faces[j]
    if(a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top)continue
    let order=0
    for(let d=0;d<3;d++){
      const axis=a.s.box[d+3]<=b.s.box[d]?near[d]:b.s.box[d+3]<=a.s.box[d]?-near[d]:null
      if(axis===null)continue
      if(axis===0||axis*order<0){order=0;break}
      order=axis
    }
    if(order<0)a.behind.push(b)
    else if(order>0)b.behind.push(a)
  }
  const sorted=[]
  function push(face){
    if(face.used)return
    face.used=true
    face.behind.forEach(push)
    sorted.push(face.s)
  }
  faces.forEach(push)
  return sorted
}

const furniturePalette={
  oak:['#f1d5ae','#cba479','#ffe9ca'],birch:['#e8d9c2','#c4ac8a','#fff3dc'],
  sage:['#b4d7ca','#7ca89e','#daeee6'],leaf:['#62978e','#416e69','#9fc7bb'],
  cream:['#fbf7ed','#d6d0be','#fffffa'],steel:['#b5c7ce','#829ba6','#e2ebef'],
  ink:['#405560','#2a3e48','#6a828d'],mist:['#c8e3e7','#8cb6be','#e0f3f3'],
  clay:['#e8ad81','#bc704d','#fad8b9'],brass:['#d69d57','#b37b44','#f9da92']
}
function furnitureFinish(kind){
  if(kind==='track')return 'steel'
  if(kind==='coatMat')return 'leaf'
  if(['openDoor','seatPad','sofaBase','quilt','door','slide','drawerFace','greenDoor','backrest','headboard','panel','catStep','landing','catwalk','spyglass','kennel','bridge','seat','wave','seatBack','bedSeat','endSeat','cabin','nest'].includes(kind))
    return ['sofaBase','greenDoor','seatBack','endSeat','panel','bedSeat','kennel'].includes(kind)?'leaf':'sage'
  if(['tv','monitor','case','pc','coffee06','hob','oven','micro06','keyboard','mouse','chair','vacuum','stickVac','router'].includes(kind))return 'ink'
  if(['mirrorDoor','glass','corner','window','shower','recess'].includes(kind))return 'mist'
  if(['runner','pedestal','metal','rod','rail','tap','entrySocket','hood06','dish','fridge','valve','pipe','hatch','service','radiator','robot','basket','shoeTray','entryPhone'].includes(kind))return 'steel'
  if(['back','wall','sill','lintel','chase','rug','doormat','pocket','doorFrame'].includes(kind))return 'birch'
  if(['lamp','workLight','strip','sisal','scratchPost','shoeHorn'].includes(kind))return 'brass'
  if(['sling','pouf','arm','shoe','catBowl','cushion','hammock','sniff','round','mat','tray','bowl'].includes(kind))return 'clay'
  if(['shelf','board','top','kTop','counter','panelEntry','mwBoard'].includes(kind))return 'oak'
  return 'cream'
}
function furnitureRound(kind){
  return ['sling','pedestal','bowlWC','pouf','round','scratchPost','robot','sphere','bowl','catBowl','plant','lamp','mouse'].includes(kind)
}

// Символы на плоскости детали. Кромки и ручки схематичны и не участвуют в обмере.
function furnitureSymbol(n,w,h,top,pen){
  const kind=n.kind,ink='#344b54',steel='#a7bcc0',glass='#233943',light='#f5fbf7'
  const line=(d,color=ink,width=pen)=>L(d,color,width)
  const box=(x,y,W,H,color,r=0,stroke=ink)=>R(x*w,y*h,W*w,H*h,color,Math.min(r,W*w/2,H*h/2),stroke,pen)
  const dot=(x,y,r,fill,stroke=ink)=>C(x*w,y*h,r*Math.min(w,h),fill,stroke,pen)
  const slot=(y,x=.25,W=.5)=>box(x,y,W,.026,ink,6,'none')
  const shine=()=>line(`M${.16*w} ${.52*h}l${.34*w} ${-.34*h}M${.23*w} ${.59*h}l${.18*w} ${-.18*h}`,'#ffffffa8',pen*2)
  if(top){
    if(kind==='coatMat')return drawPart(kind,w,h,n.name)
    if(kind==='hob')return box(.02,.02,.96,.96,glass,18)+seq(4,i=>dot(.265+i%2*.46,.265+Math.floor(i/2)*.44,i===2 ? .19 : .15,'none',steel))
    if(kind==='sink'||kind==='basinLeft')return box(.055,.075,.89,.85,'#e2eeee',64)+box(.11,.14,.78,.72,'#b2cdd2',50)+dot(.53,.49,.045,light)
    if(kind==='kTop'||kind==='top'||kind==='shelf'||kind==='board'){
      if(w<150||h<80)return ''
      return seq(4,i=>line(`M${w*.06} ${h*(.2+i*.15)}q${w*.22} ${(i-1)*2} ${w*.43} 0t${w*.44} 0`,'#b6895655',pen*.52))
    }
    if(kind==='keyboard')return seq(5,i=>seq(12,j=>box(.035+j*.078,.08+i*.174,.064,.135,'#76909a',1,'none')))
    if(kind==='spyglass'||kind==='cabin')return kind==='spyglass'?dot(.5,.5,.31,'#d1e8ea')+dot(.5,.5,.28,'none',light):''
    if(kind==='seatPad'||kind==='quilt'||kind==='linenPad'){
      return box(.014,.025,.972,.95,'none',24,'#536a6777')
    }
    if(kind==='hammock')return box(.04,.05,.92,.90,'#bf6949',67)+box(.13,.15,.74,.70,'#ffbd8b',128)
    if(kind==='shower')return box(.04,.04,.92,.92,'#eff7f8',25)+dot(.5,.86,.045,steel)
    return ''
  }
  if(kind==='door'||kind==='greenDoor'||kind==='drawerFace'||kind==='slide'||kind==='mirrorDoor'||kind==='service'){
    const outline=box(.012,.011,.976,.978,'none',4,'#47625d77')
    if(kind==='slide'&&n.shift)return outline+R(n.key==='face0'?15:w-35,h-98,20,76,ink,9,'none')
    if(kind==='slide')return outline+box(n.key==='face0' ? .93 : .04,.4,.025,.2,ink,9,'none')
    if(kind==='mirrorDoor')return outline+shine()
    if(kind==='service')return outline+seq(4,i=>line(`M${.14*w} ${h*(.7+i*.04)}h${w*.72}`,ink,pen*1.35))
    if(n.room===8&&kind==='door'&&h>1000)
      return outline+R(n.hinge==='left'?w-48:34,n.box[5]-1200,14,190,'#325657',6,'none')
    const low=kind==='drawerFace'||kind==='greenDoor'&&h<1000
    return outline+R(w*.3,low?Math.min(45,h*.22):h-44,w*.4,Math.min(12,h*.06),'#325657',4,'none')
  }
  if(kind==='fridge')return line('M0 '+h*.67+'h'+w)+box(.12,.09,.26,.044,ink,4)+slot(.635,.08,.45)+slot(.69,.08,.45)
  if(kind==='dish')return box(.01,.014,.98,.105,'#718795',5)+slot(.18)+seq(4,i=>dot(.68+.062*i,.067,.009,light))
  if(kind==='washerLeft')return box(.03,.04,.94,.12,'#dae6e6',6)+dot(.5,.52,.365,steel)+dot(.5,.52,.30,glass)+dot(.5,.52,.265,'#65899a')+dot(.55,.1,.045,light)+box(.69,.063,.22,.07,glass,3)
  if(kind==='oven'||kind==='micro06'){
    const micro=kind==='micro06'
    return box(.04,.22,micro ? .72 : .92,.70,glass,14)+box(.09,.3,micro ? .61 : .82,.53,'#516976',9)+slot(.185,.08,.84)+
      (micro?dot(.87,.67,.065,steel)+box(.81,.27,.12,.11,light,5):dot(.14,.092,.04,steel)+dot(.86,.092,.04,steel)+box(.39,.056,.22,.072,glass,5))
  }
  if(kind==='seatPad'||kind==='linenPad')return box(.015,.05,.97,.9,'none',18,'#52706766')
  if(kind==='pc')return box(.08,.07,.84,.7,'#32424a',10)+dot(.5,.87,.038,'#8bc3bb')
  if(kind==='hood06')return box(.035,.79,.93,.14,ink,5)+seq(3,i=>dot(.74+.065*i,.86,.014,'#ffe1a0'))
  if(kind==='tv'||kind==='monitor')return box(.02,.03,.96,.94,glass,6)+line(`M${w*.07} ${h*.86}L${w*.67} ${h*.09}H${w*.83}L${w*.23} ${h*.86}Z`,'#63798955',pen)
  if(kind==='glass'||kind==='window')return box(.04,.04,.92,.92,'none',8,steel)+shine()
  if(kind==='coffee06')return box(.06,.09,.88,.16,'#1d3640',4)+box(.12,.38,.76,.53,glass,8)+box(.32,.3,.36,.18,steel,5)+box(.34,.67,.32,.18,light,9)+seq(4,i=>dot(.22+i*.18,.17,.019,light))
  if(kind==='kennel')return L(`M${w*.23} ${h}V${h*.51}a${w*.27} ${h*.32} 0 0 1 ${w*.54} 0V${h}Z`,ink,pen,glass)
  if(kind==='wave')return seq(w>800?3:2,i=>dot((i+.5)/(w>800?3:2),.5,.35,'#d7edef')+dot((i+.5)/(w>800?3:2),.5,.29,'none',light))
  if(kind==='panel')return L(`M0 ${h*.77}L${w*.35} ${h*.55}L${w*.61} ${h*.73}L${w*.82} ${h*.48}L${w} ${h*.6}V${h}H0Z`,'none',0,'#b4d4c1')+dot(.65,.34,.09,'#f9d790','none')
  if(kind==='dock')return box(.08,.07,.84,.55,'#f8f7ee',16)+box(.067,.64,.866,.322,glass,20)+slot(.17)
  if(kind==='entrySocket')return seq(w>120?2:1,i=>dot((i+.5)/(w>120?2:1),.5,.34,light))
  if(kind==='books')return seq(3,i=>box(0,.316+i*.333,1,.015,'#a58159',0,'none'))
  if(kind==='basket')return seq(9,i=>box(.04+i*.105,.15,.067,.7,'#f7f1d9',2,'none'))
  if(kind==='headboard')return seq(5,i=>line(`M${(i+1)*w/6} 0v${h}`,'#6f817c88',pen))
  return ''
}

// Контуры мягких деталей, света и техники внутри заданного габарита.
// Условные части не попадают в ведомость как новые элементы конструкции.
function furnitureShapes(n){
  const {w,d,h,world}=furnitureFrame(n.box,n.side)
  const parts=[]
  const add=(kind,...box)=>parts.push({kind,box:world(box)})
  const kind=n.kind
  switch(kind){
    case 'seatBack':case 'bedSeat':case 'endSeat':{
      const seat=Math.min(h,455)
      const depth=h>seat?d-210:d
      add('sofaBase',22,12,0,w-22,d-12,seat-155)
      add('seatPad',4,0,seat-155,w-4,depth,seat)
      if(h>seat)add('seatPad',4,depth,seat-155,w-4,d,h)
      else if(d>1000)add('seam',6,d*.49,h-3,w-6,d*.49+6,h)
      break
    }
    case 'mattress':
      add('sofaBase',0,0,0,w,d,h*.55)
      add('linenPad',0,0,h*.55,w,d,h*.87)
      add('quilt',2,0,h*.87,w-2,d*.72,h*.91)
      for(const u of [w*.05,w*.53])add('linenPad',u,d*.75,h*.87,u+w*.42,d*.96,h)
      break
    case 'chair':case 'arm':{
      const seat=kind==='arm'?h*.41:h*.14
      if(kind==='arm')add('sofaBase',0,0,0,w,d,seat)
      add('seatPad',0,0,kind==='arm'?seat:0,w,d*.85,seat+65)
      add('seatPad',0,d*.85,0,w,d,h)
      for(const u of [0,w*.89])add('sofaBase',u,d*.2,seat+65,u+w*.11,d*.85,seat+185)
      break
    }
    case 'tap':
      if(n.item?.parts.length!==1)break
      add('metal',0,d-w,0,w,d,h-5)
      add('metal',w*.18,0,h-w*.66,w*.82,d,h)
      add('metal',w*.18,0,h-w*1.6,w*.82,w*.68,h-w*.66)
      break
    case 'round':
      add('pedestal',w*.05,d*.05,0,w*.95,d*.95,25)
      add('pedestal',w*.4,d*.4,25,w*.6,d*.6,h-73)
      add('round',0,0,h-73,w,d,h)
      break
    case 'lamp':
      if(n.name.includes('Лампа')){
        add('pedestal',0,0,0,w,d,16)
        add('pedestal',w*.45,d*.45,16,w*.55,d*.55,h*.75)
        add(kind,0,0,h*.75,w,d,h)
      }
      break
    case 'stickVac':
      add('case',0,0,0,w,d,98)
      add('pedestal',w*.42,d*.4,98,w*.58,d*.6,h*.92)
      add('inkPanel',w*.11,d*.25,h*.64,w*.89,d*.8,h*.85)
      add('metal',w*.39,d*.14,h*.91,w*.61,d*.69,h)
      break
    case 'wc':
      add('pedestal',w*.12,d*.18,0,w*.88,d*.96,h*.58)
      add('bowlWC',0,0,h*.46,w,d,h*.81)
      add('cream',0,d*.76,h*.81,w,d,h)
      break
    case 'hammock':
      add('sling',15,18,0,w-15,d-18,h-25)
      add('hammock',0,0,h-25,w,d,h)
      break
    case 'board':
      // shortcut: силуэт обхода сифона условный, шаблон нужен до изготовления.
      if(n.parent?.parent?.siphon){
        const a=w*.34,b=w*.66,cut=d*.45
        if(n.key==='base'){
          add('board',0,0,0,w,cut,h)
          add('board',0,cut,0,a,d,h)
          add('board',b,cut,0,w,d,h)
        }
        if(n.key==='back'){
          const offset=board06*(1-.68)
          add('board',0,0,0,a-offset,d,h)
          add('board',b+offset,0,0,w,d,h)
        }
      }
      break
  }
  return parts.length?parts:[n]
}


function furniturePaint(scene,camera,unit,pen,uid,highlight){
  const {point,near,h,k}=camera,{frame,solids}=scene,stroke='#364e54'
  const round=n=>Math.round(n*1000)/1000
  const pt=p=>point(p).map(round)
  const poly=(ps,fill,line=stroke,weight=pen)=>'<polygon points="'+ps.map(pt).join(' ')+'" fill="'+fill+'" stroke="'+line+'" stroke-width="'+weight+'" stroke-linejoin="round"/>'
  const edge=(a,b,c,w=pen,dash='')=>L('M'+pt(a)+'L'+pt(b),c,w,'none',dash)
  const defs=`<defs><pattern id="${uid}Cut" width="${unit*.34}" height="${unit*.34}" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="100%" height="100%" fill="#fbdcaa"/><path d="M0 0V${unit*.34}" stroke="#b57438" stroke-width="${pen*1.4}"/></pattern>
    <linearGradient id="${uid}Shade" x1="0" x2=".8" y1="0" y2="1"><stop stop-color="#fff" stop-opacity=".14"/><stop offset="1" stop-color="#164146" stop-opacity=".07"/></linearGradient></defs>`
  function paint({box,node:n,section,corners:door,selected:sSelected}){
    const [u,v,t,U,V,H]=box,W=U-u,D=V-v,B=H-t
    const [front,side,top]=sSelected?['#ffb889','#c7774d','#ffe3c3']:furniturePalette[furnitureFinish(n.kind)]
    const us=near[0]>0?U:u,vs=near[1]>0?V:v
    let out=''
    if(door){
      for(let i=0;i<4;i++){
        const a=door[i].slice(0,3),b=door[(i+1)%4].slice(0,3)
        if((b[1]-a[1])*near[0]-(b[0]-a[0])*near[1]<=0)continue
        out+=poly([a,b,[b[0],b[1],H],[a[0],a[1],H]],i%2?side:front)
        if(!i){
          const [x,y]=point([a[0],a[1],H]),[X,Y]=point([b[0],b[1],H])
          const width=furnitureSize(n)[0]
          out+='<g transform="matrix('+[(X-x)/width,(Y-y)/width,0,k,x,y].join(' ')+')">'+furnitureSymbol(n,width,B,false,pen)+'</g>'
        }
      }
      if(h)out+=poly(door.map(b=>[b[0],b[1],H]),top)
      return out
    }
    if(n.kind==='kettle06'&&section<0){
      const [a,b]=pt([(u+U)/2,(v+V)/2,t])
      const width=Math.hypot(W*camera.c,D*camera.s)
      const height=B*k+D*h
      return k>.15?`<g transform="translate(${a-width/2} ${b-B*k-D*h/2}) scale(${width/260} ${height/280})">${kettleFace()}</g>`:
        `<g transform="translate(${a-width/2} ${b-D/2})">${drawPart('kettle06',W,D,n.name)}</g>`
    }
    if(furnitureRound(n.kind)&&section<0){
      const [a,b]=pt([(u+U)/2,(v+V)/2,H])
      const rx=Math.hypot(camera.c*W,camera.s*D)/2,ry=Math.hypot(camera.s*W,camera.c*D)*h/2,dy=k*B
      const ellipse=(y,f,scale=1)=>`<ellipse cx="${a}" cy="${y}" rx="${rx*scale}" ry="${ry*scale}" fill="${f}" stroke="${stroke}" stroke-width="${pen}"/>`
      if(n.kind==='sphere'){
        const cy=b+dy/2,r=Math.hypot(ry,dy/2)
        if(dy>ry)out+=R(a-rx*.65,cy+dy*.34,rx*1.3,dy*.16,sSelected?side:'#ba7953',rx*.08,stroke,pen)
        out+=`<ellipse cx="${a}" cy="${cy}" rx="${rx}" ry="${r}" fill="${sSelected?front:'#fff1de'}" stroke="${stroke}" stroke-width="${pen}"/>`
        const local=(scene.side-n.side+4)%4
        const facing=[camera.c,-camera.s,-camera.c,camera.s][local]
        const turn=[camera.s,camera.c,-camera.s,-camera.c][local]
        // Вход лежит в плоскости передней стенки прибора и сужается при повороте.
        if(facing*k>.01)out+=`<g transform="matrix(${facing} ${-h*turn} 0 ${k} ${a+rx*turn*.74} ${cy+rx*h*facing*.74})">`+
          C(0,0,rx*.62,'#eac09a',stroke,pen)+C(0,0,rx*.52,'#9e6147',stroke,pen)+
          C(0,-rx*.04,rx*.43,'#523f3a','none',0)+R(-rx*.33,rx*.36,rx*.66,rx*.11,'#fff4df',rx*.05,stroke,pen)+'</g>'
        return out
      }
      if(dy>.01){
        const band=ry?`a${rx} ${ry} 0 0 0 ${2*rx} 0`:`h${2*rx}`
        const shape=`M${a-rx} ${b}v${dy}${band}v${-dy}Z`
        out+=L(shape,stroke,pen,front)+L(shape,'none',0,'url(#'+uid+'Shade)')
        if(n.kind==='scratchPost')for(let j=30;j<B-12;j+=30)out+=L(`M${a-rx} ${b+j*k}${band}`,'#fff1c7',Math.min(8,k*10))
        if(n.kind==='robot'||n.kind==='pouf')out+=L(`M${a-rx} ${b+dy*.65}${band}`,stroke,pen)
      }
      if(ry>.001){
        out+=ellipse(b,top)
        if(n.kind==='bowlWC')out+=ellipse(b,'#c1d4da',.72)
        if(['bowl','catBowl','plant'].includes(n.kind))out+=ellipse(b,n.kind==='plant'?'#59937c':n.name.endsWith('1')?'#79bdd9':'#b27c46',.8)
      }
      return out
    }
    // Грани строятся в осях комплекта, обозначения — в собственных осях изделия.
    const part=furnitureFrame(frame.world(box),n.side)
    function at(a,b,c){return frame.local(part.world([a,b,c,a,b,c])).slice(0,3)}
    const start=at(0,0,part.h)
    const worldAxis=at(0,1,part.h).map((x,i)=>x-start[i])
    const facing=worldAxis.reduce((r,x,i)=>r-x*near[i],0)
    const frontAxis=worldAxis[0]?0:1
    function deco(above,svg){
      if(!svg)return ''
      const [a,b]=point(start),[c,d]=point(at(1,0,part.h)),[e,f]=point(above?at(0,1,part.h):at(0,0,part.h-1))
      return `<g transform="matrix(${[c-a,d-b,e-a,f-b,a,b].map(round).join(' ')})">${svg}</g>`
    }
    const cap='url(#'+uid+'Cut)'
    if(n.kind==='mealDeck'&&section<0&&h&&scene.side===n.side){
      const outline=n.item.parts
      const width=outline.at(-1)[3]-outline[0][0]
      const step=outline[0][4]-outline[0][1]
      if(near[1]<0)out+=poly([[u,v,t],[u+width,v,t],[u+width,v,H],[u,v,H]],front)
      if(near[0]>0)out+=poly([[U,V-step,t],[U,V,t],[U,V,H],[U,V-step,H]],side)
      if(near[0]<0)out+=poly([[u,v,t],[u,V,t],[u,V,H],[u,v,H]],side)
      if(near[1]>0)out+=poly([[u,V,t],[U,V,t],[U,V,H],[u,V,H]],front)
      return out+deco(true,`<g transform="translate(0 ${D}) scale(1 -1)">${drawPart('mealDeck',W,D,n.name)}</g>`)
    }
    if(near[0]){
      const pts=[[us,v,t],[us,V,t],[us,V,H],[us,v,H]]
      out+=poly(pts,section===0?cap:frontAxis===0?front:side)
    }
    if(near[1]){
      const pts=[[u,vs,t],[U,vs,t],[U,vs,H],[u,vs,H]]
      out+=poly(pts,section===1?cap:frontAxis===1?front:side)
      if(section!==1&&frontAxis===1&&W>10&&B>10)out+=poly(pts,'url(#'+uid+'Shade)','none')
    }
    if(facing>.01&&section<0){
      out+=deco(false,furnitureSymbol(n,part.w,part.h,false,Math.min(pen,part.w*.02,part.h*.04)))
    }
    if(n.kind==='runner'&&section<0&&(frontAxis===1?near[0]:near[1])){
      const plane=frontAxis===1?[[us,v,t+B*.5],[us,V,t+B*.5]]:[[u,vs,t+B*.5],[U,vs,t+B*.5]]
      out+=edge(...plane,'#3b6b7b',Math.max(pen,3))
      for(const t of [.08,.17,.82,.93]){
        const q=plane[0].map((a,i)=>a+(plane[1][i]-a)*t)
        out+=C(...pt(q),Math.max(pen,3),'#f3f9fb','#345862',pen*.6)
      }
    }
    if(h){
      const pts=[[u,v,H],[U,v,H],[U,V,H],[u,V,H]]
      out+=poly(pts,section===2?cap:top)
      if(section<0&&n.kind==='mealDeck')out+=deco(true,`<g transform="translate(0 ${part.d}) scale(1 -1)">${drawPart('mealDeck',part.w,part.d,n.name)}</g>`)
      else if(section<0)out+=deco(true,furnitureSymbol(n,part.w,part.d,true,Math.min(pen,part.w*.02,part.d*.02)))
    }
    return out
  }
  let body=scene.guides.map(([a,b])=>edge(a,b,'#87a09e',pen,unit*.28+' '+unit*.19)).join('')
  for(const s of furnitureOrder(solids,camera)){
    const n=s.node
    const translucent=['corner','glass'].includes(n.kind)&&solids.length>1
    if(s.piece!==undefined){body+=scene.group(s.piece,paint(s));continue}
    const selected=highlight&&(n.id===highlight||n.id.startsWith(highlight+'/'))
    if(selected)s.selected=true
    const shade=selected?' data-highlighted=""':highlight?' opacity=".24"':translucent?' opacity=".56"':''
    body+=`<g data-part="${s.branch.id}" data-detail="${n.id}"${shade}><title>${esc(s.branch.name+(n===s.branch?'':' · '+n.name))}</title>${paint(s)}</g>`
  }
  return defs+body
}

function furnitureTextWidth(text){
  return Array.from(text).reduce((w,c)=>w+(/\s/.test(c) ? .29 : .59),0)
}

// Значения берём с изделия до открытия и разреза, а точку выноски — с видимой геометрии.
function furnitureMarkup(items,{limits,compact,stacked,highlight,occupied},keep,font){
  const [left,top,right,bottom]=limits
  const middle=(left+right)/2
  const gap=font*.66,height=font*(compact?1.95:2.1)
  for(const t of items){
    t.text=compact?furnitureSize(t.node).map(Math.round).join('×'):furnitureSize(t.node).map(mm).join(' × ')
    t.w=font*(furnitureTextWidth(t.text)+2.85)
  }
  const axis=(a,b)=>a.x-b.x||a.y-b.y
  const vertical=(a,b)=>a.y-b.y||a.x-b.x
  // В просторной проекции подпись лежит прямо на грани. Для узких деталей
  // оставляем свободным место нажатия и выносим размер за контур.
  const placed=[],outside=[]
  for(const t of items){
    const wide=t.x-t.w/2>=t.minX&&t.x+t.w/2<=t.maxX
    const tall=t.y-height/2>=t.minY&&t.y+height/2<=t.maxY
    const crowd=items.some(p=>p!==t&&!p.hidden&&Math.abs(t.x-p.x)<t.w/2&&Math.abs(t.y-p.y)<height*.65)
    const blocked=occupied.some(b=>Math.abs(t.x-b.x)<t.w/2+b.rx&&Math.abs(t.y-b.y)<height/2+b.ry)
    if(!t.hidden&&wide&&tall&&!crowd&&!blocked&&!placed.some(p=>Math.abs(p.x-t.x)<(p.w+t.w)/2+gap&&Math.abs(p.y-t.y)<height+gap)){
      t.u=t.x;t.v=t.y
      placed.push(t)
    }else outside.push(t)
  }
  if(stacked){
    // Две колонки над и под изделием. Дальние выноски огибают соседние подписи.
    outside.sort(vertical)
    const split=Math.ceil(outside.length/2)
    for(const [side,group] of [[-1,outside.slice(0,split)],[1,outside.slice(split)]]){
      group.sort(axis)
      const half=Math.ceil(group.length/2),edge=side<0?top:bottom
      const width=Math.max(0,...group.map(t=>t.w))
      group.forEach((t,i)=>{
        const col=i<half?-1:1
        const row=col<0?half-1-i:i-half
        t.u=group.length===1?middle:middle+col*(width+gap)/2
        t.v=edge+side*(gap+height/2+row*(height+gap*.45))
        if(row){
          const end=middle+col*(width+gap*.5+row*font*.28)
          t.elbow=`L${end} ${edge}V${t.v}H${t.u}`
          keep(end,t.v,font*.1)
        }
      })
    }
  }else{
    outside.sort(axis)
    const split=Math.ceil(outside.length/2)
    const step=height+gap*.6
    for(const [side,group] of [[-1,outside.slice(0,split)],[1,outside.slice(split)]]){
      group.sort(vertical)
      const low=Math.min(top+height/2,(top+bottom-step*(group.length-1))/2)
      const high=top+bottom-low
      let next=low
      for(const [i,t] of group.entries()){
        t.u=(side<0?left:right)+side*(gap+t.w/2)
        t.v=Math.min(Math.max(next,t.y),high-step*(group.length-1-i))
        next=t.v+step
      }
    }
  }
  let lines='',tags=''
  for(const {node,number,x,y,u,v,w,text,elbow,hidden} of items){
    const active=node.id===highlight
    const ink=active?'#95401d':'#165954'
    const x0=u-w/2,y0=v-height/2
    keep(x0,y0,font*.12);keep(x0+w,y0+height,font*.12)
    if(x!==u||y!==v){
      const endX=Math.max(x0,Math.min(x0+w,x)),endY=Math.max(y0,Math.min(y0+height,y))
      const d=`M${x} ${y}`+(elbow||`L${endX} ${endY}`)
      const dash=hidden?font*.24+' '+font*.21:''
      lines+='<g data-anchor="'+node.id+'" opacity="'+(highlight&&!active ? .22 : 1)+'">'+
        L(d,'#fff',font*.18)+L(d,ink,font*(active ? .14 : .075),'none',dash)+
        C(x,y,font*.23,ink,'white',font*.08)+'</g>'
    }
    const label=number+' · '+node.name+' · '+text+' мм'
    tags+=`<g class="fMeasure" data-index="${number}" data-part="${node.id}" role="button" tabindex="0" aria-label="${esc(label)}" aria-pressed="${active}">
      <title>${esc(label)}</title>`+
      R(x0,y0,w,height,active?'#fff2df':'#fff',font*.45,active?ink:'#88aca8',font*.08)+
      C(x0+font,v,font*.73,ink,'none')+T(x0+font,v+.27*font,number,font*(number>=10 ? .68 : .8),'white',700)+
      T(u+.8*font,v+.34*font,text,font,ink,600)+'</g>'
  }
  return '<g pointer-events="none">'+lines+'</g>'+tags
}

// В разнесённом виде позиции соответствуют списку узла. Сдвигаем пересекающиеся
// кружки к свободному месту, а их выноски оставляем на деталях.
function furnitureCallouts(scene,camera,unit,keep,remarks,markup){
  const placed=[],radius=unit*.75,items=[]
  let lines='',tags=''
  const labels=remarks||scene.chosen.map(node=>({node,number:node.parent?node.parent.children.indexOf(node)+1:1}))
  for(const {node:branch,number:index} of labels){
    const solids=scene.solids.filter(o=>o.node.id===branch.id||o.node.id.startsWith(branch.id+'/'))
    if(!solids.length)continue
    // Якорь видимой стороны, чтобы позиция дна не попадала на переднюю стенку.
    const visible=p=>!scene.solids.some(s=>{
      if(solids.includes(s))return false
      let enter=0,exit=Infinity
      for(let i=0;i<3;i++){
        const dir=camera.near[i],u=s.box[i]-p[i],v=s.box[i+3]-p[i]
        if(!dir){if(u>0||v<0)return false;continue}
        enter=Math.max(enter,(dir>0?u:v)/dir)
        exit=Math.min(exit,(dir>0?v:u)/dir)
      }
      return enter<exit
    })
    let anchor
    for(const {box:b,corners} of solids){
      const center=b.slice(0,3).map((v,i)=>(v+b[i+3])/2)
      const candidates=[]
      if(markup&&!corners){
        // Начинаем с центра обращённой к зрителю грани, в том числе узкого торца.
        const faces=[0,1,2].filter(i=>camera.near[i]).sort((i,j)=>
          Math.abs(camera.near[j])/(b[3+j]-b[j])-Math.abs(camera.near[i])/(b[3+i]-b[i]))
        for(const i of faces)candidates.push(center.map((v,k)=>k===i?b[k+(camera.near[i]>0?3:0)]:v))
      }
      candidates.push(center)
      if(!corners)for(const axis of [2,1,0])for(const factor of [.35,-.35])
        candidates.push(center.map((v,i)=>i===axis?v+(b[i+3]-b[i])*factor:v))
      anchor=candidates.find(visible)
      if(anchor)break
    }
    const b=bounds(solids.map(s=>s.box))
    const [x,y]=camera.point(anchor||b.slice(0,3).map((v,i)=>(v+b[i+3])/2))
    if(markup){
      const points=furnitureCorners(b).map(camera.point)
      const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
      items.push({node:branch,number:index,x,y,hidden:!anchor,minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)})
      continue
    }
    let u=x,v=y
    for(let j=0;j<80&&placed.some(p=>Math.hypot(u-p[0],v-p[1])<radius*2.3);j++){
      const a=j*2.4,d=radius*(2.4+Math.sqrt(j))
      u=x+d*Math.cos(a);v=y+d*Math.sin(a)
    }
    placed.push([u,v]);keep(u,v,radius*1.2)
    if(x!==u)lines+=L(`M${x} ${y}L${u} ${v}`,'#35545c',unit*.08)+C(x,y,unit*.12,'#35545c','none')
    const attr=remarks?'data-remark="'+index+'"':'data-part="'+branch.id+'" data-index="'+index+'"'
    tags+=`<g ${attr}><title>${esc(branch.name)}</title>`+
      C(u,v,radius,remarks?'#ae491f':'#0b5e56','#fff',unit*.1)+T(u,v+unit*.29,index,unit*(index>=10 ? .68 : .85),'#fff',700)+'</g>'
  }
  if(markup)return furnitureMarkup(items,markup,keep,unit*(markup.stacked?1.2:1))
  return '<g'+(remarks?' data-remarks=""':'')+'><g pointer-events="none">'+lines+'</g>'+tags+'</g>'
}

let furnitureSerial=0
function furnitureDrawing(node,options={}){
  const {projection='axon',dims=true,spread=false,markers=[],compact=false,lens}=options
  const scene=furnitureScene(node,options),camera=furnitureProjection(options)
  const {point,near}=camera,{frame,extent,solids}=scene
  const corners=furnitureCorners(extent).map(point)
  const lo=axis=>Math.min(...corners.map(p=>p[axis])),hi=axis=>Math.max(...corners.map(p=>p[axis]))
  const fixed=options.fixedAxon&&projection==='axon'
  const sizes=extent.slice(3).map((v,i)=>v-extent[i])
  const span=Math.max(...(fixed?sizes:[hi(0)-lo(0),hi(1)-lo(1)]),1)
  const unit=span/(compact?21:39),pen=unit*(compact ? .056 : .051)
  const uid='fx'+(++furnitureSerial),stroke='#364e54'
  const {highlight}=options
  const lit=highlight&&solids.some(o=>o.node.id===highlight||o.node.id.startsWith(highlight+'/'))
  const focus=lens==='markup'&&lit&&scene.selected
  const accent=focus?'#9a4018':'#09685f'
  let body=furniturePaint(scene,camera,unit,pen,uid,lit?highlight:null)
  if(!solids.length)body+=T((lo(0)+hi(0))/2,(lo(1)+hi(1))/2,'В этом срезе нет деталей',unit,stroke)
  let measures=''
  const limits=[lo(0),lo(1),hi(0),hi(1)]
  const keep=(a,b,r)=>{limits[0]=Math.min(limits[0],a-r);limits[1]=Math.min(limits[1],b-r);limits[2]=Math.max(limits[2],a+r);limits[3]=Math.max(limits[3],b+r)}
  const occupied=[]
  let center
  function measure(start,end,value,axis){
    const [a,b]=point(start),[A,B]=point(end)
    const length=Math.hypot(A-a,B-b)
    if(length<.001)return
    const angle=Math.atan2(B-b,A-a)
    const dx=Math.cos(angle),dy=Math.sin(angle)
    const direction=(center[0]-a)*dy-(center[1]-b)*dx>0?1:-1
    let offset=direction*unit*1.38
    const text=mm(value),half=(text.length*.33+.34)*unit
    const short=length<2*half
    // На узкой детали выносим число за дальний конец ребра, прочь от общей вершины.
    const after=axis===2||projection==='axon'&&near[axis]<=0
    const pos=short?(after?length+half+unit*.62:-half-unit*.62):length/2
    const line=short?[Math.min(0,pos-half),Math.max(length,pos+half)]:[0,length]
    const flip=angle>Math.PI/2||angle<=-Math.PI/2
    const rx=Math.abs(dx)*half+Math.abs(dy)*unit*.7,ry=Math.abs(dy)*half+Math.abs(dx)*unit*.7
    let U=a+dx*pos-dy*offset,V=b+dy*pos+dx*offset
    if(lens==='markup'){
      // В ракурсе почти вдоль ребра числа разных осей сходятся у одной вершины.
      while(occupied.some(b=>Math.abs(U-b.x)<rx+b.rx&&Math.abs(V-b.y)<ry+b.ry)){
        offset+=direction*unit*.5
        U=a+dx*pos-dy*offset;V=b+dy*pos+dx*offset
      }
      occupied.push({x:U,y:V,rx,ry})
    }
    keep(U,V,Math.hypot(half,unit*.7))
    for(const p of [0,length])keep(a+dx*p-dy*offset,b+dy*p+dx*offset,unit*.44)
    const tips=[0,length].map(v=>`M${v} ${direction*unit*.24}V${offset+direction*unit*.31}`).join('')
    const ticks=[0,length].map(v=>`M${v-unit*.16} ${offset+unit*.24}l${unit*.32} ${-unit*.48}`).join('')
    measures+=`<g data-dimension="${axis}" transform="translate(${a} ${b}) rotate(${angle*180/Math.PI})">`+
      L(tips,focus?accent:'#80a6a2',pen*.83)+L(`M${line[0]} ${offset}H${line[1]}`,accent,pen)+L(ticks,accent,pen*1.76)+
      `<g transform="translate(${pos} ${offset}) rotate(${flip?180:0})">`+R(-half,-unit*.6,half*2,unit*1.2,'#fbfcfa',unit*.16,'none')+
      T(0,unit*.34,text,unit,accent,650)+'</g></g>'
  }
  function dimensionBox([x,y,z,X,Y,Z]){
    center=point([(X+x)/2,(Y+y)/2,(Z+z)/2])
    const front=near[1]>0?Y:y,left=near[0]>0?X:x
    if(projection==='top'){
      measure([x,y,z],[X,y,z],X-x,0)
      measure([X,y,z],[X,Y,z],Y-y,1)
    }else{
      if(camera.c)measure([x,front,z],[X,front,z],X-x,0)
      if(camera.s)measure([left,y,z],[left,Y,z],Y-y,1)
      const a=camera.c>=0?X:x,b=camera.s>0?y:Y
      measure([a,b,z],[a,b,Z],Z-z,2)
    }
  }
  function dimensionDoor({corners,size}){
    const [a,b,c,d]=corners
    center=point([(a[0]+c[0])/2,(a[1]+c[1])/2,(a[2]+a[5])/2])
    const [w,depth,h]=size
    const length=p=>Math.abs(camera.c*(p[0]-a[0])-camera.s*(p[1]-a[1]))
    // В ортогональном фасаде продольное и торцевое ребро лежат на одной прямой.
    const both=projection==='axon'||projection==='top'
    const width=length(b)/w>=length(d)/depth
    if(both||width)measure(a,b,w,0)
    if(both||!width)measure(a,d,depth,1)
    if(projection!=='top')measure(c,[c[0],c[1],c[5]],h,2)
  }
  if(dims&&!spread)dimensionBox(extent)
  if(lens==='remarks')body+=furnitureCallouts(scene,camera,unit,keep,options.remarks||[])
  else if(lens==='markup'&&solids.length){
    if(focus&&dims&&!spread){
      measures=''
      occupied.length=0
      if(focus.corners)dimensionDoor(focus)
      else dimensionBox(focus.box)
    }
    if(node.children?.length)body+=furnitureCallouts(scene,camera,unit,keep,null,{limits,compact,highlight,occupied,stacked:options.stacked??compact})
    const legend='Ш × Г × В · '+(node.children?.length?'':furnitureSize(node).map(mm).join(' × ')+' ')+'мм'
    const mid=(limits[0]+limits[2])/2,baseline=limits[3]+unit*1.5
    const font=unit*(compact ? 1 : .9),half=furnitureTextWidth(legend)*font/2
    keep(mid-half,baseline,font*.45);keep(mid+half,baseline,font*.45)
    body+='<g pointer-events="none">'+T(mid,baseline,legend,font,stroke,600)+'</g>'
  }else if(spread&&node.children?.length)body+=furnitureCallouts(scene,camera,unit,keep)
  const pins=markers.map(({box,label,number})=>{
    const [a,b,c,A,B,Cc]=frame.local(box)
    const [u,v]=point([(a+A)/2,(b+B)/2,(c+Cc)/2])
    keep(u,v,unit)
    return '<g><title>'+esc(label)+'</title>'+C(u,v,unit*.82,'#a74e26',paper,pen*1.8)+T(u,v+unit*.34,number,unit,paper,700)+'</g>'
  }).join('')
  const pad=unit*(compact ? .85 : 1.1)
  const tight=[limits[0]-pad,limits[1]-pad,limits[2]-limits[0]+2*pad,limits[3]-limits[1]+2*pad]
  let view=tight
  if(fixed){
    // Диагонали ограничивают проекцию габарита при любом угле камеры.
    const [x,y]=point(sizes.map((size,i)=>extent[i]+size/2))
    const w=Math.hypot(sizes[0],sizes[1]),h=Math.hypot(...sizes)
    const dimRoom=dims&&!spread?unit*(2.5+.66*mm(span).length):pad
    let roomX=dimRoom,roomY=dimRoom
    if(lens==='markup'){
      const font=unit*(options.stacked?1.2:1)
      const label=Math.max(0,...scene.chosen.map(n=>furnitureTextWidth(
        compact?furnitureSize(n).map(Math.round).join('×'):furnitureSize(n).map(mm).join(' × ')
      )))+2.85
      const rows=Math.ceil(scene.chosen.length/(options.stacked?4:2))
      roomX+=options.stacked?Math.max(0,(label+.66)*font-w/2):(label+.66)*font
      roomY+=options.stacked?(2.4*rows+2.5)*font:Math.max(2.5*font,1.25*rows*font-h/2)
    }else if(spread||lens==='remarks'){
      roomX+=8*unit;roomY+=8*unit
    }
    view=[x-w/2-roomX,y-h/2-roomY,w+2*roomX,h+2*roomY]
  }
  const title=node.name+' · '+({front:'Вид спереди',axon:'Аксонометрия',side:'Вид сбоку',top:'Вид сверху'})[projection]
  let svg=kitchenSvg(view.join(' '),title+(spread?' · разнесённый вид':' · мм'),
    body+'<g pointer-events="none">'+measures+pins+'</g>')
  if(fixed)svg=svg.replace('<svg ','<svg data-tight-view-box="'+tight.join(' ')+'" ')
  return lens==='markup'&&node.children?.length?svg.replace('role="img"','role="group"'):svg
}
