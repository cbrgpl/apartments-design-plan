'use strict'

// Одинаковая траектория на плане, в альбоме и в окне маршрута.
function catPath(){
  return L('M2410 390H3090V160H8020M2395 115H3090M5130 160V838H6390V160','#fff9e8',40)+
    L('M2410 390H3090V160H8020M2395 115H3090M5130 160V838H6390V160','#a04e33',19,'none','50 32')
}

function catFig(x,y,scale=1,sleep=false){
  const fur='#233f49',eye='#ffda83'
  return `<g transform="translate(${x} ${y}) scale(${scale})" stroke-linecap="round">`+
    L('M-90 24Q-118 8-100-26L-106-90Q-104-99-96-94L-43-61Q0-74 43-61L96-94Q104-99 106-90L100-26Q118 8 90 24C79 99-79 99-90 24',fur,4,fur)+
    L('M-94-73L-57-50L-89-34ZM94-73L57-50L89-34Z','none',0,'#e2957c')+
    (sleep?L('M-65 2q19 19 39 0M26 2q19 19 39 0',eye,6):
      [-45,45].map(u=>C(u,1,17,eye,'none')+C(u,0,10,fur,'none')+C(u-4,-5,4,paper,'none')).join(''))+
    L('M-10 19H10L0 29Z','#f1ab90',3,'#f1ab90')+L('M0 29q-7 16-19 6M0 29q7 16 19 6','#f7dbc1',3)+
    L('M-63 24l-58-6m58 17-51 9M63 24l58-6m-58 17 51 9','#c2d9d9',3)+'</g>'
}

function catPost(x,y,w,h){
  const rows=Math.floor(h/23)
  return R(x,y,w,h,'#d19b5d',10,'#845134',5)+
    seq(rows,i=>L(`M${x+4} ${y+7+23*i}l${w-8} 10`,'#ffe1ab',8))
}

// Вид от кабинета к ТВ. Видимые контуры ступеней и полки берутся из схемы.
function catSling(x,y,w,h){
  return `<g transform="translate(${x} ${y})">`+
    L(`M10 15Q42 ${h} ${w/2} ${h}T${w-10} 15Z`,'#923f27',6,'#da7754')+
    L(`M62 29Q${w/2} ${h*1.47} ${w-62} 29`,'#ffcb9f',6,'none','12 10')+
    R(0,0,w,26,wood,10,'#895433',5)+'</g>'
}

function catSide(plan){
  const box=n=>bounds(plan.find(o=>o.name===n).parts)
  const floor=2680,wall=1670,dark='#1c4547',sea='#287c72',rust='#be542b'
  const title=(x,y,t,size=71,c=dark)=>T(x,y,t,size,c,650)
  const side=([,y,z,,Y,Z])=>[wall-Y,floor-Z,Y-y,Z-z]
  const plate=(b,fill,stroke=dark)=>R(...side(b),fill,5,stroke,5)
  const level=(h,text,edge=wall,c=dark)=>{
    const v=floor-h
    return L(`M${edge} ${v}H1830`,'#8b9e9a',4,'none','12 10')+
      title(1990,v+24,mm(h),73,c)+title(2510,v+24,text,73,c)
  }
  const home=box('Домик шпица у ТВ')
  const high=box('Когтеточка · высокая'),grip=box('Когтеточка · верхний хват')
  const roof=box('Кошка · крыша домика'),meal=box('Кошка · кормовая площадка')
  const top=box('Кошка · гамак над домиком')
  let art=R(0,-105,2980,3045,'#fffaf1',42,'none')+
    R(wall,130,30,2550,'#d3c6b1',0,'none')+L('M90 130H1700M90 2680H1700','#a5947b',7)+
    title(415,95,'← В комнату')+title(1435,95,'Стена →')+title(2290,3,'Высота от пола, мм')+
    level(0,'Пол')+
    plate(home,'#b0d5c7')+plate(box('Кошка · нижняя когтеточка'),'#f6dfbd')+
    title(1190,2450,'Домик')+title(1190,2540,'шпица')+
    plate(box('Гамак · опорная часть рамы'),wood)+
    catPost(...side(grip))+level(grip[5],'Хват',wall-grip[1],rust)
  for(const [b,label] of [[roof,'Старт'],[meal,'Миски']])
    art+=plate(b,sea)+level(b[5],label,wall-b[1],sea)
  for(const b of plan.find(o=>o.kind==='mealSupport').parts)art+=plate(b,wood)
  const [u,v,w,h]=side(top)
  art+=level(top[5],'Мост',wall-top[1],rust)+catFig(u+w/2,v-55,1,true)+catSling(u,v,w,h)
  for(const b of plan.find(o=>o.kind==='catRiser').parts)art+=plate(b,wood)
  for(const i of [1,2]){
    const step=box('Кошка · ступень '+i)
    art+=plate(step,rust)+level(step[5],'Ступень '+i,wall-step[1],rust)
    art+=plate(box('Миска кошки '+i),i===1?'#a7dbe9':'#f7be83')
  }
  const shaft=wall-(high[1]+high[4])/2
  art+=catPost(...side(high))+
    L(`M${shaft} 2180V1080l-32 42m32-42 32 42`,dark,12,'none','22 11')+
    L('M1130 1100H1370l-40-26m40 26-40 26',sea,12)+
    L('M1340 1060L1540 885V625l-28 42m28-42 28 42',rust,12,'none','23 12')+
    title(405,570,'Гамак',75,rust)+title(410,1150,'Миски',72,sea)+
    title(1370,1690,'1 040 мм',78)+title(1370,1780,'по столбу',66)+
    title(365,1870,'Сизаль Ø160',66,rust)+L('M605 1850H940',rust,5)+
    L('M940 2730v58m0-29h730m0-29v58',dark,5)+title(1305,2870,mm(roof[4])+' от стены',67)
  return kitchenSvg('0 -105 2980 3045','Подъём сбоку. Стена справа, комната слева',art)
}

function dogArch(width,height){
  const dark='#23444b',coral='#d57250'
  const dog=L('M448 2340L453 2200Q460 2184 541 2262Q590 2244 651 2262Q729 2184 736 2200L740 2338L779 2410L750 2414L777 2465L741 2464Q698 2557 600 2568Q461 2541 438 2462L415 2465L438 2414L408 2410Z','#9e6035',7,'#e9a458')+
    L('M473 2240L523 2291L478 2325ZM712 2240L664 2291L710 2325Z','none',0,'#b66c43')+
    L('M463 2385Q493 2331 594 2421Q695 2331 725 2385Q712 2530 594 2540Q476 2530 463 2385','none',0,'#fff0ce')+
    [535,653].map(a=>C(a,2378,18,dark,'none')+C(a-5,2372,5,paper,'none')).join('')+
    R(565,2422,58,34,dark,17,'none')+L('M594 2455q-24 39-52 4M594 2455q24 39 52 4',dark,7)
  return `<g transform="translate(${width/2} ${height}) scale(${height/720}) translate(-595 -2710)">`+R(405,2115,380,580,'#173c42',186,'none')+
    R(405,2350,380,318,'#173c42',6,'none')+dog+R(379,2548,432,99,coral,45,dark,9)+
    seq(3,i=>C(535+60*i,2053,14,wood,'none'))+'</g>'
}

const catCameras=[
  ['Маяк',46,.21,'Подъём с угла','Две ступени 330 × 230 мм идут вдоль стены от панели ТВ к кабинету. От стены до переднего края 730 мм. Миски перенесены к передней кромке слева от столба.'],
  ['У мисок',28,.72,'Вырез под столб','Верхний ярус условно снят. Выемка радиусом 120 мм огибает столб Ø160 мм. До изготовления нужно проверить зазор и защиту кромки.'],
  ['Весь порт',23,.55,'От ТВ до спальни','За рубкой маршрут разветвляется. По прямому мостику можно дойти до лежанки, а по петле — заглянуть в прозрачное окно над зеркалом.']
]

function catGuide(plan,index){
  const angle=catCameras[index][1],tx=index===2?5200:2600
  const size=index===2?7100:4300
  const [x,y,,X,Y]=bounds(plan.find(o=>o.kind==='tv'&&o.room===4).parts)
  const run=catDecks(plan).map(o=>{
    const [x,y,,X,Y]=bounds(o.parts)
    return R(x,y,X-x,Y-y,'#b4d7c7',20,'#3c7a6b',20)
  }).join('')
  return kitchenSvg([tx-size/2,-300,size,size*.49].join(' '),'Направление взгляда · '+catCameras[index][0],
    L('M0 -70H8295','#687782',65)+R(x,y,X-x,Y-y,ink,5,'none')+run+
    `<g transform="translate(${tx} 460) rotate(${-angle}) scale(${size/4300})">`+
    L('M0 1400L-720 0H720Z','none',0,'#197b6540')+C(0,1400,82,'#1a6658',paper,17)+
    L('M0 1400V720l-120 130m120-130 120 130','#1a6658',45)+'</g>')
}

// Ось Y направлена от стены в комнату. Соседнюю мебель и потолок снимаем.
function catAngle(plan,index=0){
  const [title,degrees,h]=catCameras[index],wide=index===2
  const angle=degrees*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),k=Math.sqrt(1-h*h)
  const p=(x,y,z)=>[c*x-s*y,h*(s*x+c*y)-k*z]
  const plane=(origin,u,v,art)=>`<g transform="matrix(${[...u,...v,...p(...origin)].join(' ')})">${art}</g>`
  const front=(x,y,z,art)=>plane([x,y,z],[c,h*s],[0,k],art)
  const top=(x,y,z,art)=>plane([x,y,z],[c,h*s],[-s,h*c],art)
  const side=(x,y,z,art)=>plane([x,y,z],[s,-h*c],[0,k],art)
  const box=name=>bounds(plan.find(o=>o.name===name).parts)
  const dark='#284944',oak='#e3ae74',teal='#307970',rust='#bf5931'
  const rect=(w,d,fill,stroke=dark)=>R(0,0,w,d,fill,0,stroke,4)
  function solid([x,y,z,X,Y,Z],face,end,lid,edge=dark){
    return side(X,Y,Z,rect(Y-y,Z-z,end,edge))+front(x,Y,Z,rect(X-x,Z-z,face,edge))+
      top(x,y,Z,rect(X-x,Y-y,lid,edge))
  }
  // Круглые детали проецируются эллипсами, обмотка остаётся на видимой половине.
  function roundPart([x,y,z,X,Y,Z],post,fill){
    const [u,v]=p((x+X)/2,(y+Y)/2,Z),r=(X-x)/2,t=h*r,d=k*(Z-z)
    const rim=(offset,color)=>`<ellipse cx="0" cy="${offset}" rx="${r}" ry="${t}" fill="${color}" stroke="${dark}" stroke-width="4"/>`
    return `<g transform="translate(${u} ${v})">`+
      L(`M${-r} 0v${d}a${r} ${t} 0 0 0 ${2*r} 0V0`,dark,4,post?'#c38d56':paper)+
      (post?seq(Math.floor(d/19),i=>L(`M${-r+3} ${i*19+9}q${r-3} ${2*t} ${2*r-6} 0`,'#ffe0a5',7)):'')+
      rim(0,post?wood:fill)+(post?'':`<ellipse rx="${r-10}" ry="${t-4}" fill="none" stroke="white" stroke-width="5"/>`)+'</g>'
  }
  const [a,b,,A,B,H]=box('Домик шпица у ТВ')
  const [x,y,z,X,Y,Z]=box('Кошка · крыша домика')
  const [l,d,f,r,D,F]=box('Кошка · гамак над домиком')
  const left=wide?1100:1300,right=wide?8295:3600,depth=1250
  let art=front(left,0,ceiling06,rect(right-left,ceiling06,'#fcf6ea','#cfbd9f'))+
    top(left,0,0,rect(right-left,depth,'#efe2cb','#bfad92')+R(a-left-30,b,A-a+60,B-b+160,'#73462224',85,'none'))
  for(const name of ['Кабинет','Офис','Спальня']){
    const [l,,,r,,height]=box('Проём · '+name)
    if(l>=right)continue
    art+=front(l,0,height,rect(Math.min(r,right)-l,height,'#e6e3db','#b9ac97')+
      L('M28 '+height+'V30H'+(Math.min(r,right)-l-6),'#fffdf6',27))
  }
  const tv=box('Телевизор 75″'),panel=box('Панель за ТВ')
  art+=solid([left,...panel.slice(1)],'#dfc6a6','#ad8b69','#f5dfc5','#9b805f')+
    solid([left,...tv.slice(1)],'#253543','#151e28','#51636d','#1b2c36')+
    front(left,tv[4],tv[5],T((tv[3]-left)*.32,(tv[5]-tv[2])/2+35,'ТВ 75″',wide?140:92,'#d6e2e6',600))
  if(wide)art+=solid(box('Роутер · у коридора'),'#44546c','#334055','#8299ac')
  const [,start,sz,,sy,sh]=box('Кошка · нижняя когтеточка'),sd=sy-start
  art+=solid([a,b,0,A,B,H],teal,'#275b58','#73b7a0')+
    front(a,B,H,dogArch(A-a,H))+
    side(A,sy,sh,R(0,0,sd,sh-sz,'#be9256',18,dark,5)+seq(Math.floor((sh-sz)/23),i=>L('M8 '+(i*23+13)+'h'+(sd-16),'#f8d596',10)))+
    solid(box('Защита со стороны ТВ'),teal,'#93bbaa','#b6d9c3')
  art+=solid([x,y,z,X,Y,Z],oak,'#ba814e','#acd1bc')
  // Снизу вверх, затем от стены к переднему краю настила.
  const pieces=plan.filter(o=>o.layer==='pets'&&['landing','catStep','catRiser','mealSupport','mealDeck','catBowl','bridge','catwalk','spyglass','wave','cabin','nest'].includes(o.kind))
    .flatMap(o=>(o.kind==='mealDeck'?[bounds(o.parts)]:o.parts).filter(part=>part[0]<right&&part[2]>=Z).map(part=>({o,part})))
    .sort(({part:a},{part:b})=>a[2]-b[2]||a[1]-b[1]||a[0]-b[0])
  for(const {o,part} of pieces){
    if(index===1&&(part[2]>=1520||o.kind==='catRiser'))continue
    const [l,d,f,r,D,F]=part,w=Math.min(r,right)-l
    const partBox=[l,d,f,l+w,D,F]
    const {kind,name}=o
    art+='<g data-piece="'+esc(name)+'"><title>'+esc(name)+'</title>'
    if(kind==='catBowl')art+=roundPart(part,false,name.endsWith('1')?'#67abcc':'#a86637')
    else if(kind==='mealDeck'){
      const {post,cut}=meal06,offset=post+Math.sqrt(cut*cut-post*post)
      art+=side(r,D-offset,F,rect(D-d-offset,F-f,'#b47647'))+
        front(l,D,F,rect(w-offset,F-f,oak))+top(l,d,F,drawPart(kind,w,D-d,name))
    }
    else if(kind==='catRiser')art+=solid(partBox,'#db935d','#ad6843',oak)
    else if(kind==='mealSupport')art+=solid(partBox,'#ad7852','#845939',oak)
    else if(kind==='wave'){
      art+=solid(partBox,teal,'#20554f','#80b6a6')
      if(name==='Рубка · иллюминаторы')art+=front(l,D,F,[265,795].map(u=>C(u,150,110,'#bce4e3',wood,16)).join('')+catFig(265,165,.75))
    }else{
      art+=solid(partBox,oak,'#b47647','#f2d7a7')
      const surface=['landing','cabin'].includes(kind)?
        R(12,12,w-24,D-d-24,'#87bdaa',24,teal,4):drawPart(kind,w,D-d,name)
      art+=top(l,d,F,surface)
    }
    art+='</g>'
  }
  const post=box('Когтеточка · высокая')
  if(index===1)post[5]=1600
  art+=roundPart(post,true)
  if(index!==1){
    art+=solid(box('Гамак · опорная часть рамы'),oak,'#b47647',wood)+
      roundPart(box('Когтеточка · верхний хват'),true)
    // Ткань провисает ниже края рамы.
    const [u,v]=p((l+r)/2,(d+D)/2,F)
    const [lx,ly]=p(l,D,F),[rx,ry]=p(r,d,F),drop=(F-f)*k
    // Видимая кромка — один непрерывный мешок между крайними точками рамы.
    const curve=inset=>`M${lx+inset} ${ly}C${lx+inset+45} ${v+drop} ${u-165} ${v+drop} ${u} ${v+drop}S${rx-inset-45} ${v+drop} ${rx-inset} ${ry}`
    art+='<g data-piece="Кошка · гамак над домиком">'+
      L(curve(0)+'Z','#90482f',5,'#cf6947')+
      `<g transform="translate(0 -12)">`+L(curve(24),'#ffd498',5,'none','13 10')+'</g>'+
      side(r,D,F,rect(D-d,24,oak))+front(l,D,F,rect(r-l,24,wood))+
      top(l,d,F,drawPart('hammock',r-l,D-d,''))+catFig(u,v-52,1,true)+'</g>'
  }
  const corners=[left,right].flatMap(u=>[0,depth].flatMap(v=>[p(u,v,0),p(u,v,ceiling06)]))
  const xs=corners.map(q=>q[0]),ys=corners.map(q=>q[1])
  return kitchenSvg([Math.min(...xs)-50,Math.min(...ys)-50,Math.max(...xs)-Math.min(...xs)+100,Math.max(...ys)-Math.min(...ys)+100].join(' '),
    'Кошкин порт под углом · '+title,art)
}

function catTower(plan){
  const box=n=>bounds(plan.find(o=>o.name===n).parts)
  const [x,,,X,,Z]=box('Домик шпица у ТВ'),floor=2710,sea='#266c68',dark='#23444b'
  const label=(x,y,t,size=76,color=dark)=>T(x,y,t,size,color,650)
  // Продольный вид на ту же стену, что и на плане. Край ТВ слева.
  const sx=u=>335+u-x
  const front=([a,,z,A,,h],fill)=>R(sx(a),floor-h,A-a,h-z,fill,4,dark,5)
  const tv=box('Телевизор 75″')
  const panel=box('Панель за ТВ'),frameLeft=sx(panel[0])-60
  let art=R(frameLeft,0,6440-frameLeft,3040,'#fffaf1',40,'none')+
    L('M'+frameLeft+' 160H6440M'+frameLeft+' 2710H6440','#a8957e',9)+
    front(panel,'#dfc6a6')+front(tv,'#273d48')+
    label(sx((tv[0]+tv[3])/2),1400,'ТВ 75″',125,paper)+
    label(sx((tv[0]+tv[3])/2),2900,'Панель '+mm(panel[3]-panel[0])+' мм',109)+
    R(335,floor-Z,X-x,Z,sea,54,dark,8)+'<g transform="translate(335 '+(floor-Z)+')">'+dogArch(X-x,Z)+'</g>'+
    front(box('Защита со стороны ТВ'),sea)
  for(const room of ['Кабинет','Офис','Спальня']){
    const b=box('Проём · '+room)
    art+=front(b,'#eee8dd')+label(sx((b[0]+b[3])/2),1740,room,116)
  }
  const [postX,,base,postEnd,,cap]=box('Когтеточка · высокая')
  for(const part of plan.find(o=>o.kind==='catRiser').parts)art+=front(part,'#db935d')
  for(const n of [1,2])art+=front(box('Кошка · ступень '+n),'#cf774f')
  art+=front(box('Кошка · опоры площадки'),wood)
  for(const n of ['крыша домика','кормовая площадка'])art+=front(box('Кошка · '+n),sea)
  for(const o of catDecks(plan))if(o.kind!=='hammock')art+=front(bounds(o.parts),wood)
  art+=catPost(sx(postX),floor-cap,postEnd-postX,cap-base)+
    catPost(sx(postX),floor-box('Когтеточка · верхний хват')[5],postEnd-postX,300)
  const [l,,z,r,,h]=box('Кошка · гамак над домиком')
  const cabin=box('Рубка · иллюминаторы')
  art+=front(cabin,sea)+front(box('Лежанка · борт'),sea)+front(box('Роутер · у коридора'),dark)+
    [265,795].map(u=>C(sx(cabin[0]+u),395,110,'#bce4e3',wood,16)).join('')+
    catFig(sx(cabin[0]+265),410,.75)+
    catFig(sx((l+r)/2),floor-h-60,1,true)+catSling(sx(l),floor-h,r-l,h-z)+
    front(box('Миска кошки 1'),'#c4e6ee')+front(box('Миска кошки 2'),'#fff5db')+
    label(600,2900,'Маяк',133)+label(2420,2900,'Рубка',133)+label(6025,2900,'Лежанка',133)+
    label(2375,1230,'Роутер',100)+label(3600,414,'2 170',116)+
    L('M4650 160v380m-40-380h80m-80 380h80',dark,7)+label(4880,384,'380',120)
  return kitchenSvg([frameLeft,0,6500-frameLeft,3040].join(' '),'От ТВ до спальни. Вид вдоль стены',art)
}

function catCabin(plan){
  const [,y,,,Y]=bounds(plan.find(o=>o.kind==='cabin').parts)
  const [x,,,end,,top]=bounds(plan.find(o=>o.name==='Рубка · иллюминаторы').parts)
  const w=end-x,dark='#21494c',sea='#397e78',rust='#d37550'
  const label=(x,y,t,size=32,color=dark)=>T(x,y,t,size,color,650)
  // Сверху открыто. За иллюминаторами глухая стенка квартиры.
  let art=R(-110,-135,w+220,1045,'#fff9ed',26,'none')+label(w/2,-71,'Рубка   ·   '+mm(w)+' × '+(Y-y)+' мм',38)+
    L('M-65 -20H1125','#b8ad9c',3)+R(-52,360,w+104,38,'#eab779',4,dark,4)+
    R(0,360-(top-2170),w,top-2170,sea,18,dark,4)+
    L('M0 295Q130 339 265 295T530 295T795 295T1060 295V358H0Z','none',0,dark)+
    L('M8 286Q130 330 265 286T530 286T795 286T1052 286','#9bd5c5',4)
  for(const x of [265,795]){
    art+=C(x,205,127,'#f4cc91',dark,5)+C(x,205,110,'#bde0de',dark,4)+
      seq(12,i=>C(x+119*Math.cos(i*Math.PI/6),205+119*Math.sin(i*Math.PI/6),3,dark,'none'))+
      (x===265?catFig(x,222,.75):L('M756 280Q838 283 819 210T844 143', '#253e46',26))+
      L('M'+(x-85)+' 197q3-58 63-74','#fffc',9)
  }
  art+=L('M50 200H-62l28-27m-28 27 28 27M1010 200h112l-28-27m28 27-28 27','#f59b66',10)+
    label(530,156,'01',66,'#ffdfab')+label(530,211,'ПОРТ',26,paper)+
    L('M525 265v-30m-19 12h38m-53 9q34 41 68 0','#ffe0b0',6)+
    R(-25,472,420,420,'#ecc492',34,dark,5)+C(185,682,158,'#9fd1d2',sea,6)+C(185,682,130,'#d8eff0',dark,3)+
    L('M87 663l72-72m-66 117 104-104','#fff',11)+
    [145,233].map((x,i)=>`<g transform="translate(${x} ${i?650:717}) rotate(-17)">`+
      C(0,0,22,rust,'none')+seq(4,k=>C(-28+19*k,k===0||k===3?-23:-36,8,rust,'none'))+'</g>').join('')+
    label(523,633,'Ø260',36)+label(523,679,'Окно',26)+label(523,719,'в полу',26)+
    R(675,474,402,408,'#e9bc86',100,dark,5)+R(692,491,368,374,'#8bb7a6',92,sea,5)+
    C(876,676,137,'#385963','none')+L('M792 604q178-95 176 78q-7 105-148 67','#203d48',33)+
    catFig(819,680,.78,true)+R(681,827,391,47,sea,19,dark,4)+label(875,861,'Лежанка   ·   525 × 480',27,paper)
  return kitchenSvg('-110 -135 1280 1045','Съёмная стенка рубки и места отдыха',art)
}

function catDecks(plan){
  return plan.filter(o=>o.layer==='pets'&&(o.parts[0][2]===2132||o.kind==='hammock'))
}
function catMap(plan,active){
  const decks=catDecks(plan)
  const sea='#215d59'
  let art=R(2100,-760,6500,2440,'#fffaf0',60,'none')+
    R(6910,1250,1385,310,'#ead5ba',16,'#92613b')+T(7600,1452,'Антресоль',135,ink,600)+
    R(4960,1000,1830,120,'#d4cbbb',0,'none')+T(5875,1350,'Постирочная',120,ink,600)+
    L('M2340 -52H8295','#a7b1b5',68)+clearance(2132,2170)
  for(const o of plan.filter(o=>o.kind==='lamp'&&o.name.match(/^Плафон [89]$/))){
    const [x,y,,X,Y]=bounds(o.parts)
    art+=C((x+X)/2,(y+Y)/2,(X-x)/2,'#ffe69d','#bd8838',10)
  }
  for(const o of plan.filter(o=>o.kind==='catStep')){
    const [x,y,,X,Y]=bounds(o.parts)
    art+=R(x,y,X-x,Y-y,'#fae6d7',6,'#b45432',7)
  }
  art+=decks.map(o=>symbol(o,o.parts)).join('')+catPath()+
    L('M2810 51l90 64-90 64',sea,25)
  for(const [x,y,label] of [[2395,75,'Ступени'],[4430,0,'Рубка'],[6010,580,'Окно в полу'],[8020,0,'Лежанка']]){
    art+=L(`M${x} -374V${y+40}`,sea,9)+C(x,y+40,32,sea,paper,6)+T(x,-458,label,148,sea,700)
  }
  const [l,,,r,D]=bounds(decks.find(o=>o.kind==='hammock').parts)
  art+=L('M'+(l+r)/2+' '+D+'v118',sea,9)+T((l+r)/2,D+250,'Гамак',144,sea,700)
  for(const [i,o] of decks.entries()){
    const [x,y,,X,Y]=bounds(o.parts)
    art+='<g data-deck="'+i+'" cursor="pointer"><title>'+esc(o.name)+'</title>'+
      R(x,y,X-x,Y-y,'transparent',18,o===active?'#aa3819':'none',30)+'</g>'
  }
  return kitchenSvg('2050 -810 6600 2530','Маршрут от телевизора до спальни. Вид сверху',art)
}

// Один и тот же свободный контур на плане квартиры и на листе кормления.
function catMealLabels(plan){
  const [x,y]=bounds(plan.find(o=>o.kind==='mealDeck').parts),cx=x+240,cy=y+180
  const color='#1e534c'
  return `<circle cx="${cx}" cy="${cy}" r="165" fill="none" stroke="${color}" stroke-dasharray="13 10" stroke-width="4"/>`+
    T(cx,cy-15,'Разворот',35,color,650)+T(cx,cy+39,'Ø330',47,color,700)+
    plan.filter(o=>o.kind==='catBowl').map(o=>{
      const [a,b,,A,B]=bounds(o.parts)
      return T((a+A)/2,B+62,o.name.endsWith('1')?'Вода':'Корм',36,color,600)
    }).join('')
}

function catMeal(plan){
  const board=plan.find(o=>o.kind==='mealDeck'),post=plan.find(o=>o.kind==='scratchPost')
  const [x,y,,X,Y]=bounds(board.parts),[a,b,,A,B]=bounds(post.parts)
  const ink='#254943',accent='#b45432',cx=(x+X)/2
  const note=(x,y,text)=>T(x,y,text,36,ink,650)
  const art=R(x-250,-105,X-x+630,Y+380,'#fff9ee',34,'none')+
    L(`M${x-100} 0H${X+170}`,'#988977',14)+note(cx,-38,'Стена')+
    R(x-22,0,22,Y,'#87bdaa',0,ink,3)+R(x-250,0,228,180,'#dfc6a6',0,'#9b805f',3)+
    R(x-250,216,197,73,ink,3,'none')+note(x-130,104,'Панель')+
    plan.filter(o=>o.kind==='catStep').map(o=>{
      const [l,d,,r,D]=bounds(o.parts)
      return R(l,d,r-l,D-d,'#fae6d7',6,accent,3)+note((l+r)/2,(d+D)/2+13,o.name.slice(8))
    }).join('')+
    L('M2320 170H2830l-22-17m22 17-22 17M2890 115h120l-25-20m25 20-25 20',accent,6)+note(2992,187,'На мост')+
    symbol(board,board.parts)+symbol(post,post.parts)+
    plan.filter(o=>o.kind==='catBowl').map(o=>symbol(o,o.parts)).join('')+catMealLabels(plan)
  return kitchenSvg([x-250,-105,X-x+630,Y+380].join(' '),'Площадка для мисок · вид сверху, мм',art+
    note((a+A)/2,(b+B)/2+12,'Ø'+(A-a))+
    L(`M${x} ${Y+25}v100m${X-x} 0v-100m0 78H${x}`,ink,3)+note(cx,Y+160,X-x)+
    L(`M${X+20} ${y}h90m-20 0v${Y-y}m20 0h-90`,ink,3)+note(X+163,(Y+y)/2+10,Y-y)+
    L('M2620 558l-42 160v49',accent,4)+note(2580,807,'R'+meal06.cut)+note(cx,Y+224,'В комнату'))
}

function openCats(start=4){
  const decks=catDecks(objects)
  const [l,d,z,r,D,F]=objects.find(o=>o.name==='Домик шпица у ТВ').box
  const meal=objects.find(o=>o.kind==='mealDeck').box
  const homeSize=[r-l,D-d,F-z].join(' × ')+' мм'
  let angle=0
  const tabs=[
    ['Вдоль стены',catTower,'От маяка до спальни','Домик шпица у ТВ',
      'Панель за телевизором сужена до 1 740 мм. По краям корпуса остаётся по 31 мм. Ступени идут слева направо вдоль стены. До проёма кабинета от второй ступени 50 мм.',
      'Первый прыжок 430 мм. Проверьте, легко ли кошке подняться и не достаёт ли шпиц до мисок с дивана.',[0,400]],
    ['Рубка',catCabin,'Укрытие над роутером','Кошка · рубка',
      'Два входа с торцов, внутри съёмный коврик. Через прозрачные иллюминаторы можно наблюдать за гостиной. Фасад снимается для уборки. До потолка над настилом 380 мм, отдельной крыши нет.',
      'Окно в полу на петле можно накрыть войлоком. У спальни — тихая лежанка с мягким бортиком.',[2132,2470]],
    ['Маршрут',catMap,'От ТВ до спальни','Кошка · окно в полу',
      'По прямой дорожке можно сразу дойти до лежанки. На развилке — петля с обзорным окном и выходом обратно к рубке. Жёлтым показаны плафоны над проходом, зелёным — открывание шкафа.',
      'Настил на высоте 2 170 мм. До открытых фасадов от лежанки в плане не менее 420 мм. Над проёмами запас 32 мм до низа моста. Проверить наличники.',[2132,2170]],
    ['Сбоку',catSide,'Как подняться на мост','Когтеточка · высокая',
      'С крыши кошка поднимается по столбу на 1 040 мм. Две ступени расположены вдоль стены, на виде сбоку они одна над другой. Направление движения видно на вкладке «Миски».',
      'Высоты от пола 1 470 → 1 700 → 1 935 → 2 170 мм. Проверить спуск по кошке.',[430,2470]],
    ['Объём',catAngle,'','Домик шпица у ТВ','','В гамак можно свернуть с моста. Для прохода к рубке наступать на ткань не нужно. Размеры площадки — на вкладке «Миски».',[0,2170]],
    ['Миски',catMeal,'Свободное место для разворота','Кошка · кормовая площадка',
      'Кромки совпадают с домиком. Миски слева. Справа вырез R120 под столб. Пунктир — пример свободного круга Ø330 мм. Светлым отмечены ступени выше полки.',
      'Миски спереди слева, чтобы не мешать выходу на ступени. Проверить по кошке разворот, спуск и доступ шпица с дивана.',[1438,1520]]
  ]
  dialog('Кошкин порт',`<div class="kitchenStudy catStudy">
    <div class="kTabs" role="group" aria-label="Зона кошки">${[4,5,3,0,1,2].map(i=>'<button data-cat="'+i+'">'+(i===0?'Фасад':tabs[i][0])+'</button>').join('')}</div>
    <div class="kBody"><div class="kBoard">
      <div class="kTools"><span></span><div class="hallActions"><button data-export>SVG ↓</button><button data-enlarge aria-pressed="false">Увеличить</button></div></div>
      <div class="kPlanes" role="group" aria-label="Охват вида">${catCameras.map(([label],j)=>'<button data-angle="'+j+'">'+label+'</button>').join('')}</div>
      <div class="kViewport"><div class="kCanvas"></div></div>
      <p class="kHint">Эскиз в мм. Форму бортов, опоры настила и защиту от падения уточнить до изготовления.</p>
    </div><div class="kSide">
      <div class="kPicker"><select aria-label="Участок маршрута"><option value="">Весь маршрут</option>
        ${decks.map((o,i)=>'<option value="'+i+'">'+esc(o.name)+'</option>').join('')}</select></div>
      <div class="kNotes" aria-live="polite"></div><button data-locate>Показать на плане ↗</button></div></div>
  </div>`)
  const root=modal.querySelector('.catStudy'),find=s=>root.querySelector(s),fitCat=drawingViewport(root)
  const picker=find('select')
  function show(i,reset=true){
    const [,draw,title,name,note,check,levels]=tabs[i]
    const volume=i===4,overview=volume&&angle===2
    find('.kPlanes').hidden=i!==4
    for(const b of root.querySelectorAll('[data-angle]'))b.setAttribute('aria-pressed',+b.dataset.angle===angle)
    find('.kPicker').hidden=i!==2
    const chosen=i===2?decks[picker.value]:null
    const item=chosen||objects.find(o=>o.name===name)
    const [x,y,,X,Y,Z]=item.box
    for(const b of root.querySelectorAll('[data-cat]'))b.setAttribute('aria-pressed',+b.dataset.cat===i)
    find('.kTools>span').textContent=['Вид из комнаты','Вид из комнаты','Вид сверху','Подъём · мм','Под углом','Вид сверху · мм'][i]
    find('.kCanvas').innerHTML=draw(objects,volume?angle:chosen)
    if(reset)fitCat()
    let stats
    if(overview)stats=[['Настил от пола','2 170 мм'],['До потолка','380 мм']]
    else if(volume||i===5)stats=[['Площадка',(meal[3]-meal[0])+' × '+(meal[4]-meal[1])+' мм'],['Вырез','R120 мм'],['Миски','2 × Ø125 мм']]
    else if(i===3)stats=[['Столб','Ø160 мм'],['До мисок','1 040 мм'],['Ступени','330 × 230 мм']]
    else stats=[
      [chosen?'Ш × Г':['Домик шпица','Настил рубки','Площадка с окном'][i],i===0?homeSize:mm(X-x)+' × '+mm(Y-y)+' мм'],
      [i?(item.kind==='hammock'?'Верх рамы':'Верх настила'):'Крыша домика',mm(i?Z:bounds(objects.find(o=>o.name==='Кошка · крыша домика').parts)[5])+' мм']]
    const [heading,text]=volume?catCameras[angle].slice(3):chosen?[item.name,item.note]:[title,note]
    find('.kNotes').innerHTML=(volume?catGuide(objects,angle):'')+'<h3>'+esc(heading)+'</h3><p>'+esc(text)+'</p><dl class="kStats kOverall">'+
      stats.map(([label,size])=>'<div><dt>'+label+'</dt><dd>'+size+'</dd></div>').join('')+'</dl><p>'+(overview?'Ближние стены и потолок условно сняты. На вкладке «Маршрут» можно выбрать площадку и посмотреть её размеры.':check)+'</p>'
    find('[data-export]').onclick=()=>downloadSVG(find('.kCanvas svg'),'4С-'+(volume?catCameras[angle][0]:tabs[i][0])+'.svg')
    find('[data-locate]').onclick=()=>{
      modal.close()
      hidden.delete('pets')
      mode('pick');select(null);range(...(overview?[2132,2170]:levels))
      if(overview||i===2&&!chosen){center=[5330,450];zoom=1.78;view()}
      else{focus(item);select(item)}
      main.classList.remove('show')
    }
  }
  picker.onchange=()=>show(2,false)
  find('.kCanvas').onclick=e=>{
    const deck=e.target.closest('[data-deck]')
    if(!deck)return
    picker.value=picker.value===deck.dataset.deck?'':deck.dataset.deck
    show(2,false)
  }
  for(const b of root.querySelectorAll('[data-cat]'))b.onclick=()=>show(+b.dataset.cat)
  for(const b of root.querySelectorAll('[data-angle]'))b.onclick=()=>{angle=+b.dataset.angle;show(4)}
  show(start)
}
