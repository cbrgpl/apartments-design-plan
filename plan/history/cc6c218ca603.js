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
  // Открытый короб в разрезе. Передний борт и фасад показаны до середины высоты.
  const t=board06,front=2*t-slide,rear=front+d
  const wall=x=>face([[x,front-t,h],[x+t,front-t,h],[x+t,rear+t,h],[x,rear+t,h]],'#f2d3a3')
  if(slide){
    out+='</g>'+frame+'<g data-reach="'+slide+'">'+
      back(rear,0,h,'#986940')+base(rear,rear+t,h,'#f2d3a3')+
      side(dx>0?0:w,front-t,rear+t,h,'#b8875a')+wall(dx>0?-t:w)+
      base(front,rear,0,usableFill)
  }
  if(drying)out+=base(0,d,0,'#627c79')

  // Поперечные сечения ботинка от носка до пятки. Подошва 320 × 115 мм.
  function shoe(x,y,i){
    const p=(u,v,z)=>tray?[x+v,y+57.5+u-slide,z]:[x+57.5+u,y+v,z]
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
  if(place.contents!==undefined){
    out+=`<g transform="matrix(1 0 ${-dx} ${-dy} ${dx*rear} ${h+dy*rear})">${place.contents}</g>`
  }else if(place.care){
    // Поперечные разделители и плоские принадлежности для ухода за обувью.
    const item=(x,y,W,D,H,fill)=>{
      const a=y+front,b=a+D,X=x+W
      return face([[x,a,0],[X,a,0],[X,a,H],[x,a,H]],'#99734d')+
        face([[x,a,H],[X,a,H],[X,b,H],[x,b,H]],fill)
    }
    out+='<g data-care="true">'+item(0,255,w,8,38,'#af8457')+
      item(25,300,290,150,33,'#81b8b1')+item(30,80,112,130,37,'#f7dd96')+
      item(174,50,102,170,25,'#bd8650')+seq(6,i=>item(180,58+i*26,88,10,35,'#574437'))+'</g>'
  }else if(!projection.empty){
    const positions=shoePositions(place)
    const order=positions.map((_,i)=>i)
    if(tray||dx<0)order.reverse()
    for(const i of order)out+=shoe(positions[i][0],positions[i][1],i)
  }
  if(slide){
    const near=dx>0?w+t:-t
    out+=side(near,front-t,rear+t,h,'#bd8a5b')+wall(dx>0?w:-t)+
      L(`M${pt(near,front-t,9)}L${pt(near,rear+t,9)}`,'#5f726e',8)+
      back(front-t,-t,40,'#bd8a5b')+base(front-t,front,40,'#f2d3a3')+
      face([[-t-runner06,-slide,-t],[w+t+runner06,-slide,-t],[w+t+runner06,-slide,40],[-t-runner06,-slide,40]],place.color||'#d7ae7d')+
      L(`M${pt(w/2-50,-slide,20)}h100`,'#684c35',9)
  }
  return out+'</g>'+(slide?'':frame)
}


// Из прихожей смотрим на стену напротив постирочной. Справа на развёртке — кухня.
function entryFace(open=false,scene=null,drawer=0,empty=false){
  const outline='#605c51',oak='#dfb587',cream='#f3eee3',green='#7c9b8c',brass='#bb874f'
  const panel=(x,y,w,h,c,r=2,s=outline)=>R(x,y,w,h,c,r,s,4)
  const line=(d,c=outline,w=5)=>L(d,c,w)
  const label=(x,y,t)=>T(x,y,t,64,'#334e49',600)
  const grip=(x,y,w)=>line('M'+x+' '+y+'h'+w,'#695440',10)
  const bin=(x,y,w)=>panel(x,y,w,219,'#d5b68f',12)+panel(x+w/2-41,y+57,82,38,cream,5)
  const sockets=(x,y,n)=>panel(x,y,80*n,80,'#fffdf4',9)+seq(n,i=>C(x+40+i*80,y+40,25,'#e0e5df',outline,4))
  const width=(x,w)=>line(`M${x} 2590v75m0-38h${w}m0-37v75`)+label(x+w/2,2740,mm(w))
  const uid=scene?.uid||(open?'inside':'outside')
  let out='<defs><linearGradient id="hallOak" x2="0" y2="1"><stop stop-color="#ffe6b2"/><stop offset="1" stop-color="#c49363"/></linearGradient></defs>'
  out+=panel(0,0,1710,2550,oak)+panel(0,0,1710,40,cream)
  const projection={dx:scene?.dx ?? -.23,dy:scene?.dy ?? -.34,empty}
  const bay=(x,y,place,n,slide=0,drying=false)=>
    `<g transform="translate(${x} ${y})">${shoeBay(place,projection,uid+n,slide,drying)}</g>`
  const shelf=shoeShelf06,drying=shoeDryer06
  let extended=''
  // Обе антресоли от +2 110 до +2 510 мм.
  for(const [x,w,h] of [[20,990,400],[1010,700,400]]){
    out+=panel(x,40,w,h,open?'#f2dcc0':cream)
    if(open&&w===700){
      out+=panel(x+16,56,668,368,'#ba9167')+
        L('M1026 424l52-54h564l52 54Z',outline,4,'#e1bb8f')+
        panel(x+59,200,582,164,'#dfb37a',14)+panel(x+279,238,142,48,cream,12)+
        label(x+w/2,163,'Мелочи')
    }else if(open)out+=panel(x+16,56,w-16,368,'#ba9167')+bin(x+32,h-205,w-64)
    else{
      out+=grip(x+w/2-48,h-6,96)
    }
  }
  out+=panel(20,440,990,1430,open?'#f4e1c4':oak)
  if(open){
    out+=panel(36,440,974,1414,'#d1ac80')+
      L('M36 440H1010l-62 64H36Z','none',0,'#ae875f')+
      L('M1010 440V1854l-62-64V520Z','none',0,'#bf956a')+
      L('M36 1854H1010l-62-64H40Z','none',0,'#efd1a7')+
      line('M36 570H1010',outline,25)+line('M56 565H990','#dddcd1',6)+
      panel(36,545,25,50,brass)+panel(985,545,25,50,brass)
    for(const [x,c,len] of [[150,'#7d928e',980],[290,'#c98358',850],[430,'#667587',980],[570,'#e5c597',760],[710,'#678679',885],[860,'#bd9859',980]]){
      out+=line(`M${x-20} 576a23 23 0 1 1 23 25v42`)+
        L(`M${x} 628l-85 52 -23 496 28 5 -6 ${len-417}h172l-6 ${417-len} 27-5 -20-496Z`,outline,4,c)+
        line(`M${x-47} 660l47 104 45-104m-45 104v${len}`,cream,6)
    }
  }else out+=panel(36,440,974,1414,green)+line('M523 440V1854')+line('M493 1210v195M553 1210v195','#eed8b5',12)
  const shelfTop=2550-shelf.top,dryerTop=2550-shelf.z
  out+=panel(20,shelfTop,540,shelf.top-shelf.z,oak)+bay(36,shelfTop,shelf,'daily')
  for(const [i,tray] of shoeTrays06.entries()){
    const y=2550-tray.top,height=tray.top-tray.z
    if(!tray.care){
      const base=i===0?pad06:board06
      out+=bay(560,y,tray,'open'+i,0,i===0)+panel(560,y+height-base,450,base,i===0?'#456461':oak)
      continue
    }
    out+=panel(560,y,450,height,open||drawer===3?oak:cream)
    const inset=runner06+board06
    if(open||drawer===3){
      out+=panel(560+runner06,y+board06,450-2*runner06,height-board06,oak)
      if(drawer===3)extended=bay(560+inset,y+board06,tray,'care',540)
      else out+=bay(560+inset,y+board06,tray,'care')
    }else out+=grip(725,y+40,120)
  }
  out+=panel(20,dryerTop,540,shelf.z,oak)+panel(45,2520,490,30,'#456461')+bay(50,dryerTop,drying,'drying',0,true)+sockets(48,2200,2)
  if(!empty)out+=line('M88 2240q-30 42 32 85l44 42M168 2240q8 49 125 49t102 85','#756754',6)
  if(!scene)out+=T(282,2603,'Подложка 30 мм',41,outline,600)+T(785,2603,'Подложка 5 мм',41,outline,600)
  // Прямоугольная ниша с полками на правой стенке.
  const opening='M1026 440h668v974h-668Z'
  out+=panel(1010,440,700,974,oak)
  if(scene){
    const dx=scene.dx*380,dy=scene.dy*380
    out+='<clipPath id="'+uid+'arch"><path d="'+opening+'"/></clipPath><g clip-path="url(#'+uid+'arch)">'+
      L(opening,outline,5,'#b98858')+R(1026+dx,440+dy,668,974,'url(#hallOak)',0,'none')+
      L(`M1026 1414h668l${dx} ${dy}h-668Z`,outline,4,'#f0d3a9')
  }else out+=L(opening,outline,6,'url(#hallOak)')
  const inset=(d,shape)=>scene?`<g transform="translate(${scene.dx*d} ${scene.dy*d})">${shape}</g>`:shape
  out+=inset(380,
    C(1440,842,89,'#ffedc6','none')+
    L('M1026 1250l200-249 179 168 148-219 141 163V1414H1026Z','none',0,'#90a694')+
    L('M1026 1340l268-171 163 125 237-144V1414H1026Z','none',0,'#58766b'))
  const board=(x,y,w,d)=>inset(380-d,
    (scene?.dx<0?L(`M${x} ${y}l${scene.dx*d} ${scene.dy*d}v16l${-scene.dx*d} ${-scene.dy*d}Z`,outline,4,'#bb8b60'):'')+
    (scene?L(`M${x} ${y}h${w}l${scene.dx*d} ${scene.dy*d}h-${w}Z`,outline,4,'#f7dbab'):'')+
    panel(x,y,w,board06,oak))
  out+=board(1574,1170,120,380)+board(1574,930,120,380)
  out+=board(1026,690,668,260)+inset(120,panel(1370,559,192,130,'#c89660',13)+panel(1428,594,76,29,cream,7)+
    L('M1165 660Q1170 516 1255 522T1340 660Z',outline,4,'#769a86')+
    panel(1153,642,200,46,'#98b7a5',13)+C(1255,522,22,'#769a86',outline,4))
  if(scene)out+='</g>'+L(opening,outline,6)
  out+=line('M1060 475h600','#fff0be',12)+panel(1010,1414,700,16,oak)
  for(const [n,y,height,color] of [[5,1430,200,cream],[4,1630,190,green]]){
    if(drawer!==n){
      out+=panel(1010,y,700,height,oak)+panel(1026,y,668,height,color)+grip(1280,y+height/2,160)
      continue
    }
    out+=panel(1010,y,700,height,oak)+panel(1055,y+16,610,height-32,'#775b43')
    const contents=panel(0,0,610,330,usableFill)+(n===4?
      panel(18,16,258,134,'#fffcf0',6)+seq(12,i=>line('M'+(33+i*21)+' 25v114','#b5b7a8',4))+
      line('M300 0V330M300 165H610','#95754c')+
      panel(320,180,270,135,'#8db3bb',8)+seq(3,i=>line('M340 '+(210+i*38)+'h235','#dcece8',6))+
      seq(3,i=>`<g transform="translate(151 240) rotate(${i*120})">`+line('M0 0V-65','#4d6160',10)+'</g>')+
      C(151,240,20,green,outline,4):'')
    const box={clear:[610,330,height-2*board06],contents,color}
    extended=`<g ${n===4?'data-kit':'data-personal'}="350">`+bay(1055,y+16,box,'drawer'+n,350)+'</g>'
  }
  out+=line('M1065 670v625','#60452f',15)+panel(1052,1278,27,92,brass,12)+C(1065,670,14,brass,outline,4)
  // Пылесос без порога. Справа от ниши съёмный экран перед С3.
  out+=panel(1026,1820,498,730,'#af8b68')+sockets(1040,1955,1)+
    panel(1050,2150,450,400,'#f7f6ef',34)+line('M1060 2220h430')+
    panel(1070,2370,410,180,'#485457',20)+panel(1103,2453,344,97,'#dfebe7',38)+
    C(1275,2287,17,'#88ab9d','none',0)
  out+=panel(1694,1820,16,730,oak)
  out+=extended
  if(scene)return out.replaceAll('hallOak',uid+'Oak')
  out+=line('M-25 0h-86v2550h86')+'<g transform="translate(-151 1275) rotate(-90)">'+label(0,0,'2 550 мм')+'</g>'
  out+='<g>'+width(20,540)+width(560,450)+width(1010,700)+label(855,2870,'1 710 мм с добором 20 мм')+'</g>'
  for(const [y,t] of [[40,'2 510'],[440,'2 110'],[690,'1 860'],[1414,'1 136'],[1630,'920'],[1820,'730'],[2150,'400'],[2550,'0']])
    out+=line('M1710 '+y+'h60','#8b9690',4)+T(1880,y+19,t,60,'#50655e',500)
  return kitchenSvg('-240 -54 2280 2990','Прихожая со стороны постирочной · размеры в мм',out.replaceAll('hallOak',uid+'Oak'))
}

// План выезда в координатах квартиры. Слева на плане — правая сторона фасада.
function robotRoute(plan){
  const box=name=>bounds(plan.find(o=>o.name===name).parts)
  const robot=box('Робот-пылесос'),dock=box('Станция робота')
  const support=box('Правая опора шкафа'),screen=box('С3 · съёмный экран')
  const left=box('С3 · съёмная щека')[3],right=box('С3 · боковина ниши')[0]
  const door=box('Проём · Постирочная'),mat=box('Большой входной коврик')
  const axis=(robot[0]+robot[3])/2,diameter=robot[3]-robot[0],turn=door[4]+510
  const path=`M${axis} ${robot[1]}V${turn+150}q0-150-150-150H4760`
  const green='#116354',brown='#805132'
  const measure=(a,b,color)=>L(`M${a} 3360V3230m0 35H${b}M${b} 3360V3230`,color,7)+
    R((a+b)/2-83,3144,166,94,'#fffef8',18,'none')+T((a+b)/2,3216,mm(b-a),72,color,700)
  let svg=L(path,'#cce8db',diameter)+L(path,green,19,'none','56 30')+
    L(`M4850 ${turn-69}l-90 69 90 69`,green,22)+T(4930,turn-222,'К кухне',74,green,600)+
    T(axis,turn-230,'Выезд',78,green,600)+T(axis,(robot[1]+robot[4])/2+21,'Ø'+diameter,61,ink,700)+
    T(axis,dock[4]-54,'Станция',56,ink,700)+measure(left,right,green)+measure(screen[0],screen[3],brown)
  const x=(right+mat[0])/2
  svg+=L(`M${x} ${door[4]}V${dock[1]}m-26 0h52M${x-26} ${door[4]}h52`,ink,6)+
    `<g transform="translate(${x-39} ${(dock[1]+door[4])/2}) rotate(-90)">`+
    T(0,0,mm(dock[1]-door[4]),68,ink,600)+'</g>'
  svg+=R(support[0],support[1],support[3]-support[0],support[4]-support[1],brown,0,brown,3)+
    L(`M${support[0]+8} ${support[1]}l-120-215v-40`,brown,8)+T(4925,3060,'Опора',61,brown,600)
  for(const [name,label] of [['Подложка · полка 1','Полка 1'],['Подложка · сушка','Сушка']]){
    const [a,b,z,A,B,Z]=box(name),cx=(a+A)/2,cy=(b+B)/2
    svg+=T(cx,cy-37,label,67,paper,600)+T(cx,cy+46,'Подложка',57,paper,500)+T(cx,cy+116,(Z-z)+' мм',56,paper,600)
  }
  return '<g data-route="true">'+svg+'</g>'
}

function entryMap(plan,points=false,active=null,footprints=[]){
  const visible=plan.filter(o=>o.room===9||o.room===0&&o.parts.some(([x,y,z,X,Y])=>X>=4960&&x<=7040&&y<=3960&&Y>=2080))
  const clip=points?'hallPointsClip':'hallRouteClip'
  let out='<defs><clipPath id="'+clip+'"><rect x="4690" y="2010" width="2610" height="2140"/></clipPath></defs><g clip-path="url(#'+clip+')">'+R(4900,1940,2470,2200,'#fffef8',0,'none')
  for(const o of visible){
    if(!points&&(o.kind==='shoeLoad'||o.kind==='pipe'&&o.parts[0][1]<2200))continue
    const parts=slice(o.parts,0,points?430:97)
    if(o.kind==='door'&&o.name.includes('Постирочная')){
      out+=R(5210,2080,800,120,'#e8efeb',3,ink,6)+T(5610,2160,'Постирочная',62,ink,600)
    }else if(parts.length&&o.kind!=='entrySocket')out+=symbol(o,parts)
  }
  out+=
    T(6300,2650,'Коврик',86,'#f8ffff',600)+T(6300,2770,'900 × 1 100',68,'#f8ffff',600)+
    T(6970,2880,'Вход',83,ink,700)+L('M7170 2990H6750m70-60 -70 60 70 60',ink,16)
  if(points){
    for(const {box:[x,y,z,X,Y]} of footprints){
      if(z>430)out+=R(x,y,X-x,Y-y,'#77b7a10a',0,'#256e62',6)
    }
    entryPoints.forEach(([name,,a,b],i)=>{
      if(active&&!active.includes(i))return
      const o=visible.find(o=>o.name===name)
      const [x,y,,X,Y]=bounds(o.parts)
      out+=symbol(o,o.parts)+L(`M${(x+X)/2} ${(y+Y)/2}L${a} ${b}`,'#954824',10)+
        C(a,b,82,'#954824',paper,7)+T(a,b+29,i+1,85,paper,700)
    })
  }else out+=robotRoute(plan)
  return kitchenSvg('4690 2010 2610 2140',points?'Оборудование прихожей':'Выезд робота в прихожей',out+'</g>')
}

// Вид сверху. Проверочный габарит одного ботинка 320 × 115 мм.
function shoeLayout(placeOnly=null){
  const dark='#355650'
  const txt=(x,y,t,n=32,c=dark)=>T(x,y,t,n,c,600)
  const shoe=(x,y,across,i)=>`<g transform="translate(${x} ${y})${across?' rotate(-90 0 0) translate(-115 0)':''}">`+
    R(0,0,115,320,i<2?'#aed0bd':'#e2b488',49,dark,3)+
    R(19,18,77,106,'#536963',33,dark,2)+seq(4,j=>L('M23 '+(141+j*21)+'h69','#fffaf0',8))+'</g>'
  function tray(place,x,y){
    const [w,d]=place.clear
    return R(x-10,y-10,w+20,d+20,'#f9eedb',14,'#aa8054',7)+
      '<g class="shoePairs">'+shoePositions(place).map(([u,v],i)=>shoe(x+u,y+v,place.across,i)).join('')+'</g>'
  }
  if(placeOnly){
    const [w,d]=placeOnly.clear
    return kitchenSvg('-16 -16 '+(w+32)+' '+(d+32),placeOnly.name+' сверху',tray(placeOnly,0,0))
  }
  const slots=shoePlaces06.map((place,index)=>{
    const {clear:[w,d,h],name}=place
    const cx=[230,680,1210,1800][index]
    return txt(cx,51,name)+txt(cx,113,w+' × '+d+' × '+h,31,'#667875')+
      tray(place,cx-w/2,182+(500-d)/2)+txt(cx,784,index===3?'2 на сушке':'2 пары',40)
  }).join('')
  return kitchenSvg('0 0 2120 870','Обувь сверху. Шесть пар для хранения и две на поддоне',slots)
}

// Координаты фасада: u от входа к кухне, v от шкафа к постирочной, z от пола.
const hallViews=[
  ['От входа',38,['Шкаф и сушка','Две полки и ящик для ухода','Станция у кухни']],
  ['Из кухни',-38,['Входная дверь','Две полки и ящик для ухода','Полка для шапок']],
  ['От шкафа',-146,['Входная дверь','Постирочная и лаз']]
]

function entryAngle(plan,index,drawer=0,empty=false){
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
  const front=find('Встроенный шкаф · верхняя одежда')[1], left=entry[0]
  const span=left-find('Правая опора шкафа')[0], passage=front-laundry[4]
  const mat=find('Большой входной коврик')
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
    const cat=find('Лаз в двери постирочной')
    out+=wall(passage,box(0,0,span,2550,'#eee6d8')+box(0,2475,span,75,'#dbcfbb')+
      box(x,t,w,laundry[5],'#99836a')+box(x+32,t+34,w-64,laundry[5]-34,'#fffaf0')+
      box(left-cat[3],2550-cat[5],cat[3]-cat[0],cat[5]-cat[2],'#ac8967',26)+
      box(left-cat[3]+22,2572-cat[5],cat[3]-cat[0]-44,cat[5]-cat[2]-44,'#648782',22)+
      handle(x+125,1510))
  }else{
    out+=side(u0,box(-600,0,600,2550,'#caac86')+box(-566,40,526,2470,'#dfc6a5'))+
      floor(0,-600,2550,box(0,0,span,600,'#f4e6d3')+L('M1010 0V600','#bfa98b',5))+
      wall(0,entryFace(false,{uid:'angle'+index,dx:-s/c,dy:-h/(k*c)},drawer,empty))
  }
  const rackPin=[785,0,350]
  // Координаты ориентира и смещение номера за пределы мелких деталей.
  const pins=[
    [[[266,0,1320]],[rackPin,-212,175],[[1275,0,290],230,-90]],
    [[[0,510,1620]],[rackPin,192,170],[[1300,-116,1860],170,-144]],
    [[[0,494,1390]],[[1180,passage,1320]]]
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

function entryGuide(i){
  // Сверху постирочная, справа вход, снизу шкаф, как на общем плане.
  const [x,y,angle]=[[203,37,128],[60,37,52],[85,109,-56]][i]
  return kitchenSvg('0 0 264 167','Положение на плане · '+hallViews[i][0],
    R(50,14,164,139,'#fbf8f1',3,'#879590',1.6)+
    R(54,113,64,36,'#dbba95',2,'#7b654c',1)+R(118,113,92,36,'#b5cdbf',2,'#587869',1)+
    L('M64 14H139M214 27V109M50 15V109','white',4)+
    R(126,27,82,82,'#e3ecea',4,'none')+
    T(102,10,'Постирочная',10,ink,600)+T(82,135,'Ниша',11,ink,600)+T(164,135,'Шкаф',11,ink,600)+
    T(23,70,'Кухня',12,ink,600)+T(239,70,'Вход',12,ink,600)+
    `<g transform="translate(${x} ${y}) rotate(${angle})">`+
    L('M0 0L63 -22V22Z','none',0,'#17756024')+L('M0 0H62m-10-8 10 8-10 8','#166453',3)+
    C(0,0,6,'#166453','white',2)+'</g>')
}

// Границы чертежа и срезы берём из деталей текущей редакции в миллиметрах.
function entryBlocks(plan){
  const item=name=>plan.find(o=>o.name===name)
  const block=(id,label,...parts)=>({id,label,parts,box:bounds(parts.flatMap(o=>o.parts))})
  return [
    block('coats','Верхняя одежда',item('Встроенный шкаф · верхняя одежда'),item('Штанга для верхней одежды')),
    block('loft','Антресоль',item('Антресоль · прихожая')),
    block('trays','Полки и уход',item('Подложка · полка 1'),item('Обувница · полка 2'),item('Обувница · ящик ухода'),item('Задник · полка 1')),
    block('shelf','Обувная полка',item('Обувница · полка над сушкой'),item('Стойки обувницы')),
    block('dryer','Сушка',item('Ниша сушки · боковины'),item('Подложка · сушка')),
    block('box','Над нишей',item('С3 · большой ящик для мелочей')),
    block('arch','Ниша и полки',item('С3 · ниша у входа'),item('Полка для шапок и мелочей'),item('С3 · полки справа')),
    block('keys','Ящики и столешница',item('С3 · ящик для мелочей'),item('Ящик для робота'),item('С3 · полка для ключей')),
    block('dock','Ниша робота',item('Станция робота'),item('С3 · съёмный экран'),item('С3 · боковина ниши'),item('Робот-пылесос'),item('Правая опора шкафа'),item('С3 · съёмная щека'))
  ]
}
const entryPoints=[
  ['Розетки для сушилок · 2 шт.','Розетки сушки',6660,3210],
  ['Длинная ложка для обуви','Ложка · верх',6060,3150,'top'],
  ['Розетка станции','Розетка станции',5790,3835],
  ['С3 · подсветка','Свет ниши · низ',5190,3210,'bottom']
]
function pointHeight([,,z,,,Z],edge){
  return edge==='top'?Z:edge==='bottom'?z:(z+Z)/2
}
function pointNumber(x,y,i){
  return C(x,y,55,'#a74e26',paper,7)+T(x,y+21,i+1,63,paper,700)
}

function entryShelfSizes(niche){
  const size=([x,y,z,X,Y,Z])=>[X-x,Y-y,Z-z].join(' × ')
  const [,hats,small]=niche.parts
  return 'Ш × Г × толщина, мм. Для шапок — '+size(hats.parts[0])+'. Справа две по '+size(small.parts[0])+'.'
}

const usableFill='#bcead9'
function drawerSpace(parts){
  const [base,back,l,r,,inner]=parts.slice(-6)
  const x=l[3],y=inner[4],z=base[5]
  const w=r[0]-x,d=back[1]-y,h=back[5]-z
  return {x,y,z,w,d,h,litres:(w*d*h/1e6).toLocaleString('ru-RU',{maximumFractionDigits:1})}
}

// Чистые проёмы по внутренним граням. Для ящиков вычитаем также место направляющих.
function entryOpenings(id,parts){
  const [a,b,c]=parts
  const [l,r,base,cap]=a.parts
  const size=(w,h)=>mm(w)+' × '+mm(h)
  const drawerSize=o=>{
    const {w,h}=drawerSpace(o.parts)
    return size(w,h)
  }
  if(id==='trays'||id==='shelf')return parts.slice(0,-1).map(o=>{
    const p=o.parts
    if(o.kind==='shoeTray')return size(p[0][3]-p[0][0],parts[1].parts[0][2]-p[0][5])
    if(o.kind==='shoeDrawer')return drawerSize(o)
    return size(p[0][3]-p[0][0],p[1][5]-p[0][5])
  })
  if(id==='coats')return [size(l[0]-r[0],l[5]-r[5])]
  if(id==='loft')return [size(l[0]-r[0],base[2]-r[5])]
  if(id==='keys')return parts.slice(0,-1).map(drawerSize)
  if(id==='dock')return [size(c.parts[0][0]-parts[5].parts[0][3],c.parts[0][5]-c.parts[0][2])]
  if(id==='dryer')return [size(r[0]-l[3],l[5]-b.parts[0][5])]
  if(id==='arch'){
    const hat=b.parts[0],[low,high]=c.parts
    return [size(hat[3]-hat[0],l[5]-hat[5]),size(hat[3]-low[3],hat[2]-l[2]),
      size(high[3]-high[0],hat[2]-high[5]),size(low[3]-low[0],high[2]-low[5]),size(low[3]-low[0],low[2]-l[2])]
  }
  return [size(r[0]-l[3],cap[2]-base[5])]
}

function entryDrawing(plan,side=false,visible=null,dimensions=true,points=[],levels=false,showClear=true){
  const blocks=entryBlocks(plan),shown=blocks.filter(o=>!visible||visible.has(o.id))
  const ink='#304c58',teal='#116354',dim='#4f7682'
  const line=(x,y,X,Y,color=ink,dash='')=>L(`M${x} ${y}L${X} ${Y}`,color,4,'none',dash)
  const txt=(x,y,t,n=62,c=ink)=>T(x,y,t,n,c,600)
  const rect=(x,y,w,h,c)=>R(x,y,w,h,c,0,ink,5)
  function horizontal(x,y,w,t,n=66){
    return line(x,y,x+w,y,dim)+line(x,y-22,x,y+22,dim)+line(x+w,y-22,x+w,y+22,dim)+txt(x+w/2,y-26,t,n,teal)
  }
  function vertical(x,y,h){
    return line(x,y,x,y+h,dim)+line(x-17,y,x+17,y,dim)+line(x-17,y+h,x+17,y+h,dim)+txt(x+115,y+h/2+19,mm(h),57,teal)
  }
  // Для боковых разрезов передняя грань слева, стена справа.
  const cuts=side?[[6500,0,'А · Сушка'],[6005,910,'Б · Полки'],[5515,1820,'В · Ниша и робот']]:[]
  const total=side?2400:1710,axisX=side?-94:-405
  const single=shown.length===1&&!points.length
  let frame
  let out=''
  if(dimensions&&!single){
    out+=line(axisX-18,0,total+260,0,dim)+line(axisX-18,2550,total+260,2550,dim)+
      line(axisX,0,axisX,2550,dim)+`<g transform="translate(${axisX-43} 1275) rotate(-90)">${txt(0,0,'2 550 мм · от пола до потолка',66,teal)}</g>`
    if(!side){
      out+=rect(0,0,1710,40,'#eef1f4')+rect(0,40,20,2510,'#efebe3')
      out+=horizontal(0,-100,1710,'1 710')+horizontal(20,2700,540,'540')+horizontal(560,2700,450,'450')+
        horizontal(1010,2700,700,'700')+horizontal(20,2850,990,'990')+txt(1360,2840,'Добор 20',55)
    }
  }
  if(side&&!single)for(const [axis,x,name] of cuts){
    out+=txt(x+290,-77,name,74)+rect(x+600,0,22,2550,'#d9e2e6')
    if(dimensions){
      const depth=Math.max(...blocks.filter(b=>b.box[0]<=axis&&b.box[3]>axis).map(b=>b.box[4]-3360))
      out+=horizontal(x,2700,depth,mm(depth))
    }
  }
  const colors={coats:'#d8eae4',loft:'#faf6eb',trays:'#f7e9cf',shelf:'#f7e9cf',dryer:'#dfebf4',box:'#faf6eb',arch:'#f9ebd3',keys:'#f5dfbd',dock:'#e5f0f5'}
  for(const {id,label,box,parts} of shown){
    const [x,y,z,X,Y,Z]=box,top=2550-Z,h=Z-z
    // Разрез В ступенчатый. В нише плоскость проходит через правые полки, ниже — через станцию.
    const sections=side?cuts.filter(([axis])=>axis>=x&&axis<X).map(([,offset])=>[offset+y-3360,Y-y,offset+670]):[[6790-X,X-x,1760]]
    if(single&&side)sections.splice(1)
    for(const [left,w,measure] of sections){
      const mid=left+w/2,end=left+w,u=left+20
      let shape=rect(left,top,w,h,colors[id])
      const caption=(t,Y=top+h/2+20,n=62)=>txt(mid,Y,t,Math.min(n,(w-32)/(.62*t.length)))
      const sizes=entryOpenings(id,parts)
      const clear=(i,y,x=mid,n=56)=>showClear?txt(x,y,sizes[i],n,teal):''
      // Кромки в разрезе, в масштабе чертежа.
      const cut=(a,b,w,h)=>R(a,b,w,h,'#d4b48c',0,ink,2)
      if(['coats','loft','box','shelf','arch','dryer','trays','keys'].includes(id)){
        if(id!=='trays'&&(!side||!['shelf','dryer','arch'].includes(id)))shape+=cut(left,top,board06,h)
        if(side?['coats','loft','box','arch','keys'].includes(id):['box','arch','keys','shelf','dryer'].includes(id))shape+=cut(end-board06,top,board06,h)
        if(['coats','loft','box','shelf'].includes(id)){
          const span=w-(side||!['coats','loft'].includes(id)?2:1)*board06
          if(id==='loft'||id==='box')shape+=cut(left+board06,top,span,board06)
          shape+=id==='shelf'&&side?cut(left,top+h-board06,shoeShelf06.clear[1],board06):cut(left+board06,top+h-board06,span,board06)
        }
      }
      if(id==='dock'&&!side)shape+=cut(left,top,16,h)+cut(end-16,top,16,h)
      function drawerCut(o){
        const [bottom,back,l,r,face,inner]=o.parts.slice(-6)
        if(showClear){
          const free=drawerSpace(o.parts)
          const start=side?free.y-y:X-free.x-free.w
          shape+=R(left+start,2550-free.z-free.h,side?free.d:free.w,free.h,usableFill,0,teal,2)
        }
        for(const panel of side?[bottom,face,inner,back]:[bottom,l,r]){
          const offset=side?panel[1]-y:X-panel[3]
          shape+=cut(left+offset,2550-panel[5],side?panel[4]-panel[1]:panel[3]-panel[0],panel[5]-panel[2])
        }
      }
      if(id==='keys')for(const drawer of parts.slice(0,2))drawerCut(drawer)
      switch(id){
        case 'coats':
          shape+=caption('Одежда',992)+clear(0,1082)
          if(side)shape+=txt(mid,515,'Штанга',46)+C(mid,570,18,ink,'none')+
            L(`M${mid} 590v90l-215 123h430l-215-123`,dim,5)+
            line(left+75,810,left+75,1750,dim,'18 15')+line(end-75,810,end-75,1750,dim,'18 15')+
            (dimensions?caption('1 284 до дна',1450,51):'')
          else shape+=rect(u,557,w-40,26,'#90a6ab')+cut(u,545,20,50)+cut(end-40,545,20,50)+
            txt(mid,679,dimensions?'Штанга для плечиков · 974':'Штанга для плечиков',51)+line(mid,719,mid,898,dim,'24 20')+line(mid,1150,mid,dimensions?1380:top+h,dim,'24 20')+
            (dimensions?line(mid,1530,mid,top+h,dim,'24 20'):'')+
            (dimensions?caption('Створки по 487',1480,51):'')
          break
        case 'loft':
          shape+=caption('Антресоль',top+170)+clear(0,top+253)
          break
        case 'trays':
          for(const [i,o] of parts.slice(0,-1).entries()){
            const {z,top:upper}=shoeTrays06[i],t=2550-upper,height=upper-z
            const n=i+1,care=o.kind==='shoeDrawer'
            const title=care?'Ящик · Уход':'Полка '+n
            if(care)drawerCut(o)
            shape+=line(left,t,end,t)+(care&&showClear?
              txt(mid,t+47,title,37)+clear(i,t+86,mid,38):
              caption(title,t+height/2+(showClear?-22:15),care?43:53)+clear(n-1,t+height/2+46))
            if(i===0){
              shape+=rect(left,2550-pad06,side?500:w,pad06,'#456461')+caption('Подложка'+(dimensions?' 5 мм':''),2519,44)
              if(side)shape+=cut(left+500,t,16,height-pad06)
            }else if(!care){
              shape+=cut(left,t+height-16,side?500:w,16)
              if(side)shape+=cut(left+500,t,16,height-16)
            }
            if(dimensions&&side)shape+=vertical(measure,t,height)
          }
          break
        case 'shelf':
          if(side)shape+=cut(left+shoeShelf06.clear[1],top,16,h-16)
          const center=side?left+182:mid
          shape+=txt(center,top+132,'Полка',55)+clear(0,top+210,center,side?47:56)
          break
        case 'dryer':
          shape+=caption('Сушка',2325)+clear(0,2400)+caption('Подложка'+(dimensions?' 30 мм':''),2482,44)+rect(left+(side?30:25),2520,side?420:490,30,'#94aeb6');break
        case 'box':shape+=caption('Мелочи',top+160)+clear(0,top+235);break
        case 'arch':{
          const hats=parts[1].parts[0],small=parts[2].parts
          const boards=[hats,...small].sort((a,b)=>b[5]-a[5])
          let above=Z
          for(const board of boards){
            const [bx,by,bz,bX,bY,bZ]=board
            const start=side?left+by-y:6790-bX
            const span=side?bY-by:bX-bx,t=2550-bZ
            shape+=rect(start,t,span,bZ-bz,'#d0a673')
            if(dimensions&&side){
              shape+=horizontal(start,t-34,span,mm(span),49)
              shape+=vertical(end+35,2550-above,above-bZ)
            }
            above=bz
          }
          if(side&&dimensions)shape+=vertical(end+35,2550-above,above-z)
          shape+=caption('Шапки',top+76,46)+clear(0,top+135,mid,47)
          if(showClear){
            const gaps=[...boards.map(b=>2550-b[2]),top+h]
            for(let j=0;j<3;j++)shape+=clear(2+j,gaps[j]+(side?71:112),side?mid:end-145,side?47:46)
          }
          if(!side){
            shape+=txt(left+187,top+568,'Мелочи',51)+clear(1,top+640,left+187,49)
            if(dimensions){
              const free=hats[3]-small[0][3]
              shape+=horizontal(6790-hats[3],top+h-62,free,mm(free),54)
            }
          }else shape+=showClear?caption('Слева '+sizes[1],top+h-43,43):caption('Мелочи',top+650)
          break
        }
        case 'keys':
          shape+=rect(left,top,w,board06,'#d0a673')+line(left,1630,end,1630)+
            caption('Ящик · Мелочи',1510,46)+clear(0,1577,mid,51)+
            caption('Ящик · Робот',1706,46)+clear(1,1771,mid,51)
          break
        case 'dock':
          shape+=rect(left+(side?30:40),2150,side?500:450,400,'#b6d3dc')+txt(left+(side?280:265),1960,'Ниша',56)+clear(0,2050,left+(side?280:265))
          shape+=txt(left+(side?280:255),2370,'Станция',54)

          break
      }
      out+=`<g data-block="${id}"><title>${label}</title>${shape}</g>`
      if(single){
        if(dimensions){
          out+=horizontal(left,top+h+170,w,mm(w))
          if(!side||id!=='trays')out+=vertical(side&&id==='arch'?measure:end+60,top,h)
        }
        frame=[left-100,top-120,w+(side&&id==='arch'&&dimensions?620:400),h+400]
        break
      }
      if(dimensions&&!(side&&id==='trays')){
        if(!side&&['dryer','shelf','loft','coats'].includes(id))out+=vertical(-255,top,h)
        else if(!side&&id==='trays')continue
        else out+=vertical(measure,top,h)
      }
      if(dimensions&&side&&id==='trays')out+=horizontal(left,top+h+310,w,mm(w))
      else if(dimensions&&side&&w!==580&&id!=='keys'&&!(id==='arch'&&showClear))out+=horizontal(left,top+h-42,w,mm(w))
    }
  }
  if(!side&&dimensions&&shown.length===blocks.length)out+=txt(800,2950,'До потолка 40',53)
  for(const i of points){
    const [name,,,,edge]=entryPoints[i]
    const box=bounds(plan.find(o=>o.name===name).parts)
    const [x,y,,X,Y]=box
    const center=(x+X)/2,t=2550-pointHeight(box,edge)
    const col=center>=6230?cuts[0]:cuts[2]
    out+=pointNumber(side?col[1]+(y+Y)/2-3360:6790-center,t,i)
  }
  const a=side?-230:-550
  const view=frame||[a,-218,total-a+310,3240]
  if(levels){
    const axis=view[0]+view[2]+20
    const top=single?2550-shown[0].box[5]:0,bottom=single?2550-shown[0].box[2]:2550
    out+='<g data-levels-axis="true">'+line(axis,top,axis,bottom,dim)+txt(axis+147,top-40,'От пола',56,dim)
    for(const {id,parts} of shown){
      const mark=(height,label)=>{
        const y=2550-height
        out+=line(axis-18,y,axis+36,y,dim)+txt(axis+177,y-9,mm(height),61,teal)+txt(axis+177,y+51,label,46,dim)
      }
      if(id==='coats'){
        const rod=bounds(parts[1].parts)
        mark((rod[2]+rod[5])/2,'Штанга')
      }
      if(id==='arch'){
        mark(parts[1].parts[0][5],'Шапки')
        for(const board of parts[2].parts)mark(board[5],'Полка')
      }
    }
    if(!single)out+=line(axis-18,bottom,axis+36,bottom,dim)+txt(axis+100,bottom+17,'0',56,teal)
    out+='</g>'
    view[2]+=375
  }
  return kitchenSvg(view.join(' '),side?'Боковые разрезы прихожей':'Фасад прихожей в миллиметрах',out)
}

// Косоугольная проекция. Фасад обращён к постирочной, глубина уходит вправо.
function entryAxon(plan,blocks,dimensions=true,points=[],showClear=true){
  const [x,y,z,X,Y,Z]=bounds(blocks.map(b=>b.box))
  const W=X-x,D=Y-y,H=Z-z
  const ink='#344f58',teal='#116354',oak='#dfb985',paper='#fffcf5'
  const p=(u,v,h)=>[u-.68*v,-.17*u-.43*v-h]
  const polygon=(pts,fill)=>'<polygon points="'+pts.map(q=>p(...q).join(',')).join(' ')+'" fill="'+fill+'" stroke="'+ink+'" stroke-width="3.5" stroke-linejoin="round"/>'
  const front=(u,v,h,w,t,color)=>polygon([[u,v,h],[u+w,v,h],[u+w,v,h+t],[u,v,h+t]],color)
  function solid(u,v,h,w,d,t,color){
    const a=u+w,b=v+d,c=h+t
    return polygon([[u,v,c],[a,v,c],[a,b,c],[u,b,c]],'#fcf1db')+
      polygon([[u,v,h],[u,b,h],[u,b,c],[u,v,c]],'#c4ad8e')+front(u,v,h,w,t,color)
  }
  const part=([a,b,c,A,B,C],color)=>solid(X-A,b-y,c-z,A-a,B-b,C-c,color)
  const pull=(u,h)=>front(u-53,0,h-5,106,10,ink)
  let body='',shell=''
  // Дальние секции и нижние детали рисуем первыми.
  for(const {id,label,box,parts} of [...blocks].sort((a,b)=>a.box[2]-b.box[2]||b.box[0]-a.box[0])){
    const [a,b,c,A,B,C]=box,u=X-A,h=c-z,w=A-a,d=B-b,t=C-c,m=u+w/2
    shell+='<g data-section="'+id+'">'+part(box,paper)+'</g>'
    function drawerEdges(item){
      const [base,,l,r]=item.parts.slice(-6)
      const free=drawerSpace(item.parts)
      const fill=showClear?front(X-free.x-free.w,0,free.z-z,free.w,free.h,usableFill):''
      return fill+[base,l,r].map(b=>front(X-b[3],0,b[2]-z,b[3]-b[0],b[5]-b[2],oak)).join('')
    }
    let s=front(u,0,h,w,t,paper)
    if(['coats','loft','box','keys'].includes(id)){
      s+=front(u,0,h,board06,t,oak)
      if(id==='box'||id==='keys')s+=front(u+w-board06,0,h,board06,t,oak)
      if(id==='loft'||id==='box')s+=front(u+16,0,h+16,w-(id==='loft'?16:32),t-32,'#faf5e8')
    }
    if(id==='arch'||id==='shelf'||id==='dryer'||id==='dock'){
      const edge=board06
      const floor=id==='shelf'?board06:0
      const l=u+edge,r=u+w-edge,k=h+floor
      // Видимые плоскости ниши с отсечением по передней кромке.
      const clip='opening-'+id
      s+='<clipPath id="'+clip+'">'+front(l,0,k,r-l,t-floor,'white')+'</clipPath><g clip-path="url(#'+clip+')">'+
        front(l,0,k,r-l,t-floor,'#e4d3ba')+
        polygon([[r,0,k],[r,d,k],[r,d,h+t],[r,0,h+t]],'#c5aa87')+
        polygon([[l,0,k],[r,0,k],[r,d,k],[l,d,k]],'#f6e3c7')
      if(id==='arch'){
        for(const board of [...parts[2].parts,...parts[1].parts])s+=part(board,oak)
        s+=front(l+20,0,h+t-40,w-2*edge-40,10,'#fffbd8')
      }
      if(id==='dryer')s+=part(parts[1].parts[0],'#9bbab7')
      if(id==='dock')s+=part(parts[0].parts[0],'#d5e1e4')+front(u+45,30,h+25,440,140,'#526d76')+
        part(parts[3].parts[0],paper)+front(u+w-186,0,h,186,t,paper)
      s+='</g>'
      if(id==='dock')s+=front(u+w-16,0,h,16,t,oak)
    }else if(id==='coats'){
      for(const i of [0,1])s+=front(u+16+i*(w-16)/2,0,h+16,(w-16)/2,t-16,'#b5d4c6')+front(m+(i?22:-32),0,h+430,10,208,ink)
    }else if(id==='trays'){
      for(const [i,o] of parts.slice(0,3).entries()){
        const q=bounds(o.parts),k=q[2]-z
        if(o.kind!=='shoeDrawer'){
          const opening=front(u,0,k,w,shoeTrays06[i].top-q[2],'#c5aa87')
          s+=opening+'<clipPath id="bay'+k+'">'+opening+'</clipPath><g clip-path="url(#bay'+k+')">'+part(o.parts[0],i===0?'#9bbab7':oak)+'</g>'
        }else{
          s+=front(u,0,k,w,q[5]-q[2],paper)
          s+=drawerEdges(o)
          s+=pull(u+102,k+87)
        }
      }
    }else if(id==='keys'){
      for(const item of parts){
        const q=bounds(item.parts),height=q[5]-q[2]
        s+=height<=30?front(u,0,q[2]-z,w,height,oak):front(u+16,0,q[2]-z,w-32,height,paper)
        if(height>30)s+=drawerEdges(item)+pull(m,q[5]-z-25)
      }
    }else s+=pull(m,h+50)
    if(showClear){
      const sizes=entryOpenings(id,parts)
      function stamp(i,U,H,n=56){
        const [px,py]=p(U,0,H)
        const width=sizes[i].length*n*.54+24
        return `<g transform="translate(${px} ${py}) rotate(-9.65)">`+
          R(-width/2,-n*.63,width,n*1.26,'#fffef6',9,'none')+T(0,n*.34,sizes[i],n,teal,700)+'</g>'
      }
      s+='<g pointer-events="none">'
      if(id==='trays'||id==='keys'){
        sizes.forEach((_,i)=>{
          const q=bounds(parts[i].parts),upper=id==='trays'?shoeTrays06[i].top:q[5]
          const care=id==='trays'&&i===2
          s+=stamp(i,m,(q[2]+upper)/2-z+(care?-18:id==='keys'?-38:20),care?43:52)
        })
      }else if(id==='arch'){
        s+=stamp(0,m,h+t-108)+stamp(1,u+180,h+310,48)
        const [low,high]=parts[2].parts
        ;[parts[1].parts[0],high,low].forEach((q,i)=>{s+=stamp(2+i,u+w-155,q[2]-z-104,46)})
      }else s+=stamp(0,id==='dock'?u+265:m,id==='dock'?h+t-138:h+t/2+(id==='coats'?148:0))
      s+='</g>'
    }
    const tag=(v,H,text,n=42)=>{
      const [px,py]=p(v,0,H)
      return `<g transform="translate(${px} ${py}) rotate(-9.65)">`+T(0,0,text,n,ink,650)+'</g>'
    }
    if(id==='dryer'||id==='trays')s+=tag(m,h+37,'Подложка',43)
    if(id==='trays')s+=tag(m,h+t-45,'Ящик · Уход',35)
    if(id==='keys')s+=tag(m,h+305,'Ящик · Мелочи',44)+tag(m,h+107,'Ящик · Робот',44)
    if(id==='coats'){
      const rod=parts[1].parts[0],level=(rod[2]+rod[5])/2-z
      s+=L('M'+p(u+16,0,level)+'L'+p(u+w,0,level),ink,6,'none','18 12')+tag(m,level-80,'Штанга для плечиков',49)
    }
    body+='<g data-block="'+id+'"><title>'+esc(label)+' · '+[w,d,t].join(' × ')+' мм</title>'+s+'</g>'
  }
  body=shell+body
  const f=Math.max(30,Math.min(66,Math.max(W,D,H)*.029))
  function dim(start,end,offset,value){
    const [a,b]=p(...start),[c,d]=p(...end),angle=Math.atan2(d-b,c-a),len=Math.hypot(c-a,d-b)
    const deg=angle*180/Math.PI,gap=Math.sign(offset)*f*.34
    const ticks=L(`M0 0V${offset+gap}M${len} 0V${offset+gap}M0 ${offset}h${len}`,teal,2.5)
    return `<g transform="translate(${a} ${b}) rotate(${deg})">`+ticks+
      T(len/2,offset+(offset>0?f:-f*.3),mm(value),f,teal,700)+'</g>'
  }
  if(dimensions){
    const pad=1.5*f
    body+='<g pointer-events="none" data-axes="xyz">'+
      dim([0,0,0],[W,0,0],pad,W)+dim([0,D,0],[0,0,0],pad,D)+
      dim([W,0,0],[W,0,H],blocks.length===9?pad*2:pad,H)
    if(blocks.length===9){
      for(const {id,box:[a,,c,A,B,C]} of blocks){
        if(['dock','keys','arch','box'].includes(id))body+=dim([W,0,c-z],[W,0,C-z],pad*.48,C-c)
        if(A===X)body+=dim([0,D,c-z],[0,D,C-z],-pad*.85,C-c)
        if(id==='loft'||id==='box')body+=dim([X-A,B-y,H],[X-a,B-y,H],-pad*.75,A-a)
        if(id==='box')body+=dim([W,B-y,H],[W,0,H],-pad*.75,B-y)
      }
    }
    body+='</g>'
  }
  for(const i of points){
    const [name,,,,edge]=entryPoints[i],box=bounds(plan.find(o=>o.name===name).parts)
    const [a,,c,A,,C]=box
    if(A<x||a>X||C<z||c>Z)continue
    body+=pointNumber(...p(X-(a+A)/2,0,pointHeight(box,edge)-z),i)
  }
  const pad=dimensions?f*(blocks.length===9?4.6:3.5):65
  return kitchenSvg([-pad-.68*D,-H-.43*D-.17*W-pad,W+.68*D+2*pad,H+.43*D+.17*W+2*pad].join(' '),'Чертёж шкафа · ширина, глубина и высота в мм',body)
}

// Горизонтальный разрез ящика выше дна. Фасад внизу.
function drawerSection(parts,name){
  const [base,back,left,right,face,inner]=parts
  const width=face[3]-face[0],depth=back[4]-face[1],mid=width/2
  const {x,y,w,d,h,litres}=drawerSpace(parts)
  const u=face[3]-x-w,v=back[4]-y-d
  const ink='#344f58',teal='#116354'
  let out=R(face[3]-base[3],0,base[3]-base[0],base[4]-base[1],'#fff8ed',0,ink,2)
  for(const b of [left,right,back,inner,face]){
    out+=R(face[3]-b[3],back[4]-b[4],b[3]-b[0],b[4]-b[1],b===face?'#8bb5a6':'#dbb585',0,ink,2)
  }
  const dim=(x,y,w)=>L(`M${x} ${y}h${w}m0 -9v18M${x} ${y-9}v18`,teal,2)+T(x+w/2,y-10,w,27,teal,650)
  out+='<g data-usable="true">'+R(u,v,w,d,usableFill,0,teal,2)+
    dim(0,-20,width)+dim(u,v+d*.22,w)+
    `<g transform="translate(${u+41} ${v}) rotate(90)">`+dim(0,0,d)+'</g>'+
    T(mid+20,v+d*.44,'Полезное место',26,teal,600)+
    T(mid+20,v+d*.60,[w,d,h].join(' × ')+' мм',width>500?36:28,ink,700)+
    T(mid+20,v+d*.77,'≈ '+litres+' л',32,teal,700)+'</g>'+
    T(mid,depth+38,'Фасад 16 мм',27,teal,600)+
    T(width*.25,depth+78,'Дно 16 мм',23,ink,500)+T(width*.75,depth+78,'Стенки 16 мм',23,ink,500)
  return kitchenSvg([-20,-66,width+40,depth+161].join(' '),name+' · разрез сверху, мм',out)
}

function openEntry(start=0,drawer=0){
  let angle=0,empty=false,spot=null
  const drawerNames={3:'Обувница · ящик ухода',4:'Ящик для робота',5:'С3 · ящик для мелочей'}
  const views=[
    ['Чертёж'],
    ['Хранение',()=>entryFace(true,null,drawer,empty),[
      ['Одежда','Над одеждой одна антресоль шириной 990 мм. Обе верхние секции высотой 400 мм. Штанга для плечиков длиной 974 мм. От оси до дна 1 284 мм.'],
      ['Уход за обувью','Фасад 111 мм. За ним короб из ЛДСП 16 мм со своим дном и четырьмя стенками. Внутри 392 × 500 × 79 мм.'],
      ['Открытая ниша','Справа две открытые полки 120 × 380 мм. Слева свободны 548 мм. Над полкой для шапок 210 мм до подсветки.'],
      ['Под столешницей','Два ящика в секции 700 мм. Ширина фасадов 668 мм. Сверху 200 мм для мелочей, снизу 190 мм для расходников робота. Столешница на высоте 1 136 мм.'],
      ['Доступ к стояку','Выдвинуть станцию, снять узкий экран и разделитель. Выше снимаются ящики и задник ниши. Размер ревизии уточнить по месту.']]],
    ['Робот',()=>entryMap(objects),[
      ['Станция · Ш × Г × В','450 × 500 × 400 мм. Открытая ниша 498 × 580 × 730 мм. По 24 мм по бокам, 330 мм сверху.'],
      ['Опора и доступ к стояку','Слева на плане, справа на фасаде. Стойка 16 × 396 мм доходит до пола. Между ней и перегородкой съёмный экран шириной 154 мм. Для доступа выдвинуть станцию и снять экран и перегородку.'],
      ['Выезд к кухне','Закройте дверь постирочной. От станции до двери 1 190 мм. При прямом выезде от края робота до коврика остаётся 163 мм.'],
      ['Над станцией','Два ящика в секции 700 мм. Ширина фасадов 668 мм. Снизу «Робот» высотой 190 мм, сверху «Мелочи» высотой 200 мм.'],
      ['Перед заказом','Сверить боковые зазоры, выезд и подъём крышки с паспортом станции. При необходимости выдвигать базу для обслуживания.']]],
    null, null,
    ['Ракурсы']
  ]
  const blocks=entryBlocks(objects)
  const selected=new Set(blocks.map(b=>b.id))
  let projection='axon',dimensions=true,showClear=true,marks=false,levels=false
  const options=hallViews.map(([title],i)=>'<button data-angle="'+i+'">'+title+'</button>').join('')
  dialog('Прихожая',`<div class="kitchenStudy entryStudy">
    <div class="kTabs" role="group" aria-label="Вид прихожей">${[0,5,1,2].map(i=>'<button data-entry="'+i+'">'+views[i][0]+'</button>').join('')}</div>
    <div class="kBody"><div class="kBoard"><div class="kTools"><span></span><div class="hallActions"><button data-export title="Скачать чертёж SVG">SVG ↓</button><button data-empty aria-pressed="false">Без обуви</button><button data-enlarge aria-pressed="false">Увеличить</button></div></div>
    <div class="eProjections" role="group" aria-label="Проекция"><button data-proj="axon">Объём</button><button data-proj="front">Спереди</button><button data-proj="side">Сбоку</button><button data-proj="top">Сверху</button></div>
    <div class="hallAngles" role="group" aria-label="Сторона обзора">${options}</div>
    <div class="hallDrawer" role="group" aria-label="Ящики прихожей"><span>Выдвинуть</span>${[[0,'Убрать'],[3,'Уход'],[4,'Для робота'],[5,'Мелочи']].map(([i,label])=>'<button data-drawer="'+i+'">'+label+'</button>').join('')}</div>
    <div class="hallStorage"><div class="kViewport"><div class="kCanvas"></div></div>
      <section class="shoeGuide" hidden>
        <h3>Обувь</h3><p>6 пар в шкафу · 2 на сушке</p>
        <div class="shoeGrid">${shoePlaces06.map((place,i)=>`<button data-place="${i}" aria-pressed="false">
          <b>${['Полка № 1','Полка № 2','Над сушкой','Сушка'][i]}</b>
          ${shoeLayout(place)}<span>${place.clear.join(' × ')}</span></button>`).join('')}</div>
        <p>Вид сверху · Ш × Г × В внутри, мм</p>
        <div class="shoeInfo" aria-live="polite"></div>
      </section>
    </div><p class="kHint"></p></div>
    <div class="kSide">
      <div class="eSettings">
        <div class="eSwitches"><button data-dims>Размеры</button><button data-clear-size title="Чистые ширина и высота отсеков">Ш × В</button><button data-levels title="Высоты от пола на боковой оси">Ось</button><button data-marks>Точки</button></div>
        <div class="ePoints">${entryPoints.map(([name,label,,,edge],i)=>{
          const b=bounds(objects.find(o=>o.name===name).parts)
          const height=pointHeight(b,edge)
          return `<label><input type="checkbox" checked data-point="${i}"><b>${i+1}</b>${label}<small>${mm(height)} мм</small></label>`
        }).join('')}</div>
        <div class="eHead"><b>Блоки</b><small>Ш × Г × В, мм</small><button class="link" data-all>Показать все</button></div>
        ${blocks.map(({id,label,box:[x,y,z,X,Y,Z]})=>`<div class="eRow"><input type="checkbox" aria-label="Видимость · ${label}" data-toggle="${id}" checked><button data-only="${id}" title="Показать отдельно"><span>${label}</span><small>${X-x} × ${Y-y} × ${Z-z}</small></button></div>`).join('')}
        <p class="eSizes"></p>
      </div>
      <div class="hallLocator"><div></div></div><dl class="kStack" aria-live="polite"></dl><button class="link" data-locate>Показать на плане ↗</button></div></div>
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
  function facade(){
    const top=projection==='top',side=projection==='side',axon=projection==='axon'
    const displayed=blocks.filter(b=>selected.has(b.id))
    const active=marks?[...root.querySelectorAll('[data-point]:checked')].map(b=>+b.dataset.point):[]
    for(const b of root.querySelectorAll('[data-proj]'))b.setAttribute('aria-pressed',b.dataset.proj===projection)
    for(const b of root.querySelectorAll('[data-toggle]')){
      b.checked=selected.has(b.dataset.toggle)
      b.disabled=b.checked&&selected.size===1
    }
    find('[data-all]').disabled=blocks.length===selected.size
    const axis=find('[data-levels]')
    axis.hidden=axon||top||!(selected.has('arch')||selected.has('coats'))
    axis.setAttribute('aria-pressed',levels)
    find('[data-clear-size]').hidden=top
    find('[data-clear-size]').setAttribute('aria-pressed',showClear)
    find('[data-dims]').disabled=top
    find('[data-dims]').setAttribute('aria-pressed',!top&&dimensions)
    find('[data-marks]').setAttribute('aria-pressed',marks)
    find('.ePoints').hidden=!marks
    find('.kTools span').textContent=axon?'Объём · мм':top?'План · вход справа':side?'Разрезы · стена справа':'Фасад · вход слева'
    find('.kHint').textContent=axon?'Нажмите на секцию, чтобы оставить её одну. Повторный клик вернёт весь шкаф.':top?'Видны проекции выбранных блоков.':
      side?'Разрез В проходит через правые полки и станцию. Справа от полок указаны просветы в мм.':
      'Нажмите на блок для отдельного вида. Галочками можно собрать несколько блоков.'
    const canvas=find('.kCanvas')
    if(axon)canvas.innerHTML=entryAxon(objects,displayed,dimensions,active,showClear)
    else if(top){
      const items=new Set(displayed.flatMap(b=>b.parts))
      const plan=objects.filter(o=>o.room!==9||items.has(o)||o.kind==='doormat'||entryPoints.some(([name])=>name===o.name))
      canvas.innerHTML=entryMap(plan,true,active,displayed)
    }else canvas.innerHTML=entryDrawing(objects,side,selected,dimensions,active,levels&&!axis.hidden,showClear)
    if(displayed.length===1&&!top&&!active.length){
      find('.kHint').textContent=displayed[0].label+' · '+(axon?'ширина, глубина и высота':side?'глубина и высота':'ширина и высота')+' в мм. Нажмите повторно, чтобы вернуть весь шкаф.'
    }
    const niche=displayed.find(b=>b.id==='arch')
    const note=axon&&dimensions? 'Размеры по выбранным секциям, мм. Слева глубина, внизу ширина, справа высота.':displayed.length===1?
      'От пола до низа '+mm(displayed[0].box[2])+' мм, до верха '+mm(displayed[0].box[5])+' мм.':
      'Открытые полки снизу вверх — 304 и 244 мм в свету. Над рамкой розеток до полки 10 мм. Проверить по месту.'
    const overall=axon&&displayed.length===blocks.length?'Корпус 1 690 мм. С добором 20 мм — 1 710 мм. До потолка 40 мм. ':''
    const inside={coats:'Штанга 974 мм. До дна 1 284 мм.',loft:'Внутри 974 × 548 × 368 мм.',box:'Внутри 668 × 364 × 368 мм.',dryer:'Проём 508 мм. Над поддоном 330 мм.',shelf:'Внутри 508 × 350 × 304 мм.',trays:'Полки 450 × 500 мм, просветы 304 и 244 мм. Ящик внутри 392 × 500 × 79 мм. Четыре стенки, дно и фасад по 16 мм. Зазоры по 13 мм.',keys:'Внутри 610 × 330 мм. Высоты 158 и 168 мм. Направляющие — по 13 мм условно.',dock:'Ширина 498 мм, по 24 мм сбоку. Справа опора 16 × 396 × 730 мм до пола.'}
    const detail=displayed.length===1?inside[displayed[0].id]||'':''
    find('.eSizes').textContent=(showClear&&!top?'Внутри — чистые Ш × В в мм. Зелёным выделено полезное место в ящиках. ':'')+'ЛДСП 16 мм. '+detail+' '+overall+(niche&&dimensions&&!top&&(!axon||displayed.length===1)?entryShelfSizes(niche)+' До подсветки над полкой 210 мм.':note)
  }
  function render(i){
    current=i
    root.classList.toggle('isStorage',i===1)
    find('.shoeGuide').hidden=i!==1
    for(const b of root.querySelectorAll('[data-entry]'))b.setAttribute('aria-pressed',+b.dataset.entry===i)
    root.classList.toggle('isFacade',i===0)
    find('[data-export]').hidden=i!==0&&i!==2
    find('.eSettings').hidden=find('.eProjections').hidden=i!==0
    find('.kStack').hidden=i===0
    const spatial=i===5
    root.classList.toggle('isSpatial',spatial)
    find('.hallAngles').hidden=find('.hallLocator').hidden=!spatial
    const drawers=i===1||spatial&&angle!==2
    find('.hallDrawer').hidden=!drawers
    find('[data-empty]').hidden=!drawers
    find('[data-empty]').setAttribute('aria-pressed',empty)
    find('[data-empty]').textContent=empty?'С обувью':'Без обуви'
    for(const b of root.querySelectorAll('[data-drawer]'))b.setAttribute('aria-pressed',+b.dataset.drawer===drawer)
    const tray=drawer===3?shoeTrays06[2]:null
    const detail=tray?tray.name+' · фасад '+(tray.top-tray.z)+' мм. Внутри около '+tray.clear.join(' × ')+' мм. '+
      'Стенки и дно 16 мм, под направляющие по 13 мм.':
      drawer===5?'Верхний ящик · фасад 200 мм. Внутри около 610 × 330 × 168 мм.':
      'Нижний ящик для робота · фасад 190 мм. Внутри около 610 × 330 × 158 мм.'
    if(i===0){facade();scale(false);return}
    if(spatial){
      for(const b of root.querySelectorAll('[data-angle]'))b.setAttribute('aria-pressed',+b.dataset.angle===angle)
      find('.kTools span').textContent='Объёмный вид · '+hallViews[angle][0].toLowerCase()
      find('.kCanvas').innerHTML=entryAngle(objects,angle,drawer,empty)
      find('.hallLocator div').innerHTML=entryGuide(angle)
      find('.kStack').innerHTML=hallViews[angle][2].map((label,j)=>
        '<div><dt><span>'+(j+1)+'</span>'+label+'</dt></div>').join('')
      find('.kHint').textContent=['Зелёная стрелка показывает вход. Сушилка у двери, станция робота ближе к кухне.',
        'Входная дверь прямо по ходу из кухни. Справа от неё шкаф с обувницей.',
        'Спиной к шкафу. Напротив дверь постирочной, справа выход из квартиры.'][angle]
      if(drawers&&drawer)find('.kHint').textContent=detail
      scale(find('[data-enlarge]').getAttribute('aria-pressed')==='true')
      return
    }
    const [,draw,notes]=views[i]
    find('.kTools span').textContent=i<2?'От постирочной · вход слева':'План сверху · вход справа'
    find('.kHint').textContent=i===2?'Зелёная полоса — путь робота Ø344 мм при закрытой двери. Размеры в мм.':'Размеры в мм. Высоты указаны от пола.'
    if(i===1)find('.kHint').textContent=drawer?detail:'Выберите полку или сушку, чтобы выделить их на чертеже.'
    find('.kCanvas').innerHTML=draw()
    if(i===1){
      const selected=drawer?null:spot
      for(const b of root.querySelectorAll('[data-place]'))b.setAttribute('aria-pressed',+b.dataset.place===selected)
      find('.shoeGuide').classList.toggle('empty',empty)
      const info=[
        'Подложка 5 мм на полу. Над ней 304 мм, две пары поперёк.',
        'Вторая открытая полка. Просвет 244 мм, две пары поперёк.',
        'Полка над сушкой · две пары в ряд. Высота секции 320 мм, внутри 304 мм.',
        'Секция 540 мм, между боковинами 508 мм. Подложка с бортиком 490 × 420 × 30 мм. До низа розеток 240 мм. Проверьте место для вилок.'
      ]
      find('.shoeInfo').textContent=(info[selected]||'Выберите место, чтобы увидеть его на чертеже.')+
        ' Расчёт для подошвы 320 × 115 мм.'+
        (selected===3?' На сушке четыре ботинка занимают 460 из 480 мм. Запас 20 мм на весь ряд.':'')
      if(selected!=null){
        const place=shoePlaces06[selected],tray=selected<2
        const x=tray?560:20,w=tray?450:540,z=place.z||0,top=place.top||shoeShelf06.z
        find('.kCanvas svg').insertAdjacentHTML('beforeend',R(x,2550-top,w,top-z,'none',6,'#15715a',10))
      }
    }
    const stack=find('.kStack')
    if(i===1&&drawer){
      const name={3:'Уход',4:'Робот',5:'Мелочи'}[drawer]
      const item=objects.find(o=>o.name===drawerNames[drawer])
      const parts=item.parts.slice(-6),[base,back,,,face]=parts
      const size=[base[3]-base[0],base[4]-base[1],back[5]-base[2]]
      const depth=back[4]-face[1],reserve=(drawer===3?580:396)-depth
      const reach=drawer===3?540:350,overlap=back[1]-face[1]-reach
      const travel=' При ходе '+reach+' мм '+(overlap>0?overlap+' мм у задней стенки остаются под корпусом.':'весь внутренний объём доступен сверху.')
      stack.innerHTML='<div><dt>'+name+' · разрез сверху</dt><dd>'+drawerSection(parts,name)+
        'Внутри — Ш × Г × В до верха стенок. Короб '+size.join(' × ')+' мм. По 13 мм с каждой стороны под направляющие.</dd></div>'+
        '<div><dt>За фасадом</dt><dd>Передняя стенка и фасад — две отдельные плиты по 16 мм. Глубина с фасадом '+depth+' мм. Запас сзади '+reserve+' мм.'+travel+'</dd></div>'
    }else stack.innerHTML=notes.map(([label,t])=>'<div><dt>'+label+'</dt><dd>'+t+'</dd></div>').join('')
    scale(find('[data-enlarge]').getAttribute('aria-pressed')==='true')
  }
  find('[data-export]').onclick=()=>downloadSVG(find('.kCanvas svg'),'4C-entry-'+(current===2?'robot':projection)+'.svg')
  function selectBlock(id){
    const restore=selected.size===1&&selected.has(id)
    selected.clear()
    for(const b of blocks)if(restore||!id||b.id===id)selected.add(b.id)
    facade()
  }
  find('.kCanvas').onclick=e=>{
    const block=e.target.closest('[data-block],[data-section]')
    if(block)selectBlock(block.dataset.block||block.dataset.section)
  }
  for(const b of root.querySelectorAll('[data-only]'))b.onclick=()=>selectBlock(b.dataset.only)
  find('[data-all]').onclick=()=>selectBlock()
  for(const b of root.querySelectorAll('[data-proj]'))b.onclick=()=>{projection=b.dataset.proj;facade();scale(false)}
  find('[data-clear-size]').onclick=()=>{showClear=!showClear;facade()}
  find('[data-dims]').onclick=()=>{dimensions=!dimensions;facade()}
  find('[data-levels]').onclick=()=>{levels=!levels;facade()}
  find('[data-marks]').onclick=()=>{marks=!marks;facade()}
  find('.eSettings').onchange=e=>{
    const id=e.target.dataset.toggle
    if(id)e.target.checked?selected.add(id):selected.delete(id)
    facade()
  }
  find('[data-locate]').onclick=()=>{
    modal.close()
    if(current===0&&selected.size===1){
      const block=blocks.find(b=>selected.has(b.id))
      focusEntry(0);range(block.box[2],block.box[5]);select(block.parts[0])
      return
    }
    if(current===1&&!drawer&&spot!=null){
      const name=['Подложка · полка 1','Обувница · полка 2','Обувница · полка над сушкой','Подложка · сушка'][spot]
      const target=objects.find(o=>o.name===name)
      focusEntry(4);range(target.box[2],target.box[5]);select(target)
      return
    }
    if(drawer&&!find('.hallDrawer').hidden){
      focusEntry(4)
      if(drawer>=4){
        const box=objects.find(o=>o.name===drawerNames[drawer])
        range(box.box[2],box.box[5]);select(box)
        return
      }
      const tray=objects.find(o=>o.kind==='shoeDrawer')
      range(tray.parts[0][5],tray.parts[1][5]);select(tray)
    }else focusEntry(current===5?2:current)
  }
  find('[data-enlarge]').onclick=()=>scale(!find('.kViewport').classList.contains('enlarged'))
  for(const b of root.querySelectorAll('[data-entry]'))b.onclick=()=>render(+b.dataset.entry)
  for(const b of root.querySelectorAll('[data-angle]'))b.onclick=()=>{angle=+b.dataset.angle;render(5)}
  for(const b of root.querySelectorAll('[data-drawer]'))b.onclick=()=>{
    spot=null
    drawer=+b.dataset.drawer
    render(current)
  }
  for(const b of root.querySelectorAll('[data-place]'))b.onclick=()=>{
    const i=+b.dataset.place
    drawer=0
    spot=i
    render(1)
  }
  find('[data-empty]').onclick=()=>{empty=!empty;render(current)}
  render(start)
}
