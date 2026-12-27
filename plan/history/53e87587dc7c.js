'use strict'

const fLights={'Готовка':[100,100,100],'Кофе':[100,0,0],'Вечер':[20,0,20],'Выключить':[0,0,0]}
const fAccess={
  all:['Все контуры','Открывайте приборы по очереди. Контуры показывают расчётный вылет, реальные дверцы проверьте по паспортам.'],
  oven:['Духовка','Дверца откидывается на 550 мм. Перед духовкой нет стола. Проверить место для загрузки противня сбоку.'],
  dish:['ПММ','При вылете дверцы 600 мм до стола остаётся 560 мм. Примерить нижнюю корзину с посудой.'],
  cargo:['Корзины','Вылет 470 мм. Оба яруса выезжают за одним фасадом. Проверить подход между техникой.'],
  column:['Пенал','Ход 450 мм. До спинки дивана остаётся 460 мм.'],
  micro:['СВЧ','Дверца над опорной полкой. При вылете 480 мм до дивана в плане 430 мм.'],
  fridge:['Холодильник','Петля со стороны окна. До радиатора по плану 305 мм. Проверить вентили, ход двери и возможность вынуть ящики.']
}
const fEntryDrawers=['','','','Обувница · ящик ухода','Ящик для робота','С3 · ящик для мелочей']
function fButtons(key,choices,value){
  return '<div class="fSegment">'+choices.map(([k,label])=>fButton('data-extra="'+key+'" value="'+k+'"',label,null,k===value)).join('')+'</div>'
}
function fOptions(key,title,names,current){
  return `<select aria-label="${title}" data-extra="${key}">${names.map((n,i)=>'<option value="'+i+'" '+(current===i?'selected':'')+'>'+esc(n)+'</option>').join('')}</select>`
}
const fLabel=(title,text)=>'<h4>'+esc(title)+'</h4><p>'+esc(text)+'</p>'
function fLink(n,label=n.name){
  return fButton('data-extra="pick" value="'+n.id+'"',label,'axon')
}

function furnitureAction({catalog,state:s},key,value){
  const current=catalog.modules[s.module]
  switch(key){
    case 'pick':return catalog.nodes.get(value)
    case 'module':
      s.module=Number(value)
      s.place=0;s.opened=null
      break
    case 'drawer':
      s.drawer=+value
      break
    case 'box':
      s.opened=+value===-1?null:+value===-2?{cargo:current,travel:470}:current.drawers[+value]
      if(s.opened?.parts)s.place=current.spaces.indexOf(s.opened)
      break
    case 'place':s.place=+value;s.opened=null;break
    case 'access':s.access=value;break
    case 'scene':s.lights=[...fLights[value]];break
    case 'lamp':s.lights[+value]=s.lights[+value]?0:100;break
    case 'roomView':{
      const face=(catalog.nodes.get(s.travel)||s.node).side
      s.roomView=value
      const corner=roomModel(s.node.room,catalog.items,catalog).corner
      s.turn=value==='axon'&&[face,(face+1)%4].includes(corner)?corner:face
      break
    }
    case 'deck':s.deck=value===''||s.deck===+value?'':+value;break
    case 'points':s.points=value==='true';break
    case 'pins':case 'empty':s[key]=!s[key];break
    case 'plane':case 'level':case 'camera':case 'turn':case 'pair':s[key]=+value;break
  }
}
// Тот же механизм в комнате. Перемещаются только его детали, координаты проекта неизменны.
function furnitureRoomPose(unit,part,progress,motions){
  const scene=furnitureScene(unit,{travel:part.id,progress,motions})
  const byItem=new Map(),groups=new Map()
  for(const solid of scene.solids){
    const path=furnitureLineage(solid.node)
    const item=path.find(n=>n.item)?.item
    if(!item)continue
    if(!byItem.has(item))byItem.set(item,[])
    const moving=path.find(n=>n.id===part.id||motions?.[n.id])
    const placed={...solid,moving,box:scene.frame.world(solid.box),corners:solid.corners?.map(scene.frame.world)}
    byItem.get(item).push(placed)
    if(moving){
      if(!groups.has(moving.id))groups.set(moving.id,[])
      groups.get(moving.id).push(placed)
    }
  }
  for(const [item,solids] of byItem)if(!solids.some(s=>s.moving))byItem.delete(item)
  // У каждого механизма свой контур. Пространство между ящиками остаётся свободным.
  const changes=[...groups.values()].map(solids=>({part:solids[0].moving,
    box:bounds(solids.map(s=>s.box)),corners:solids[0].corners}))
  return {byItem,changes,...changes.find(c=>c.part.id===part.id)}
}


function corridorClearance(room,cabinet,changes){
  const bath=room.walls.find(w=>w.side===1&&w.obj.kind==='door')
  const remaining=Math.min(cabinet.box[1],...changes.map(c=>c.box[1]))-room.y
  const {part,box}=changes.find(c=>c.part.kind==='platform')
  // Ось у верхнего косяка по плану. Дуга двери может пройти через передний угол платформы.
  const hit=bath&&Math.hypot(bath.at-box[3],box[1]-bath.lo)<bath.hi-bath.lo
  const message=(hit?'При таком выкате угол платформы попадает в зону двери санузла. ':'')+
    'Перед выкатом закройте дверь и створки шкафа. Ширина прохода сейчас '+mm(remaining)+' мм.'
  return {hit,remaining,message,travel:part.box[1]-box[1]}
}

// Примерка на реальных опорах. Вещи не входят в ведомость и габарит шкафа.
function corridorLoad(unit){
  const {local}=furnitureFrame(unit.box,unit.side)
  const loads=[]
  for(const part of furnitureLeaves(unit)){
    const [x,y,z,X,Y,Z]=local(part.box)
    function row(kind,count,w,d,heights){
      const gap=(X-x-count*w)/(count+1)
      for(let i=0;i<count;i++){
        const a=x+gap+(w+gap)*i,b=(y+Y-d)/2
        const h=heights[i%heights.length],low=kind==='coat'?(z+Z)/2-h:Z
        loads.push({kind,box:[a,b,low,a+w,b+d,low+h],part})
      }
    }
    if(part.kind==='rod')row('coat',5,110,490,[1130,960,1190,1060,930])
    if(part.kind!=='shelf'&&part.key!=='base')continue
    if(part.parent.kind==='rail')row('bin',2,270,250,[100])
    else if(part.parent.box[5]===unit.box[5])row('bin',4,300,510,[285])
    else if(part.parent.box[2]>0)row('linen',2,275,420,[156,130])
    else if(part.parent.children.some(p=>p.kind==='shelf'&&p.box[2]>z))row('bin',2,280,480,[225])
  }
  return loads
}

function corridorFace(unit,active=unit,empty=false){
  const scene=furnitureScene(unit,{projection:'front',open:true})
  const {w,h,local}=scene.frame
  const color=['#438078','#cf8057','#697e96','#ebc686','#829e8c']
  const stroke='#445759'
  let body=furniturePaint(scene,furnitureProjection({projection:'front'}),60,4,'bay'+(++furnitureSerial))
  if(!empty)for(const [i,{kind,box:[x,,z,X,,Z]}] of corridorLoad(unit).entries()){
    const width=X-x,height=Z-z,mid=width/2,fill=color[i%color.length]
    body+='<g data-load="'+kind+'" transform="translate('+x+' '+(-Z)+')">'
    if(kind==='coat'){
      body+=L('M38 0a18 18 0 1 1 18 20v41',stroke,6)+
        L(`M55 50L9 95 0 567l13 3 -6 ${height-570}h96l-6 ${570-height} 13-3 -9-472Z`,stroke,4,fill)+
        L(`M26 82l29 102 29-102M55 184V${height-15}M17 547l6-350M93 547l-6-350`,'#ffffff99',4)+
        seq(4,j=>C(65,240+j*120,5,'#fff3db','none',0))
    }else if(kind==='linen'){
      const n=height/26
      body+=seq(n,j=>R(0,j*26,width,26,j%3?fill:'#faf2de',13,stroke,3)+
        L('M'+(width-54)+' '+(j*26+13)+'h44',stroke,3))
    }else{
      body+=R(0,0,width,height,'#a6c5b9',13,stroke,4)+R(0,0,width,19,'#709c90',6,stroke,3)+
        R(mid-44,36,88,34,'#fff8e7',6,stroke,3)+L('M'+(mid-27)+' 53h54',stroke,4)
    }
    body+='</g>'
  }
  for(const bay of unit.children){
    const [x,,z,X,,Z]=local(bay.box)
    body+='<g data-part="'+bay.id+'"><title>'+esc(bay.name)+'</title>'+
      R(x+5,-Z+5,X-x-10,Z-z-10,'transparent',8,bay===active?'#136d59':'none',11)+'</g>'
  }
  return kitchenSvg([-35,-h-35,w+70,h+70].join(' '),unit.name+' · вид от спальни',body)
}

function corridorStorage({unit,state:s,owner}){
  const bays=[unit,...unit.children],active=furnitureLineage(s.node)[1]||unit
  const caption='Вид от спальни · '+(s.empty?'без наполнения':'пример хранения')
  const controls=fOptions('bay','Секция шкафа',bays.map(n=>n.name),bays.indexOf(active))+
    fButton('data-extra="empty"',s.empty?'Показать вещи':'Без наполнения',null,s.empty)
  const info=fLink(active,'Чертёж · '+active.name)+fButton('data-rollout','Проверить выкат лотка','shift')+
    fLabel('Вид от спальни','Фасады сняты. Слева одежда, справа бельё и лоток. Выберите секцию на рисунке или в параметрах.')+
    fLabel('Пример наполнения','На штанге пять вещей длиной до 1 190 мм. Внизу две полки. На каждом из пяти уровней для белья по две стопки 275 × 420 мм. На антресоли четыре короба 300 × 510 × 285 мм.')+
    fLabel('Открытая полка','Два контейнера 270 × 250 × 100 мм. Сверху остаётся 50 мм. За полкой нет бортика. Не перекрывать вход и вентиляцию лотка.')
  return {svg:corridorFace(unit,active,s.empty),controls,caption,info,locate:owner(active)}
}

function furnitureContext(ctx){
  const {unit,state:s,catalog,owner}=ctx
  if(s.tab==='room'){
    const motion=catalog.nodes.get(s.travel)
    const target=owner(motion||s.node)
    const pose=motion&&furnitureRoomPose(unit,motion,s.progress,s.motions)
    let room=roomModel(unit.room,catalog.items,catalog)
    if(!room.items.includes(target)){
      for(const [id] of rooms){
        const other=roomModel(id,catalog.items,catalog)
        if(other.items.includes(target)){room=other;break}
      }
    }
    ctx.room=room
    const selected=room.items.indexOf(target),plan=s.roomView==='plan'
    const focus=catalog.nodes.get(s.roomFocus)
    const title=room.name+' · '+(focus||target).name
    const high=(pose?.box||target.box)[2]>=1350
    const controls=fButtons('roomView',[['plan','План'],['axon','Объём'],['wall','Стены']],s.roomView)+
      (plan?'':fOptions('turn','Направление',s.roomView==='wall'?['Верхняя стена','Правая стена','Нижняя стена','Левая стена']:['Справа снизу','Слева снизу','Слева сверху','Справа сверху'],s.turn))
    const platform=pose?.changes.find(c=>c.part.kind==='platform')
    if(platform)pose.clearance=corridorClearance(room,unit,pose.changes)
    const level=plan&&!focus&&(!pose||pose.changes.length<2)?(platform?3:high?1:0):2
    const svg=roomDrawing(room,{selected,focus:s.roomFocus,level,view:s.roomView,turn:s.turn,dims:false,pose,open:s.open})
    const message=platform?pose.clearance.message:
      pose?.changes.some(c=>c.part.kind==='vacuum')?'Для доступа к С1 выкатите секцию к проёму. Оставьте свободным вход в постирочную.':
      pose?.changes.length>1?'Показано одновременное открывание. Ползунок меняет положение выбранной детали.':
      motion?'Цветом показано текущее положение подвижной части. Открывание показано условно.':'Нажмите на предмет для выделения. В списке выберите «Подробнее», чтобы открыть чертёж.'
    const info=fLabel(focus?focus.name:motion?.kind==='platform'?motion.name:motion?target.name+' · '+motion.name:target.name,message)+
      (unit.key==='corridor'&&!platform?fButton('data-rollout','Проверить выкат лотка','shift'):'')+
      '<div class="roomObjects"></div>'
    return {controls,svg,info,message,clearance:pose?.clearance,caption:title,locate:target}
  }
  if(unit.key==='corridor')return corridorStorage(ctx)
  if(ctx.kitchen||ctx.hall){
    const scene=ctx.kitchen?kitchenContext(ctx):hallContext(ctx)
    if(['views','storage'].includes(s.tab)&&Object.keys(s.motions||{}).length>1)
      scene.info='<p>Здесь можно проверить один механизм. Чтобы увидеть все открытые элементы, выберите «Чертёж» или «В комнате».</p>'+scene.info
    return scene
  }
  return portContext(ctx)
}

function kitchenContext({state:s,catalog,unit}){
  const modules=catalog.modules,m=modules[s.module],current=kitchenSectionNode(unit,m)
  const pick=fOptions('module','Секция кухни',modules.map(o=>kitchenSectionNode(unit,o).name),s.module)
  let svg,controls='',info='',caption='',locate=m.target
  if(s.tab==='lighting'){
    const preset=Object.keys(fLights).find(k=>fLights[k].every((v,i)=>v===s.lights[i]))
    controls=fButtons('scene',Object.keys(fLights).map(k=>[k,k]),preset)
    svg=kitchenSvg('-65 -55 5090 2930','Освещение кухни',kitchenLighting(s.lights))
    caption='Свет · '+(preset||'Свой сценарий')
    info=fLabel('Управление светом','Нажмите на группу, чтобы включить или погасить её отдельно.')+
      ['Напитки','Вытяжка','Подготовка и мойка'].map((n,i)=>fButton('data-extra="lamp" value="'+i+'"',n+' · '+s.lights[i]+'%',null,s.lights[i]>0)).join('')+
      fLabel('Как заложить','Два накладных профиля с рассеивателем под верхом. Оси в 50 мм от фасада, низ на 1 470 мм. Диммер у пенала, питание в доступном отсеке. Свет плиты включается на вытяжке.')+
      fLabel('Проверка','Пятна показывают группы включения. Яркость, блики и нагрев проверить с реальными приборами.')
    locate=objects.find(o=>o.kind==='workLight')
  }else if(s.tab==='plan'){
    controls=fOptions('plane','Слой кухни',[...kitchenPlanes.map(row=>row[0]),'Вертикальный разрез'],s.plane)
    if(s.plane===5){
      const axis=modules.filter(o=>o.x===m.x)
      const [name,lower,middle,high,tip]=kitchenInfo(axis[0])
      controls+=pick
      svg=kitchenCut(axis[0])
      caption=name+' · разрез'
      info=axis.map(o=>fLink(kitchenSectionNode(unit,o))).join('')+
        fLabel('Разрез от фасада',tip)+fLabel('Верх',middle+' '+high)+fLabel('Низ',lower)
    }else{
      svg=kitchenTop(s.plane,s.access)
      caption=kitchenPlanes[s.plane][0]+' · окно слева'
      info=fLabel('Вид сверху',kitchenPlanes[s.plane][3])
      if(!s.plane){
        const [title,note]=fAccess[s.access]
        info+=fButtons('access',Object.entries(fAccess).map(([key,[label]])=>[key,label]),s.access)+
          fLabel(title,note)+fLabel('До угла стола при открывании',[['Духовка',2],['Корзина',3],['ПММ',4]].map(([n,i])=>n+' — '+mm(tableClearance06(i).flat)+' мм').join('. ')+'.')
        const k={cargo:'kGap',column:'cab',micro:'micro06'}[s.access]||s.access
        locate=objects.find(o=>o.room===4&&o.kind===k&&(k!=='cab'||!o.box[2]))||m.target
      }else{
        const slice=kitchenSlice(modules,s.plane)
        const items=new Set(slice.flatMap(o=>o.bodies.map(b=>b.item)))
        info+=[...items].map(item=>fLink(catalog.byItem.get(item))).join('')
        locate=slice[0].bodies[0].item
      }
    }
  }else{
    const views=s.tab==='views'
    controls=pick+(views?fOptions('camera','Точка обзора',kitchenCameras.map(c=>c[0]),s.camera):'')
    const drawers=m.drawers.map((drawer,i)=>[i,drawer.name])
    if(m.target.kind==='kGap')drawers.push([-2,'Корзины ПММ'])
    if(drawers.length)controls+=fButtons('box',[[-1,'Закрыть'],...drawers],s.opened?.cargo?-2:m.drawers.indexOf(s.opened))
    controls+=fButton('data-extra="empty"',s.empty?'Показать вещи':'Без наполнения',null,s.empty)
    const space=m.spaces[s.place]
    if(views||s.opened){
      const opened=s.opened?{...s.opened,travel:Math.round(s.opened.travel*s.progress)}:null
      svg=kitchenDrawing(modules,{projection:'view',camera:views?s.camera:1,active:m.id,opened,empty:s.empty})
    }else{
      const overlay=modules.map(({box:[x,,z,X,,Z]},i)=>R(4960-X+6,2550-Z+6,X-x-12,Z-z-12,'transparent',12,i===s.module?'#186453':'none',10)
        .replace('<rect','<rect data-module="'+i+'"'+(i===s.module?' class="chosen"':''))).join('')
      const active=space?R(4960-space.box[3],2550-space.box[5],space.box[3]-space.box[0],space.box[5]-space.box[2],'#24745b15',4,'#147863',10):''
      svg=kitchenSvg('-65 -55 5090 2930','Наполнение кухни',kitchenInside(modules,s.empty)+active+overlay)
    }
    caption=(views?kitchenCameras[s.camera][0]:'Хранение')+' · '+current.name
    info=fLink(current,'Чертёж · '+current.name)
    if(views)info+='<div class="fMini">'+kitchenGuide(s.camera)+'</div><p>1 · Мойка　2 · Вытяжка<br>3 · Пенал СВЧ　4 · Холодильник</p>'
    if(s.opened)info+=fLabel('Выдвижение · '+Math.round(s.opened.travel*s.progress)+' мм',s.opened.cargo?'Два яруса движутся вместе.':'Передний борт условно снижен, чтобы показать содержимое. Направляющие занимают по '+runner06+' мм с каждой стороны.')
    if(!views&&space&&!s.opened?.cargo){
      const spaces=m.spaces.map((p,i)=>[i,p.parts?p.name:'Полка '+(i+1)])
      info+='<h4>Проверка вместимости</h4>'+fButtons('place',spaces,s.place)+'<div class="fSample">'+kitchenSample(space,s.empty)+'</div>'
      if(space.parts)info+=fLink([...catalog.nodes.values()].find(n=>n.load===space),'Разобрать ящик')
      locate=m.bodies.find(o=>o.box[2]<=space.box[2]&&o.box[5]>=space.box[5]&&o.kind!=='mwBoard')?.item||m.target
    }
    const guide=furnitureGuide(current)
    info+=fLabel('Назначение',guide.why)+fLabel('Что проверить',guide.check)
  }
  return {svg,controls,caption,info,locate}
}

function hallContext({state:s,catalog}){
  let svg,controls='',caption,info=''
  const views=s.tab==='views',robot=s.tab==='robot'
  const item=name=>objects.find(o=>o.name===name)
  let locate=item('Встроенный шкаф · верхняя одежда')
  if(robot){
    controls=fButtons('points',[[false,'Выезд робота'],[true,'Подключения']],!!s.points)
    svg=entryMap(objects,s.points)
    locate=item('Станция робота')
    caption=s.points?'Подключения':'От станции в кухню'
    info=fLink(catalog.byItem.get(locate),'Чертёж станции')
    if(s.points)info+=entryPoints.map(([n,label,,,edge],i)=>fLabel((i+1)+' · '+label,'Высота от пола '+mm(pointHeight(item(n).box,edge))+' мм.')).join('')
    else info+=fLabel('Выезд в кухню','Перед базой нет порога. Робот проходит мимо коврика. Не выдвигать секцию пылесоса на его пути.')+fLabel('До заказа','Проверить ширину станции, место для разъёма и подъёма крышки. Сверить подход к бакам.')
    info+=fLabel('Доступ к С3','Выдвинуть базу. Снять узкий экран и щеку, выше вынуть ящики и съёмную спинку. Правая опора остаётся на полу.')
  }else{
    if(views)controls=fOptions('camera','Точка обзора',hallViews.map(row=>row[0]),s.camera)
    const drawer=views&&s.camera===2?0:s.drawer
    if(!views||s.camera!==2){
      controls+=fButtons('drawer',[[0,'Закрыть'],[3,'Уход'],[4,'Робот'],[5,'Мелочи']],drawer)+
        fButton('data-extra="empty"',s.empty?'Показать вещи':'Без наполнения',null,s.empty)
    }
    if(drawer){
      locate=item(fEntryDrawers[drawer])
      const n=catalog.byItem.get(locate),parts=locate.parts.slice(-6)
      const {w,d,h,litres}=drawerSpace(parts)
      info=fLink(n,'Чертёж · '+n.name)+fLabel('Вместимость · '+litres+' л','Для вещей остаётся '+[w,d,h].join(' × ')+' мм. Боковой зазор под направляющие по '+runner06+' мм. Ход '+(drawer===3?540:350)+' мм условный.')
    }
    if(views){
      svg=entryAngle(objects,s.camera,drawer,s.empty)
      caption=hallViews[s.camera][0]
      info+='<div class="fMini">'+entryGuide(s.camera)+'</div>'+hallViews[s.camera][2].map((v,i)=>fLabel((i+1)+' · '+v,'')).join('')
    }else{
      svg=entryFace(true,null,drawer,s.empty)
      caption='Хранение · вход слева'
      const i=s.pair||0,p=shoePlaces06[i]
      info+=fLabel('Обувь · 8 пар','На двух полках и над сушкой шесть пар. Ещё две пары помещаются на поддоне.')+
        fButtons('pair',shoePlaces06.map((place,j)=>[j,['Полка 1','Полка 2','Над сушкой','Сушка'][j]]),i)+
        '<div class="fSample">'+shoeLayout(p)+'</div>'+fLabel('Примерка','Один ботинок 320 × 115 × 132 мм. '+(p.across?'Размещаем поперёк в четыре ряда.':'Ставим две пары рядом носками к стене.'))
    }
    info+=fLabel('Верхняя одежда','Единый пролёт со штангой и двумя створками. Над ним общая антресоль. Полка для шапок в открытой нише снимается для доступа к заднику.')
  }
  return {svg,controls,caption,info,locate}
}

function portContext({state:s,catalog}){
  const item=name=>objects.find(o=>o.name===name)
  let svg,controls='',info='',caption,locate=item('Домик шпица у ТВ')
  if(s.tab==='levels'){
    const [title,...names]=catLevels[s.level]
    controls=fButtons('level',catLevels.map(([n],i)=>[i,(i+1)+' · '+n]),s.level)
    svg=catLevel(objects,s.level);caption='Ярус '+(s.level+1)+' · '+title
    locate=item(names[0])
    info=fLabel(title,locate.note)+names.map(n=>fLink(catalog.byItem.get(item(n)))).join('')
  }else if(s.tab==='views'){
    const [label,,,title,details]=catCameras[s.camera]
    const pins=catLandmarks[s.camera],show=!!pins&&s.pins!==false
    controls=fOptions('camera','Ракурс',catCameras.map(c=>c[0]),s.camera)+(pins?fButton('data-extra="pins"','Ориентиры',null,show):'')
    svg=catAngle(objects,s.camera,show);caption=label
    locate=item(['Домик шпица у ТВ','Кошка · кормовая площадка','Кошка · рубка','Кошка · гамак над домиком','Кошка · окно в полу'][s.camera])
    info='<div class="fMini">'+catGuide(objects,s.camera)+'</div>'+fLabel(title,details)
    if(show)info+=pins.map(([n],i)=>fLink(catalog.byItem.get(item(n)),(i+1)+' · '+n)).join('')
  }else if(s.tab==='route'){
    const decks=catDecks(objects),chosen=decks[s.deck]
    controls='<select aria-label="Участок маршрута" data-extra="deck"><option value="">Весь маршрут</option>'+decks.map((n,i)=>'<option value="'+i+'" '+(s.deck===i?'selected':'')+'>'+esc(n.name)+'</option>').join('')+'</select>'
    svg=catMap(objects,chosen);caption='План переходов'
    locate=chosen||item('Кошка · окно в полу')
    info=fLabel(locate.name,locate.note)+fLabel('Путь к спальне','От рубки идёт прямая ветка и петля с окном над зеркалом. Жёлтым показаны плафоны, зелёным — открывание створок. Сверить наличники и положение светильников.')
  }else{
    const cabin=s.tab==='cabin'
    caption=cabin?'Укрытие над роутером':'Вдоль стены'
    if(cabin)locate=item('Кошка · рубка')
    svg=cabin?catCabin(objects):catTower(objects)
    info=fLabel(caption,locate.note)+fLabel('Обслуживание',cabin?'Съёмная лицевая часть с иллюминаторами. Для уборки снять панель и вынуть коврик с торца.':'Проверить устойчивость опор, зазор до наличника и возможность снять ткань гамака.')
  }
  return {svg,controls,caption,info:info+fLink(catalog.byItem.get(locate),'Чертёж объекта'),locate}
}
