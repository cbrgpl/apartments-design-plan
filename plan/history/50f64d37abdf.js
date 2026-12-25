'use strict'

// Координаты относительно проёма: вправо, в глубину, вверх от полки.
function shoeBay(place,projection,uid,slide=0,drying=false){
  const {dx,dy}=projection
  const [w,d,h]=place.clear
  const tray=place.across
  const pt=(x,y,z)=>[x+dx*y,h+dy*y-z]
  const face=(points,fill,stroke='#594532',thickness=2)=>
    '<polygon points="'+points.map(p=>pt(...p).join(',')).join(' ')+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+thickness+'" stroke-linejoin="round"/>'
  const back=(y,z,H,fill)=>face([[0,y,z],[w,y,z],[w,y,H],[0,y,H]],fill)
  const base=(y,Y,z,fill)=>face([[0,y,z],[w,y,z],[w,Y,z],[0,Y,z]],fill)
  const side=(x,y,Y,H,fill)=>face([[x,y,0],[x,Y,0],[x,Y,H],[x,y,H]],fill)
  const clip=R(0,0,w,h,'white',0,'none')
  let out='<defs><clipPath id="'+uid+'">'+clip+'</clipPath></defs><g clip-path="url(#'+uid+')">'+
    R(0,0,w,h,'#72563e',0,'none')+back(d,0,h,'#806145')+
    side(0,0,d,h,'#ad835b')+side(w,0,d,h,'#b58d69')+base(0,d,0,'#e2bb8b')
  const frame=R(0,0,w,h,'none',0,'#604a33',4)
  if(slide){
    out+='</g>'+frame+'<g data-reach="'+slide+'">'+base(-slide,0,-14,'#a47952')+
      side(dx>0?0:w,-slide,0,48,'#b8875a')+base(-slide,0,0,'#f4d6aa')
  }
  if(drying)out+=base(0,d,0,'#627c79')

  // Поперечные сечения ботинка от носка до пятки. Подошва 320 × 115 мм.
  function shoe(x,y,i){
    const p=(u,v,z)=>tray?[x+v,y+57.5+u+20-slide,z]:[x+57.5+u,y+v,z]
    const dark='#414846',light='#fcf4df'
    const [upper,shade]=i<2?['#d99661','#985d43']:['#74a59b','#416d69']
    const sections=[[0,19,31],[17,48,47],[66,57.5,55],[132,54,77],[192,48,120],[264,50,112],[307,43,132],[320,27,128]]
    const rim=(j,sign,z)=>{const [v,b,Z]=sections[j];return p(sign*b,v,z??Z)}
    const sign=tray?-1:dx>0?1:-1
    const order=sections.map((_,j)=>j)
    if(!tray||dx<0)order.reverse()
    let body=face([p(-53,12,1),p(53,12,1),p(53,314,1),p(-53,314,1)],'#422b2044','none')
    for(let j=1;j<order.length;j++){
      const a=order[j-1],b=order[j]
      body+=face([rim(a,-sign,0),rim(b,-sign,0),rim(b,-sign),rim(a,-sign)],shade,shade,1)
    }
    for(let j=1;j<order.length;j++){
      const a=order[j-1],b=order[j]
      body+=face([rim(a,sign,0),rim(b,sign,0),rim(b,sign,22),rim(a,sign,22)],light,dark,1)+
        face([rim(a,sign,22),rim(b,sign,22),rim(b,sign),rim(a,sign)],shade,shade,1)+
        face([rim(a,-1),rim(b,-1),rim(b,1),rim(a,1)],upper,upper,1)
    }
    const end=order.at(-1)
    body+=face([rim(end,-1,0),rim(end,1,0),rim(end,1),rim(end,-1)],shade,dark,1)+
      face([rim(end,-1,0),rim(end,1,0),rim(end,1,22),rim(end,-1,22)],light,dark,1)
    const opening=Array.from({length:14},(_,j)=>{
      const a=j*Math.PI/7
      return p(31*Math.cos(a),250+48*Math.sin(a),122+4*Math.sin(a))
    })
    body+=face(opening,dark,shade,6)
    for(const v of [100,126,152,178]){
      const z=v<132?55+(v-66)/3:77+(v-132)*.72
      body+=face([p(-31,v,z),p(31,v,z),p(31,v+8,z+5),p(-31,v+8,z+5)],light,'none')
    }
    return '<g data-shoe="'+i+'">'+body+'</g>'
  }
  const positions=shoePositions(place)
  const order=positions.map((_,i)=>i)
  if(tray||dx<0)order.reverse()
  if(!projection.empty)for(const i of order)out+=shoe(positions[i][0],positions[i][1],i)
  if(slide)out+=side(dx>0?w:0,-slide,0,48,'#bd8a5b')+
    L(`M${pt(dx>0?w:0,-slide,9)}L${pt(dx>0?w:0,0,9)}`,'#5f726e',8)+back(-slide,-14,47,'#d7ae7d')+
    L(`M${pt(w/2-50,-slide,23)}h100`,'#684c35',9)
  return out+'</g>'+(slide?'':frame)
}


// Из прихожей смотрим на стену напротив постирочной. Справа на развёртке — кухня.
function entryFace(open=false,scene=null,drawer=open?1:0,empty=false){
  const outline='#605c51',oak='#dfb587',cream='#f3eee3',green='#7c9b8c',brass='#bb874f'
  const panel=(x,y,w,h,c,r=2,s=outline)=>R(x,y,w,h,c,r,s,4)
  const line=(d,c=outline,w=5)=>L(d,c,w)
  const label=(x,y,t)=>T(x,y,t,64,'#334e49',600)
  const grip=(x,y,w)=>line('M'+x+' '+y+'h'+w,'#695440',10)
  const ledge=(x,y,w)=>panel(x,y,w,18,oak)
  const bin=(x,y,w)=>panel(x,y,w,219,'#d5b68f',12)+panel(x+w/2-41,y+57,82,38,cream,5)
  const sockets=(x,y,n)=>panel(x,y,80*n,80,'#fffdf4',9)+seq(n,i=>C(x+40+i*80,y+40,25,'#e0e5df',outline,4))
  const width=(x,w)=>line(`M${x} 2590v75m0-38h${w}m0-37v75`)+label(x+w/2,2740,mm(w))
  const uid=scene?.uid||(open?'inside':'outside')
  let out='<defs><linearGradient id="hallOak" x2="0" y2="1"><stop stop-color="#ffe6b2"/><stop offset="1" stop-color="#c49363"/></linearGradient></defs>'
  out+=panel(0,0,1710,2550,oak)+panel(0,0,1710,40,cream)
  const projection={dx:scene?.dx ?? -.23,dy:scene?.dy ?? -.34,empty}
  const bay=(x,y,place,n,slide=0,drying=false)=>
    `<g transform="translate(${x} ${y})">${shoeBay(place,projection,uid+n,slide,drying)}</g>`
  const [tray,shelf,drying]=shoePlaces06
  let extended=''
  // 540 мм для пальто и 450 мм для курток. Над аркой один отсек без перегородок.
  for(const [x,w,h] of [[20,540,400],[560,450,400],[1010,700,580]]){
    out+=panel(x,40,w,h,open?'#f2dcc0':cream)
    if(open&&w===700){
      out+=panel(x+30,80,640,500,'#ba9167')+
        L('M1040 580l52-74h536l52 74Z',outline,4,'#e1bb8f')+
        panel(x+59,305,582,222,'#dfb37a',14)+panel(x+279,345,142,48,cream,12)+
        label(x+w/2,220,'Мелочи')
    }else if(open)out+=bin(x+32,h-205,w-64)
    else{
      out+=grip(x+w/2-48,h-6,96)
    }
  }
  out+=panel(20,440,540,1430,open?'#f4e1c4':green)+panel(560,440,450,1060,open?'#f4e1c4':green)
  if(open){
    for(const [x,w,bottom] of [[20,540,1870],[560,450,1500]]){
      const right=x+w
      out+=panel(x+15,456,w-30,bottom-472,'#d1ac80')+
        L(`M${x+15} 456h${w-30}l-62 64H${x+15}Z`,'none',0,'#ae875f')+
        L(`M${right-15} 456v${bottom-472}l-62-64V520Z`,'none',0,'#bf956a')+
        L(`M${x+15} ${bottom-16}h${w-30}l-62-64H${x+15}Z`,'none',0,'#efd1a7')
    }
    out+=line('M35 570H545M578 570H990',outline,13)
    for(const [x,c] of [[145,'#7d928e'],[290,'#c98358'],[430,'#667587'],[693,'#678679'],[870,'#bd9859']]){
      const len=x>560?650:980
      out+=line(`M${x-20} 576a23 23 0 1 1 23 25v42`)+
        L(`M${x} 628l-85 52 -23 496 28 5 -6 ${len-417}h172l-6 ${417-len} 27-5 -20-496Z`,outline,4,c)+
        line(`M${x-47} 660l47 104 45-104m-45 104v${len}`,cream,6)
    }
  }else out+=line('M290 440V1870')+line('M260 1210v195M320 1210v195M945 1210v195','#eed8b5',12)
  out+=panel(20,1870,540,230,oak)+bay(40,1890,shelf,'daily')
  for(let i=0;i<tray.levels;i++){
    const y=1500+190*i
    out+=panel(560,y,450,190,open||drawer===i+1?oak:cream)
    if(drawer===i+1){
      // Выдвинутый лоток рисуем последним, перед соседними фасадами.
      extended=bay(615,y+20,tray,'drawer'+i,540)
    }else if(open)out+=bay(615,y+20,tray,'drawer'+i)
    else out+=grip(725,y+55,120)
  }
  out+=panel(20,2100,540,450,oak)+panel(45,2520,490,30,'#456461')+bay(50,2100,drying,'drying',0,true)+sockets(48,2200,2)
  if(!empty)out+=line('M88 2240q-30 42 32 85l44 42M168 2240q8 49 125 49t102 85','#756754',6)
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
  out+=line('M1160 655h400','#fff0be',12)+panel(1010,1630,700,30,oak)+
    panel(1310,1660,400,160,cream)+grip(1450,1710,120)
  if(drawer===4){
    out+=panel(1010,1660,300,160,oak)+panel(1040,1685,240,110,'#775b43')
    // Вид сверху на содержимое выдвинутого ящика в плоскости его дна.
    const {dx,dy}=projection
    const contents=panel(0,0,240,330,'#f4dcbc')+
      panel(14,12,212,112,'#fffcf0',6)+seq(12,i=>line('M'+(24+i*17)+' 20v96','#b5b7a8',4))+
      line('M0 138H240M126 138V330','#95754c')+
      panel(10,154,104,160,'#8db3bb',8)+seq(3,i=>line('M24 '+(178+i*48)+'h76','#dcece8',6))+
      seq(3,i=>`<g transform="translate(183 238) rotate(${i*120})">`+line('M0 0V-65','#4d6160',10)+'</g>')+
      C(183,238,20,green,outline,4)
    extended=`<g data-kit="350" transform="translate(1040 1795)">`+
      L(`M0 0l${-dx*330} ${-dy*330}h240l${dx*330} ${dy*330}Z`,outline,4,oak)+
      `<g transform="matrix(1 0 ${-dx} ${-dy} 0 0)">${contents}</g>`+
      panel(-350*dx-30,-350*dy-36,300,60,green,6)+grip(-350*dx+75,-350*dy-7,90)+'</g>'
  }else out+=panel(1010,1660,300,160,green)+grip(1115,1710,90)
  out+=line('M1025 900v625','#60452f',15)+panel(1012,1508,27,92,brass,12)+C(1025,900,14,brass,outline,4)
  // Пылесос без порога. Справа от ниши съёмный экран перед С3.
  out+=panel(1030,1820,490,730,'#af8b68')+sockets(1040,1955,1)+
    panel(1050,2150,450,400,'#f7f6ef',34)+line('M1060 2220h430')+
    panel(1070,2370,410,180,'#485457',20)+panel(1103,2453,344,97,'#dfebe7',38)+
    C(1275,2287,17,'#88ab9d','none',0)+panel(1540,1820,170,730,open?'#f9e7cc':oak)
  if(open)out+=panel(1565,1823,120,722,'#df9e72')+label(1625,2220,'С3')
  else out+=seq(6,i=>line('M'+(1555+i*28)+' 1845v678','#b4875d',8))
  out+=extended
  if(scene)return out.replaceAll('hallOak',uid+'Oak')
  out+=line('M-25 0h-86v2550h86')+'<g transform="translate(-151 1275) rotate(-90)">'+label(0,0,'2 550 мм')+'</g>'
  out+=width(20,540)+width(560,450)+width(1010,700)+label(855,2870,'1 710 мм с добором 20 мм')
  for(const [y,t] of [[40,'2 510'],[620,'1 930'],[890,'1 660'],[1630,'920'],[1820,'730'],[2150,'400'],[2550,'0']])
    out+=line('M1710 '+y+'h60','#8b9690',4)+T(1880,y+19,t,60,'#50655e',500)
  return kitchenSvg('-240 -54 2280 2990','Прихожая со стороны постирочной · размеры в мм',out.replaceAll('hallOak',uid+'Oak'))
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
    const labels=[[6600,2460],[6660,3210],[6060,3150],[5790,3835],[5190,3210]]
    marks.forEach((name,i)=>{
      const o=visible.find(o=>o.name===name)
      const [x,y,,X,Y]=bounds(o.parts),[a,b]=labels[i]
      out+=symbol(o,o.parts)+L(`M${(x+X)/2} ${(y+Y)/2}L${a} ${b}`,'#954824',10)+
        C(a,b,82,'#954824',paper,7)+T(a,b+29,i+1,85,paper,700)
    })
  }else{
    out+=R(5080,3380,170,430,'#f5e4c5',0,'#b47e44',5)+
      L('M5080 3360v-130m170 130v-130M5080 3260h170','#855a38',8)+T(5165,3200,'170',68,'#76481e',700)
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
  const slots=shoePlaces06.map((place,index)=>{
    const {clear:[w,d,h],levels,name,across}=place
    const cx=[245,745,1395][index]
    const x=cx-w/2,y=182+(500-d)/2
    return txt(cx,51,name)+txt(cx,113,w+' × '+d+' × '+h,31,'#667875')+
      R(x-10,y-10,w+20,d+20,'#f9eedb',14,'#aa8054',7)+
      shoePositions(place).map(([u,v],i)=>shoe(x+u,y+v,across,i)).join('')+
      txt(cx,784,levels+' × 2 = '+(levels*2)+' '+(levels===3?'пар':'пары'),42)
  }).join('')
  return kitchenSvg('0 0 1790 870','Обувь сверху. Восемь пар для хранения и две на поддоне',slots)
}

// Координаты фасада: u от входа к кухне, v от шкафа к постирочной, z от пола.
const hallViews=[
  ['От входа',38,['Шкаф и сушка','Пуф под обувницей','Станция у кухни']],
  ['Из кухни',-38,['Входная дверь','Пуф под обувницей','Полка для шапок']],
  ['От шкафа',-146,['Входная дверь','Трубка домофона','Постирочная и лаз']]
]

function entryAngle(plan,index,pulled=false,drawer=0,empty=false){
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
      wall(0,entryFace(false,{uid:'angle'+index,pulled,dx:-s/c,dy:-h/(k*c)},pulled?0:drawer,empty))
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

// Отметки взяты из тех же габаритов, что и срезы плана.
function entryHeights(plan){
  const box=name=>bounds(plan.find(o=>o.name===name).parts)
  const coat=box('Встроенный шкаф · верхняя одежда')
  const jacket=box('Шкаф · короткие куртки')
  const bin=box('С3 · большой ящик для мелочей')
  const tray=n=>box('Обувница · лоток '+n)
  const top=bin[5],ceiling=2550
  const green='#cae0d6',woodTone='#f0d7b0',cream='#fbf7ed',blue='#d9e7f1'
  const text=(x,y,t,n=68,c=ink)=>T(x,y,t,n,c,600)
  const rule=d=>L(d,'#576c71',5)
  const span=(x,a,b)=>rule(`M${x-22} ${a}h44m-22 0V${b}m-22 0h44`)+
    text(x+122,(a+b)/2+23,mm(b-a),65,'#16594d')
  function column(x,w,rows){
    let z=0,s=''
    for(const [Z,name,fill] of rows){
      const h=Z-z,y=ceiling-Z
      s+=R(x,y,w,h,fill,3,'#687973',5)+text(x+w/2,y+h/2+20,name,Math.min(68,w/(name.length*.71)))+span(x+w+54,y,y+h)
      z=Z
    }
    return s+text(x+w/2,2690,mm(w))
  }
  let out=rule('M0 0H2640M0 2550H2640')+R(0,4,2640,32,'#e0e5e7',0,'none')+
    text(1320,-55,'До потолка 40 мм',68)+
    column(0,coat[3]-coat[0],[
      [box('Ниша сушки · боковины')[5],'Сушка',blue],[coat[2],'Обувь',woodTone],
      [coat[5],'Пальто',green],[top,'Антресоль',cream]])+
    column(880,jacket[3]-jacket[0],[
      [tray(1)[2],'Пуф',blue],...[1,2,3].map(n=>[tray(n)[5],'Лоток '+n,woodTone]),
      [jacket[5],'Куртки',green],[top,'Антресоль',cream]])+
    column(1680,bin[3]-bin[0],[
      [box('С3 · ящик для мелочей')[2],'Станция',blue],[box('С3 · полка для ключей')[5],'Ящики и полка',woodTone],
      [box('Полка для шапок и мелочей')[5],'Крючки',green],[bin[2],'Шапки',woodTone],[top,'Мелочи',cream]])+
    rule('M-40 0h-85v2550h85')+
    '<g transform="translate(-175 1275) rotate(-90)">'+text(0,0,'2 550 мм от пола до потолка',72)+'</g>'+
    text(1180,2830,'Ширина секций · мм',60)
  return kitchenSvg('-315 -165 3070 3090','Высоты секций в мм, от пола до потолка 2 550 мм',out)
}

function openEntry(start=5,drawer=1){
  let angle=0,pulled=false,empty=false
  const views=[
    ['Фасад',()=>entryFace(),[
      ['Шкаф · 990 мм + добор 20 мм','У двери 540 мм для пальто. Рядом 450 мм для коротких курток. Внизу открытая сушка для двух пар.'],
      ['Пуф под обувницей','Пуф 370 × 370 × 440 мм. Перед посадкой выдвинуть на коврик, затем убрать в нишу. Ложка на стойке арки.'],
      ['У кухни · 700 мм','Дубовая арка с тёплой подсветкой. Крючки для поводка и шлейки, полка для ключей и два ящика под ней.']]],
    ['Хранение',()=>entryFace(true,null,drawer,empty),[
      ['Одежда и обувь','Штанги на высоте 1 980 мм. Под ними 1 300 мм для пальто и 930 мм для курток. Под одеждой 8 пар, на поддоне ещё 2.'],
      ['Шапки и мелочи','В арке открытая полка 640 × 260 мм на высоте 1 660 мм. Над ней один большой ящик для мелочей 700 × 396 × 580 мм. Под ключами два ящика. 300 мм для робота, 400 мм для перчаток и ключей.'],
      ['Доступ к С3','Выдвинуть станцию, снять узкий экран и разделитель. Выше снимаются ящики и задник арки. Размер ревизии уточнить по месту.']]],
    ['Робот',()=>entryMap(objects),[
      ['Станция · Ш × Г × В','450 × 500 × 400 мм. Открытая ниша 490 × 580 × 730 мм. По 20 мм по бокам, 330 мм сверху.'],
      ['Слева от станции','Узкая боковина занимает 20 мм. За экраном шириной 170 мм в глубине стоит С3. Перед трубой 430 мм до экрана. Оставить доступ для ревизии.'],
      ['Маршрут','Закрыть дверь постирочной. От передней грани станции до стены 1 190 мм. Робот объезжает коврик со стороны кухни.'],
      ['Перед заказом','Сверить боковые зазоры, выезд и подъём крышки с паспортом станции. При необходимости выдвигать базу для обслуживания.']]],
    ['Точки',()=>entryMap(objects,true),[
      ['1 · Домофон','На стене справа при входе, центр трубки +1 440 мм.'],
      ['2 · Сушилки','Блок из двух розеток на боковине у входной двери, центр +310 мм. Шнуры над поддоном внутри ниши.'],
      ['3 · Ложка','Длина 700 мм. Верх +1 650 мм, на стойке у пуфа.'],
      ['4 · Станция','Отдельная розетка над базой, центр +555 мм.'],
      ['5 · Подсветка','Тёплый профиль 400 мм в арке, низ +1 890 мм.']]],
    ['Обувь',shoeLayout,[
      ['8 повседневных пар','По две пары в трёх лотках полного выдвижения над пуфом. Ещё две на полке над сушкой.'],
      ['2 пары на сушке','Из 540 мм после двух боковин по 20 мм остаётся 500 мм. Поддон 490 мм, внутри 480 мм. Четыре ботинка по 115 мм занимают 460 мм.'],
      ['Запас 20 мм на весь ряд','Расчёт для подошвы 320 × 115 мм. От поддона до полки 420 мм, до низа розеток сбоку 240 мм. Для широкой обуви сверить размеры и место под вилки.']]],
    ['Ракурсы'],
    ['Высоты',()=>entryHeights(objects),[
      ['Высоты секций','Вертикальные размеры рядом с каждой секцией. Внизу указана ширина без добора 20 мм. Высота шкафа 2 510 мм, до потолка 40 мм.'],
      ['От чистого пола','Поддон +30 мм, розетки +310 мм, полка для ключей +920 мм, полка для шапок +1 660 мм, штанги +1 980 мм.'],
      ['Ящик над аркой','Низ +1 930 мм, верх +2 510 мм. Внутри 640 × 340 × 500 мм без полок. Для лёгких вещей.']]]
  ]
  const options=hallViews.map(([title],i)=>'<button data-angle="'+i+'">'+title+'</button>').join('')
  dialog('Прихожая',`<div class="kitchenStudy entryStudy">
    <div class="kTabs" role="group" aria-label="Вид прихожей">${[5,0,1,6,2,3,4].map(i=>'<button data-entry="'+i+'">'+views[i][0]+'</button>').join('')}</div>
    <div class="kBody"><div class="kBoard"><div class="kTools"><span></span><div class="hallActions"><button data-empty aria-pressed="false">Без обуви</button><button data-enlarge aria-pressed="false">Увеличить</button></div></div>
    <div class="hallAngles" role="group" aria-label="Сторона обзора">${options}</div>
    <div class="hallDrawer" role="group" aria-label="Ящики прихожей"><span>Выдвинуть</span>${['Убрать','Верхний','Средний','Нижний','Для робота'].map((label,i)=>'<button data-drawer="'+i+'">'+label+'</button>').join('')}</div>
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
    const rack=current===1||current===5&&angle!==2
    view.scrollTo((view.scrollWidth-view.clientWidth)/2,(view.scrollHeight-view.clientHeight)*(on&&rack ? .85 : .5))
  }
  function render(i){
    current=i
    root.classList.toggle('isShoes',i===4)
    for(const b of root.querySelectorAll('[data-entry]'))b.setAttribute('aria-pressed',+b.dataset.entry===i)
    const spatial=i===5
    root.classList.toggle('isSpatial',spatial)
    find('.hallAngles').hidden=find('.hallLocator').hidden=!spatial
    const drawers=i===1||spatial&&angle!==2
    find('.hallDrawer').hidden=!drawers
    find('[data-empty]').hidden=!drawers
    find('[data-empty]').setAttribute('aria-pressed',empty)
    find('[data-empty]').textContent=empty?'С обувью':'Без обуви'
    for(const b of root.querySelectorAll('[data-drawer]'))b.setAttribute('aria-pressed',+b.dataset.drawer===drawer)
    const detail=drawer===4?'Зелёный ящик для фильтров, щёток и сухих салфеток. Внутри около 240 × 330 × 110 мм. Фасад показан в разрезе.':'Ход лотка 540 мм. Внутри 340 × 500 × 150 мм для двух пар. Фасад показан в разрезе.'
    if(spatial){
      for(const b of root.querySelectorAll('[data-angle]'))b.setAttribute('aria-pressed',+b.dataset.angle===angle)
      find('.hallSeat').textContent=pulled?'Убрать пуф':'Выдвинуть пуф'
      find('.hallSeat').setAttribute('aria-pressed',pulled)
      find('.kTools span').textContent='Объёмный вид · '+hallViews[angle][0].toLowerCase()
      find('.kCanvas').innerHTML=entryAngle(objects,angle,pulled,drawer,empty)
      find('.hallLocator div').innerHTML=entryGuide(angle,pulled)
      find('.kStack').innerHTML=hallViews[angle][2].map((label,j)=>
        '<div><dt><span>'+(j+1)+'</span>'+(pulled&&label==='Пуф под обувницей'?'Пуф на коврике':label)+'</dt></div>').join('')
      find('.kHint').textContent=['Зелёная стрелка показывает вход. Сушилка у двери, станция робота ближе к кухне.',
        'Входная дверь прямо по ходу из кухни. Справа от неё шкаф с обувницей.',
        'Спиной к шкафу. Напротив дверь постирочной, справа выход из квартиры.'][angle]
      if(drawers&&drawer)find('.kHint').textContent=detail
      if(pulled)find('.kHint').textContent='Пуф выдвинут на 500 мм и сдвинут на 60 мм к двери. До стены постирочной остаётся 670 мм.'
      scale(find('[data-enlarge]').getAttribute('aria-pressed')==='true')
      return
    }
    const [,draw,notes]=views[i]
    find('.kTools span').textContent=i===6?'Вход слева · размеры в мм':i===4?'Сверху · полезные размеры':i<2?'От постирочной · вход слева':'План сверху · вход справа'
    find('.kHint').textContent=i===6?'Высоты даны по внешним габаритам. Секции разнесены для читаемости.':i===4?'Ширина × глубина × высота в мм. Указано место внутри одного уровня.':i===3?'Точки предварительные. Сверить размещение, защиту и выводы с электриком.':i===2?'Штриховая линия — маршрут при закрытой двери.':'Размеры в мм. Высоты указаны от пола.'
    if(i===1&&drawer)find('.kHint').textContent=detail
    find('.kCanvas').innerHTML=draw()
    find('.kStack').innerHTML=notes.map(([label,t])=>'<div><dt>'+label+'</dt><dd>'+t+'</dd></div>').join('')
    scale(find('[data-enlarge]').getAttribute('aria-pressed')==='true')
  }
  find('[data-locate]').onclick=()=>{
    modal.close()
    if(drawer&&!find('.hallDrawer').hidden){
      focusEntry(4)
      if(drawer===4){
        const kit=objects.find(o=>o.kind==='robotKit')
        range(kit.box[2],kit.box[5]);select(kit)
        return
      }
      const z=objects.filter(o=>o.kind==='shoeDrawer').sort((a,b)=>b.box[2]-a.box[2])[drawer-1].box[2]
      range(z+20,z+150)
    }else focusEntry(current===6?1:current===5?2:current)
  }
  find('[data-enlarge]').onclick=()=>scale(!find('.kViewport').classList.contains('enlarged'))
  for(const b of root.querySelectorAll('[data-entry]'))b.onclick=()=>render(+b.dataset.entry)
  for(const b of root.querySelectorAll('[data-angle]'))b.onclick=()=>{angle=+b.dataset.angle;render(5)}
  for(const b of root.querySelectorAll('[data-drawer]'))b.onclick=()=>{
    drawer=+b.dataset.drawer
    if(drawer)pulled=false
    render(current)
  }
  find('[data-empty]').onclick=()=>{empty=!empty;render(current)}
  find('.hallSeat').onclick=()=>{pulled=!pulled;drawer=0;render(5)}
  render(start)
}
