'use strict'

// Из прихожей смотрим на стену напротив постирочной. Справа на развёртке — кухня.
function entryFace(open=false,scene=null){
  const outline='#605c51',oak='#dfb587',cream='#f3eee3',green='#7c9b8c',brass='#bb874f'
  const panel=(x,y,w,h,c,r=2,s=outline)=>R(x,y,w,h,c,r,s,4)
  const line=(d,c=outline,w=5)=>L(d,c,w)
  const label=(x,y,t)=>T(x,y,t,64,'#334e49',600)
  const grip=(x,y,w)=>line('M'+x+' '+y+'h'+w,'#695440',10)
  const ledge=(x,y,w)=>panel(x,y,w,18,oak)
  const bin=(x,y,w)=>panel(x,y,w,219,'#d5b68f',12)+panel(x+w/2-41,y+57,82,38,cream,5)
  const sockets=(x,y,n)=>panel(x,y,80*n,80,'#fffdf4',9)+seq(n,i=>C(x+40+i*80,y+40,25,'#e0e5df',outline,4))
  const boot=(x,y,c)=>L(`M${x} ${y}v-126h76l8 54 78 30q28 8 20 42Z`,outline,5,c)+line(`M${x} ${y-15}h182`)
  const width=(x,w)=>line(`M${x} 2590v75m0-38h${w}m0-37v75`)+label(x+w/2,2740,mm(w))
  const uid=scene?.uid||(open?'inside':'outside')
  let out='<defs><linearGradient id="hallOak" x2="0" y2="1"><stop stop-color="#ffe6b2"/><stop offset="1" stop-color="#c49363"/></linearGradient></defs>'
  out+=panel(0,0,1710,2550,oak)+panel(0,0,1710,40,cream)
  const row=(x,y,w)=>seq(4,i=>{
    const c=x+(i+.5)*w/4
    return panel(c-51,y-130,102,130,i<2?'#a66d4d':'#688680',32)+
      panel(c-52,y-55,104,54,cream,18)+line(`M${c-28} ${y-90}h56m-56 18h56`,cream,5)
  })
  // 540 мм для пальто и 450 мм для курток. Справа над аркой два яруса обуви.
  for(const [x,w,h] of [[20,540,400],[560,450,400],[1010,700,580]]){
    out+=panel(x,40,w,h,open?'#f2dcc0':cream)
    if(open)out+=w===700?row(x+30,310,640)+ledge(x,322,w)+row(x+30,600,640):bin(x+32,h-205,w-64)
    else{
      if(w===700)out+=line('M1360 40V620')
      out+=grip(x+w/2-48,h-6,96)
    }
  }
  out+=panel(20,440,540,1430,open?'#f4e1c4':green)+panel(560,440,450,1060,open?'#f4e1c4':green)
  if(open){
    out+=line('M35 570H545M578 570H990',outline,13)
    for(const [x,c] of [[145,'#7d928e'],[290,'#c98358'],[430,'#667587'],[693,'#678679'],[870,'#bd9859']]){
      const len=x>560?650:980
      out+=line(`M${x-20} 576a23 23 0 1 1 23 25v42`)+
        L(`M${x} 628l-85 52 -23 496 28 5 -6 ${len-417}h172l-6 ${417-len} 27-5 -20-496Z`,outline,4,c)+
        line(`M${x-47} 660l47 104 45-104m-45 104v${len}`,cream,6)
    }
  }else out+=line('M290 440V1870')+line('M260 1210v195M320 1210v195M945 1210v195','#eed8b5',12)
  out+=panel(20,1870,540,230,'#dfbd93')+row(40,2080,500)
  for(let i=0;i<3;i++){
    const y=1500+190*i
    out+=panel(560,y,450,190,open?'#f4e1c4':cream)
    if(open)out+='<g transform="translate(628 '+(y+158)+') scale(1.65 1)">'+boot(0,0,['#728b81','#b77d5c','#95a8b3'][i])+'</g>'
    else out+=grip(725,y+55,120)
  }
  // Открытая сушка. Розетки показаны на проекции боковины.
  out+=panel(40,2100,500,450,'#d9b68e')+panel(60,2520,460,30,'#476360')+
    boot(78,2518,cream)+boot(306,2518,cream)+sockets(365,2200,2)+
    line('M405 2240q-10 100 -165 97t-100 85M485 2240q38 98 -68 160','#756754',6)
  // Пуф задвигается под обувницу. Ложка на стойке арки.
  out+=panel(560,2070,450,480,'#b08c66')
  if(scene?.pulled){
    const dx=scene.dx*540,dy=scene.dy*540
    out+='<clipPath id="'+uid+'slot">'+R(580,2070,430,480)+'</clipPath><g clip-path="url(#'+uid+'slot)">'+
      panel(580+dx,2070+dy,430,480,'#81644c')+
      L(`M580 2550h430l${dx} ${dy}h-430Z`,outline,4,'#ddc5a3')+'</g>'
  }else out+=panel(631,2502,308,48,'#8d673e')+panel(600,2110,370,402,'#86aa99',55)+
    seq(12,i=>line('M'+(625+i*29)+' 2240v235','#6a917f',5))+panel(600,2110,370,110,'#a4c1ad',46)
  // Светлый дуб, панно с силуэтами гор и три латунных крючка.
  const arch='M1040 1630V989Q1040 669 1360 669T1680 989V1630Z'
  out+=panel(1010,620,700,1010,oak)
  if(scene){
    const dx=scene.dx*376,dy=scene.dy*376
    out+='<clipPath id="'+uid+'arch"><path d="'+arch+'"/></clipPath><g clip-path="url(#'+uid+'arch)">'+
      L(arch,outline,5,'#b98858')+R(1040+dx,620+dy,640,1010,'url(#hallOak)',0,'none')+
      L(`M1040 1630h640l${dx} ${dy}h-640Z`,outline,4,'#f0d3a9')
  }else out+=L(arch,outline,6,'url(#hallOak)')
  const inset=(d,shape)=>scene?`<g transform="translate(${scene.dx*d} ${scene.dy*d})">${shape}</g>`:shape
  out+=inset(376,
    C(1440,958,89,'#ffedc6','none')+
    L('M1040 1350l186-249 179 168 148-219 127 163V1630H1040Z','none',0,'#90a694')+
    L('M1040 1440l254-171 163 125 223-144V1630H1040Z','none',0,'#58766b')+
    seq(3,i=>C(1140+i*220,1100,23,brass,'#765738',5))+
    line('M1140 1110q-88 286 0 286t0-286','#805231',14))+
    inset(54,panel(1260,1580,324,50,'#cea277',18))
  if(scene)out+=inset(116,L(`M1040 890h640l${scene.dx*260} ${scene.dy*260}h-640Z`,outline,4,'#f7dbab'))
  out+=inset(116,ledge(1040,890,640)+panel(1370,759,192,130,'#c89660',13)+panel(1428,794,76,29,cream,7)+
    L('M1165 860Q1170 716 1255 722T1340 860Z',outline,4,'#769a86')+
    panel(1153,842,200,46,'#98b7a5',13)+C(1255,722,22,'#769a86',outline,4))
  if(scene)out+='</g>'+L(arch,outline,6)
  out+=line('M1160 655h400','#fff0be',12)+panel(1010,1630,700,30,oak)+panel(1010,1660,700,160,cream)+grip(1290,1710,140)
  out+=line('M1025 900v625','#60452f',15)+panel(1012,1508,27,92,brass,12)+C(1025,900,14,brass,outline,4)
  // Пылесос без порога. Справа от ниши съёмный экран перед С3.
  out+=panel(1030,1820,490,730,'#af8b68')+sockets(1040,1955,1)+
    panel(1050,2150,450,400,'#f7f6ef',34)+line('M1060 2220h430')+
    panel(1070,2370,410,180,'#485457',20)+panel(1103,2453,344,97,'#dfebe7',38)+
    C(1275,2287,17,'#88ab9d','none',0)+panel(1540,1820,170,730,open?'#f9e7cc':oak)
  if(open)out+=panel(1565,1823,120,722,'#df9e72')+label(1625,2220,'С3')
  else out+=seq(6,i=>line('M'+(1555+i*28)+' 1845v678','#b4875d',8))
  if(scene)return out.replaceAll('hallOak',uid+'Oak')
  out+=width(20,540)+width(560,450)+width(1010,700)+label(855,2870,'1 710 мм с добором 20 мм')
  for(const [y,t] of [[40,'2 510'],[620,'1 930'],[890,'1 660'],[1630,'920'],[1820,'730'],[2150,'400'],[2550,'0']])
    out+=line('M1710 '+y+'h60','#8b9690',4)+T(1880,y+19,t,60,'#50655e',500)
  return kitchenSvg('-65 -54 2080 2990','Прихожая со стороны постирочной · размеры в мм',out.replaceAll('hallOak',uid+'Oak'))
}

function entryMap(plan,points=false){
  const visible=plan.filter(o=>o.room===9||o.room===0&&o.parts.some(([x,y,z,X,Y])=>X>=4960&&x<=7040&&y<=3960&&Y>=2080))
  const clip=points?'hallPointsClip':'hallRouteClip'
  let out='<defs><clipPath id="'+clip+'"><rect x="4690" y="2010" width="2610" height="2140"/></clipPath></defs><g clip-path="url(#'+clip+')">'+R(4900,1940,2470,2200,'#fffef8',0,'none')
  for(const o of visible){
    const parts=slice(o.parts,0,430)
    if(o.kind==='door'&&o.name.includes('Постирочная')){
      out+=R(5210,2080,800,120,'#e8efeb',3,ink,6)+T(5610,2160,'Постирочная',62,ink,600)
    }else if(parts.length&&o.kind!=='entrySocket')out+=symbol(o,parts)
  }
  out+=T(5155,3920,'С3',58,ink,700)+T(6005,3580,'Пуф',78,'#235849',600)+
    T(6300,2650,'Коврик',86,'#f8ffff',600)+T(6300,2770,'900 × 1 100',68,'#f8ffff',600)+
    T(6970,2880,'Вход',83,ink,700)+L('M7170 2990H6750m70-60 -70 60 70 60',ink,16)
  if(points){
    const marks=['Трубка домофона','Розетки для сушилок · 2 шт.','Длинная ложка для обуви','Розетка станции','С3 · подсветка']
    const labels=[[6600,2460],[6590,3260],[6060,3150],[5790,3835],[5190,3210]]
    marks.forEach((name,i)=>{
      const o=visible.find(o=>o.name===name)
      const [x,y,,X,Y]=bounds(o.parts),[a,b]=labels[i]
      out+=symbol(o,o.parts)+L(`M${(x+X)/2} ${(y+Y)/2}L${a} ${b}`,'#954824',10)+
        C(a,b,82,'#954824',paper,7)+T(a,b+29,i+1,85,paper,700)
    })
  }else{
    out+=L('M5515 3400V2840Q5515 2710 5385 2710H4760m90-70 -90 70 90 70','#106354',24,'none','60 22')+
      T(5480,2520,'Выезд',84,'#126051',600)+T(4900,2930,'К кухне',66,ink,600)+
      L('M5290 3360V3050H5740V3360','#126051',9,'#12605112','30 20')
  }
  return kitchenSvg('4690 2010 2610 2140',points?'Оборудование прихожей':'Выезд робота в прихожей',out+'</g>')
}

// Вид сверху. Проверочный габарит одного ботинка 320 × 115 мм.
function shoeLayout(){
  const dark='#355650'
  const txt=(x,y,t,n=32,c=dark)=>T(x,y,t,n,c,600)
  const shoe=(x,y,across,i)=>`<g transform="translate(${x} ${y})${across?' rotate(-90 0 0) translate(-115 0)':''}">`+
    R(0,0,115,320,i<2?'#aed0bd':'#e2b488',49,dark,3)+
    R(19,18,77,106,'#536963',33,dark,2)+seq(4,j=>L('M23 '+(141+j*21)+'h69','#fffaf0',8))+'</g>'
  const slots=shoePlaces06.map(({clear:[w,d,h],levels,name,across},index)=>{
    const cx=[245,745,1395][index]
    const x=cx-w/2,y=182+(500-d)/2
    return txt(cx,51,name)+txt(cx,113,w+' × '+d+' × '+h,31,'#667875')+
      R(x-10,y-10,w+20,d+20,'#f9eedb',14,'#aa8054',7)+
      seq(4,i=>shoe(across?cx-160:x+(i+.5)*w/4-57.5,across?y+5+i*125:y+15,across,i))+
      txt(cx,784,levels+' × 2 = '+(levels*2)+' '+(levels===3?'пар':'пары'),42)
  }).join('')
  return kitchenSvg('0 0 1790 870','Обувь сверху. Две пары на каждом из шести уровней',slots)
}

// Координаты фасада: u от входа к кухне, v от шкафа к постирочной, z от пола.
const hallViews=[
  ['От входа',38,['Шкаф и сушка','Пуф под обувницей','Станция у кухни']],
  ['Из кухни',-38,['Входная дверь','Пуф под обувницей','Полка для шапок']],
  ['От шкафа',-146,['Входная дверь','Трубка домофона','Постирочная и лаз']]
]

function entryAngle(plan,index,pulled=false){
  const [title,angle]=hallViews[index]
  const a=angle*Math.PI/180, s=Math.sin(a),c=Math.cos(a), h=.46,k=Math.sqrt(1-h*h)
  const pt=(u,v,z)=>[c*u+s*v,h*(c*v-s*u)-k*z]
  const area=(pts,color)=>'<polygon points="'+pts.map(p=>pt(...p).join(',')).join(' ')+'" fill="'+color+'" stroke="#56554c" stroke-width="4" stroke-linejoin="round"/>'
  const plane=(origin,x,y,body)=>'<g transform="matrix('+[...x,...y,...pt(...origin)].join(' ')+')">'+body+'</g>'
  const floor=(u,v,z,body)=>plane([u,v,z],[c,-h*s],[s,h*c],body)
  const wall=(v,body)=>plane([0,v,2550],[c,-s*h],[0,k],body)
  const side=(u,body)=>plane([u,0,2550],[s,c*h],[0,k],body)
  const find=name=>bounds(plan.find(o=>o.name===name).parts)
  const box=(x,y,w,d,f,r=0)=>R(x,y,w,d,f,r,'#645f54',5)
  const handle=(x,y)=>C(x,y,22,'#b6824c','#664628',4)+L('M'+x+' '+y+'h85','#805a38',13)
  const entry=find('Проём · Вход в квартиру'),laundry=find('Проём · Постирочная')
  const front=find('Шкаф · короткие куртки')[1], left=entry[0]
  const span=left-find('С3 · съёмный экран')[0], passage=front-laundry[4]
  const mat=find('Большой входной коврик'), seat=find('Пуф у входа')
  const rear=c<0, edge=rear?0:-600
  const u0=s>0?0:span,v0=rear?0:passage
  // Ближние стены срезаны. Косяки и пороги остаются в плоскости пола.
  let out=area([[0,v0,0],[span,v0,0],[span,v0,-58],[0,v0,-58]],'#ccb697')+
    area([[u0,edge,0],[u0,passage,0],[u0,passage,-58],[u0,edge,-58]],'#baa487')
  out+=floor(0,0,0,box(0,edge,span,passage-edge,'#efdfc9')+
    seq(8,i=>L('M'+(i*205+118)+' 0v'+passage,'#d6bfa5',3))+
    L('M0 20H1710M0 1140H1710','#c1a88c',6))
  out+=floor(left-mat[3],front-mat[4],mat[5],drawPart('doormat',mat[3]-mat[0],mat[4]-mat[1],''))
  if(s<0){
    const y=front-entry[4],w=entry[4]-entry[1],t=2550-entry[5]
    out+=side(0,box(0,0,passage,2550,'#f1eadc')+box(y,t,w,entry[5],'#5c544e')+
      box(y+32,t+35,w-64,entry[5]-35,'#9d7656')+
      seq(9,i=>L('M'+(y+96+i*100)+' '+(t+40)+'v2055','#b89371',5))+
      box(y+55,t+65,w-110,entry[5]-96,'#c09b78')+
      C(y+w/2,985,16,'#344143',paper,5)+handle(y+144,1510)+C(y+144,1610,14,ink,'none'))
  }else{
    out+=floor(0,0,12,box(0,front-entry[4],36,entry[4]-entry[1],'#a58155')+
      L('M-215 540H170m-86-75 86 75-86 75','#206759',26))
  }
  if(rear){
    const x=left-laundry[3],w=laundry[3]-laundry[0],t=2550-laundry[5]
    const phone=find('Трубка домофона'), cat=find('Лаз в двери постирочной')
    out+=wall(passage,box(0,0,span,2550,'#eee6d8')+box(0,2475,span,75,'#dbcfbb')+
      box(x,t,w,laundry[5],'#99836a')+box(x+32,t+34,w-64,laundry[5]-34,'#fffaf0')+
      box(left-cat[3],2550-cat[5],cat[3]-cat[0],cat[5]-cat[2],'#ac8967',26)+
      box(left-cat[3]+22,2572-cat[5],cat[3]-cat[0]-44,cat[5]-cat[2]-44,'#648782',22)+
      handle(x+125,1510)+box(left-phone[3],2550-phone[5],phone[3]-phone[0],phone[5]-phone[2],'#516263',12)+
      box(left-phone[3]+14,2568-phone[5],58,220,paper,14))
  }else{
    out+=side(u0,box(-600,0,600,2550,'#caac86')+box(-566,40,526,2470,'#dfc6a5'))+
      floor(0,-600,2550,box(0,0,span,600,'#f4e6d3')+L('M560 0V600M1010 0V600','#bfa98b',5))+
      wall(0,entryFace(false,{uid:'angle'+index,pulled,dx:-s/c,dy:-h/(k*c)}))
  }
  const u=left-seat[3]-60,v=front-seat[4]+500, w=seat[3]-seat[0], d=seat[4]-seat[1],z=seat[5]+mat[5]
  if(pulled){
    const x=s>0?u:u+w,y=rear?v:v+d
    out+=floor(u-30,v-30,12,R(0,0,w+60,d+60,'#384c4935',60,'none'))
    const frontPanel=wall(y,box(u,2550-z+85,w,z-100,'#89aa97',12)+
      seq(11,i=>L('M'+(u+25+i*32)+' '+(2550-z+105)+'v300','#648a7b',6))+
      box(u,2550-z,w,95,'#9dbda9',17))
    out+=side(x,box(v,2550-z+85,d,z-100,'#678d7f',12)+
      seq(11,i=>L('M'+(v+25+i*32)+' '+(2550-z+105)+'v300','#4c7066',6))+
      box(v,2550-z,d,95,'#89a996',17))+frontPanel+
      floor(u,v,z,box(0,0,w,d,'#aac7b4',20)+R(20,20,w-40,d-40,'none',14,'#d7e4d8',6))
  }
  const seatPin=pulled?[u+w/2,v+d/2,z]:[785,0,212]
  // Координаты ориентира и смещение номера за пределы мелких деталей.
  const pins=[
    [[[266,0,1320]],[seatPin,-212,175],[[1275,0,290],230,-90]],
    [[[0,510,1620]],[seatPin,192,170],[[1300,-116,1650],170,-144]],
    [[[0,494,1390]],[[225,passage,1440],-200,-150],[[1180,passage,1320]]]
  ]
  pins[index].forEach(([p,dx=0,dy=0],i)=>{
    const [x,y]=pt(...p)
    if(dx)out+=L(`M${x} ${y}l${dx} ${dy}`,paper,19)+L(`M${x} ${y}l${dx} ${dy}`,'#155c52',9)+C(x,y,16,'#155c52',paper,5)
    out+=C(x+dx,y+dy,86,'#155c52',paper,10)+T(x+dx,y+dy+38,i+1,110,paper,700)
  })
  const corners=[0,span].flatMap(x=>[edge,passage].flatMap(y=>[pt(x,y,0),pt(x,y,2550)]))
  const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1])
  const frame=[Math.min(...xs)-145,Math.min(...ys)-90,Math.max(...xs)-Math.min(...xs)+290,Math.max(...ys)-Math.min(...ys)+250]
  return kitchenSvg(frame.join(' '),'Прихожая · '+title,out)
}

function entryGuide(i,pulled=false){
  // Сверху постирочная, справа вход, снизу шкаф, как на общем плане.
  const [x,y,angle]=[[203,37,128],[60,37,52],[85,109,-56]][i]
  return kitchenSvg('0 0 264 167','Положение на плане · '+hallViews[i][0],
    R(50,14,164,139,'#fbf8f1',3,'#879590',1.6)+
    R(54,113,64,36,'#dbba95',2,'#7b654c',1)+R(118,113,92,36,'#b5cdbf',2,'#587869',1)+
    L('M64 14H139M214 27V109M50 15V109','white',4)+
    R(126,27,82,82,'#e3ecea',4,'none')+
    (pulled?R(126,67,34,35,'#598879',7,'#fff',2):'')+
    T(102,10,'Постирочная',10,ink,600)+T(82,135,'Арка',11,ink,600)+T(164,135,'Шкаф',11,ink,600)+
    T(23,70,'Кухня',12,ink,600)+T(239,70,'Вход',12,ink,600)+
    `<g transform="translate(${x} ${y}) rotate(${angle})">`+
    L('M0 0L63 -22V22Z','none',0,'#17756024')+L('M0 0H62m-10-8 10 8-10 8','#166453',3)+
    C(0,0,6,'#166453','white',2)+'</g>')
}

function openEntry(start=5){
  const views=[
    ['Фасад',()=>entryFace(),[
      ['Шкаф · 990 мм + добор 20 мм','У двери 540 мм для пальто. Рядом 450 мм для коротких курток. Внизу открытая сушка с поддоном.'],
      ['Пуф под обувницей','Пуф 370 × 370 × 440 мм. Перед посадкой выдвинуть на коврик, затем убрать в нишу. Ложка на стойке арки.'],
      ['У кухни · 700 мм','Дубовая арка с тёплой подсветкой. Крючки для поводка и шлейки, лоток для ключей и закрытый ящик.']]],
    ['Хранение',()=>entryFace(true),[
      ['Одежда и обувь','Штанги на высоте 1 980 мм. Под ними 1 300 мм для пальто и 930 мм для курток. Под одеждой 8 пар, над аркой ещё 4.'],
      ['Шапки и мелочи','В арке открытая полка 640 × 260 мм на высоте 1 660 мм. Внизу лоток для ключей и выдвижной ящик. За панно две съёмные кассеты.'],
      ['Доступ к С3','Выдвинуть станцию, снять узкий экран и разделитель. Выше снимаются ящик и задник арки. Размер ревизии уточнить по месту.']]],
    ['Робот',()=>entryMap(objects),[
      ['Станция · Ш × Г × В','450 × 500 × 400 мм. Открытая ниша 490 × 580 × 730 мм. По 20 мм по бокам, 330 мм сверху.'],
      ['Маршрут','Закрыть дверь постирочной. От передней грани станции до стены 1 190 мм. Робот объезжает коврик со стороны кухни.'],
      ['Перед заказом','Сверить боковые зазоры, выезд и подъём крышки с паспортом станции. При необходимости выдвигать базу для обслуживания.']]],
    ['Точки',()=>entryMap(objects,true),[
      ['1 · Домофон','На стене справа при входе, центр трубки +1 440 мм.'],
      ['2 · Сушилки','Две розетки на боковине, центр +310 мм. Шнуры над поддоном внутри ниши.'],
      ['3 · Ложка','Длина 700 мм. Верх +1 650 мм, на стойке у пуфа.'],
      ['4 · Станция','Отдельная розетка над базой, центр +555 мм.'],
      ['5 · Подсветка','Тёплый профиль 400 мм в арке, низ +1 890 мм.']]],
    ['Обувь',shoeLayout,[
      ['8 повседневных пар','По две пары в трёх лотках полного выдвижения над пуфом. Ещё две на полке над сушкой.'],
      ['4 сезонные пары','Два яруса над аркой, по две пары без коробок. Поддон сушки в расчёт не входит.'],
      ['Проверить по обуви','Расчёт на один ботинок до 320 × 115 мм. В лотке высота 150 мм, на полке 190 мм, в антресоли 240 мм. Сапоги и объёмные зимние пары займут больше места.']]]
  ]
  let angle=0,pulled=false
  const options=hallViews.map(([title],i)=>'<button data-angle="'+i+'">'+title+'</button>').join('')
  dialog('Прихожая',`<div class="kitchenStudy entryStudy">
    <div class="kTabs" role="group" aria-label="Вид прихожей"><button data-entry="5">Ракурсы</button>${views.map(([name],i)=>'<button data-entry="'+i+'">'+name+'</button>').join('')}</div>
    <div class="kBody"><div class="kBoard"><div class="kTools"><span></span><button data-enlarge aria-pressed="false">Увеличить</button></div>
    <div class="hallAngles" role="group" aria-label="Сторона обзора">${options}</div>
    <div class="kViewport"><div class="kCanvas"></div></div><p class="kHint"></p></div>
    <div class="kSide"><div class="hallLocator"><div></div><button class="hallSeat" aria-pressed="false">Выдвинуть пуф</button></div><dl class="kStack" aria-live="polite"></dl><button class="link" data-locate>Показать на плане ↗</button></div></div>
  </div>`)
  const root=modal.querySelector('.entryStudy')
  const find=s=>root.querySelector(s)
  let current=start
  function scale(on){
    const view=find('.kViewport')
    view.classList.toggle('enlarged',on)
    find('[data-enlarge]').textContent=on?'Вписать':'Увеличить'
    find('[data-enlarge]').setAttribute('aria-pressed',on)
    view.scrollTo((view.scrollWidth-view.clientWidth)/2,(view.scrollHeight-view.clientHeight)/2)
  }
  function render(i){
    current=i
    root.classList.toggle('isShoes',i===4)
    for(const b of root.querySelectorAll('[data-entry]'))b.setAttribute('aria-pressed',+b.dataset.entry===i)
    const spatial=i===5
    root.classList.toggle('isSpatial',spatial)
    find('.hallAngles').hidden=find('.hallLocator').hidden=!spatial
    if(spatial){
      for(const b of root.querySelectorAll('[data-angle]'))b.setAttribute('aria-pressed',+b.dataset.angle===angle)
      find('.hallSeat').textContent=pulled?'Убрать пуф':'Выдвинуть пуф'
      find('.hallSeat').setAttribute('aria-pressed',pulled)
      find('.kTools span').textContent='Объёмный вид · '+hallViews[angle][0].toLowerCase()
      find('.kCanvas').innerHTML=entryAngle(objects,angle,pulled)
      find('.hallLocator div').innerHTML=entryGuide(angle,pulled)
      find('.kStack').innerHTML=hallViews[angle][2].map((label,j)=>
        '<div><dt><span>'+(j+1)+'</span>'+(pulled&&label==='Пуф под обувницей'?'Пуф на коврике':label)+'</dt></div>').join('')
      find('.kHint').textContent=['Зелёная стрелка показывает вход. Сушилка у двери, станция робота ближе к кухне.',
        'Входная дверь прямо по ходу из кухни. Справа от неё шкаф с обувницей.',
        'Спиной к шкафу. Напротив дверь постирочной, справа выход из квартиры.'][angle]
      if(pulled)find('.kHint').textContent='Пуф выдвинут на 500 мм и сдвинут на 60 мм к двери. До стены постирочной остаётся 670 мм.'
      scale(false)
      return
    }
    const [,draw,notes]=views[i]
    find('.kTools span').textContent=i===4?'Сверху · полезные размеры':i<2?'От постирочной · вход слева':'План сверху · вход справа'
    find('.kHint').textContent=i===4?'Ширина × глубина × высота в мм. Указано место внутри одного уровня.':i===3?'Точки предварительные. Сверить размещение, защиту и выводы с электриком.':i===2?'Штриховая линия — маршрут при закрытой двери.':'Размеры в мм. Высоты указаны от пола.'
    find('.kCanvas').innerHTML=draw()
    find('.kStack').innerHTML=notes.map(([label,t])=>'<div><dt>'+label+'</dt><dd>'+t+'</dd></div>').join('')
    scale(false)
  }
  find('[data-locate]').onclick=()=>{modal.close();focusEntry(current===5?2:current)}
  find('[data-enlarge]').onclick=()=>scale(!find('.kViewport').classList.contains('enlarged'))
  for(const b of root.querySelectorAll('[data-entry]'))b.onclick=()=>render(+b.dataset.entry)
  for(const b of root.querySelectorAll('[data-angle]'))b.onclick=()=>{angle=+b.dataset.angle;render(5)}
  find('.hallSeat').onclick=()=>{pulled=!pulled;render(5)}
  render(start)
}
