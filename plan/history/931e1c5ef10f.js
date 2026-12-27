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
  }else if(place.care&&!projection.empty){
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
// Пример хранения в координатах антресоли от левого края фасада. Высоты от пола.
const entryLoftBins06=[
  [64,137,2126,394,527,2346],[442,137,2126,772,527,2346],[1050,120,2126,1630,360,2291]
]

function entryFace(open=false,scene=null,drawer=0,empty=false){
  const outline='#605c51',oak='#dfb587',cream='#f3eee3',green='#7c9b8c',brass='#bb874f'
  const panel=(x,y,w,h,c,r=2,s=outline)=>R(x,y,w,h,c,r,s,4)
  const line=(d,c=outline,w=5)=>L(d,c,w)
  const label=(x,y,t)=>T(x,y,t,64,'#334e49',600)
  const grip=(x,y,w)=>line('M'+x+' '+y+'h'+w,'#695440',10)
  const inset=(d,shape)=>scene?`<g transform="translate(${scene.dx*d} ${scene.dy*d})">${shape}</g>`:shape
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
  // Общие направляющие проходят перед стойкой между одеждой и нишей С3.
  const {front,rear,top,bottom}=entrySlide06
  const floor=2550-bottom[2]
  out+=panel(20,40,1690,400,oak)+panel(36,56,1658,368,'#ba9167')+
    `<clipPath id="${uid}loft">${R(36,56,1658,368,'white')}</clipPath><g clip-path="url(#${uid}loft)">`+
    inset(bottom[4]-bottom[1],panel(1010,56,16,368,oak))
  if(open){
    if(!empty)for(const [u,v,z,U,V,Z] of entryLoftBins06){
      const x=20+u,w=U-u,d=V-v,h=Z-z
      out+='<g data-load="bin"><title>Короб '+[w,d,h].join(' × ')+' мм</title>'+
        panel(x,floor-h,w,h,'#dfb37a',12)+panel(x+w/2-41,floor-h+57,82,38,cream,5)+'</g>'
    }
  }else for(const leaf of [rear,front]){
    const [x,y,z,X,,Z]=leaf,left=6790-X,w=X-x
    const handle=leaf===front?left+15:left+w-35
    out+=inset(y-bottom[1],panel(left,2550-Z,w,Z-z,leaf===front?cream:'#e1dacb')+
      panel(handle,2550-z-98,20,76,'#705c49',10))
  }
  out+='</g>'
  for(const [x,,z,X,,Z] of [top,bottom])out+=panel(6790-X,2550-Z,X-x,Z-z,'#b2c1bd')
  // Открытая секция. Коврик лежит на дне и остаётся виден без наполнения.
  const dx=scene?.dx??-.11,dy=scene?.dy??-.16
  const [mx,my,,mX,mY,mZ]=coatMat06
  out+=panel(20,440,990,1430,oak)+
    `<clipPath id="${uid}coats">${R(36,440,974,1414)}</clipPath><g clip-path="url(#${uid}coats)">`+
    panel(36,440,974,1414,'#bf956a')+panel(36+dx*564,440+dy*564,974,1414,'#d1ac80')+
    L(`M36 1854h974l${dx*564} ${dy*564}h-974Z`,outline,4,'#efd1a7')+
    `<g data-coat-mat="" transform="matrix(1 0 ${dx} ${dy} ${6790-mX+dx*(my-3360)} ${2550-mZ+dy*(my-3360)})">`+
    drawPart('coatMat',mX-mx,mY-my)+'</g>'+
    `<g transform="translate(${scene?dx*290:0} ${scene?dy*290:0})">`+
    line('M36 570H1010',outline,25)+line('M56 565H990','#dddcd1',6)+
    panel(36,545,25,50,brass)+panel(985,545,25,50,brass)
  if(!empty)for(const [x,c,len] of [[150,'#7d928e',980],[290,'#c98358',850],[430,'#667587',980],[570,'#e5c597',760],[710,'#678679',885],[860,'#bd9859',980]]){
    out+=line(`M${x-20} 576a23 23 0 1 1 23 25v42`)+
      L(`M${x} 628l-85 52 -23 496 28 5 -6 ${len-417}h172l-6 ${417-len} 27-5 -20-496Z`,outline,4,c)+
      line(`M${x-47} 660l47 104 45-104m-45 104v${len}`,cream,6)
  }
  out+='</g></g>'+panel(36,440,974,1414,'none')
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
  if(!scene)out+=T(282,2603,'Подложка',41,outline,600)+T(785,2603,'Подложка',41,outline,600)
  // Прямоугольная ниша с полками на правой стенке.
  const opening='M1026 440h668v974h-668Z'
  out+=panel(1010,440,700,974,oak)
  if(scene){
    const dx=scene.dx*380,dy=scene.dy*380
    out+='<clipPath id="'+uid+'arch"><path d="'+opening+'"/></clipPath><g clip-path="url(#'+uid+'arch)">'+
      L(opening,outline,5,'#b98858')+R(1026+dx,440+dy,668,974,'url(#hallOak)',0,'none')+
      L(`M1026 1414h668l${dx} ${dy}h-668Z`,outline,4,'#f0d3a9')
  }else out+=L(opening,outline,6,'url(#hallOak)')
  out+=inset(380,
    C(1440,842,89,'#ffedc6','none')+
    L('M1026 1250l200-249 179 168 148-219 141 163V1414H1026Z','none',0,'#90a694')+
    L('M1026 1340l268-171 163 125 237-144V1414H1026Z','none',0,'#58766b'))
  const board=(x,y,w,d)=>inset(380-d,
    (scene?.dx<0?L(`M${x} ${y}l${scene.dx*d} ${scene.dy*d}v16l${-scene.dx*d} ${-scene.dy*d}Z`,outline,4,'#bb8b60'):'')+
    (scene?L(`M${x} ${y}h${w}l${scene.dx*d} ${scene.dy*d}h-${w}Z`,outline,4,'#f7dbab'):'')+
    panel(x,y,w,board06,oak))
  out+=board(1574,1170,120,380)+board(1574,930,120,380)
  out+=board(1026,690,668,260)
  if(!empty)out+=inset(120,panel(1370,559,192,130,'#c89660',13)+panel(1428,594,76,29,cream,7)+
    L('M1165 660Q1170 516 1255 522T1340 660Z',outline,4,'#769a86')+
    panel(1153,642,200,46,'#98b7a5',13)+C(1255,522,22,'#769a86',outline,4))
  if(scene)out+='</g>'+L(opening,outline,6)
  out+=line('M1060 475h600','#fff0be',12)+panel(1010,1414,700,16,oak)
  for(const [n,y,height,color] of [[5,1430,200,cream],[4,1630,190,green]]){
    if(drawer!==n){
      out+=panel(1010,y,700,height,oak)+panel(1026,y,668,height,color)+grip(1280,y+height/2,160)
      continue
    }
    const inset=runner06+board06,w=668-2*inset
    out+=panel(1010,y,700,height,oak)+panel(1026+inset,y+16,w,height-32,'#775b43')
    const contents=panel(0,0,w,330,usableFill)+(n===4&&!empty?
      panel(18,16,258,134,'#fffcf0',6)+seq(12,i=>line('M'+(33+i*21)+' 25v114','#b5b7a8',4))+
      line('M300 0V330M300 165H'+w,'#95754c')+
      panel(320,180,270,135,'#8db3bb',8)+seq(3,i=>line('M340 '+(210+i*38)+'h235','#dcece8',6))+
      seq(3,i=>`<g transform="translate(151 240) rotate(${i*120})">`+line('M0 0V-65','#4d6160',10)+'</g>')+
      C(151,240,20,green,outline,4):'')
    const box={clear:[w,330,height-2*board06],contents,color}
    extended=`<g ${n===4?'data-kit':'data-personal'}="350">`+bay(1026+inset,y+16,box,'drawer'+n,350)+'</g>'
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
  out+=line('M-25 40h-86v2510h86')+'<g transform="translate(-151 1295) rotate(-90)">'+label(0,0,'2 510 мм')+'</g>'
  out+='<g>'+width(20,540)+width(560,450)+width(1010,700)+label(855,2870,'Корпус 1 690 мм')+'</g>'
  return kitchenSvg('-240 -54 2280 2990','Прихожая со стороны постирочной · размеры в мм',out.replaceAll('hallOak',uid+'Oak'))
}

// План выезда в координатах квартиры. Слева на плане — правая сторона фасада.
function robotRoute(plan){
  const box=name=>bounds(plan.find(o=>o.name===name).parts)
  const robot=box('Робот-пылесос'),dock=box('Станция робота')
  const support=box('Правая опора шкафа'),screen=box('С3 · съёмный экран')
  const right=box('С3 · боковина ниши')[0]
  const door=box('Проём · Постирочная'),mat=box('Большой входной коврик')
  const axis=(robot[0]+robot[3])/2,diameter=robot[3]-robot[0],turn=door[4]+510
  const path=`M${axis} ${robot[1]}V${turn+150}q0-150-150-150H4760`
  const green='#116354',brown='#805132'
  const measure=(a,b,color)=>L(`M${a} 3360V3230m0 35H${b}M${b} 3360V3230`,color,7)+
    R((a+b)/2-83,3144,166,94,'#fffef8',18,'none')+T((a+b)/2,3216,mm(b-a),72,color,700)
  let svg=L(path,'#cce8db',diameter)+L(path,green,19,'none','56 30')+
    L(`M4850 ${turn-69}l-90 69 90 69`,green,22)+T(4930,turn-222,'К кухне',74,green,600)+
    T(axis,turn-230,'Выезд',78,green,600)+T(axis,(robot[1]+robot[4])/2+21,'Ø'+diameter,61,ink,700)+
    T(axis,dock[4]-54,'Станция',56,ink,700)+measure(screen[0],screen[3],brown)
  const x=(right+mat[0])/2
  svg+=L(`M${x} ${door[4]}V${dock[1]}m-26 0h52M${x-26} ${door[4]}h52`,ink,6)+
    `<g transform="translate(${x-39} ${(dock[1]+door[4])/2}) rotate(-90)">`+
    T(0,0,mm(dock[1]-door[4]),68,ink,600)+'</g>'
  svg+=R(support[0],support[1],support[3]-support[0],support[4]-support[1],brown,0,brown,3)+
    L(`M${support[0]+8} ${support[1]}l-120-215v-40`,brown,8)+T(4925,3060,'Опора',61,brown,600)
  for(const [name,label] of [['Подложка · полка 1','Полка 1'],['Подложка · сушка','Сушка']]){
    const [a,b,z,A,B,Z]=box(name),cx=(a+A)/2,cy=(b+B)/2
    svg+=T(cx,cy-37,label,67,paper,600)+T(cx,cy+46,'Подложка',57,paper,500)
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
    if(o.kind==='passage'){
      out+=R(5210,2080,800,120,'#e8efeb',3,ink,6)+T(5610,2160,'Постирочная',62,ink,600)
    }else if(parts.length&&o.kind!=='entrySocket')out+=symbol(o,parts)
  }
  out+=
    T(6300,2720,'Коврик',86,'#f8ffff',600)+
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
    return txt(cx,83,name)+
      tray(place,cx-w/2,182+(500-d)/2)+txt(cx,784,index===3?'2 на сушке':'2 пары',40)
  }).join('')
  return kitchenSvg('0 0 2120 870','Обувь сверху. Шесть пар для хранения и две на поддоне',slots)
}

// Координаты фасада: u от входа к кухне, v от шкафа к постирочной, z от пола.
const hallViews=[
  ['От входа',38,['Шкаф и сушка','Две полки и ящик для ухода','Станция у кухни']],
  ['Из кухни',-38,['Входная дверь','Две полки и ящик для ухода','Полка для шапок']],
  ['От шкафа',-146,['Входная дверь','Открытая постирочная']]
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
    out+=wall(passage,box(0,0,span,2550,'#eee6d8')+box(0,2475,span,75,'#dbcfbb')+
      box(x,t,w,laundry[5],'#827666')+box(x+24,t+28,w-48,laundry[5]-28,'#d3e1da')+
      R(x+24,2190,w-48,360,'#eee5d7',0,'none')+
      L(`M${x+24} 2190h${w-48}`,'#a49887',6))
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
    block('coats','Верхняя одежда',item('Встроенный шкаф · верхняя одежда'),item('Штанга для верхней одежды'),item('Коврик под верхней одеждой')),
    block('loft','Антресоль-купе',item('Антресоль · прихожая'),item('С3 · большой ящик для мелочей'),item('Купе · прихожая')),
    block('trays','Полки и уход',item('Подложка · полка 1'),item('Обувница · полка 2'),item('Обувница · ящик ухода'),item('Задник · полка 1')),
    block('shelf','Обувная полка',item('Обувница · полка над сушкой'),item('Стойки обувницы')),
    block('dryer','Сушка',item('Ниша сушки · боковины'),item('Подложка · сушка')),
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

function openEntry(start=0,drawer=0){
  openFurniture('entry',{tab:['drawing','storage','robot',null,null,'views'][start],drawer})
}
