'use strict'

// Вид из комнаты. U вправо по фасаду, V от фасада к заднику. В плане X вправо, Y вниз.
function furnitureAxes(box,side){
  const [x,y,z,X,Y,Z]=box
  return [[x,-Y,z,X,-y,Z],[y,x,z,Y,X,Z],[-X,y,z,-x,Y,Z],[-Y,-X,z,-y,-x,Z]][side]
}
function furnitureSize(node){
  const [x,y,z,X,Y,Z]=furnitureAxes(node.box,node.side)
  return [X-x,Y-y,Z-z]
}
function furnitureFrame(box,side){
  const [u,v,z,U,V,Z]=furnitureAxes(box,side)
  return {w:U-u,d:V-v,h:Z-z,
    world:([a,b,c,A,B,C])=>furnitureAxes([a+u,b+v,c+z,A+u,B+v,C+z],side),
    local:part=>furnitureAxes(part,side).map((n,i)=>n-[u,v,z][i%3])}
}
function furnitureLeaves(node){
  return node.children?.length?node.children.flatMap(furnitureLeaves):[node]
}
function furnitureLineage(node){
  const path=[]
  for(let n=node;n;n=n.parent)path.unshift(n)
  return path
}
function furnitureGroup(key,name,children,extra={}){
  return {key,name,kind:'group',children,box:bounds(children.map(n=>n.box)),...extra}
}

// Габарит фасада, наружный короб и его детали доступны отдельно. Место для фурнитуры
// уже оставлено в drawerBox. Размер направляющей определит выбранная система.
function furnitureDrawer(key,name,parts,travel,extra={}){
  const [base,back,a,b,face,inner]=parts
  const side=extra.side??2
  const [left,right]=[a,b].sort((l,r)=>furnitureAxes(l,side)[0]-furnitureAxes(r,side)[0])
  const panel=(key,name,box,kind='board')=>({key,name,box,kind})
  const boards=[panel('base','Дно',base),panel('left','Левая стенка',left),panel('right','Правая стенка',right),
    panel('inner','Передняя стенка',inner),panel('back','Задняя стенка',back)]
  return furnitureGroup(key,name,[
    panel('face','Фасад',face,'drawerFace'),furnitureGroup('box','Короб',boards,{kind:'drawerBody'})
  ],{kind:'drawer',travel,...extra})
}

function loftPanels({bottom,top,front,rear,frontShift,rearShift}){
  return [
    {key:'lowerTrack',name:'Нижний профиль · габарит',kind:'track',box:bottom},
    {key:'upperTrack',name:'Верхний профиль · габарит',kind:'track',box:top},
    {key:'face0',name:'Левая створка · передняя дорожка',kind:'slide',box:front,shift:frontShift},
    {key:'face1',name:'Правая створка · задняя дорожка',kind:'slide',box:rear,shift:rearShift}
  ]
}

function furnitureSlideReach(n){
  const [width]=furnitureSize(n)
  return n.shift??Math.min(width,furnitureSize(n.parent)[0]-width)
}

// Плиты внутри габарита показаны для проверки сборки. Исходные объекты остаются неизменными.
function furnitureParts(o,side,module){
  const {world,local,w,d,h}=furnitureFrame(o.box,side)
  const board=(key,name,box,kind='board')=>({key,name,box:world(box),kind})
  const parts=(names,kinds=[])=>o.parts.map((box,i)=>({key:'p'+i,name:names[i]||'Элемент '+(i+1),box,kind:kinds[i]||'board'}))
  const walls=(t,start=0)=>[board('left','Левая боковина',[0,start,0,t,d,h]),board('right','Правая боковина',[w-t,start,0,w,d,h])]
  function carcass({t=16,doors=1,slide=false,shelves=[],columns=1,bottom=true,top=true,back=true,skin='door',sides=true,rod=false}={}){
    const offset=slide?44:doors?16:0
    const a=sides?t:0,b=w-a,end=back?d-t:d
    const low=bottom?t:0,high=top?h-t:h
    const result=sides?walls(t,offset):[]
    if(bottom)result.push(board('base','Дно корпуса',[a,offset,0,b,d,t]))
    if(top)result.push(board('lid','Крышка',[a,offset,high,b,d,h]))
    if(back)result.push(board('back','Задняя стенка',[a,end,low,b,d,high],'back'))
    for(let i=1;i<columns;i++){
      const x=Math.round(i*w/columns-t/2)
      result.push(board('upright'+i,'Перегородка '+i,[x,offset,low,x+t,end,high]))
    }
    for(let col=0;col<columns;col++){
      const x=col?Math.round(col*w/columns-t/2)+t:a
      const X=col===columns-1?b:Math.round((col+1)*w/columns-t/2)
      shelves.forEach((z,i)=>result.push(board('shelf'+col+'-'+i,'Полка '+(i+1)+(columns>1?' · ряд '+(col+1):''),[x,offset,z,X,end,z+t],'shelf')))
    }
    if(rod)result.push(board('rod','Штанга',[a,d/2-15,rod-15,b,d/2+15,rod+15],'rod'))
    if(o.sliding)return result.concat(loftPanels(corridorSlide06))
    for(let i=0;i<doors;i++){
      const x=Math.round(w*i/doors),X=Math.round(w*(i+1)/doors),v=slide?i*22:0
      result.push(board('face'+i,(slide?'Раздвижная створка':'Фасад')+(doors===1?'':' '+(i+1)),[x,v,0,X,v+16,h],slide?'slide':skin))
    }
    return result
  }
  // По X плана меньшая координата находится справа на развёртке кухни и прихожей.
  if(module?.drawers.length&&(o.kind==='kBase'||o.kind==='cab'&&!o.box[2])){
    const panels=o.kind==='kBase'?walls(18):[]
    return [...panels,...module.drawers.map((drawer,i)=>furnitureDrawer('drawer'+i,
      ['Нижний','Средний','Верхний'][i]+' · '+drawer.name,drawer.parts,drawer.travel,{load:drawer})).reverse()]
  }
  if(o.kind==='cab'&&module){
    const inColumn=module.index<0
    return carcass({t:18,shelves:kitchenShelves06(inColumn).map(z=>z-o.box[2]),sides:!inColumn,bottom:!inColumn})
  }
  if(o.kind==='kBase')return carcass({t:18,doors:2,back:false,top:false,skin:'greenDoor'})
  if(o.kind==='kGap'){
    const baskets=[board('front','Общий фасад',[0,0,0,w,16,h],'drawerFace')]
    for(const z of [140,560])baskets.push(board('basket'+z,z===140?'Нижняя корзина':'Верхняя корзина',[basketInset06,16,z,w-basketInset06,480,z+40],'basket'))
    return [...walls(18,16),furnitureGroup('cargo','Две корзины ПММ',baskets,{travel:470,kind:'cargo'})]
  }
  if(o.kind==='duct06')return carcass({t:18,back:false,bottom:false,skin:'service'})
  if(o.kind==='mwBoard'&&o.parts.length>1)return parts(['Правая боковина · низ','Левая боковина · низ','Правая боковина · у СВЧ','Левая боковина · у СВЧ','Правая боковина · верх','Левая боковина · верх','Перемычка над СВЧ'])
  if(o.kind==='micro06')return parts(['Корпус печи','Рамка с дверцей'],['case','micro06'])
  if(o.kind==='robotKit'||o.name==='С3 · ящик для мелочей'){
    return [...parts(['Правая стойка','Левая стойка']).slice(0,2),furnitureDrawer('drawer',o.kind==='robotKit'?'Расходники робота':'Мелочи',o.parts.slice(-6),350)]
  }
  if(o.room===9){
    if(o.kind==='coatBay')return parts(['Левая стойка','Дно','Задник'],['board','board','back'])
    if(o.kind==='built')return parts(['Левая стойка','Дно','Крышка','Задник'],['board','board','board','back'])
    if(o.kind==='loftSlide')return loftPanels(entrySlide06)
    if(o.kind==='portal')return parts(['Правая стойка','Левая стойка','Съёмное панно'],['board','board','panel'])
    if(o.kind==='shoeShelf')return parts(['Настил','Задник'],['shelf','back'])
    if(o.name==='С3 · большой ящик для мелочей')return parts(['Правая стойка','Средняя стойка','Дно','Крышка','Съёмный задник'],['board','board','board','board','back'])
    if(o.parts.length===2)return parts(o.name.includes('полки')?['Нижняя полка','Верхняя полка']:['Правая стойка','Левая стойка'])
    if(o.kind==='shoeLoad')return parts(['Первая пара · 1','Первая пара · 2','Вторая пара · 1','Вторая пара · 2'],o.parts.map(()=>'shoe'))
  }
  if(o.kind==='linen')return carcass({columns:2,shelves:[1,2,3,4,5].map(n=>Math.round(n*h/6)-8),doors:2,slide:true})
  if(o.kind==='loft')return carcass({columns:3,doors:3})
  if(o.kind==='night')return carcass({doors:0})
  if(o.kind==='vanity'||o.kind==='leftCab'&&o.room===7&&o.box[2]<1000){
    const bath=o.kind==='leftCab',t=bath?16:20
    // Для повёрнутой тумбы строим короб вдоль локальной глубины и переводим его в план.
    const localDrawer=(id,label,z,Z,depth,reach)=>{
      const boxes=drawerBox(t,w-t,z,Z,depth,0)
      return furnitureDrawer(id,label,boxes.map(world),reach,{side,siphon:bath})
    }
    if(bath)return [...walls(t),localDrawer('upper','Верхний ящик',h/2,h,290,320),localDrawer('lower','Нижний ящик',0,h/2,290,320)]
    const base=local(o.parts[0])[2]
    return [...parts(['','Правая опора','Левая опора']).slice(1),
      board('top','Столешница',[0,0,h-t,w,d,h]),
      ...[0,w-t].map((x,i)=>board('end'+i,i?'Правая щека':'Левая щека',[x,0,base,x+t,d,h-t])),
      localDrawer('drawer','Ящик для косметики',base,h-t,300,290)]
  }
  if(o.kind==='coupe')return carcass({doors:2,slide:true,rod:1980,shelves:[360,720,2180]})
  if(o.kind==='built'&&o.room===8){
    if(o.name.includes('бельё'))return carcass({t:17,doors:2,shelves:[230,460,690,920],top:false})
    if(o.name.includes('одежда'))return carcass({doors:2,rod:1980,shelves:[330,630],top:false})
    return carcass()
  }
  if(o.kind==='rail'&&o.room===8)return parts(['Правая стойка','Левая стойка','Задник','Открытая полка над лотком'],['board','board','back','shelf'])
  if(o.kind==='mat'&&o.room===8){
    // Эскизные опоры занимают часть исходных 30 мм, не поднимая прибор.
    const deck=board('deck','Моющийся настил',[0,0,h-16,w,d,h])
    const rollers=['передний левый','передний правый','задний левый','задний правый'].map((label,i)=>{
      const x=i%2?w-60:30,y=i<2?30:d-70
      return board('roller'+i,'Ролик · '+label+' (эскиз)',[x,y,0,x+30,y+40,h-16],'metal')
    })
    return [deck,...rollers]
  }
  if(o.kind==='built'&&o.room===3){
    const start=o.box[0]+125
    const body={...o,box:[start,o.box[1],o.box[2],o.box[3],o.box[4]-10,o.box[5]],kind:'studyCase'}
    return [board('filler','Добор у стены',[w-125,0,0,w,d,h]),furnitureGroup('body','Корпус',furnitureParts(body,side))]
  }
  if(o.kind==='studyCase')return carcass({doors:4})
  if(o.kind==='petCab')return carcass({doors:2,shelves:[490,980]})
  if(o.kind==='leftCab'&&o.room===6)return carcass({doors:2,shelves:[360,720]})
  if(o.kind==='leftCab'&&o.room===7)return carcass({doors:2,skin:'mirrorDoor'})
  if(o.kind==='built'&&o.room===7)return carcass({doors:w>500?2:1})
  if(o.kind==='book')return parts(['Задник','Стойка у окна','Стойка у двери','Секция для книг'],['back','board','board','books'])
  if(o.kind==='desk')return parts(['Столешница','Передняя левая опора','Передняя правая опора','Задняя левая опора','Задняя правая опора'],['top','metal','metal','metal','metal'])
  if(o.kind==='table')return parts(['Столешница','Левая стойка','Левая опора','Правая стойка','Правая опора'],['top','metal','metal','metal','metal'])
  if(o.kind==='bed')return parts(['Изголовье','Основание с матрасом'],['headboard','mattress'])
  if(o.kind==='pairSeat'||o.kind==='double')return [0,1].map(i=>board('seat'+i,'Модуль '+(i+1),[i*w/2,0,0,(i+1)*w/2,d,h],o.kind==='double'?'bedSeat':'seatBack'))
  if(o.kind==='vacBay')return parts(['Основание на роликах','Вертикальная панель','Полка для насадок','Верхняя полка'])
  if(o.kind==='tv'&&o.parts.length===2)return parts(['Корпус','Экран'],['case','tv'])
  if(o.kind==='monitor')return parts(['Экран','Подставка','Кронштейн'],['monitor','metal','metal'])
  if(o.kind==='chair')return parts(['Сиденье и спинка','Стойка'],['chair','metal'])
  if(o.kind==='lamp'&&o.parts.length===2)return parts(['Плафон','Трос'],['lamp','metal'])
  if(o.kind==='mealDeck'||o.parts.length===1)return []
  if(o.kind==='mealSupport')return parts(['Левая консоль','Правая консоль'],['metal','metal'])
  if(o.kind==='corner')return parts(['Передняя створка','Боковая створка'],['glass','glass'])
  if(o.kind==='shelf')return parts(['Лицевая панель','Подконструкция'])
  return parts([],o.parts.map(()=>o.kind))
}

// Условная ось через середину толщины у кромки. Угол от закрытого положения.
// Реальная траектория чашечной петли зависит от выбранной модели.
function furnitureHinge(n,angle){
  const f=furnitureFrame(n.box,n.side),{w,d,h}=f,r=d/2,left=n.hinge==='left'
  const c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180)
  const flip=x=>left?x:w-x
  function turn(x,y){
    const a=flip(x)-r,b=y-r
    return [flip(r+c*a+s*b),r-s*a+c*b]
  }
  const corners=[[0,0],[w,0],[w,d],[0,d]].map(([x,y])=>turn(x,y))
  const world=corners.map(([u,v])=>f.world([u,v,0,u,v,h]).map(x=>Math.round(x*1e5)/1e5))
  function hits(x,y,radius){
    const a=flip(x)-r,b=y-r
    const u=r+c*a-s*b,v=r+s*a+c*b
    return Math.hypot(Math.max(0,-u,u-w),Math.max(0,-v,v-d))<radius
  }
  return {corners,world,box:bounds(world),hits}
}

function furnitureConflicts(door,items){
  const {h,local}=furnitureFrame(door.box,door.side)
  const contacts=[]
  for(const item of items){
    if(item.kind!=='lamp')continue
    const [x,y,z,X,Y,Z]=local(item.box)
    const overlap=Math.min(Z,h)-Math.max(z,0)
    if(overlap<=0)continue
    const cx=(x+X)/2,cy=(y+Y)/2,radius=Math.max(X-x,Y-y)/2
    if(Math.hypot(cx-(door.hinge==='left'?0:furnitureSize(door)[0]),cy)>furnitureSize(door)[0]+radius+20)continue
    const angles=[]
    for(let angle=0;angle<=90;angle++)
      if(furnitureHinge(door,angle).hits(cx,cy,radius))angles.push(angle)
    if(angles.length)contacts.push({item,cx,cy,radius,overlap,from:angles[0],until:angles.at(-1)})
  }
  return contacts
}


// Вертикальный разрез проходит через оба яруса, но выбирать и измерять нужно каждый отдельно.
function kitchenSections(blocks){
  const upper=[]
  const base=blocks.map(m=>{
    if(m.index<0)return {...m,tier:m.target.kind==='fridge'?'fridge':'column'}
    const overhead=b=>['cab','duct06','hood06','workLight'].includes(b.kind)
    const bodies=m.bodies.filter(overhead)
    const target=bodies.find(b=>b.kind==='cab'||b.kind==='duct06').item
    upper.push({...m,id:'upper'+m.id,tier:'upper',name:target.name,target,box:target.box,bodies,
      spaces:m.spaces.filter(space=>!space.parts),drawers:[]})
    return {...m,tier:'base',bodies:m.bodies.filter(b=>!overhead(b)),box:m.target.box,
      spaces:m.drawers,opening:null}
  })
  return base.concat(upper)
}

function kitchenSectionNode(unit,module){
  return unit.children.find(n=>n.module===module)
}

// Сохранённые ссылки и заметки на прежний ряд ведут к его нижнему корпусу.
function furnitureNode(catalog,id){
  if(id==='entry/box')return catalog.nodes.get('entry/loft/panelEntry-5080-3360-2110')
  if(id==='entry/box/panelEntry-5080-3360-2110/p5'||id==='entry/loft/built-5780-3360-2110/p4')
    return catalog.nodes.get('entry/loft/loftSlide-5096-3360-2126/'+(id.endsWith('p5')?'face1':'face0'))
  if(id?.startsWith('entry/box/'))id=id.replace('entry/box/','entry/loft/')
  if(/^corridor\/built-6910-1250-2110\/face[23]$/.test(id))id='corridor/built-6910-1250-2110/face1'
  return catalog.nodes.get(id)||catalog.nodes.get('kitchen')?.children.find(n=>n.module&&id==='kitchen/m'+n.module.id)
}

// Один и тот же предмет может быть виден из двух комнат. Владение определяется по объекту,
// а не по названию, иначе теряются одноимённые предметы и часть чайника на стыке секций.
function furnitureCatalog(plan=objects){
  const items=plan.filter(o=>o.layer!=='custom'&&o.kind!=='custom').map(o=>o.box?o:{...o,box:bounds(o.parts)})
  const roots=[],used=new Set()
  const labelKeys=new Map()
  function product(o,side,module){
    used.add(o)
    if(o.kind==='chair')side=3
    const key=o.kind+'-'+o.box.slice(0,3).join('-')
    const n=(labelKeys.get(key)||0)+1
    labelKeys.set(key,n)
    let name=o.name
    if(o.kind==='plant'&&o.room===2)name+=o.box[2]>700?' · на рабочем столе':' · у кресла'
    const meta={key:n>1?key+'-'+n:key,item:o,name,side,box:o.box,kind:o.kind}
    if(o.kind==='shoeDrawer')return furnitureDrawer(meta.key,name,o.parts,540,{item:o,side})
    const children=furnitureParts(o,side,module)
    const detail=children.length>0&&(o.parts.length===1||o.kind==='vanity')
    return {...meta,children,detail}
  }
  function add(key,name,room,side,children,sheet){
    if(!children.length)return
    const root=furnitureGroup(key,name,children,{room,side,sheet})
    roots.push(root)
  }
  const take=(room,side,predicate=()=>true)=>items.filter(o=>!used.has(o)&&o.room===room&&predicate(o)).map(o=>product(o,side))
  const match=(...kinds)=>o=>kinds.includes(o.kind)
  const group=(key,name,children,extra)=>children.length===1&&!extra?children[0]:furnitureGroup(key,name,children,extra)
  const modules=kitchenSections(kitchenBlocks(items))
  const line=modules.map(m=>{
    if(m.tier==='column'){
      const members=[...new Set(m.bodies.map(b=>b.item))]
      const children=members.sort((a,b)=>a.box[2]-b.box[2]).map(o=>product(o,2,m))
      return furnitureGroup('m'+m.id,kitchenInfo(m)[0],children,{module:m})
    }
    const n=product(m.target,2,m)
    // Убираем промежуточный уровень в дереве, сохраняя пути самих изделий и деталей.
    n.key='m'+m.x+'/'+n.key
    n.module=m
    if(n.kind==='kBase'||n.kind==='kGap')n.name=n.name.replace(/^\d+ · /,'Тумба · ')
    if(n.kind==='duct06')n.name='Верх · Шкаф вытяжки'
    return n
  })
  for(const m of modules)for(const {item} of m.bodies){
    if(used.has(item)||!['sink','tap','hob','hood06'].includes(item.kind))continue
    const n=product(item,2,m)
    n.key='m'+m.x+'/'+n.key
    line.push(n)
  }
  line.push(...take(4,2,match('kTop','coffee06','kettle06','workLight')))
  add('kitchen','Кухонный гарнитур',4,2,line,'kitchen')
  const entry=entryBlocks(items).map(b=>furnitureGroup(b.id,b.label,b.parts.map(o=>product(o,2))))
  entry.push(...take(9,2,o=>['panelEntry','pocket','strip','entrySocket','shoeHorn'].includes(o.kind)))
  add('entry','Шкаф в прихожей',9,2,entry,'entry-hall')
  const tower=catBlocks(items).map(b=>group(b.id+'-'+b.items[0].box[2],b.label,b.items.map(o=>product(o,0))))
  const decks=take(4,0,o=>o.layer==='pets'&&!['mat','bowl'].includes(o.kind))
  add('cats','Кошкин порт',4,0,[...tower,furnitureGroup('route','Мосты, рубка и лежанка',decks)],'pets')
  add('sofa','Диван',4,2,take(4,2,match('pairSeat','double','endSeat','backrest')),'lounge')
  add('tv','Зона ТВ',4,0,take(4,0,match('tv','shelf')),'lounge')
  add('dining','Стол, табуреты и подвесы',4,1,take(4,1,o=>['table','round'].includes(o.kind)||o.name.startsWith('Подвес ')),'lounge')
  add('bowls','Миски шпица',4,2,take(4,2,match('mat','bowl')))
  add('bedroom','Бельевой шкаф и столик',1,2,take(1,2,match('linen','loft','vanity','glass','strip','pouf')),'bedroom')
  add('bed','Кровать и тумбы',1,3,take(1,3,o=>['bed','night'].includes(o.kind)||o.name.startsWith('Бра')),'bedroom')
  add('bed-screen','ТВ в спальне',1,1,take(1,1,match('tv')),'bedroom')
  for(const [room,key] of [[3,'study'],[2,'office']]){
    add(key,'Рабочее место',room,1,take(room,1,o=>['desk','chair','shelf','pc','monitor','keyboard','mouse'].includes(o.kind)||o.name.startsWith('Лампа')) ,key)
    const side=room===3?2:3
    add(key+'-closet',room===3?'Встроенный шкаф':'Шкаф-купе',room,side,take(room,side,match('built','coupe')),key)
  }
  add('rack','Стеллаж над лотком',3,3,take(3,3,match('book','tray')),'study')
  add('reading','Зона чтения',2,3,take(2,3,o=>['arm','round'].includes(o.kind)||o.kind==='plant'&&o.box[2]<600),'office')
  add('corridor','Шкаф и лоток в коридоре',8,2,[
    ...take(8,2,match('built','rail')),
    furnitureGroup('platform','Выкатная платформа с лотком',take(8,2,match('mat','sphere')),{travel:655,kind:'platform'})
  ],'corridor')
  const vacuum=take(6,1,match('vacBay','stickVac'))
  add('laundry','Постирочная',6,0,[
    ...take(6,0,match('petCab')),...take(6,1,match('leftCab','washerLeft','counter')),
    furnitureGroup('vacuum','Модуль пылесоса',vacuum,{kind:'vacuum',side:1,travel:360})
  ],'laundry-room')
  add('basin','Тумба и зеркало',7,1,take(7,1,o=>['basinLeft','leftCab'].includes(o.kind)||o.name==='Кран раковины'||o.name==='Ревизия под раковиной'),'bathroom')
  add('towels','Пенал и полотенцесушитель',7,0,take(7,0,o=>o.name==='Пенал для полотенец'||o.name==='Полотенцесушитель'),'bathroom')
  add('wc','Шкаф и ревизии у С2',7,2,take(7,2,o=>['wc','built','hatch'].includes(o.kind)||o.name.startsWith('Короб · от С2')),'bathroom')
  add('shower','Душ и ниши',7,2,take(7,2,o=>o.layer!=='light'),'bathroom')
  add('loggia','Скамья на лоджии',10,2,take(10,2,match('seat')),'loggia')
  // Остальные объекты доступны напрямую, в том числе источники света и элементы обмера.
  for(const o of items)if(!used.has(o)){
    const obj=product(o,o.box[3]-o.box[0]<o.box[4]-o.box[1]?1:0)
    obj.key='item-'+obj.key
    obj.room=o.room
    roots.push(obj)
  }
  return furnitureIndex(roots,items,modules)
}

// Отдельный образец может использовать весь просмотрщик без добавления в квартиру.
function furnitureIndex(roots,items=[],modules=[]){
  const nodes=new Map(),byItem=new Map()
  function register(n,parent){
    n.parent=parent
    n.side??=parent?.side
    n.room??=parent?.room
    if(parent&&['door','greenDoor','mirrorDoor','slide'].includes(n.kind)){
      const siblings=parent.children.filter(p=>p.kind===n.kind)
      const at=furnitureFrame(parent.box,parent.side)
      const [u]=at.local(n.box)
      const earlier=siblings.filter(p=>at.local(p.box)[0]<u).length
      n.hinge=earlier%2?'right':'left'
    }
    n.id=parent?parent.id+'/'+n.key:n.key
    if(nodes.has(n.id))throw Error('Повтор детали '+n.id)
    nodes.set(n.id,n)
    if(n.item){
      if(byItem.has(n.item))throw Error('Повтор предмета '+n.item.name)
      byItem.set(n.item,n)
    }
    for(const child of n.children||[])register(child,n)
  }
  for(const root of roots)register(root,null)
  for(const n of nodes.values()){
    if(n.hinge&&n.kind!=='slide')n.conflicts=furnitureConflicts(n,items)
  }
  return {roots,byItem,nodes,modules,items}
}


// Совпадающие наружные грани соседей одного узла. Это проверка положения, не тип крепежа.
function furnitureJoints(node){
  if(!node.parent)return []
  const frame=furnitureFrame(node.box,node.side)
  const labels=[['Слева','Справа'],['Спереди','Сзади'],['Снизу','Сверху']]
  const size=furnitureSize(node)
  const matches=[]
  for(const other of node.parent.children){
    if(other===node)continue
    const b=frame.local(other.box)
    for(const i of [0,1,2]){
      const a=(i+1)%3,c=(i+2)%3
      if(b[a]>=size[a]||b[a+3]<=0||b[c]>=size[c]||b[c+3]<=0)continue
      if(b[i+3]===0||b[i]===size[i])matches.push({node:other,where:labels[i][+(b[i]===size[i])]})
    }
  }
  return matches
}
