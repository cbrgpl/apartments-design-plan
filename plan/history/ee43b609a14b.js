'use strict'

// Модули в порядке взгляда из комнаты. На плане ось X идёт в обратную сторону.
function kitchenModules(plan=objects){
  const fridge=bounds(plan.find(o=>o.kind==='fridge'&&o.room===4).parts)
  const column=bounds(microwave06.sides)
  return [...kitchen06.slice().reverse(),[column[0],column[3]-column[0],'Пенал СВЧ'],
    [fridge[0],fridge[3]-fridge[0],'Холодильник']].map(([x,w,name])=>({
    id:String(x),x,w,name:name==='300'?'Для ПММ':name,
    index:kitchen06.findIndex(k=>k[0]===x)
  }))
}

// Внутренние полки и посуда показаны условно, габариты корпусов взяты из плана.
function kitchenInside(modules,empty=false){
  const line='#725944',edge='#c19b70',blue='#496b73',sand='#f3d6b2',cream='#fffaf2'
  const box=(x,y,w,h,fill=cream,r=3,stroke=line)=>R(x,y,w,h,fill,r,stroke,5)
  const path=(d,c=blue)=>L(d,c,8)
  const plate=(x,y)=>seq(5,i=>box(x+35,y-26*(i+1),206,23,'#eff7f9',11,blue))
  const cup=(x,y,i)=>path(`M${x+87} ${y-86}h23a26 26 0 0 1 0 52h-23`)+box(x,y-111,96,111,i%2?'#b3ceca':'#f1bd93',18,blue)
  const jar=(x,y,h,i)=>box(x,y-h,88,h,i%2?'#e4ab78':'#b6cfc8',14)+box(x+6,y-h-15,76,22,'#846849',6)
  const pan=(x,y,i)=>box(x,y-133,303,131,i?'#b5cecb':'#e0b591',25,blue)+
    path(`M${x-38} ${y-94}h42m295 0h${i?132:45}M${x-8} ${y-133}h320m-175 -2v-23h43v23`)
  const bin=(x,y,w)=>box(x,y-157,w,155,sand,10)+box(x+w/2-46,y-122,92,31,cream,7)
  const shelf=(x,y,w)=>box(x+18,y,w-36,18,edge)
  const open=(x,y,w,h)=>box(x,y,w,h,sand)+box(x+15,y+15,w-30,h-30)
  function rack(x,w,i,y){
    if(i===0)return seq(3,j=>cup(x+52+j*172,y,j))
    if(i===4)return plate(x+11,y)+plate(x+288,y)
    if(i===5)return seq(9,j=>box(x+48+56*j,y-192,33,184,'#e3eef2',16,blue))+box(x+26,y-22,w-52,20,'#94b8ba')
    return seq(i===3?2:4,j=>jar(x+43+124*j,y,116+46*(j%3),j))
  }
  let out=kitchenFace()
  for(const {x:X,w,index:i} of modules){
    const x=4960-X-w
    if(i<0||i===2)continue
    out+=open(x,0,w,1070)+kitchenShelves06().map(z=>shelf(x,2550-z-18,w)).join('')
    if(!empty)out+=bin(x+32,370,w-64)+rack(x,w,i,710)+rack(x,w,i,1053)
    if(i===4)continue
    out+=open(x,1685,w,865)
    if(i===1)out+=shelf(x,1930,w)+shelf(x,2210,w)
    if(i===0)out+=shelf(x,1885,w)+shelf(x,2090,w)
    if(empty&&i!==5){
      if(i===3)out+=seq(2,j=>box(x+21,1960+j*421,258,50,'#afc9c9',5,blue))
      continue
    }
    if(i===5){
      out+=box(x+63,1701,474,194,'#c7dce1',33,blue)+path(`M${x+300} 1895v108q0 87 95 87h42v-74`)+
        T(x+296,2240,'Сифон',86,blue,600)+T(x+296,2350,'и краны',80,blue)
    }else if(i===3){
      // Единый фасад, обе корзины выезжают одновременно.
      out+=box(x+30,1730,240,716,'#e7eff0',8,blue)+
        box(x+48,1810,136,158,'#ddd2f5',10)+T(x+116,1905,'ПММ',47,blue,700)+
        path(`M${x+224} 1790v174m-28-133h56m-56 30h56m-56 30h56`)+
        box(x+46,2230,121,170,'#f7f9f9',8)+T(x+106,2330,'Соль',43,blue,700)+
        box(x+177,2145,76,255,'#81bcc4',12)+box(x+191,2112,48,37,blue)+
        seq(2,j=>box(x+21,1960+j*421,258,50,'#afc9c9',5,blue))
    }else{
      if(i===1){
        out+=box(x+32,1732,320,145,'#d9e9e5',12,blue)+
          box(x+366,1732,200,145,'#f6dcb1',12,line)+seq(3,j=>{
            const u=x+401+j*64
            return box(u,1749,18,45,line,5)+path(`M${u} 1794v63l22-29v-34Z`)
          })+seq(4,j=>{
          const u=x+78+76*j
          return path(`M${u} 1760v91`,blue)+(j<2?
            path(`M${u-16} 1750v38h32v-38`):C(u,1772,22,'#f9f9ed',blue,6))
        })+pan(x+121,2198,0)+pan(x+79,2526,1)
      }else{
        out+=bin(x+49,1868,502)+bin(x+49,2070,502)
        out+=seq(5,j=>box(x+75+j*98,j<3?2225:2160,36,j<3?280:345,j<3?'#eab47d':'#91b5b4',10))
        out+=seq(6,j=>box(x+40+j*98,2315,11,193,blue,4,blue))
      }
    }
  }
  const x=4960-microwave06.sides[1][3]
  out+=open(x,0,600,930)+kitchenShelves06(true).map(z=>shelf(x,2550-z-18,600)).join('')+(empty?'':bin(x+38,370,524))
  if(!empty)for(const y of [640,910])out+=seq(4,j=>jar(x+50+125*j,y,100+31*j,j))
  out+=open(x,1370,600,1180)
  for(const y of [1760,2160,2530])out+=shelf(x,y,600)+(empty?'':bin(x+48,y,504))
  return out
}

function kitchenSvg(viewBox,label,body){
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+viewBox+'" role="img" aria-label="'+esc(label)+'" font-family="Arial,sans-serif">'+body+'</svg>'
}

function ovenSection(x,y){
  return `<g transform="translate(${x} ${y})">`+R(52,105,475,448,'#243643',18,'#92a6b1',8)+
    L('M78 273H500M78 391H500M12 122V534','#b7cbd5',12)+'</g>'
}
function kitchenCut({x,w,name,index}){
  if(x===microwave06.sides[0][0])return microwaveSection()
  // Вертикальная плоскость проходит через центр модуля, у зоны напитков — через приборы.
  const device=objects.find(o=>o.kind===(index===0?'coffee06':'kettle06'))
  const axis=index===0||index===1?(Math.max(x,device.box[0])+Math.min(x+w,device.box[3]))/2:x+w/2
  const parts=objects.filter(o=>o.room===4&&o.layer!=='custom'&&o.box[1]>=3300&&o.box[0]<=axis&&axis<o.box[3])
    .sort((a,b)=>a.box[2]-b.box[2])
  const labels={kTop:'Столешница',cab:'Шкаф',oven:'Духовка',dish:'ПММ',
    hob:'Панель',...ventilationLabels,fridge:'Холодильник',
    kBase:index===5?'Тумба':name,kettle06:'Чайник',kGap:'Корзины ПММ',coffee06:'Кофемашина',tap:'Смеситель',sink:'Мойка'}
  let out=R(830,25,28,2555,'#d9dfe1',0,'none')+L('M60 2580H882',ink,6)
  const notes=[]
  for(const item of parts){
    const k=item.kind
    if(!labels[k])continue
    const [,y,z,,Y,Z]=item.box, a=y-3130, b=2580-Z, depth=Y-y, height=Z-z
    const fill=k==='kTop'?wood:k==='cab'?paper:item.layer==='tech'?'#536877':
      k==='duct06'?'#c2d4df':item.layer==='water'?'#abd1dc':'#b8d3c9'
    if(k==='tap'){
      out+=L(`M${a+depth-25} ${b+height}v-210q0-90-90-90H${a+15}v60`,'#4a7384',23)
    }else if(k==='kettle06')out+=`<g transform="translate(${a} ${b}) scale(${depth/260} 1)">`+kettleFace()+'</g>'
    else out+=R(a,b,depth,height,fill,3,ink,4)
    if(k==='coffee06')out+=R(a,b+77,84,265,'#283b44',6,ink,4)+R(a,b+232,68,94,paper,9,ink,4)
    if(k==='cab'||k==='kBase'&&index!==5){
      const levels=k==='cab'?kitchenShelves06().map(level=>Z-level-18):index===0?[200,405]:[245,525]
      for(const t of levels)out+=R(a+16,b+t,depth-34,18,'#ecbd85',0,ink,3)
    }
    if(k==='kGap'){
      out+=R(a+36,b+102,495,590,'#e5eeec',6,ink,4)
      for(const t of [315,663])out+=R(a+46,b+t,475,30,'#7daea9',4,ink,3)
    }
    if(k==='kBase'&&index===0)out+=R(a+55,b+485,400,280,'#eab47d',22,ink,5)
    if(k==='kBase'&&index===1)out+=R(a+46,b+125,480,43,wood,7,ink,4)
    if(k==='cab')out+=R(a+42,1100,16,10,'#ffce61',1,'#935c3f',3)
    if(k==='fridge')out+=L('M'+a+' 1790h'+depth,ink,6)
    if(k==='oven'||k==='dish'||k==='fridge')out+=R(a+12,b+18,29,height-36,'#dfe9e9',2,'none')
    if(k==='oven')out+=ovenSection(a,b)
    if(k==='sink')out+=L('M480 1840v65q0 100 110 100H810','#497485',26)+
      L('M330 1680v95q0 65 65 65h195q65 0 65-65v-95',ink,5,'#d1e3e9')
    if(k==='hood06'||k==='duct06')out+=L('M487 '+b+'v'+height+'M615 '+b+'v'+height,ink,5,'none','16 13')
    const size=ventilationLabels[k]?kitchenSize(item.box):''
    notes.push({x:a+depth,y:b+height/2,text:size?labels[k]:labels[k]+' · '+depth+' мм',size,z:Z})
  }
  // Разводим выноски тонких деталей, сохраняя фактические отметки.
  let last=-100
  for(const note of notes.sort((a,b)=>a.y-b.y)){
    const y=Math.max(note.y,last+185,110)
    out+=L('M'+note.x+' '+note.y+' L875 '+note.y+' L960 '+y+' H1010','#718691',4)+
      '<text x="1050" y="'+(y+18)+'" fill="#233849" font-size="65">'+esc(note.text)+'</text>'+
      '<text x="1050" y="'+(y+88)+'" fill="#506b78" font-size="53">'+(note.size?note.size+' · ':'')+'верх +'+mm(note.z)+'</text>'
    last=y
  }
  const depth=parts.find(o=>o.box[2]===0).box
  const a=depth[1]-3130,d=depth[4]-depth[1]
  out+=L(`M${a} 2610v100m0-50h${d}m0-50v100`,ink,5)+T(a+d/2,2780,mm(d)+' мм',68,ink,600)
  return kitchenSvg('0 0 2180 2830','Разрез · '+name,out)
}

const kitchenPlanes=[
  ['Открывание',0,1350,'Условные вылеты дверец и ящиков. Открывайте технику по очереди.'],
  ['Тумбы',500,500,'Срез на высоте 500 мм. Тумбы 560 мм, пенал 600 мм. Резерв техники 590 мм.'],
  ['Столешница',865,1190,'Уровень 865–1 190 мм. Видны мойка, плита и зона напитков.'],
  ['Навесные',1650,1650,'Срез на высоте 1 650 мм. Шкафы 360 мм, вытяжка 400 мм.'],
  ['Над вытяжкой',2300,2300,'Срез на высоте 2 300 мм через те же шкафы и съёмную панель канала. Над холодильником свободно.']
]
function kitchenTop(i,only){
  const [label,low,high]=kitchenPlanes[i]
  const start=i<2?560:2310
  const section=objects.filter(o=>o.room===4&&o.layer!=='custom'&&o.box[4]>1330&&o.box[0]<4960&&o.box[1]>=start)
    .sort((a,b)=>a.box[2]-b.box[2])
  let body=R(0,start,4960,3960-start,'#fffdf9',0,'none')+L('M-20 '+(start+50)+'V3980H4980V3320','#475866',40)
  for(const o of section){
    const parts=slice(o.parts,low,high)
    if(!parts.length)continue
    body+=symbol(o,parts)
    if(i===3&&o.kind==='hood06'){
      const [x,y,,X,Y]=o.box
      body+=R(x+120,y+50,360,116,paper,10,'none')+T((x+X)/2,y+133,'Г '+(Y-y),68,ink,650)
    }
    if(i>=3&&['cab','duct06'].includes(o.kind)){
      const [x,y,,X,Y]=o.box
      const name=o.kind==='duct06'?'Канал':o.name.startsWith('Пенал')?'Пенал':o.name.split(' · ').at(-1)
      body+=T((x+X)/2,(y+Y)/2-8,name,Math.min(76,(X-x)/(name.length*.68)),ink,700)+T((x+X)/2,(y+Y)/2+88,'Г '+(Y-y),59,ink,600)
    }
  }
  if(!i)body+=kitchenAccess(low,high,only)
  return kitchenSvg([-100,start,5160,4100-start].join(' '),label,body)
}

// Справка справа относится только к выбранной секции.
function kitchenInfo({index:i,x}){
  const info=[
    ['Хранение','Внизу разделочные доски и противни стоят на ребре в разных пазах. Два ящика выше свободны для общего хранения.','Кружки над кофемашиной.','Редко используемая посуда.',
      'Над кофемашиной до шкафа 173 мм, до подсветки 163 мм. Нужен доступ к баку и крышке для зёрен. До пенала 50 мм.'],
    ['Ящики','В верхнем ящике вилки и ложки. Рядом отдельная вставка для ножей с пазами под лезвия, ориентир 168 × 480 мм. Ниже кастрюли и сковороды.','Принадлежности для готовки.','Формы и запасные ёмкости.',
      'Чайник в 60 мм от кофемашины. До варочной панели 485 мм. Проверить выход пара и предусмотреть две розетки.'],
    ['Плита и вытяжка','Духовка под варочной панелью.','Вытяжка и выход воздуховода.','Съёмная панель для доступа к каналу.',
      'Между панелью и вытяжкой 654 мм по эскизу. Уточнить высоту по паспортам и проверить трассу канала.'],
    ['Для ПММ','Единая выдвижная корзина с защёлкой от питомцев. Сверху таблетки в закрытой упаковке, отдельно щётка для фильтра и воронка. Снизу соль и ополаскиватель в съёмном поддоне.','Специи под рукой.','Запас специй.',
      'Два яруса за одним фасадом. Для Hettich Cargo IQ plus 300 нужен проём от 262 × 495 × 590 мм. При боковинах 18 мм внутри 264 мм. Запас 2 мм. Проверить направляющие и отступы от духовки.'],
    ['Посудомойка','Ниша для ПММ шириной 600 мм.','Тарелки над посудомойкой.','Запасные чашки.',
      'При вылете дверцы 600 мм до торца стола остаётся 560 мм. Проверьте возможность загрузки сбоку.'],
    ['Мойка','Доступ к сифону, кранам и выводам С3.','Сушка для посуды.','Запасные принадлежности.',
      'Мойка шириной 600 мм примыкает к стене. Проверить вырез и петли у стены по шаблону модели.'],
    ['Пенал СВЧ','Три ящика до опорной полки.','СВЧ на высоте 1 200 мм. Выше закрытый шкаф.','Для редко используемой посуды.',
      'Проём 564 × 400 мм. Боковины 18 мм, полка 20 мм. Резерв сзади 50 мм. Проверить нагрузку, вентиляцию и открывание по паспорту печи.'],
    ['Холодильник','Морозильное отделение условно внизу.','Полки холодильника.','Открыто до потолка, зазор 560 мм.',
      'До радиатора по эскизу 305 мм. Рядом миски шпица. Проверить подход, вентили и допустимое примыкание холодильника к пеналу.']
  ]
  return info[i>=0?i:x===microwave06.sides[0][0]?6:7]
}

// Общую столешницу и пересекающие стык приборы режем только на границе видимых секций.
function kitchenBlocks(plan=objects){
  const items=plan.filter(o=>o.room===4&&o.layer!=='custom'&&
    ['kBase','kTop','kGap','oven','dish','sink','tap','hob','cab','hood06','duct06',
      'micro06','mwBoard','coffee06','kettle06','fridge','workLight'].includes(o.kind))
  return kitchenModules(plan).map(m=>{
    const {x,w,index:i}=m,X=x+w,column=x===microwave06.sides[0][0]
    const bodies=[],spaces=[]
    for(const item of items)for(const [a,y,z,b,Y,Z] of item.parts){
      if(a>=X||b<=x||y<3300)continue
      const box=[Math.max(a,x),y,z,Math.min(b,X),Y,Z]
      bodies.push({box,kind:item.kind,item})
      if(item.kind!=='cab'||!z)continue
      const l=x+18,r=X-18,back=Y-(column?50:18)
      let bottom=column?z:z+18
      for(const top of [...kitchenShelves06(column),Z-18]){
        spaces.push({box:[l,y+16,bottom,r,back,top],name:item.name})
        bottom=top+18
      }
    }
    // В закрытом виде верх — один проём. Внутренние полки нужны только на разрезе и в хранении.
    const opening=spaces.length?{box:bounds(spaces.map(o=>o.box))}:null
    // Деления по фасаду, вкладные короба 16 мм и запас под направляющие по 13 мм — эскиз.
    const cuts=column?[0,390,790,1180]:i===0?[0,460,665,865]:i===1?[0,340,620,865]:[]
    const drawers=cuts.slice(1).map((top,n)=>{
      const parts=drawerBox(x+18,X-18,cuts[n],top,480,column?front06:lowerFront06)
      const {x:a,y,z,w,d,h}=drawerSpace(parts)
      const name=(column?['Запасы','Посуда','Мелочи']:i===0?['Доски','Хранение','Мелочи']:['Сковороды','Кастрюли','Приборы'])[n]
      const drawer={name,travel:450,parts,box:[a,y,z,a+w,y+d,z+h]}
      spaces.push(drawer)
      return drawer
    })
    const box=bounds(bodies.map(b=>b.box))
    return {...m,bodies,spaces,opening,drawers,box,target:bodies.find(b=>b.box[2]===0&&b.kind!=='mwBoard').item}
  })
}

const kitchenCameras=[
  ['От окна',370,2780,1250],['От стола',4150,2430,3150],['От мойки',4650,2770,3690]
]
function kitchenGuide(camera){
  const [name,x,y,target]=kitchenCameras[camera]
  let body=R(0,1000,4960,2960,paper,0,ink,28)
  for(const o of objects.filter(o=>o.room===4&&o.layer!=='custom'&&
    ['table','pairSeat','endSeat','double','backrest','radiator','kBase','dish','oven','kGap','fridge','mwBoard'].includes(o.kind))){
    const z=o.kind==='table'?880:500
    for(const [a,b,,A,B] of slice(o.parts,z,z))if(b>=1000)body+=R(a,b,A-a,B-b,b>=3300?green:wood,5,ink,13)
  }
  const angle=Math.atan2(3600-y,target-x)*180/Math.PI
  body+=T(4610,1660,'Стол',185,ink)+T(1650,2080,'Диван',210,ink)+
    L('M0 1500V3100','#539cc2',60)+L(`M${x} ${y}L${target-780} 3600H${target+780}Z`,'none',0,'#197b6540')+
    `<g transform="translate(${x} ${y}) rotate(${angle})">`+C(0,0,95,'#186453',paper,16)+
    L('M0 0H510m-140 -105 140 105-140 105','#186453',42)+'</g>'
  return kitchenSvg('-80 900 5120 3150',name+' · направление взгляда',body)
}

// X идёт к мойке. Вправо из комнаты идём к холодильнику, в плане оставляем исходный X.
function kitchenSlice(blocks,plane){
  const [,lo,hi]=kitchenPlanes[plane]
  return blocks.flatMap(m=>{
    const bodies=m.bodies.filter(({box:[,,h,,,H]})=>lo===hi?h<=lo&&lo<H:h<hi&&lo<H)
    return bodies.length?[{...m,bodies,box:bounds(bodies.map(o=>o.box))}]:[]
  })
}
function kitchenDrawing(blocks,{projection='axon',dims=true,clear=true,axis=false,points=[],plane=1,camera=1,active,opened,empty=false}={}){
  const top=projection==='top',side=projection==='side',view=projection==='view',axon=projection==='axon'
  if(top)blocks=kitchenSlice(blocks,plane)
  if(!blocks.length)return kitchenSvg('0 0 1200 350',kitchenPlanes[plane][0],T(600,190,'На этом срезе секция отсутствует',54,ink))
  const [x,y,,X,Y,Z]=bounds(blocks.map(m=>m.box))
  const [title,cx,cy,tx]=kitchenCameras[camera]
  const angle=Math.atan2(cx-tx,3600-cy),c=Math.cos(angle),s=Math.sin(angle)
  const project=(a,b,h)=>{
    const u=X-a,d=b-y
    if(top)return [a,b]
    if(side)return [d,-h]
    if(view)return [c*u-s*d,-.19*(c*d+s*u)-.982*h]
    return axon?[u-.68*d,-.17*u-.43*d-h]:[u,-h]
  }
  const teal='#116354',line='#526870',vertices=[]
  // Переносим плоский символ на фасад или столешницу в текущей проекции.
  function planeSymbol([x,y],[u,v],[p,q],svg){
    return `<g transform="matrix(${u-x} ${v-y} ${p-x} ${q-y} ${x} ${y})">${svg}</g>`
  }
  const poly=(ps,fill,stroke=line,sw=4)=>{
    vertices.push(...ps)
    return '<polygon points="'+ps.join(' ')+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>'
  }
  function solid([a,b,h,A,B,H],fill){
    const p=(u,v,w)=>project(u,v,w)
    if(side||top)return poly([p(a,b,h),p(a,B,h),p(A,B,H),p(A,b,H)],fill)
    const near=view&&s<0?a:A
    let body=''
    if(axon||view){
      body+=poly([p(near,b,h),p(near,B,h),p(near,B,H),p(near,b,H)],'#b8a487')+
        poly([p(a,b,H),p(A,b,H),p(A,B,H),p(a,B,H)],'#f8e9d0')
    }
    return body+poly([p(a,b,h),p(A,b,h),p(A,b,H),p(a,b,H)],fill)
  }
  const dim=([a,b],[A,B],value,offset)=>{
    const deg=Math.atan2(B-b,A-a)*180/Math.PI,len=Math.hypot(A-a,B-b)
    return `<g transform="translate(${a} ${b}) rotate(${deg})">`+
      L(`M0 0V${offset}H${len}V0`,teal,3)+T(len/2,offset+(offset<0?-20:65),mm(value),64,teal,650)+'</g>'
  }
  const colors={kBase:green,kGap:'#91bda9',cab:paper,kTop:wood,fridge:'#d6e3ea',workLight:'#ffd365',
    hood06:'#8ca9ab',sink:'#bddfe5',mwBoard:wood,duct06:'#c3d5df'}
  const names={oven:'Духовка',dish:'ПММ',micro06:'СВЧ',fridge:'Холод.',...ventilationLabels,kGap:'ПММ · 300',coffee06:'Кофе',sink:'Мойка'}
  let body='',labels='',measures='',foreground=''
  if(view){
    const nearby=objects.filter(o=>o.room===4&&o.box[1]>2300&&o.layer!=='custom')
    const radiator=nearby.find(o=>o.kind==='radiator')
    const windowBox=objects.find(o=>o.name==='Окно кухни'&&o.kind==='window')?.box
    const floor=windowBox?.[1]??2450
    body+=poly([[0,3960,0],[4960,3960,0],[4960,3960,2550],[0,3960,2550]].map(p=>project(...p)),'#fffaf0')+
      poly([[0,3960,0],[4960,3960,0],[4960,floor,0],[0,floor,0]].map(p=>project(...p)),'#eee6da')
    if(s>0&&windowBox){
      const [,b,h,A,B,H]=windowBox
      const wall=(y,Y,z,Z,fill)=>poly([[A,y,z],[A,Y,z],[A,Y,Z],[A,y,Z]].map(q=>project(...q)),fill)
      body+=wall(b,3960,0,2550,'#f6f1e8')+wall(b,B,h,H,'#fafcfd')+
        wall(b+40,B-40,h+40,H-40,'#d6e9ed')+
        wall((b+B)/2-22,(b+B)/2+22,h,H,'#fafcfd')
    }
    // У окна угол с мисками ближе холодильника. От мойки он скрывается за холодильником.
    const mat=nearby.find(o=>o.kind==='mat')
    let feeding=''
    if(mat){
      const [a,b,h,A,B,H]=mat.box
      feeding+=poly([[a,b,h],[A,b,h],[A,B,h],[a,B,h]].map(p=>project(...p)),'#b5815a',line,2)+
        poly([[a,b,H],[A,b,H],[A,B,H],[a,B,H]].map(p=>project(...p)),'#f2c6a1','#986e4f',2)
    }
    for(const bowl of nearby.filter(o=>o.kind==='bowl').sort((a,b)=>s*(a.box[0]-b.box[0]))){
      const [a,b,h,A,B,H]=bowl.box
      const center=z=>project((a+A)/2,(b+B)/2,z)
      feeding+=kitchenBowl(center(H),center(h)[1],Math.min(A-a,B-b)/2,.19)
    }
    if(s<0)foreground=feeding
    else body+=feeding
    // Ближняя стена с радиатором срезана при взгляде от окна.
    if(radiator&&s>=0){
      const [a,b,h,A,B,H]=radiator.box
      body+='<g data-radiator="true">'+
        poly([[a,b,H],[a,B,H],[A,B,H],[A,b,H]].map(q=>project(...q)),'#fcfbf7')+
        poly([[a,b,h],[A,b,h],[A,b,H],[a,b,H]].map(q=>project(...q)),'#dbdedd')
      if(s>0){
        body+=poly([[A,b,h],[A,B,h],[A,B,H],[A,b,H]].map(q=>project(...q)),'#f4f4ef')
        for(let j=1;j<12;j++){
          const v=b+(B-b)*j/12
          body+=L('M'+project(A,v,h+26)+'L'+project(A,v,H-26),'#a1afaf',6)
        }
      }
      for(let j=1;j<4;j++){
        const u=a+(A-a)*j/4
        body+=L('M'+project(u,b+18,H)+'L'+project(u,B-18,H),'#879496',6)
      }
      body+='</g>'
    }
  }
  // Чайник стоит на стыке двух тумб. Рисуем целиком после обеих частей столешницы.
  let kettle=''
  for(const m of axon||view&&s>0?blocks.slice().reverse():blocks){
    const {id,w,bodies,spaces}=m
    const mid=m.x+w/2
    let part=''
    for(const {box,kind,item} of bodies.slice().sort((a,b)=>a.box[2]-b.box[2]||b.box[1]-a.box[1])){
      const [a,b,h,A,B,H]=box
      if(side&&!(a<=mid&&mid<A)&&(kind!=='kettle06'||m.index!==1))continue
      if(kind==='kettle06'){
        if(kettle)continue
        const [l,,,r]=item.box
        if(top){
          vertices.push([l,b],[r,B])
          kettle=symbol(item,item.parts)
        }else{
          const [u,v]=project((l+r)/2,(b+B)/2,h),width=side?B-b:r-l
          vertices.push([u-width/2,v],[u+width/2,v])
          kettle=`<g transform="translate(${u-width/2} ${v-(H-h)}) scale(${width/260} 1)">`+kettleFace()+'</g>'
        }
        continue
      }
      if(top&&['sink','tap','hob','coffee06'].includes(kind)){
        part+=symbol(item,item.parts)
        continue
      }
      if(kind==='tap'){
        const root=project(mid,B-25,h-25),bend=project(mid,B-25,H-14)
        const tip=project(mid,b+15,H-14)
        // На прямом виде слегка поворачиваем излив, чтобы читался изгиб.
        if(Math.abs(tip[0]-bend[0])<50)tip[0]+=110
        const path=`M${root}V${bend[1]+95}Q${bend} ${(bend[0]+tip[0])/2} ${(bend[1]+tip[1])/2}T${tip[0]} ${tip[1]+95}`
        part+=L(path,'#365666',29)+L(path,'#aecbd3',14)+R(root[0]-23,root[1]-35,46,35,'#7295a4',6,line,4)
        continue
      }
      const label=names[kind]
      part+=solid(box,colors[kind]||'#52687a')
      if(kind==='oven'&&!top)part+=side?ovenSection(...project(A,b,H)):
        planeSymbol(project(A,b,H),project(A-1,b,H),project(A,b,H-1),ovenFace())
      if(kind==='sink'){
        if(axon||view){
          part+=planeSymbol(project(A,b,H),project(A-1,b,H),project(A,b+1,H),drawPart('sink',A-a,B-b,item.name))
        }else{
          const [u,v]=project(A,b,h-35),width=side?B-b:A-a
          part+=L(`M${u+45} ${v}v90q0 65 65 65h${width-220}q65 0 65-65v-90`,line,7,side?'#cde2e9':'none',side?'':'22 14')
        }
      }
      if(!top&&label&&H-h>120&&(!side||B-b>130)&&(!view||c>.6)){
        const center=kind==='oven'?H-(side?330:376):(h+H)/2
        const [u,v]=project((a+A)/2,side?(b+B)/2:b,center)
        if(!view&&dims&&ventilationLabels[kind]){
          part+=`<g transform="translate(${u} ${v}) rotate(${axon?-9.65:0})">`+
            T(0,-12,label,side?49:60,ink,650)+T(0,57,kitchenSize(box),side?39:52,'#163e42',700)+'</g>'
        }else part+=T(u,v+18,label,Math.min(65,(side?B-b:A-a)*1.48/label.length),colors[kind]?ink:paper,650)
      }
      if(kind==='fridge'&&!top&&!side)part+=L('M'+project(a,b,790)+'L'+project(A,b,790),ink,7)
    }
    if(top&&!(plane===2&&m.index>=0)){
      const [a,b,,A,B]=m.box
      const vent=bodies.find(o=>ventilationLabels[o.kind])
      const name=vent?ventilationLabels[vent.kind]:kitchenInfo(m)[0]
      const size=Math.min(61,w*1.48/name.length)
      part+=R(a+8,(b+B)/2-size*.72,A-a-16,size*1.44,'#f7faf6',8,'none')+T((a+A)/2,(b+B)/2+size*.34,name,size,'#193c40',700)
      if(dims&&(plane===1||plane>=3))part+=T((a+A)/2,(b+B)/2+102,'Г '+(B-b),55,teal,700)
    }else if(!top)for(const space of side||!m.opening?spaces:[m.opening,...m.drawers]){
      const [a,b,h,A,B,H]=space.box,drawer=space.parts
      const front=drawer?drawer[4][1]:b-16
      if(drawer&&!side&&space!==opened)part+=solid(drawer[4],'#b6d6c9')
      if(drawer&&space===opened)part+=solid(drawer[4],'#486267')
      if(side&&drawer)for(const board of [drawer[0],drawer[1],drawer[4],drawer[5]])part+=solid(board,wood)
      if(!drawer&&side)part+=solid(space.box,'#fff9ee')
      if(clear&&!view){
        if(drawer)part+=solid([a,side?b:front,h,A,side?B:front,H],usableFill)
        const [u,v]=project(mid,side?(b+B)/2:front,(h+H)/2)
        part+=`<g transform="translate(${u} ${v}) rotate(${axon?-9.65:0})">`+
          T(0,17,(A-a)+' × '+(H-h),Math.min(54,(side?B-b:A-a)/5.4),teal,700)+'</g>'
      }
    }
    if(dims&&!view&&!top)for(const {box:[,b,h,,B],kind} of bodies){
      if(!['kBase','kGap','cab'].includes(kind))continue
      const [u,v]=project(mid,side?(b+B)/2:b,h+65)
      part+=`<g transform="translate(${u} ${v}) rotate(${axon?-9.65:0})">`+
        T(0,16,'Г '+(B-b),48,ink,600)+'</g>'
    }
    if(view&&active===id){
      const [u,v]=project(mid,m.box[1],m.box[5]+110)
      labels+=C(u,v,50,teal,paper,6)+T(u,v+20,'✓',58,paper,700)
    }
    if(!view&&dims&&!side){
      const p=a=>project(a,y,0)
      const l=top?m.x:m.x+w,r=top?m.x+w:m.x
      measures+=dim(p(l),p(r),w,top?-110:115)
    }
    body+='<g data-block="'+id+'"><title>'+esc(kitchenInfo(m)[0])+'</title>'+part+'</g>'
  }
  body+=foreground+'<g pointer-events="none">'+kettle+'</g>'
  if(view&&opened?.cargo){
    const {x,w}=opened.cargo,b=lowerFront06-opened.travel
    for(const h of [140,560]){
      body+=solid([x+25,b+16,h,x+w-25,b+480,h+40],'#80aba6')
      if(!empty)body+=solid([x+50,b+48,h+40,x+w-50,b+225,h+200],'#efc994')
    }
    body+=solid([x,b,0,x+w,b+16,140],green)
  }
  if(view&&opened?.parts){
    const {parts,travel}=opened
    for(const n of [0,1,2,3,5,4]){
      const [a,b,h,A,B,H]=parts[n]
      body+=solid([a,b-travel,h,A,B-travel,n===4||n===5?h+50:H],n===4?green:wood)
    }
    if(!empty){
      const [a,b,h]=opened.box
      for(const [u,v,w,d,height] of kitchenLoad(opened).items)body+=solid([a+u,b+v-travel,h,a+u+w,b+v+d-travel,h+height],'#e19e65')
    }
  }
  if(!view&&dims){
    if(!side&&blocks.length>1)measures+=dim(project(top?x:X,y,0),project(top?X:x,y,0),X-x,top?-280:290)
    if(!top)measures+=dim(project(x,side?Y:y,0),project(x,side?Y:y,Z),Z,135)
    if(axon)measures+=dim(project(X,Y,0),project(X,y,0),Y-y,150)
    if(side||top)measures+=dim(project(top?X:x,y,0),project(top?X:x,Y,0),Y-y,top?-135:130)
  }
  if(axis&&(side||projection==='front')){
    const levels=new Set(blocks.flatMap(m=>[...m.bodies.map(o=>o.box[5]),...(side?m.spaces.filter(o=>!o.parts).map(o=>o.box[2]):[])]))
    let prev=-Z-120
    for(const h of [...levels].sort((a,b)=>b-a)){
      const u=(side?Y-y:X-x)+270,v=Math.max(prev+74,-h)
      labels+=L(`M${u} ${-h}l85 ${v+h}h40`,line,3)+T(u+240,v+18,'+'+mm(h),52,ink)
      prev=v
    }
  }
  if(!top&&!view)for(const n of points){
    const point=kitchenPoints[n]
    if(blocks.some(m=>point.x>=m.x&&point.x<m.x+m.w))
      labels+='<g><title>'+esc(point.name)+' · +'+mm(point.z)+'</title>'+pointNumber(...project(point.x,point.y,point.z),n)+'</g>'
  }
  if(view)for(const [n,a] of [4660,3160,1360,760].entries()){
    const [u,v]=project(a,front06,a===760?1990:ceiling06)
    labels+=L(`M${u} ${v}v-205`,teal,5)+C(u,v-260,64,teal,paper,5)+T(u,v-238,n+1,66,paper,700)
  }
  const xs=vertices.map(p=>p[0]),ys=vertices.map(p=>p[1])
  const left=Math.min(...xs)-(axon?220:105),right=Math.max(...xs)+(axis&&!axon&&!view&&!top?700:view?100:300)
  const up=Math.min(...ys)-(top&&dims||view?410:145),bottom=Math.max(...ys)+(dims&&!view?440:130)
  return kitchenSvg([left,up,right-left,bottom-up].join(' '),view?title+' · 1 Мойка, 2 Вытяжка, 3 Пенал СВЧ, 4 Холодильник':top?kitchenPlanes[plane][0]:'Гарнитур · мм',
    body+'<g pointer-events="none">'+measures+labels+'</g>')
}

const kitchenPoints=[
  ...workLights06.map(([name,[x,y,z,X,Y]])=>({name:'Свет · '+name,x:(x+X)/2,y:(y+Y)/2,z})),
  {name:'Низ вытяжки',x:kitchen06[2][0]+kitchen06[2][1]/2,y:ventilation06.hood06[1],z:ventilation06.hood06[2]},
  {name:'Полка СВЧ · верх',x:(microwave06.shelf[0]+microwave06.shelf[3])/2,y:front06,z:microwave06.shelf[5]}
]
function kitchenLoad(space){
  const [x,y,z,X,Y,Z]=space.box,w=X-x,d=Y-y,h=Z-z
  const [name,a,b,c]=space.name==='Приборы'?['Вставка для ножей',168,480,60]:
    space.name==='Доски'?['Доска на ребре',20,400,300]:
    space.name==='Сковороды'?['Сковорода с ручкой',280,450,110]:
    space.name==='Кастрюли'?['Кастрюля',320,280,180]:
    space.name.includes('Тарелки')?['Стопка тарелок',250,250,140]:
    space.name.includes('Кружки')?['Кружка',125,95,115]:['Контейнер',180,240,140]
  const fits=a<=w&&b<=d&&c<=h
  const across=Math.floor(w/a),count=Math.min(across*Math.floor(d/b),name==='Доска на ребре'?5:8)
  const items=Array.from({length:fits?count:0},(_,i)=>[i%across*a,Math.floor(i/across)*b,a,b,c])
  return {w,d,h,name,a,b,c,fits,items}
}
function kitchenSample(space,empty){
  const {w,d,h,name,a,b,c,fits,items}=kitchenLoad(space)
  let out=R(0,0,w,d,'#e4f4eb',0,ink,3)
  if(!empty)for(const [u,v] of items)out+=R(w-u-a,d-v-b,a,b,'#efc994',Math.min(a,b)/8,ink,2)
  return kitchenSvg([-12,-12,w+24,d+24].join(' '),'Раскладка сверху · фасад внизу',out)+
    '<p>Внутри '+[w,d,h].join(' × ')+' мм. '+(empty?'':esc(name)+' · '+[a,b,c].join(' × ')+' мм. '+(fits?'Пробная раскладка без зазоров.':'Не помещается.'))+'</p>'
}

function openKitchen(start='drawing'){
  const modules=kitchenBlocks()
  const visible=new Set(modules.map(m=>m.id))
  const layers={dims:true,clear:true,axis:false,marks:false}
  const enabled=kitchenPoints.map(()=>true)
  let projection='axon',sliceIndex=1,camera=1,opened=null,empty=false,place=0
  const projections={axon:'Объём',front:'Спереди',side:'Сбоку',top:'Сверху'}
  const tabs={drawing:'Чертёж',views:'Ракурсы',storage:'Хранение',plan:'Доступ',lighting:'Освещение'}
  let access='all'
  const openings={
    all:['Все контуры','Открывайте технику по очереди. Показаны расчётные зазоры, мм.'],
    oven:['Духовка','Вылет 550 мм. Перед духовкой стол больше не стоит. До угла дивана по диагонали 376 мм.'],
    dish:['ПММ','Вылет 600 мм. Для загрузки проверьте подход сбоку, до торца стола остаётся 560 мм.'],
    cargo:['Корзины','Вылет 470 мм. Зазор до стола измерен по диагонали. Оба яруса выдвигаются вместе.'],
    column:['Пенал','Ход 450 мм. Между ящиком и диваном 460 мм.'],
    micro:['СВЧ','Дверца на высоте 1 200 мм. При вылете 480 мм до дивана в плане 430 мм.'],
    fridge:['Холодильник','Петля со стороны окна. Между корпусом и радиатором 305 мм. Проверьте вентили и угол открывания.']
  }
  const scenes={'Готовка':[100,100,100],'Кофе':[100,0,0],'Вечер':[20,0,20],'Выключить':[0,0,0]}
  let lights=[...scenes['Готовка']]
  let current=modules.findIndex(m=>m.index===1),plane=0,tab=start
  if(start==='storage')current=modules.findIndex(m=>m.index===3)
  const options=modules.map((m,i)=>'<option value="'+i+'">'+kitchenInfo(m)[0]+' · '+m.w+' мм</option>').join('')
  const bar=(values,key)=>values.map(([id,label])=>'<button type="button" data-'+key+'="'+id+'">'+label+'</button>').join('')
  const picker='<div class="kPicker"><button data-step="-1" aria-label="Предыдущая секция">‹</button>'+
    '<select aria-label="Секция гарнитура">'+options+'</select><button data-step="1" aria-label="Следующая секция">›</button></div>'
  dialog('Кухонный гарнитур',`<div class="kitchenStudy kitchenSet">
    <div class="kTabs" role="group" aria-label="Вид гарнитура">${bar(Object.entries(tabs),'kview')}</div>
    <div class="kBody">
      <div class="kBoard">
        <div class="kTools"><span></span><div class="hallActions"><button data-export>SVG ↓</button><button data-enlarge aria-pressed="false">${icon('search')}<span>Увеличить</span></button></div></div>
        <div class="eProjections">${bar(Object.entries(projections),'proj')}</div>
        <div class="hallAngles">${bar(kitchenCameras.map(([name],i)=>[i,name]),'camera')}</div>
        <div class="hallDrawer"></div>
        <div class="kPlanes" role="group" aria-label="Высотный срез">${bar(kitchenPlanes.map(([label],i)=>[i,label]),'plane')}</div>
        <div class="kScenes" role="group" aria-label="Сценарий освещения">${bar(Object.keys(scenes).map(key=>[key,key]),'scene')}</div>
        <div class="kViewport"><div class="kCanvas"></div></div>
        <p class="kHint"></p>
      </div>
      <div class="kSide">
        <div class="eSettings">
          <div class="eSwitches">${bar([['dims','Размеры'],['clear','Ш × В'],['axis','Ось'],['marks','Точки']],'layer')}</div>
          <div class="ePoints">${kitchenPoints.map(({name,z},i)=>`<label><input type="checkbox" checked data-point="${i}"><b>${i+1}</b>${name}<small>+${mm(z)}</small></label>`).join('')}</div>
          <div class="eHead"><b>Блоки</b><small>Ш × Г × В, мм</small><button data-all>Показать все</button></div>
          ${modules.map(({id,box},i)=>`<div class="eRow"><input type="checkbox" data-toggle="${id}" aria-label="${kitchenInfo(modules[i])[0]}"><button data-only="${id}">${kitchenInfo(modules[i])[0]}<small>${[box[3]-box[0],box[4]-box[1],box[5]].join(' × ')}</small></button></div>`).join('')}
          <p class="eSizes"></p>
        </div>
        ${picker}<div class="kNotes" aria-live="polite"></div>
        <button data-locate>Показать на плане ↗</button></div>
    </div>
  </div>`)
  const root=modal.querySelector('.kitchenStudy')
  const el=s=>root.querySelector(s)
  const sheet=el('.kCanvas'),choose=el('select')
  const fitDrawing=drawingViewport(root,()=>{
    const m=modules[current]
    return [tab==='front'||tab==='storage'?1-(m.x+m.w/2)/4960:.5,.5]
  })
  function showLight(){
    sheet.innerHTML=kitchenSvg('-65 -55 5090 2930','Группы света кухни',kitchenLighting(lights))
    for(const b of root.querySelectorAll('[data-scene]'))
      b.setAttribute('aria-pressed',scenes[b.dataset.scene].every((v,i)=>v===lights[i]))
    for(const b of root.querySelectorAll('[data-lamp]')){
      const level=lights[b.dataset.lamp]
      b.setAttribute('aria-pressed',level>0)
      b.querySelector('small').textContent=level===0?'Выкл':level===100?'Вкл':level+'%'
    }
  }
  function render(){
    const m=modules[current],top=tab==='plan',cut=tab==='section',inside=tab==='storage'
    const [name,bottom,middle,high,tip]=kitchenInfo(m)
    const line=(label,t)=>'<div><dt>'+label+'</dt><dd>'+t+'</dd></div>'
    const stat=(label,value)=>'<div><dt>'+label+'</dt><dd>'+value+' мм</dd></div>'
    root.dataset.view=tab
    choose.value=current
    const lighting=tab==='lighting',drawing=tab==='drawing',views=tab==='views'
    const side=projection==='side',above=projection==='top',spatial=views||inside
    const selected=modules.filter(b=>visible.has(b.id))
    for(const option of choose.options)option.disabled=drawing&&side&&!visible.has(modules[option.value].id)
    root.classList.toggle('isFacade',drawing)
    el('.eSettings').hidden=el('.eProjections').hidden=!drawing
    el('.hallAngles').hidden=!views
    el('.hallDrawer').hidden=!spatial
    el('[data-locate]').hidden=lighting
    const pressed=(selector,on)=>el(selector).setAttribute('aria-pressed',on)
    for(const b of root.querySelectorAll('[data-kview]'))b.setAttribute('aria-pressed',b.dataset.kview===(cut||tab==='front'?'drawing':tab))
    if(spatial){
      el('.hallDrawer').innerHTML=bar(m.drawers.map(({name},i)=>[i,name]),'drawer')+
        (m.index===3?'<button data-cargo>Корзины ПММ</button>':'')+
        '<button data-empty>Без наполнения</button>'+(opened?'<button data-close-drawer>Закрыть</button>':'')
      for(const b of root.querySelectorAll('[data-drawer]'))b.setAttribute('aria-pressed',opened===m.drawers[b.dataset.drawer])
      if(m.index===3)pressed('[data-cargo]',!!opened)
      pressed('[data-empty]',empty)
    }
    el('.kScenes').hidden=!lighting
    el('.kPicker').hidden=top||lighting||drawing&&!side
    el('.kPlanes').hidden=!top&&!(drawing&&above)
    el('[data-plane="0"]').hidden=drawing
    for(const b of root.querySelectorAll('[data-plane]'))b.setAttribute('aria-pressed',+b.dataset.plane===(drawing?sliceIndex:plane))
    el('.kTools>span').textContent=top?'На плане · окно слева':cut?'Сбоку · стена справа':'Из комнаты · окно справа'
    el('.kHint').textContent=top?kitchenPlanes[plane][3]:cut?'Глубины и отметки от пола в мм. Для вентиляции — Ш × Г × В.':
      inside?'Выберите секцию на схеме. Полки и наполнение показаны условно.':'Выберите секцию на схеме или в списке. Размеры в мм.'
    if(drawing){
      for(const b of root.querySelectorAll('[data-proj]'))b.setAttribute('aria-pressed',b.dataset.proj===projection)
      for(const b of root.querySelectorAll('[data-layer]'))b.setAttribute('aria-pressed',layers[b.dataset.layer])
      el('[data-layer="axis"]').hidden=!side&&projection!=='front'
      el('[data-layer="clear"]').hidden=above
      const drawn=side?[m]:selected
      const relevant=kitchenPoints.map(p=>drawn.some(b=>b.x<=p.x&&p.x<b.x+b.w))
      for(const input of root.querySelectorAll('[data-point]'))input.parentElement.hidden=!relevant[input.dataset.point]
      el('[data-layer="marks"]').hidden=above||!relevant.some(Boolean)
      el('.ePoints').hidden=above||!layers.marks||!relevant.some(Boolean)
      for(const b of root.querySelectorAll('[data-toggle]')){
        b.checked=visible.has(b.dataset.toggle)
        b.disabled=b.checked&&visible.size===1
        b.nextElementSibling.setAttribute('aria-pressed',b.checked&&visible.size===1)
      }
      el('[data-all]').disabled=visible.size===modules.length
      const [x,y,,X,Y,Z]=bounds(drawn.map(b=>b.box))
      el('.eSizes').textContent='Охват с выступами '+[X-x,Y-y,Z].join(' × ')+' мм. Г — глубина корпуса. Ш × В — проём за фасадом, сбоку — просветы между полками. Вентиляция — Ш × Г × В. Уточнить зазор у натяжного потолка.'
      el('.kTools>span').textContent=projections[projection]+' · мм'
      el('.kHint').textContent=above?kitchenPlanes[sliceIndex][3]:side?'Сечение выбранного модуля. Фасад слева. Ось показывает верх деталей и уровни полок от пола.':'Нажмите на блок для изоляции. Повторное нажатие вернёт весь гарнитур.'
      const points=layers.marks?enabled.flatMap((on,i)=>on?[i]:[]):[]
      sheet.innerHTML=kitchenDrawing(drawn,{projection,...layers,points,plane:sliceIndex})
      el('.kNotes').innerHTML='<div class="kPlanes"><button data-kview="front">Фасад с техникой</button><button data-kview="section">Подробный разрез</button></div>'+(side?'<p>'+tip+'</p>':'')
      const bodies=drawn.flatMap(b=>b.bodies)
      if(layers.dims){
        const vent=bodies.filter(o=>ventilationLabels[o.kind]).sort((a,b)=>a.box[2]-b.box[2])
        const cabinet=bodies.find(o=>o.kind==='cab'&&o.box[2]>0&&o.box[0]>=kitchen06[0][0])
        if(cabinet){
          const [x,y,z,,Y,Z]=cabinet.box
          const shelf=drawn.find(m=>m.x===x)?.spaces.find(s=>s.box[2]>=z&&s.box[5]<=Z)
          if(shelf)el('.kNotes').innerHTML+='<h3>Навесные шкафы</h3><dl class="kStats">'+
            stat('Высота',mm(Z-z))+stat('Глубина / внутри',(Y-y)+' / '+(shelf.box[4]-shelf.box[1]))+
            '</dl><p>Общий фасад до потолка. Внутренние полки видны сбоку и в хранении.</p>'
        }
        if(vent.length)el('.kNotes').innerHTML+='<h3>Вентиляция · Ш × Г × В</h3><dl class="kStats">'+
          vent.map(o=>stat(ventilationLabels[o.kind],kitchenSize(o.box))).join('')+
          '</dl><p>Указаны габариты секций. Сечение трубы нужно уточнить по обмеру.</p>'
      }
      return
    }
    if(views||inside&&opened){
      for(const b of root.querySelectorAll('[data-camera]'))b.setAttribute('aria-pressed',+b.dataset.camera===camera)
      sheet.innerHTML=kitchenDrawing(modules,{projection:'view',active:m.id,camera:views?camera:1,opened,empty})
      el('.kHint').textContent='Галочка отмечает секцию. '+(views&&camera===0?'Ближняя стена с радиатором снята. ':'Ближняя мебель снята. ')+(opened?'Передний борт в разрезе. Ход '+opened.travel+' мм условный.':'Выберите секцию на виде или в списке.')
      if(views){
        el('.kTools>span').textContent=kitchenCameras[camera][0]
        el('.kNotes').innerHTML='<div class="hallLocator">'+kitchenGuide(camera)+'</div><p>1 · Мойка　2 · Вытяжка<br>3 · Пенал СВЧ　4 · Холодильник</p><h3>'+name+'</h3><p>'+tip+'</p>'
        return
      }
    }
    if(lighting){
      el('.kHint').textContent='Вид из комнаты. Световые пятна условные. Яркость показана для сравнения сценариев.'
      el('.kNotes').innerHTML='<h3>Группы света</h3>'+
        ['Л1 · Напитки','Вытяжка · Плита','Л2 · Подготовка и мойка'].map((name,i)=>
          '<button data-lamp="'+i+'"><span>'+name+'</span><small></small></button>').join('')+
        '<p>Две линии под шкафами, 1 200 и 1 500 мм. Профиль с рассеивателем, ось в 50 мм от фасада, низ +1 470 мм.</p>'+
        '<p>Л1 и Л2 регулируются отдельно. Двухканальный диммер у пенала, блок питания в доступном отсеке. Свет плиты включается на вытяжке.</p>'
      showLight()
      return
    }
    if(top)sheet.innerHTML=kitchenTop(plane,access)
    else if(cut)sheet.innerHTML=kitchenCut(m)
    else if(!inside||!opened){
      const space=inside&&m.spaces[place]
      const focus=space?R(4960-space.box[3],2550-space.box[5],space.box[3]-space.box[0],space.box[5]-space.box[2],'#24745b14',4,'#186453',12):''
      const hits=modules.map(({x,w},i)=>'<rect data-module="'+i+'" x="'+(4960-x-w+4)+'" y="36" width="'+(w-8)+'" height="2518" rx="12" fill="transparent" stroke="'+(i===current?'#186453':'none')+'" stroke-width="12" class="'+(i===current?'chosen':'')+'"><title>'+kitchenInfo(modules[i])[0]+'</title></rect>').join('')
      sheet.innerHTML=kitchenSvg('-65 -55 5090 2930',(inside?'Хранение':'Фасад')+' · вид из комнаты',(inside?kitchenInside(modules,empty):kitchenFace())+focus+hits)
    }
    const notes=el('.kNotes')
    if(top&&plane){
      const [title,rows,description]=[
        null,
        ['Нижний ряд',[['Глубина тумб',560],['Глубина пенала',600],['Модуль между приборами',300]],'Слева от духовки приборы и ножи, справа корзины для ПММ. Доски в тумбе у пенала.'],
        ['Рабочая поверхность',[['Длина','3 300'],['Глубина',600],['Высота',900],['Плита → мойка',910],['Чайник → плита',485]],'Для кофемашины и чайника нужны две розетки. Проверить свободный выход пара и доступ к баку.'],
        ['Глубина модулей',[['Обычный шкаф',360],['Вытяжка',400],['Пенал',600]],'Кружки над кофемашиной, тарелки над ПММ. Сушка над мойкой. Вытяжка по центру варочной панели.'],
        ['Верхний ряд',[['Высота шкафа',1070],['Глубина',360],['Верх от пола',2550]],'Единые шкафы до потолка. Монтажный зазор под натяжной потолок уточнить. Съёмный фасад нужен для обслуживания. Над холодильником шкафа нет.']
      ][plane]
      notes.innerHTML='<h3>'+title+'</h3><dl class="kStats">'+rows.map(row=>stat(...row)).join('')+'</dl><p>'+description+'</p>'
    }else if(top){
      notes.innerHTML='<div class="kPlanes">'+bar(Object.entries(openings).map(([key,[name]])=>[key,name]),'access')+'</div><p>'+openings[access][1]+'</p><h3>Проходы</h3><dl class="kStats">'+stat('Стол → гарнитур',mm(front06-table06[0][4]))+
        stat('Диван → столешница',front06-sofaBack06)+stat('Диван → табуреты',mm(1110))+'</dl><h3>С открытой дверцей</h3><dl class="kStats">'+
        stat('Духовка → угол стола',mm(tableClearance06(2).flat))+stat('ПММ → стол',mm(tableClearance06(4).flat))+stat('Корзина → угол стола',mm(tableClearance06(3).flat))+stat('СВЧ → диван в плане',front06-480-sofaBack06)+
        '</dl><p>Вылеты условные. Проверьте зазоры по выбранной технике.</p>'
      for(const b of root.querySelectorAll('[data-access]'))b.setAttribute('aria-pressed',b.dataset.access===access)
    }else{
      const fridge=m.name==='Холодильник'
      const stack='<dl class="kStack">'+line(fridge?'Над холодильником':m.index===2?'Канал':'Верхняя полка',high)+line(m.index<0?'Средняя часть':'Навесной шкаф',middle)+line('Нижний ярус',bottom)+'</dl>'
      const metrics='<dl class="kStats">'+stat('Ширина',m.w)+stat('Глубина внизу',fridge?610:m.index<0?600:[2,4].includes(m.index)?590:560)+
        (m.index<0?stat('Высота',fridge?'1 990':'2 550'):stat('Глубина сверху',360)+stat('Верх от пола',2550))+'</dl>'
      notes.innerHTML=inside?stack:'<h3>'+name+'</h3>'+metrics+'<p>'+tip+'</p>'
      if(inside){
        const spaces=m.spaces
        const cards=spaces.map((space,i)=>[i,space.parts?space.name:'Полка +'+mm(space.box[2])])
        const space=!opened?.cargo&&spaces[place]
        notes.innerHTML=(space?'<div class="kPlanes">'+bar(cards,'place')+'</div>'+
          (space.parts?drawerSection(space.parts,space.name):'')+kitchenSample(space,empty):'')+
          (opened?'<p>Ход '+opened.travel+' мм. '+(opened.parts?'Под столешницей или пеналом остаётся '+Math.max(0,opened.box[4]-front06-opened.travel)+' мм полезной глубины. Короб 16 мм, направляющие по 13 мм.':'Обе корзины за одним фасадом. По диагонали до стола '+mm(tableClearance06(3).flat)+' мм.')+'</p>':'')+stack+'<p>'+tip+'</p>'
        for(const b of root.querySelectorAll('[data-place]'))b.setAttribute('aria-pressed',!!space&&+b.dataset.place===place)
      }
      if(tab==='front')notes.innerHTML+='<dl class="kStats kOverall">'+stat('Длина столешницы','3 300')+stat('Высота от пола',900)+'</dl>'
      if(cut&&m.index===2)notes.innerHTML+='<p>Под канал оставлен единый отсек 600 × 360 × 680 мм.</p>'
    }
  }
  function pick(i){
    if(current!==i){opened=null;place=0}
    current=i
  }
  choose.onchange=()=>{pick(+choose.value);render();fitDrawing()}
  el('.eSettings').onchange=e=>{
    const {toggle,point}=e.target.dataset
    if(toggle){
      fitDrawing()
      if(e.target.checked){visible.add(toggle);pick(modules.findIndex(m=>m.id===toggle))}
      else if(visible.size>1)visible.delete(toggle)
      if(!visible.has(modules[current].id))pick(modules.findIndex(m=>visible.has(m.id)))
    }
    if(point!==undefined)enabled[point]=e.target.checked
    render()
  }
  root.onclick=e=>{
    const button=e.target.closest('button,[data-module],[data-block]')
    if(!button)return
    const d=button.dataset
    if('enlarge' in d)return
    if(d.scene){lights=[...scenes[d.scene]];return showLight()}
    if(d.lamp!==undefined){
      const i=+d.lamp
      lights[i]=lights[i]?0:100
      return showLight()
    }
    if('export' in d)return downloadSVG(sheet.querySelector('svg'),'4C-kitchen-'+(tab==='drawing'?projection:tab)+'.svg')
    if('locate' in d){
      modal.close()
      document.querySelector('[data-area="kitchen"]').click()
      const m=modules[current]
      if(tab==='plan'||tab==='drawing'&&projection==='top'){
        const [,lo,hi]=kitchenPlanes[tab==='plan'?plane:sliceIndex]
        range(lo,hi)
        if(tab==='plan'&&!plane&&access!=='all'){
          const kind={cargo:'kGap',column:'cab',micro:'micro06'}[access]||access
          const item=modules.flatMap(b=>b.bodies).find(b=>b.kind===kind&&(kind!=='cab'||!b.box[2])).item
          select(item)
        }
        if(tab==='drawing'){
          const section=kitchenSlice([m],sliceIndex)[0]
          if(section)select(section.bodies[0].item)
        }
      }else{
        const space=tab==='storage'&&!opened?.cargo&&m.spaces[place]
        const target=space&&m.bodies.find(o=>o.box[2]<=space.box[2]&&o.box[5]>=space.box[5]&&o.kind!=='mwBoard')
        range(space?space.box[2]:0,space?space.box[5]:m.box[5])
        select(target?target.item:m.target)
      }
      main.classList.remove('show')
      return
    }
    if(d.kview){
      tab=d.kview
      if(tab==='drawing'&&!visible.has(modules[current].id)){
        if(visible.size===1)visible.clear()
        visible.add(modules[current].id)
      }
    }
    if(d.proj)projection=d.proj
    if(d.layer)layers[d.layer]=!layers[d.layer]
    if(d.camera!==undefined)camera=+d.camera
    if(d.access)access=d.access
    if('empty' in d)empty=!empty
    if('closeDrawer' in d)opened=null
    const m=modules[current]
    if(d.drawer!==undefined){
      const drawer=m.drawers[d.drawer]
      opened=opened===drawer?null:drawer
      place=m.spaces.indexOf(drawer)
    }
    if('cargo' in d)opened=opened?null:{cargo:m,travel:470}
    if(d.place!==undefined){place=+d.place;opened=null}
    if(d.only||d.block||'all' in d){
      const id=d.only||d.block
      if(id)pick(modules.findIndex(m=>m.id===id))
      if(tab==='drawing'){
        const all=!id||visible.size===1&&visible.has(id)
        visible.clear()
        for(const b of modules)if(all||b.id===id)visible.add(b.id)
      }
    }
    if(d.step){
      let next=current
      do next=(next+Number(d.step)+modules.length)%modules.length
      while(choose.options[next].disabled)
      pick(next)
    }
    if(d.plane!==undefined){
      if(tab==='drawing')sliceIndex=+d.plane
      else plane=+d.plane
    }
    if(d.module!==undefined)pick(+d.module)
    else if(d.kview||d.proj||d.step||d.only||d.block||'all' in d)fitDrawing()
    render()
  }
  render()
}
