'use strict'

const fLights={'Готовка':[100,100,100],'Кофе':[100,0,0],'Вечер':[20,0,20],'Выключить':[0,0,0]}
const fAccess={
  all:['Все контуры','Открывайте приборы по очереди. Контуры показывают расчётный вылет, реальные дверцы проверьте по паспортам.'],
  oven:['Духовка','Дверца откидывается на 550 мм. Перед духовкой нет стола. Проверить место для загрузки противня сбоку.'],
  dish:['ПММ','При вылете дверцы 600 мм до угла стола по диагонали 751 мм. Проверить загрузку сбоку.'],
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
      s.opened=+value===-1?null:+value===-2?{cargo:current,travel:catalog.kitchen.travel.cargo}:current.drawers[+value]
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
    function row(kind,count,w,d,heights,left=x,right=X,front=y,back=Y){
      const gap=(right-left-count*w)/(count+1)
      for(let i=0;i<count;i++){
        const a=left+gap+(w+gap)*i,b=(front+back-d)/2
        const h=heights[i%heights.length],low=kind==='coat'?(z+Z)/2-h:Z
        loads.push({kind,box:[a,b,low,a+w,b+d,low+h],part})
      }
    }
    if(part.kind==='rod')row('coat',5,110,490,[1130,960,1190,1060,930])
    if(part.kind!=='shelf'&&part.key!=='base')continue
    if(part.parent.kind==='rail')row('bin',2,270,250,[100])
    else if(part.parent.box[5]===unit.box[5]){
      const {opening,rightOpening,track,rear}=loftLeaves(part.parent,'slide',0)
      row('bin',2,300,510,[285],x,x+opening,track[3],rear)
      row('bin',2,300,510,[285],X-rightOpening,X,track[3],rear)
    }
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

// Примерка одной створки. Ось условно на верхней лицевой кромке, реальный ход задаёт подъёмник.
function loftLift(loft,angle){
  const [,front,bottom,,,top]=loft.box
  const t=furnitureSize(loft.children.find(p=>p.hinge))[1]
  const gap=10,length=top-bottom-gap-2,a=angle*Math.PI/180
  const end=front-length*Math.sin(a),down=gap+length*Math.cos(a)
  const edge=top-Math.max(gap,down)-t*Math.sin(a)
  const base=loft.children.find(p=>p.key==='base').box[5]
  const lid=loft.children.find(p=>p.key==='lid').box[2]
  const reach=front-end-Math.min(0,t*Math.cos(a))
  return {front,top,t,gap,length,end,down,edge,base,lid,reach,hit:down<0}
}

// В плане u идёт вправо по фасаду, вылет — в коридор. Для книжки показаны оси без толщины пакета.
function loftLeaves(loft,mode,value){
  const {w,h,world,local}=furnitureFrame(loft.box,loft.side),seam=loft.box[3]-corridorSplit
  if(mode==='slide'){
    const parts=furnitureLeaves(loft)
    const [left,right]=parts.filter(p=>p.kind==='slide')
    const [start,front,,end,depth]=local(parts.find(p=>p.key==='lowerTrack').box)
    const [,,z,,,Z]=local(left.box)
    function axis(part,shift){
      const [u,v,,U,V]=local(part.box),y=-(v+V)/2
      return [[u+shift,y],[U+shift,y]]
    }
    const a=axis(left,left.shift*Math.max(0,value)/100),b=axis(right,right.shift*Math.min(0,value)/100)
    return {leaves:[b,a],from:value>0?start:b[1][0],to:value>0?Math.min(a[0][0],b[0][0]):end,
      reach:0,opening:local(right.box)[0]-start,rightOpening:right.shift,track:[start,front,end,depth],
      rear:local(parts.find(p=>p.kind==='back').box)[1],top:h-Z,height:Z-z}
  }
  const [start,,,end]=local(loft.children.find(p=>p.key==='base').box)
  const a=value*Math.PI/180
  if(mode==='fold'){
    const reach=(w-seam)*Math.sin(a),joint=w-(w-seam)*Math.cos(a)
    const free=joint-Math.sqrt(seam**2-reach**2)
    return {leaves:[[[free,0],[joint,reach]],[[joint,reach],[w,0]]],from:start,to:Math.max(start,free),reach}
  }
  const leaves=[[0,seam],[seam,w]].map(([u,U],i)=>{
    const hinge=i?'right':'left',box=world([u,0,2,U,16,h-10])
    const {corners}=furnitureHinge({box,side:loft.side,hinge},value)
    return [0,1].map(j=>[u+(corners[j][0]+corners[3-j][0])/2,-(corners[j][1]+corners[3-j][1])/2])
  })
  const from=Math.max(start,leaves[0][1][0]+8*Math.sin(a))
  return {leaves,from,to:Math.max(from,Math.min(end,leaves[1][0][0]-8*Math.sin(a))),reach:leaves[0][1][1]+8*Math.cos(a)}
}

function openLoftStudy(back,mode='slide',hall=false){
  const catalog=furnitureCatalog(),unit=catalog.nodes.get(hall?'entry':'corridor')
  const loft=hall?catalog.nodes.get('entry/loft'):unit.children.find(p=>p.item?.sliding)
  const [w,d,h]=furnitureSize(loft),seam=loft.box[3]-(hall?5780:corridorSplit)
  const [x,y,z,X,Y,Z]=catalog.items.find(o=>o.name===(hall?'Плафон 10':'Плафон 9')).box
  const positions=hall?entryLoftBins06:corridorLoad(unit).filter(b=>b.part.parent===loft).map(b=>b.box)
  const [,,low,,,high]=positions[0]
  const variants=hall?{slide:'Купе'}:{slide:'Купе',lift:'Общий подъём',fold:'Книжка',swing:'Распашные'}
  const {root,find,canvas,caption,fit}=openStudy((hall?'Прихожая':'Коридор')+' · антресоль',{
    kind:'loftStudy',back,
    views:hall?'':Object.entries(variants).map(([id,label])=>fButton('data-loft="'+id+'"',label,null,mode===id)).join(''),
    board:'<div class="fTune"><label><span></span><input type="range"><output></output></label>'+
      '<button data-lift="0">Закрыть</button><button data-lift="2"></button></div>',
    side:'<div class="fSideBody"><div class="fStats"></div><p role="status"></p><div data-description></div>'+
      fButton('data-cabinet','Шкаф в текущем проекте','axon')+'</div>'
  })
  const slider=find('input[type=range]'),ink='#344f52',teal='#146858',red='#ad402d'
  const box=(a,b,W,H,c)=>R(a,b,W,H,c,3,ink,4)
  const title=(a,b,label,c=ink)=>T(a,b,label,58,c,600)
  let presets
  function select(key){
    mode=key
    const lift=mode==='lift',slide=mode==='slide'
    for(const b of root.querySelectorAll('[data-loft]'))b.setAttribute('aria-pressed',b.dataset.loft===mode)
    slider.min=slide?-100:0
    slider.max=slide?100:lift?107:90
    slider.value=slide?100:lift?85:90
    slider.setAttribute('aria-label',slide?'Сдвиг фасадов':lift?'Угол подъёма':'Угол открывания')
    find('.fTune label span').textContent=slide?'Сдвиг':lift?'Подъём':'Угол'
    find('.fTune [data-lift="2"]').textContent=slide?'Сменить сторону':lift?'Поднять':'Открыть'
    presets=slide?[0,-100,100]:lift?[0,75,85,90,107]:[0,45,90]
    find('#study-tools').querySelectorAll('[data-lift]').forEach(b=>b.remove())
    find('#study-tools').insertAdjacentHTML('beforeend',studyButtons('lift',slide?['Закрыто','Доступ справа','Доступ слева']:
      presets.map(n=>n===0?'Закрыто':n===107?'107° · проверить потолок':n+'°')))
    find('[data-description]').innerHTML={
      lift:fLabel('Одна дверца','Два фасада на общей раме или одно полотно со швом. Боковые механические подъёмники подбирают по весу сборки.')+
        fLabel('Как закрыть','На 85° край выше 2,48 м. Для редкого доступа можно предусмотреть ручку под съёмный крючок. Если пользуетесь ступенькой для коробов, проверьте, достаёте ли с неё до ручки.')+
        fLabel('До заказа','Ось условная. Приняты толщина 16 мм, зазоры сверху 10 мм и снизу 2 мм. Проверить ограничитель угла, потолок и место под рычаги по бокам.'),
      fold:fLabel('Одна складная дверь','Тянем за свободный край. Два фасада складываются к постирочной, ручка остаётся внизу дверцы. Каретка удерживает край на направляющей.')+
        fLabel('Ограничение','Показаны оси без толщины петель. Из-за разницы плеч 695 и 690 мм остаётся клин. Система WingLine L для таких широких и низких створок не подходит. Другой механизм пока не подобран.'),
      swing:fLabel('Две отдельные створки','Открывать за нижние кромки от центра к стенам. Для одного короба достаточно открыть свою сторону. На схеме показан одновременный ход.')+
        fLabel('До заказа','Проверить допустимую ширину полотна для петель, доборы у стен и наличник санузла. До верха проёма номинально 10 мм. Дверь санузла держать закрытой.'),
      slide:fLabel('Вкладные фасады · эскиз',hall?
        'Проём 1 658 × 368 мм. Две створки 829 и 854 мм высотой 329 мм перекрывают оба отсека. Доступ слева 804 мм, справа 779 мм.':
        'Проём 1 353 × 408 мм. Створки 679 и 699 мм высотой 369 мм. Стык над границей секций. Доступ слева 654 мм, справа 624 мм.')+
        fLabel('Хранение',hall?'За профилями остаётся 464 мм над одеждой и 280 мм над нишей. Для доступа к С3 освободить отсек и снять створки. Проверить, придётся ли снимать профили для выноса задника.':
          'За профилями остаётся 558 мм для коробов глубиной 510 мм. Перед выкатом лотка закрыть шкаф и дверь санузла.')+
        fLabel('До покупки','Профили занимают условно 100 мм. Нахлёст 25 мм, для захвата задней створки оставлено 50 мм. Проверить упоры, защиту от схода и вынос коробов над нижним рельсом.')
    }[mode]+fLabel('Высота','Низ антресоли на 2,11 м. Примерить захват и вынос коробов по месту.')
    draw()
    fit()
  }
  const bin=(left,width,H=high)=>box(left,loft.box[5]-H,width,H-low,'#ead3b1')+
    R(left+width/2-41,loft.box[5]-H+50,82,30,'#fff9ed',5,ink,3)
  const face=()=>box(0,0,w,h,'#e1d7c8')+positions.map(([a,,,b,,H])=>bin(a,b-a,H)).join('')+
    box(0,h,w,115,'#d7e9e1')+L('M'+seam+' '+h+'v115',ink,5)+
    (hall?'':[seam/2,(w+seam)/2].map(a=>L('M'+a+' '+h+'v115',ink,3)).join(''))
  function stats(values){
    find('.fStats').innerHTML=values.map(([label,n])=>'<div><small>'+label+'</small><b>'+mm(n)+'</b></div>').join('')
  }
  function drawLeaves(value){
    const {leaves,from,to,reach,track,top=10,height=h-12}=loftLeaves(loft,mode,value)
    const slide=mode==='slide',origin=hall?2200:0,front=loft.box[1]-origin
    const count=positions.filter(([a,,,b])=>a>=from&&b<=to).length
    const status=(slide?'По ширине проходит · ':'Прямой вынос · ')+count+' из '+positions.length
    const colors=slide?['#68a896','#b5d9d0']:['#b5d9d0','#68a896']
    const flaps=leaves.map(([[a],[b]],i)=>{
      if(slide)return box(a,top,b-a,height,colors[i])+R(i?a+15:b-35,top+height-98,20,76,teal,9,'none')
      const width=Math.max(4,b-a),grip=mode==='fold'?a+width*.08:i?b-width*.08:a+width*.08
      const handle=mode==='swing'?a+b-grip:grip
      return box(a,top,width,height,colors[i])+(mode==='fold'&&i?'':R(handle-width*.06,top+height-41,width*.12,16,teal,5,'none'))
    }).join('')
    const plan=box(0,0,w,front,'#fffdf6')+(hall?
      box(0,front,w-seam,396,'#e1d7c8')+box(w-seam,front,seam,d,'#e1d7c8')+box(w-seam-16,front+100,16,296,'#967f64'):
      box(0,front,w,d,'#e1d7c8'))+
      (slide?box(w-track[2],front+track[1],track[2]-track[0],track[3]-track[1],'#fff3dd'):'')+
      positions.map(([a,b,,A,B])=>box(w-A,front+b,A-a,B-b,'#ead3b1')).join('')+
      C((x+X)/2-loft.box[0],(y+Y)/2-origin,(X-x)/2,'#ffdd8c',ink,5)+
      title((x+X)/2-loft.box[0],(y+Y)/2-origin+18,hall?'№ 10':'№ 9')+
      leaves.map(([[a,b],[A,B]],i)=>{
        const line=`M${w-a} ${front-b}L${w-A} ${front-B}`
        return L(line,ink,20)+L(line,colors[i],14)+C(w-a,front-b,15,teal,'white',3)
      }).join('')+
      (to>from?L(`M${w-to} ${front+(slide?track[3]+10:63)}H${w-from}`,teal,10,'none','24 10'):'')
    const heading=variants[mode]+' · '+find('output').textContent
    canvas.innerHTML=kitchenSvg(hall?'-80 -660 1850 3350':slide?'-80 -660 1545 3535':'-80 -155 1545 3030',heading+' · '+status,
      title(w/2,-50,hall?'Вид от постирочной':'Вид от спальни')+face()+flaps+
      title(w/2,700,hall?'План · С3 слева':'План · постирочная слева')+'<g transform="translate(0 765)">'+plan+'</g>'+
      title(w/2,hall?2630:2825,status,mode==='fold'?'#96551a':teal))
    stats([['Вылет, мм',reach],['Проём, мм',to-from],['Короба',count]])
    find('[role=status]').textContent=(mode==='fold'&&value===90?'Крайний короб нужно сдвинуть перед выносом. ':'')+
      'Пунктир показывает свободный проём, жёлтый круг — плафон. '+(slide?'Створки движутся внутри корпуса.':'Вылет на высоте антресоли не сужает проход у пола (1 250 мм).')
    caption.textContent='Эскиз · '+heading+' · '+status
    root.dataset.figure=caption.textContent
  }
  function draw(){
    const angle=slider.valueAsNumber
    find('output').textContent=angle+(mode==='slide'?'%':'°')
    if(mode!=='lift')return drawLeaves(angle)
    const {front,top,t,gap,length,end,down,edge,base,lid,reach,hit}=loftLift(loft,angle)
    const room=Math.max(0,Math.min(edge,lid)-base),margin=room-(high-low)
    const status=hit?'Дверца пересекает потолок':margin<0?'Короб пока не проходит':'Запас над коробом · '+mm(margin)+' мм'
    const color=hit?red:margin<0?'#96551a':teal
    const panel=hit?'#f9ac91':'#98cdba'
    const height=Math.abs(down-gap)+t*Math.sin(angle*Math.PI/180)
    const flap=box(2,Math.min(gap,down),w-4,height,panel)+L('M'+seam+' '+Math.min(gap,down)+'v'+height,ink,5)
    const side=box(front+t,0,d-t,h,'#e8dcc7')+box(front+t,top-lid,d-2*t,lid-base,'#fffaf1')+
      box(front,h,d,115,'#d7e9e1')+bin(front+positions[0][1],positions[0][4]-positions[0][1])+
      L('M0 0H'+(front+d),ink,9)+box(y,top-Z,Y-y,Z-z,'#ffd587')+
      title((y+Y)/2,top-z+84,'Плафон 9')+title(288,-40,'Потолок')+
      L(`M${front} ${gap+length}A${length} ${length} 0 0 1 ${front-length} ${gap}`,'#8c9b98',5,'none','18 13')+
      `<g transform="translate(${front} ${gap}) rotate(${angle})">`+R(0,0,t,length,panel,0,hit?red:teal,7)+'</g>'+
      C(front,gap,15,teal,'#fff',4)+C(end,down,12,hit?red:teal,'#fff',3)
    canvas.innerHTML=kitchenSvg('-55 -270 2050 1870','Примерка антресоли · '+angle+'° · '+status,
      title(970,-155,'От спальни · общий подъём')+
      `<g transform="translate(${970-w/2} 25)">`+face()+flap+'</g>'+
      title(970,748,'Сбоку · '+angle+'°')+'<g transform="translate(0 890)">'+side+'</g>'+
      title(970,1555,status,color))
    stats([['Вылет, мм',reach],['Низ от пола, мм',edge],['Просвет, мм',room]])
    find('[role=status]').textContent=hit?'Ограничьте угол подъёма. Проверять с реальным механизмом.':
      'Короб высотой '+mm(high-low)+' мм. '+(margin<0?'Для выноса не хватает '+mm(-margin):'Запас по высоте '+mm(margin))+' мм. До плафона по горизонтали '+mm(front-reach-Y)+' мм.'
    caption.textContent='Эскиз · '+angle+'° · '+status
    root.dataset.figure=caption.textContent
  }
  slider.oninput=draw
  root.onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    if('cabinet' in b.dataset)return back?back():openFurniture(loft.id)
    if(b.dataset.loft)return select(b.dataset.loft)
    if('lift' in b.dataset){
      const flip=mode==='slide'&&b.closest('.fTune')&&b.dataset.lift==='2'&&slider.valueAsNumber>0
      slider.value=flip?-100:presets[b.dataset.lift]
      draw()
    }
  }
  select(mode)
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
    room.pose=pose
    const selected=room.items.indexOf(target),plan=s.roomView==='plan'
    const focus=catalog.nodes.get(s.roomFocus)
    const selectedNode=focus||target
    const title=floorLevel(selectedNode.box)+' · '+selectedNode.name+' · '+room.name
    const high=(pose?.box||target.box)[2]>=1350
    const controls=fButtons('roomView',[['plan','План'],['axon','Объём'],['wall','Стены']],s.roomView)+
      (plan?'':fOptions('turn','Направление',s.roomView==='wall'?['Верхняя стена','Правая стена','Нижняя стена','Левая стена']:['Справа снизу','Слева снизу','Слева сверху','Справа сверху'],s.turn))
    const platform=pose?.changes.find(c=>c.part.kind==='platform')
    if(platform)pose.clearance=corridorClearance(room,unit,pose.changes)
    // При повторном нажатии верхний ярус не должен перекрывать выбранный предмет.
    if(!focus||!plan)ctx.roomLevel=plan&&(!pose||pose.changes.length<2)?(platform?3:high?1:0):2
    const level=ctx.roomLevel??2
    const svg=roomDrawing(room,{selected,focus:s.roomFocus,level,view:s.roomView,turn:s.turn,dims:false,open:s.open})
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

// Все виды рабочего гарнитура используют одни и те же узлы, в том числе при открывании.
function kitchenElevation(unit,modules,s,lighting){
  const views=s.tab==='views',storage=s.tab==='storage',angled=views||storage&&s.opened
  const camera=furnitureProjection(angled?{yaw:views?[-34,4,34][s.camera]:-26,pitch:18}:{projection:'front'})
  const scene=furnitureScene(unit,{open:storage,travel:lighting?'':s.travel,progress:s.progress})
  const {point}=camera,{frame,extent}=scene
  const corners=furnitureCorners(extent).map(point)
  const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1])
  const left=Math.min(...xs),top=Math.min(...ys),right=Math.max(...xs),bottom=Math.max(...ys)
  if(!lighting&&!s.empty){
    for(const m of modules){
      const branch=kitchenSectionNode(unit,m)
      for(const space of m.spaces){
        if(!storage&&space!==s.opened)continue
        const [l,f,z]=frame.local(space.box)
        const front=f-(space===s.opened?s.opened.travel*s.progress:0)
        for(const [u,v,w,d,h] of kitchenLoad(space).items){
          const box=[l+u,front+v,z,l+u+w,front+v+d,z+h]
          const node={...branch,box:frame.world(box),kind:'tray'}
          scene.solids.push({node,branch,box,section:-1})
        }
      }
    }
  }
  let body=furniturePaint(scene,camera,94,4,'fx'+(++furnitureSerial))
  if(lighting){
    const {drinks,hood,prep,kTop}=lighting
    const [start,,,end,,counter]=frame.local(kTop)
    body+='<defs><linearGradient id="taskBeam" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff6bd"/><stop offset="1" stop-color="#ffd478" stop-opacity=".5"/></linearGradient></defs>'+
      R(left,top,right-left,bottom-top,Math.max(...s.lights)<50?'#142337aa':'#14233744',0,'none')
    for(const [i,box] of [drinks,hood,prep].entries()){
      const [x,,z,X]=frame.local(box),power=s.lights[i]
      if(power)body+='<g opacity="'+(.32+power*.006)+'">'+
        L('M'+x+' '+(-z)+'H'+X+'L'+Math.min(end,X+110)+' '+(-counter)+'H'+Math.max(start,x-110)+'Z','none',0,'url(#taskBeam)')+'</g>'
      body+=R(x+12,-z-28,X-x-24,28,power?'#ffde7b':'#819097',4,ink,3)
    }
  }else{
    for(const [i,m] of modules.entries()){
      const [x,y,z,X,,Z]=frame.local(m.box)
      const outline=[[x,y,z],[X,y,z],[X,y,Z],[x,y,Z]].map(point)
      const attr=views?'data-block="'+m.id+'"':'data-module="'+i+'"'
      const active=i===s.module?' class="chosen" stroke="#126e61" stroke-width="12"':''
      body+='<polygon '+attr+active+' points="'+outline.join(' ')+'" fill="transparent"/>'
    }
    const chosen=modules[s.module].spaces[s.place]
    if(storage&&chosen&&!s.opened){
      const [x,,z,X,,Z]=frame.local(chosen.box)
      body+=R(x,-Z,X-x,Z-z,'#24745b15',4,'#147863',9).replace('<rect','<rect pointer-events="none"')
    }
  }
  return kitchenSvg([left-90,top-90,right-left+180,bottom-top+180].join(' '),s.tab==='lighting'?'Освещение кухни':views?'Кухонный гарнитур':'Наполнение кухни',body)
}

function kitchenAccessSheet(unit,s,draft){
  const {room,parts:p}=draft
  const ranges=[[0,p.kTop[2]],[500,500],[p.kTop[2],p.coffee06[5]],[1650,1650],[2300,2300]]
  const [lo,hi]=ranges[s.plane]
  const scene=furnitureScene(unit,{projection:'top'})
  scene.solids=scene.solids.filter(o=>slice([o.box],lo,hi).length)
  let body=R(0,900,4960,3060,paper,0,ink,14)
  for(const o of room.filter(o=>o.room===4&&['table','pairSeat','endSeat','double','backrest','round','radiator'].includes(o.kind)))
    for(const [x,y,,X,Y] of o.parts)if(Y>900)body+=R(x,Math.max(y,900),X-x,Y-Math.max(y,900),o.kind==='table'?wood:'#e3ece9',8,ink,5)
  body+='<g transform="translate('+unit.box[0]+' '+unit.box[4]+')">'+
    furniturePaint(scene,furnitureProjection({projection:'top'}),90,5,'fx'+(++furnitureSerial))+'</g>'
  if(!s.plane)body+=kitchenDraftAccess(draft,s.access)
  return kitchenSvg('-80 820 5120 3220',kitchenPlanes[s.plane][0],body)
}

function kitchenDraftAccess({parts:p,access},only='all',lo=0,hi=2550){
  const show=(key,b)=>(only==='all'||only===key)&&slice([b],lo,hi).length
  const color='#a4512d'
  let body=''
  for(const [key,id] of [['oven','ovenFace'],['dish','dish'],['cargo','cargo'],['column','bottom']]){
    const b=access(id),[x,y,,X,Y]=b
    if(show(key,b))body+=L('M'+x+' '+Y+'V'+y+'H'+X+'V'+Y,color,10,'#b86c3914','28 16')+
      T((x+X)/2,(Y+y)/2+30,Y-y,84,color,600)
  }
  for(const [key,box,w] of [['fridge',p.fridge,p.fridge[3]-p.fridge[0]],['micro',p.face,-480]]){
    const r=Math.abs(w),x=w<0?box[3]:box[0],y=box[1]
    if(show(key,box))body+=L('M'+(x+w)+' '+y+'a'+r+' '+r+' 0 0 '+(w<0?1:0)+' '+(-w)+' -'+r+'V'+y,color,11,'none','28 16')
  }
  return body
}

function kitchenContext({state:s,catalog,unit}){
  const draft=catalog.kitchen,p=draft.parts
  const modules=catalog.modules,m=modules[s.module],current=kitchenSectionNode(unit,m)
  const pick=fOptions('module','Секция кухни',modules.map(o=>kitchenSectionNode(unit,o).name),s.module)
  let svg,controls='',info='',caption='',locate=m.target
  if(s.tab==='lighting'){
    const preset=Object.keys(fLights).find(k=>fLights[k].every((v,i)=>v===s.lights[i]))
    controls=fButtons('scene',Object.keys(fLights).map(k=>[k,k]),preset)
    svg=kitchenElevation(unit,modules,s,p)
    caption='Свет · '+(preset||'Свой сценарий')
    info=fLabel('Управление светом','Нажмите на группу, чтобы включить или погасить её отдельно.')+
      ['Напитки','Вытяжка','Подготовка и мойка'].map((n,i)=>fButton('data-extra="lamp" value="'+i+'"',n+' · '+s.lights[i]+'%',null,s.lights[i]>0)).join('')+
      fLabel('Как заложить','Два накладных профиля с рассеивателем под верхом. Оси в 50 мм от фасада, низ на '+mm(p.drinks[2])+' мм. Диммер у пенала, питание в доступном отсеке. Свет плиты включается на вытяжке.')+
      fLabel('Проверка','Пятна показывают группы включения. Яркость, блики и нагрев проверить с реальными приборами.')
    locate=unit.children.find(n=>n.kind==='workLight')?.item||m.target
  }else if(s.tab==='plan'){
    controls=fOptions('plane','Слой кухни',[...kitchenPlanes.map(row=>row[0]),'Вертикальный разрез'],s.plane)
    if(s.plane===5){
      const axis=modules.filter(o=>o.x===m.x)
      controls+=pick
      const cut=100*(m.x+m.w/2-unit.box[0])/(unit.box[3]-unit.box[0])
      svg=furniturePrintSheet(unit,{projection:'side',cut,dims:false})
      caption=current.name+' · разрез'
      info=axis.map(o=>fLink(kitchenSectionNode(unit,o))).join('')+
        fLabel('Разрез от фасада',furnitureGuide(current).check)
    }else{
      svg=kitchenAccessSheet(unit,s,draft)
      caption=kitchenPlanes[s.plane][0]+' · окно слева'
      const table=draft.room.find(o=>o.kind==='table')
      const note=kitchenPlanes[s.plane][1]
      info=fLabel('Вид сверху',note)
      if(!s.plane){
        const [title,description]=fAccess[s.access]
        info+=fButtons('access',Object.entries(fAccess).map(([key,[label]])=>[key,label]),s.access)+
          fLabel(title,description)+fLabel('До угла стола при открывании',[['Духовка','ovenFace'],['Корзина','cargo'],['ПММ','dish']].map(([n,id])=>
            n+' — '+mm(gap(table.parts,[draft.access(id)]).flat)+' мм').join('. ')+'.')
        const key={cargo:'kGap',column:'column',micro:'column',oven:'column'}[s.access]||s.access
        locate=modules.find(m=>m.tier===key||m.target.kind===key)?.target||m.target
      }else{
        const z=[0,500,p.kTop[5],1650,2300][s.plane]
        info+=unit.children.filter(n=>slice([n.box],z,s.plane===2?p.coffee06[5]:z).length).map(n=>fLink(n)).join('')
      }
    }
  }else{
    const views=s.tab==='views'
    controls=pick+(views?fOptions('camera','Точка обзора',kitchenCameras,s.camera):'')
    const drawers=m.drawers.map((drawer,i)=>[i,drawer.name])
    if(m.target.kind==='kGap')drawers.push([-2,'Двухъярусное карго'])
    if(drawers.length)controls+=fButtons('box',[[-1,'Закрыть'],...drawers],s.opened?.cargo?-2:m.drawers.indexOf(s.opened))
    if(!views||s.opened?.parts)controls+=fButton('data-extra="empty"',s.empty?'Показать вещи':'Без наполнения',null,s.empty)
    const space=m.spaces[s.place]
    svg=kitchenElevation(unit,modules,s)
    caption=(views?kitchenCameras[s.camera]:'Хранение')+' · '+current.name
    info=fLink(current,'Чертёж · '+current.name)
    if(s.opened)info+=fLabel('Выдвижение · '+Math.round(s.opened.travel*s.progress)+' мм',s.opened.cargo?'Два яруса движутся вместе.':'Направляющие занимают по '+runner06+' мм с каждой стороны.')
    if(!views&&space&&!s.opened?.cargo){
      const spaces=m.spaces.map((p,i)=>[i,p.parts?p.name:'Полка '+(i+1)])
      info+='<h4>Проверка вместимости</h4>'+fButtons('place',spaces,s.place)+'<div class="fSample">'+kitchenSample(space,s.empty)+'</div>'
      if(space.parts)info+=fLink([...catalog.nodes.values()].find(n=>n.load===space),'Разобрать ящик')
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
      info+=fLink(catalog.nodes.get('entry/loft'),'Антресоль-купе')+
        fLabel('Над одеждой и нишей','Два короба по 330 × 390 × 220 мм слева, один 580 × 240 × 165 мм справа. Для доступа к С3 освободить отсек и снять створки. Проверить, придётся ли снимать профили для выноса задника.')+
        fLabel('Обувь · 8 пар','На двух полках и над сушкой шесть пар. Ещё две пары помещаются на поддоне.')+
        fButtons('pair',shoePlaces06.map((place,j)=>[j,['Полка 1','Полка 2','Над сушкой','Сушка'][j]]),i)+
        '<div class="fSample">'+shoeLayout(p)+'</div>'+fLabel('Примерка','Один ботинок 320 × 115 × 132 мм. '+(p.across?'Размещаем поперёк в четыре ряда.':'Ставим две пары рядом носками к стене.'))
    }
    info+=fLabel('Верхняя одежда','Под антресолью открытая секция со штангой. На дне над обувницей лежит съёмный моющийся коврик. Полка для шапок в соседней нише снимается для доступа к заднику.')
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
