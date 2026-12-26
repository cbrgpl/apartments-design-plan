'use strict'

// Одинаковая траектория на плане, в альбоме и в окне маршрута.
function catPath(){
  return L('M2825 115H3115V160H8020M5130 160V838H6390V160','#fff9e8',40)+
    L('M2825 115H3115V160H8020M5130 160V838H6390V160','#a04e33',19,'none','50 32')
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

function catSling(x,y,w,h){
  return `<g transform="translate(${x} ${y})">`+
    L(`M10 15Q42 ${h} ${w/2} ${h}T${w-10} 15Z`,'#923f27',6,'#da7754')+
    L(`M62 29Q${w/2} ${h*1.47} ${w-62} 29`,'#ffcb9f',6,'none','12 10')+
    R(0,0,w,26,wood,10,'#895433',5)+'</g>'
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
  ['От стола',33,.31,'Подъём с угла','По крыше 690 × 550 мм, с гамаком глубина 660 мм. Гамак слева от столба, по одной оси с ним. Ступень у стены. Гамак вынесен к комнате. Вход в домик обращён в гостиную.'],
  ['У мисок',24,.72,'Вырез под столб','Верхний ярус условно снят. Выемка радиусом 120 мм огибает столб Ø160 мм. До изготовления нужно проверить зазор и защиту кромки.'],
  ['Весь порт',16,.46,'От ТВ до спальни','За рубкой маршрут разветвляется. По прямому мостику можно дойти до лежанки, а по петле — заглянуть в прозрачное окно над зеркалом.'],
  ['Гамак',14,.63,'Верхний ярус','Рама слева от столба. Справа виден зазор до моста. Подъём со ступени идёт прямо на мост.'],
  ['Из коридора',8,-.95,'Плафоны за мостами','Вид снизу к потолку. № 8 внутри петли над зеркалом, № 9 рядом с лежанкой. Показаны существующие светильники без расчёта освещённости.']
]

// Смещения выносок задаются в плоскости рисунка, точки — по центру передней грани детали.
const catLandmarks=[
  [['Домик шпица у ТВ',-470,0],['Кошка · кормовая площадка',-485,195],['Кошка · ступень',410,-90]],
  [['Кошка · кормовая площадка',-535,10],['Когтеточка · высокая',400,0]],
  [['Кошка · рубка',0,550],['Кошка · окно в полу',0,490],['Кошка · лежанка у спальни',0,480]]
]

function catGuide(plan,index){
  const angle=catCameras[index][1],tx=index===4?6600:index===2?5200:2600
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
function catAngle(plan,index=0,pins=false){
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
  function framed(pts,body,pad=60){
    const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1])
    const l=Math.min(...xs),t=Math.min(...ys)
    return kitchenSvg([l-pad,t-pad,Math.max(...xs)-l+2*pad,Math.max(...ys)-t+2*pad].join(' '),
      'Кошкин порт под углом · '+title,body)
  }
  if(index===4){
    const lights=[8,9].map(n=>box('Плафон '+n))
    const decks=catDecks(plan).filter(o=>o.parts[0][0]>=4960)
    const points=[]
    let view=top(4960,0,ceiling06,rect(3335,1000,'#faf4e8','#c3bbaa'))
    for(const [i,[x,y,z,X,Y]] of lights.entries()){
      const [u,v]=p((x+X)/2,(y+Y)/2,z),r=(X-x)/2
      view+=`<g data-light="${i+8}"><ellipse cx="${u}" cy="${v}" rx="${r}" ry="${-h*r}" fill="#ffe4a4" stroke="#b77b38" stroke-width="9"/>`+
        T(u,v+34,i+8,98,'#674422',700)+'</g>'
    }
    for(const o of decks.sort((a,b)=>a.parts[0][1]-b.parts[0][1])){
      const [x,y,z,X,Y,Z]=bounds(o.parts)
      points.push(p(x,y,z),p(X,y,z),p(x,Y,Z),p(X,Y,Z))
      view+=front(x,Y,Z,rect(X-x,Z-z,oak))+side(X,Y,Z,rect(Y-y,Z-z,'#b47647'))+
        top(x,y,z,rect(X-x,Y-y,'#b3d1c5'))
      if(o.kind==='spyglass')view+=top((x+X)/2,(y+Y)/2,z,C(0,0,130,'#e4f5fc','#396762',12))
    }
    points.push(p(4960,1000,ceiling06),p(8295,0,ceiling06))
    return framed(points,view)
  }
  const [a,b,,A,B,H]=box('Домик шпица у ТВ')
  const [x,y,z,X,Y,Z]=box('Кошка · крыша домика')
  const [l,d,f,r,D,F]=box('Кошка · гамак над домиком')
  const left=wide?468:1300,right=wide?8295:3600,depth=1250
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
    side(A,sy,sh,R(0,0,sd,sh-sz,'#be9256',18,dark,5)+seq(Math.floor((sh-sz)/23),i=>L('M8 '+(i*23+13)+'h'+(sd-16),'#f8d596',10)))
  art+=solid([x,y,z,X,Y,Z],oak,'#ba814e','#acd1bc')
  const upper=index===3
  if(upper)art=''
  // Снизу вверх, затем от стены к переднему краю настила.
  const pieces=plan.filter(o=>o.layer==='pets'&&['landing','catStep','mealSupport','mealDeck','catBowl','bridge','catwalk','spyglass','wave','cabin','nest'].includes(o.kind))
    .flatMap(o=>(o.kind==='mealDeck'?[bounds(o.parts)]:o.parts).filter(part=>part[0]<right&&part[2]>=Z).map(part=>({o,part})))
    .sort(({part:a},{part:b})=>a[2]-b[2]||a[1]-b[1]||a[0]-b[0])
  for(const {o,part} of pieces){
    if(upper&&o.kind!=='landing'&&o.kind!=='catStep')continue
    if(index===1&&part[2]>=1520)continue
    const [l,d,f,r,D,F]=part,w=Math.min(r,right)-l
    const partBox=[l,d,f,l+w,D,F]
    const {kind,name}=o
    art+='<g data-piece="'+esc(name)+'"><title>'+esc(name)+'</title>'
    if(kind==='catBowl')art+=roundPart(part,false,name.endsWith('1')?'#67abcc':'#a86637')
    else if(kind==='mealDeck'){
      const {post,cut,inset}=meal06,offset=post+inset+cut
      art+=side(r,D-offset,F,rect(D-d-offset,F-f,'#b47647'))+
        front(l,D,F,rect(w+meal06.margin-offset,F-f,oak))+top(l,d,F,drawPart(kind,w,D-d,name))
    }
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
  if(upper)post[2]=1740
  art+=roundPart(post,true)
  if(index!==1){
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
  if(upper){
    const [sx,sy,,ex,ey,sz]=box('Мост · разворот у ТВ')
    const [cx,cy]=p((post[0]+post[3])/2,(post[1]+post[4])/2,post[5])
    const [jx,jy]=p(r,(d+D)/2,F-16)
    const [mx,my]=p((sx+ex)/2,ey,sz)
    const [gx,gy]=p((l+r)/2,d,F)
    const [tx,ty]=p(post[3],post[4],post[2])
    art+=L(`M${cx} ${cy}L${jx} ${jy}`,dark,9)+C(jx,jy,10,rust,paper,3)+
      T(gx,gy-100,'Гамак 500 × 440',40,dark,650)+
      T(mx,my+102,'Мост →',40,dark,650)+
      L(`M${cx+60} ${cy+195}l80 68h42`,dark,4)+T(cx+236,cy+275,'Ø160',36,dark,650)+
      T(gx,ty-24,'Узел условно',35,rust,650)+L(`M${gx+72} ${ty-62}L${jx-7} ${jy+10}`,rust,4)
    return framed([p(l,D,f),p(ex,sy,sz),[gx,gy-145],[tx,ty],[mx,my+115],p(sx,0,1800)],art,54)
  }
  const corners=[left,right].flatMap(u=>[0,depth].flatMap(v=>[p(u,v,0),p(u,v,ceiling06)]))
  if(pins)for(const [i,[name,dx,dy]] of (catLandmarks[index]||[]).entries()){
    const [l,,f,r,D,F]=box(name)
    const [u,v]=p(name==='Домик шпица у ТВ'?l+32:(l+r)/2,D,name==='Когтеточка · высокая'?1360:(f+F)/2)
    const size=wide?104:68
    corners.push([u+dx-size,v+dy-size],[u+dx+size,v+dy+size])
    art+=`<g data-pin="${i+1}"><title>${esc(name)}</title>`+
      L(`M${u} ${v}l${dx} ${dy}`,paper,16)+L(`M${u} ${v}l${dx} ${dy}`,dark,6)+
      C(u,v,15,dark,paper,5)+C(u+dx,v+dy,size,dark,paper,7)+
      T(u+dx,v+dy+size*.4,i+1,size*1.18,paper,700)+'</g>'
  }
  return framed(corners,art,50)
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
    R(335,floor-Z,X-x,Z,sea,54,dark,8)+'<g transform="translate(335 '+(floor-Z)+')">'+dogArch(X-x,Z)+'</g>'
  for(const room of ['Кабинет','Офис','Спальня']){
    const b=box('Проём · '+room)
    art+=front(b,'#eee8dd')+label(sx((b[0]+b[3])/2),1740,room,116)
  }
  const [postX,,base,postEnd,,cap]=box('Когтеточка · высокая')
  art+=front(box('Кошка · ступень'),'#cf774f')
  art+=front(box('Кошка · опоры площадки'),wood)
  for(const n of ['крыша домика','кормовая площадка'])art+=front(box('Кошка · '+n),sea)
  for(const o of catDecks(plan))if(o.kind!=='hammock')art+=front(bounds(o.parts),wood)
  art+=catPost(sx(postX),floor-cap,postEnd-postX,cap-base)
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
    L('M2230 -52H8295','#a7b1b5',68)+clearance(2132,2170)
  for(const o of plan.filter(o=>o.kind==='lamp'&&o.name.match(/^Плафон [89]$/))){
    const [x,y,,X,Y]=bounds(o.parts)
    art+=C((x+X)/2,(y+Y)/2,(X-x)/2,'#ffe69d','#bd8838',10)
  }
  for(const o of plan.filter(o=>o.kind==='catStep')){
    const [x,y,,X,Y]=bounds(o.parts)
    art+=R(x,y,X-x,Y-y,'#fae6d7',6,'#b45432',7)
  }
  const post=plan.find(o=>o.kind==='scratchPost')
  art+=decks.map(o=>symbol(o,o.parts)).join('')+symbol(post,post.parts)+catPath()+
    L('M3025 246l90 64-90 64',sea,25)
  for(const [x,y,label] of [[2825,75,'Ступень'],[4430,0,'Рубка'],[6010,580,'Окно в полу'],[8020,0,'Лежанка']]){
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
  const [x,y]=bounds(plan.find(o=>o.kind==='mealDeck').parts),cx=x+310,cy=y+160
  const color='#1e534c'
  return `<circle cx="${cx}" cy="${cy}" r="150" fill="none" stroke="${color}" stroke-dasharray="13 10" stroke-width="4"/>`+
    T(cx,cy-15,'Разворот',35,color,650)+T(cx,cy+39,'Ø300',47,color,700)+
    plan.filter(o=>o.kind==='catBowl').map(o=>{
      const [a,b,,A,B]=bounds(o.parts)
      return T(x-105,(b+B)/2+12,o.name.endsWith('1')?'Вода':'Корм',36,color,600)
    }).join('')
}

// Высоты и размеры берём с тех же деталей, что и на плане квартиры.
const catLevels=[
  ['Домик','Домик шпица у ТВ','Кошка · нижняя когтеточка'],
  ['Крыша','Кошка · крыша домика'],
  ['Столб','Когтеточка · высокая'],
  ['Миски','Кошка · кормовая площадка','Миска кошки 1','Миска кошки 2'],
  ['Ступень','Кошка · ступень'],
  ['Гамак','Кошка · гамак над домиком','Мост · разворот у ТВ']
]
function catLevel(plan,i){
  const [name,...names]=catLevels[i],parts=names.map(n=>plan.find(o=>o.name===n))
  const [x,y,,X,Y]=bounds(parts[0].parts)
  const [,,bottom,,,upper]=bounds(parts.flatMap(o=>o.parts))
  const roof=bounds(plan.find(o=>o.name==='Кошка · крыша домика').parts)
  const post=plan.find(o=>o.kind==='scratchPost')
  const [a,b,,A,B]=bounds(post.parts)
  const [left,,,right,edge]=roof,end=i===5?bounds(parts.at(-1).parts)[3]:right
  const ink='#234c48',terra='#ae4b2b'
  const text=(x,y,t,c=ink)=>T(x,y,t,34,c,650)
  const width=(l,r,at)=>L(`M${l} ${at-18}v36m0-18H${r}m0-18v36`,ink,3)+text((l+r)/2,at+49,r-l)
  const depth=(v,V,at)=>L(`M${at-18} ${v}h36m-18 0V${V}m-18 0h36`,ink,3)+text(at-58,(v+V)/2+11,V-v)
  const outline=(l,v,w,h)=>L(`M${l} ${v}h${w}v${h}h-${w}Z`,'#81948f',3,'none','14 10')
  const base=i===5?Y:edge
  let art=R(left-255,-185,end-left+510,base+455,'#fffaf2',25,'none')+
    text((left+end)/2,-119,name+'  ·  '+mm(bottom)+'–'+mm(upper)+' мм')+
    L(`M${left} -18H2940`,'#9b8463',12)+text(left+100,-48,'Стена')+
    outline(left,0,right-left,edge)+parts.map(o=>symbol(o,o.parts)).join('')+
    width(x,X,base+55)+depth(y,Y,left-(i===3?170:75))+text((left+end)/2,base+195,'В комнату ↓')
  if(i===0)art+=text((x+X)/2,Y-18,'Вход')
  if(i===1)art+=text((x+X)/2,260,'Настил 30 мм')
  if(i===2||i===3){
    if(i===3)art+=catMealLabels(plan)+symbol(post,post.parts)+L('M2725 355l-130 72h-95',terra,4)+text(2520,475,'R'+meal06.cut,terra)
    if(i===3)art+=width(X,right,edge+55)
    art+=text((a+A)/2,(b+B)/2+12,'Ø'+(A-a))
    if(i===2){
      const [l,,,r]=bounds(plan.find(o=>o.kind==='kennel').parts)
      art+=outline(l,0,r-l,edge)+text((l+r)/2,125,'Контур домика')+
        L(`M${right} ${b}V${edge}H${a}M${right} ${b+45}l60-64h78M${a+30} ${edge}l-50 49h-55`,terra,4)+
        text(right+164,b-9,right-A,terra)+text(a-108,edge+59,edge-B,terra)
    }
  }
  if(i===4)art+=L(`M${x+25} ${Y/2}H${X+115}l-24-19m24 19-24 19`,terra,5)+text(X+105,Y/2-36,'На мост')
  if(i===5){
    const axis=(b+B)/2
    art+=C((a+A)/2,axis,(A-a)/2,'#fae2be','#835632',5)+text((right+end)/2,250,'Мост →')+text((x+X)/2,axis-30,'Гамак')+
      width(right,end,base+55)+width(X,right,base+55)+depth(0,y,left-75)+
      outline(X,0,right-X,230)+text((X+right)/2,80,'Ниже',terra)+
      L('M2825 140H3100l-26-18m26 18-26 18',terra,5,'none','12 5')+
      L(`M${x-25} ${axis}H${right+40}`,terra,3,'none','16 8')+
      C(X,axis,11,terra,paper,3)+text((a+A)/2,axis-15,'Ø160')+
      text((x+X)/2,axis+75,'Ось '+axis+' мм',terra)
  }
  return kitchenSvg([left-255,-185,end-left+510,base+455].join(' '),name+' · вид сверху, мм',art)
}

// Узел у ТВ до первого мостика. Продолжение над дверями показано на маршруте.
function catBlocks(plan){
  const groups=catLevels.map(parts=>parts.slice(0,2))
  groups.splice(1,0,['Сизаль',catLevels[0][2]])
  groups.splice(4,0,['Консоли','Кошка · опоры площадки'])
  groups.push(['Мост',catLevels[5][2]])
  return groups.map(([label,name])=>{
    const names=name===catLevels[3][1]?catLevels[3].slice(1):[name]
    const items=names.map(n=>plan.find(o=>o.name===n))
    return {id:items[0].kind,label,items,box:bounds(items.flatMap(o=>o.parts))}
  })
}

const catProjections={axon:'Аксонометрия',front:'Спереди',side:'Сбоку',top:'Сверху'}
function catDrawing(blocks,{proj='axon',dims=true,axis=false,plane=0}={}){
  const top=proj==='top',side=proj==='side',axon=proj==='axon'
  const p=(x,y,z)=>top?[x,y]:side?[-y,-z]:axon?[x-.68*y,.19*x+.46*y-z]:[x,-z]
  const pcs=blocks.flatMap(b=>b.items.flatMap(o=>{
    const parts=top?slice(o.parts,plane,plane):o.parts
    if(!parts.length)return []
    return (o.kind==='mealDeck'?[bounds(parts)]:parts).map(box=>({id:b.id,o,box}))
  })).sort((a,b)=>Number(a.id==='scratchPost')-Number(b.id==='scratchPost')||a.box[2]-b.box[2]||a.box[1]-b.box[1]||a.box[0]-b.box[0])
  if(!pcs.length)return kitchenSvg('0 0 800 160','Срез',T(400,90,'Нет деталей на этом срезе',36,ink))
  const [x,y,z,X,Y,Z]=bounds(pcs.map(q=>q.box))
  const w=X-x,d=Y-y,h=Z-z
  const corners=[x,X].flatMap(a=>[y,Y].flatMap(b=>[p(a,b,z),p(a,b,Z)]))
  const xs=corners.map(q=>q[0]),ys=corners.map(q=>q[1])
  const left=Math.min(...xs),right=Math.max(...xs),up=Math.min(...ys),down=Math.max(...ys)
  const f=Math.max(16,Math.max(right-left,down-up)*.025),stroke=f*.09
  const steel='#365961',green='#146250'
  const poly=(points,fill)=>`<polygon points="${points.map(q=>p(...q)).join(' ')}" fill="${fill}" stroke="${steel}" stroke-width="${stroke}" stroke-linejoin="round"/>`
  let body=''
  for(const {id,o,box:[a,b,c,A,B,Cc]} of pcs){
    const [l,t]=p(a,B,Cc),W=A-a,D=B-b,H=Cc-c
    const face={kennel:'#82b5a5',scratchPost:'#cc9256',catStep:'#da8657',mealDeck:'#eebc89',hammock:'#d67956',sisal:'#d8aa78',catBowl:'#e1f2f4',mealSupport:'#a48a6c'}[o.kind]||'#afd0c3'
    let shape=''
    if(top)shape=symbol(o,[[a,b,c,A,B,Cc]])
    else if(o.kind==='scratchPost'||o.kind==='catBowl'){
      const [u,v]=p((a+A)/2,(b+B)/2,Cc)
      const r=W/2,ry=axon?r*.5:0
      shape=o.kind==='scratchPost'?catPost(u-r,v,W,H):R(u-r,v,W,H,face,10,steel,stroke)
      if(axon)shape+=`<ellipse cx="${u}" cy="${v}" rx="${r}" ry="${ry}" fill="${o.kind==='scratchPost'?wood:paper}" stroke="${steel}" stroke-width="${stroke}"/>`
    }else if(o.kind==='hammock'){
      if(!axon)shape=catSling(l,t,side?D:W,H)
      else{
        const [u,v]=p(A,b,Cc)
        shape=L(`M${l} ${t}Q${(u+l)/2} ${t+H*1.8} ${u} ${v}Z`,steel,stroke,face)+
          `<g transform="matrix(1 .19 -.68 .46 ${p(a,b,Cc)})">${drawPart(o.kind,W,D,o.name)}</g>`
      }
    }
    else{
      const notch=o.kind==='mealDeck'?meal06.post+meal06.inset+meal06.cut:0
      if(axon){
        shape+=poly([[A,b,c],[A,B-notch,c],[A,B-notch,Cc],[A,b,Cc]],'#af9270')
        const surface=o.kind==='kennel'?R(0,0,W,D,'#b8d6c1',3,steel,stroke):drawPart(o.kind,W,D,o.name)
        shape+=`<g transform="matrix(1 .19 -.68 .46 ${p(a,b,Cc)})">${surface}</g>`
      }
      if(side)shape+=R(l,t,D,H,face,0,steel,stroke)
      else{
        const end=axon&&notch?A-notch+meal06.margin:A
        shape+=poly([[a,B,c],[end,B,c],[end,B,Cc],[a,B,Cc]],face)
        if(o.kind==='kennel')shape+=`<g transform="matrix(1 ${axon ? .19 : 0} 0 1 ${l} ${t})">${dogArch(W,H)}</g>`
      }
    }
    body+=`<g data-block="${id}"><title>${esc(o.name)}</title>${shape}</g>`
  }
  function dim(start,end,offset,value){
    const [a,b]=p(...start),[u,v]=p(...end),len=Math.hypot(u-a,v-b)
    const angle=Math.atan2(v-b,u-a)*180/Math.PI
    return `<g transform="translate(${a} ${b}) rotate(${angle})">`+
      L(`M0 0V${offset}H${len}V0`,green,stroke)+
      T(len/2,offset+(offset>0?f:-.45*f),mm(value),f,green,650)+'</g>'
  }
  let marks=''
  if(dims){
    const gap=1.55*f
    if(!side)marks+=dim([x,Y,z],[X,Y,z],gap,w)
    if(top)marks+=dim([x,y,z],[x,Y,z],gap,d)
    if(side||axon)marks+=dim([X,Y,z],[X,y,z],gap,d)
    if(!top)marks+=dim([x,Y,z],[x,Y,Z],-gap,h)
    if(top){
      const post=pcs.find(q=>q.id==='scratchPost')
      if(post){
        const [a,b,,A,B]=post.box
        marks+=T((a+A)/2,(b+B)/2+f*.4,'Ø'+(A-a),f,steel,700)
      }
    }
    marks='<g data-dimensions="true">'+marks+'</g>'
  }
  if(axis&&!top&&!axon){
    const heights=[...new Set(pcs.flatMap(q=>[q.box[2],q.box[5]]))].sort((a,b)=>b-a)
    let prev=up-f*2
    for(const value of heights){
      const v=Math.max(-value,prev+1.32*f)
      marks+=L(`M${right} ${-value}h${.5*f}L${right+1.6*f} ${v}h${f}`,steel,stroke)+T(right+4.35*f,v+.32*f,mm(value),f,steel,600)
      prev=v
    }
    marks='<g data-elevations="true">'+marks+'</g>'
  }
  const margin=f*(dims?3.6:1.1),extra=axis&&!top&&!axon?6*f:0
  return kitchenSvg([left-margin,up-margin,right-left+2*margin+extra,down-up+2*margin+extra*.45].join(' '),
    'Маяк · '+catProjections[proj]+' · мм',body+'<g pointer-events="none">'+marks+'</g>')
}

function openCats(start=3,initialAngle=0,level=5){
  const blocks=catBlocks(objects)
  const decks=catDecks(objects)
  const [l,d,z,r,D,F]=objects.find(o=>o.name==='Домик шпица у ТВ').box
  const meal=objects.find(o=>o.kind==='mealDeck').box
  const roof=objects.find(o=>o.name==='Кошка · крыша домика').box
  const homeSize=[r-l,D-d,F-z].join(' × ')+' мм'
  let angle=initialAngle,pins=true
  const tabs=[
    ['Вдоль стены',catTower,'От маяка до спальни','Домик шпица у ТВ',
      'Панель за телевизором сужена до 1 740 мм. По краям корпуса остаётся по 31 мм. Ступень справа от домика. До проёма кабинета 20 мм, проверить наличник.',
      'Первый прыжок 430 мм. Проверьте, легко ли кошке подняться и не достаёт ли шпиц до мисок с дивана.',[0,400]],
    ['Рубка',catCabin,'Укрытие над роутером','Кошка · рубка',
      'Два входа с торцов, внутри съёмный коврик. Через прозрачные иллюминаторы можно наблюдать за гостиной. Фасад снимается для уборки. До потолка над настилом 380 мм, отдельной крыши нет.',
      'Окно в полу на петле можно накрыть войлоком. У спальни — тихая лежанка с мягким бортиком.',[2132,2470]],
    ['Маршрут',catMap,'От ТВ до спальни','Кошка · окно в полу',
      'По прямой дорожке можно сразу дойти до лежанки. На развилке — петля с обзорным окном и выходом обратно к рубке. Жёлтым показаны плафоны над проходом, зелёным — открывание шкафа.',
      'Настил на высоте 2 170 мм. До открытых фасадов от лежанки в плане не менее 420 мм. Над проёмами запас 32 мм до низа моста. Проверить наличники.',[2132,2170]],
    ['Чертёж'],
    ['Ракурсы',catAngle,'','Домик шпица у ТВ','','Гамак соединён со столбом. На мост кошка попадает со ступени. Размеры площадки — в разделе «Уровни», ярус 4.',[0,2170]],
    ['Уровни',catLevel]
  ]
  dialog('Кошкин порт',`<div class="kitchenStudy catStudy">
    <div class="kTabs" role="group" aria-label="Зона кошки">${[5,3,4,0,1,2].map(i=>'<button data-cat="'+i+'">'+(i===0?'Фасад':tabs[i][0])+'</button>').join('')}</div>
    <div class="kBody"><div class="kBoard">
      <div class="kTools"><span></span><div class="hallActions"><button data-export>SVG ↓</button><button data-enlarge aria-pressed="false">Увеличить</button></div></div>
      <div class="kPlanes" role="group" aria-label="Охват вида">${catCameras.map(([label],j)=>'<button data-angle="'+j+'">'+label+'</button>').join('')}</div>
      <div class="kPlanes catLevels" role="group" aria-label="Ярус конструкции">${catLevels.map(([name],j)=>'<button data-tier="'+j+'">'+(j+1)+' · '+name+'</button>').join('')}</div>
      <div class="eProjections" role="group" aria-label="Проекция">${Object.entries(catProjections).map(([id,name])=>`<button data-proj="${id}">${name}</button>`).join('')}</div>
      <select data-cut aria-label="Срез сверху"></select>
      <div class="kViewport"><div class="kCanvas"></div></div>
      <p class="kHint">Эскиз в мм. Форму бортов, опоры настила и защиту от падения уточнить до изготовления.</p>
    </div><div class="kSide">
      <div class="eSettings">
        <div class="eSwitches"><button data-dims>Размеры</button><button data-axis>Ось высот</button></div>
        <div class="eHead"><b>Блоки</b><small>Ш × Г × В, мм</small><button data-all>Показать все</button></div>
        ${blocks.map(({id,label,box:[x,y,z,X,Y,Z]})=>`<div class="eRow"><input type="checkbox" data-toggle="${id}" aria-label="Видимость · ${label}"><button data-only="${id}">${label}<small>${X-x} × ${Y-y} × ${Z-z}</small></button></div>`).join('')}
        <p class="eSizes"></p>
      </div>
      <div class="eSwitches" data-pins><button data-landmarks>Ориентиры</button></div>
      <div class="kPicker"><select aria-label="Участок маршрута"><option value="">Весь маршрут</option>
        ${decks.map((o,i)=>'<option value="'+i+'">'+esc(o.name)+'</option>').join('')}</select></div>
      <div class="kNotes" aria-live="polite"></div><button data-locate>Показать на плане ↗</button></div></div>
  </div>`)
  const root=modal.querySelector('.catStudy'),find=s=>root.querySelector(s),fitCat=drawingViewport(root)
  const picker=find('.kPicker select')
  const all=()=>blocks.map(b=>b.id)
  let chosenIds=new Set(all()),proj='axon',dims=true,axis=false,plane=200
  function drawSheet(){
    const shown=blocks.filter(b=>chosenIds.has(b.id))
    const [x,y,z,X,Y,Z]=bounds(shown.map(b=>b.box)),top=proj==='top'
    const axisAllowed=proj==='front'||proj==='side'
    for(const b of root.querySelectorAll('[data-proj]'))b.setAttribute('aria-pressed',b.dataset.proj===proj)
    for(const b of root.querySelectorAll('[data-toggle]')){
      b.checked=chosenIds.has(b.dataset.toggle)
      b.disabled=b.checked&&chosenIds.size===1
    }
    for(const b of root.querySelectorAll('[data-only]'))b.setAttribute('aria-pressed',shown.length===1&&chosenIds.has(b.dataset.only))
    find('[data-all]').disabled=shown.length===blocks.length
    find('[data-dims]').setAttribute('aria-pressed',dims)
    find('[data-axis]').hidden=!axisAllowed
    find('[data-axis]').setAttribute('aria-pressed',axis)
    find('[data-cut]').hidden=!top
    const cuts=shown.map(b=>{const [,,lo,,,hi]=b.items[0].parts[0];return b.id==='mealDeck'?hi:Math.round((lo+hi)/2)})
    if(!cuts.includes(plane))plane=cuts[0]
    if(top){
      find('[data-cut]').innerHTML=shown.map((b,j)=>`<option value="${cuts[j]}">${b.label} · ${mm(cuts[j])} мм</option>`).join('')
      find('[data-cut]').value=plane
    }
    find('.kCanvas').innerHTML=catDrawing(shown,{proj,dims,axis,plane})
    find('.kTools>span').textContent='Маяк · мм'
    find('.kHint').textContent=top?'Вид сверху. Стена вверху. Высота среза в миллиметрах от пола.':
      (proj==='side'?'Стена справа. ':'')+'Щёлкните по детали, чтобы оставить её одну. Повторный щелчок вернёт все блоки.'
    find('.eSizes').textContent='Ш × Г × В выбранных блоков — '+[X-x,Y-y,Z-z].map(mm).join(' × ')+' мм.'
    const item=shown[0].items[0]
    find('.kNotes').innerHTML=shown.length===1?'<h3>'+esc(shown[0].label)+'</h3><p>'+esc(item.note)+'</p>':''
    find('[data-export]').onclick=()=>downloadSVG(find('.kCanvas svg'),'4С-Маяк-'+proj+'.svg')
    find('[data-locate]').onclick=()=>{
      modal.close();hidden.delete('pets');mode('pick');select(null)
      range(top?plane:z,top?plane:Z)
      focus({box:[x,y,z,X,Y,Z]})
      if(shown.length===1)select(item)
      main.classList.remove('show')
    }
  }
  function isolate(id){
    chosenIds=new Set(!id||chosenIds.size===1&&chosenIds.has(id)?all():[id])
    fitCat();drawSheet()
  }
  for(const b of root.querySelectorAll('[data-only]'))b.onclick=()=>isolate(b.dataset.only)
  for(const b of root.querySelectorAll('[data-toggle]'))b.onchange=()=>{
    if(b.checked)chosenIds.add(b.dataset.toggle)
    else chosenIds.delete(b.dataset.toggle)
    fitCat();drawSheet()
  }
  for(const b of root.querySelectorAll('[data-proj]'))b.onclick=()=>{proj=b.dataset.proj;fitCat();drawSheet()}
  find('[data-all]').onclick=()=>isolate()
  find('[data-dims]').onclick=()=>{dims=!dims;drawSheet()}
  find('[data-axis]').onclick=()=>{axis=!axis;drawSheet()}
  find('[data-cut]').onchange=e=>{plane=+e.target.value;drawSheet();fitCat()}
  function show(i,reset=true){
    const drawing=i===3
    find('[data-pins]').hidden=i!==4||!catLandmarks[angle]
    find('[data-landmarks]').setAttribute('aria-pressed',pins)
    root.classList.toggle('isFacade',drawing)
    find('.eSettings').hidden=find('.eProjections').hidden=!drawing
    find('[data-cut]').hidden=true
    const tier=i===5
    const [,draw,title,name,note,check,levels]=tabs[i]
    find('.catLevels').hidden=!tier
    for(const b of root.querySelectorAll('[data-tier]'))b.setAttribute('aria-pressed',+b.dataset.tier===level)
    find('.kHint').textContent=tier?'Вид сверху. Стена вверху, комната внизу. Пунктиром показан контур крыши 690 × 550 мм.':'Эскиз в мм. Форму бортов, опоры настила и защиту от падения уточнить до изготовления.'
    const volume=i===4,overview=volume&&angle===2
    if(volume&&angle===4)find('.kHint').textContent='Вид снизу. Светильники показаны по текущему плану, без имитации светового потока.'
    find('.kPlanes').hidden=i!==4
    for(const b of root.querySelectorAll('[data-angle]'))b.setAttribute('aria-pressed',+b.dataset.angle===angle)
    find('.kPicker').hidden=i!==2
    for(const b of root.querySelectorAll('[data-cat]'))b.setAttribute('aria-pressed',+b.dataset.cat===i)
    if(drawing){fitCat();drawSheet();return}
    const chosen=i===2?decks[picker.value]:null
    const item=chosen||objects.find(o=>o.name===(tier?catLevels[level][1]:volume&&angle===3?catLevels[5][1]:name))
    const [x,y,z,X,Y,Z]=item.box
    find('.kTools>span').textContent=tier?'Ярус '+(level+1)+' из '+catLevels.length:volume?catCameras[angle][0]:i===2?'Вид сверху':'Вид из комнаты'
    find('.kCanvas').innerHTML=draw(objects,tier?level:volume?angle:chosen,pins)
    if(reset)fitCat()
    let stats
    if(tier){
      stats=[[level===2?'Диаметр':'Ш × Г',level===2?'Ø'+(X-x)+' мм':(X-x)+' × '+(Y-y)+' мм'],['Низ / верх',mm(z)+' / '+mm(Z)+' мм']]
      if(level===3)stats.push(['Отступ справа',roof[3]-X+' мм'])
      if(level===5)stats.push(['От стены',y+' мм'],['Ось столба',(y+Y)/2+' мм'],['Выступ за крышу',Y-roof[4]+' мм'])
      if(level===2)stats.push(['Отступ справа',roof[3]-X+' мм'],['Отступ спереди',roof[4]-Y+' мм'])
    }else if(volume&&angle===3)stats=[['Гамак','500 × 440 мм'],['Ось от стены','440 мм'],['Столб → мост','30 мм']]
    else if(volume&&angle===4)stats=[['Низ плафонов','2 474 мм'],['Верх мостов','2 170 мм'],['Перепад','304 мм']]
    else if(overview)stats=[['Настил от пола','2 170 мм'],['До потолка','380 мм']]
    else if(volume&&angle===0)stats=[['Домик',homeSize],['До проёма','20 мм']]
    else if(volume)stats=[['Площадка',(meal[3]-meal[0])+' × '+(meal[4]-meal[1])+' мм'],['Вырез','R120 мм'],['Миски','2 × Ø125 мм']]
    else stats=[
      [chosen?'Ш × Г':['Домик шпица','Настил рубки','Площадка с окном'][i],i===0?homeSize:mm(X-x)+' × '+mm(Y-y)+' мм'],
      [i?(item.kind==='hammock'?'Верх рамы':'Верх настила'):'Крыша домика',mm(i?Z:bounds(objects.find(o=>o.name==='Кошка · крыша домика').parts)[5])+' мм']]
    const [heading,text]=tier?[catLevels[level][0],item.note]:volume?catCameras[angle].slice(3):chosen?[item.name,item.note]:[title,note]
    find('.kNotes').innerHTML=(volume?catGuide(objects,angle):'')+'<h3>'+esc(heading)+'</h3><p>'+esc(text)+'</p><dl class="kStats kOverall">'+
      stats.map(([label,size])=>'<div><dt>'+label+'</dt><dd>'+size+'</dd></div>').join('')+'</dl><p>'+(tier?catLevels[level].slice(2).map(n=>{const [a,b,,A,B]=objects.find(o=>o.name===n).box;return esc(n)+' · '+(A-a)+' × '+(B-b)+' мм'}).join('<br>'):volume&&angle===4?'Оба плафона на своих местах. Рассеивание света зависит от выбранной оптики.':overview?'Ближние стены и потолок условно сняты. На вкладке «Маршрут» можно выбрать площадку и посмотреть её размеры.':check)+'</p>'
    if(volume&&pins&&catLandmarks[angle]){
      const legend=catLandmarks[angle].map(([n],j)=>'<button data-pin-link="'+j+'">'+(j+1)+' · '+esc(n.replace('Кошка · ',''))+' ↗</button>').join('')
      find('.kNotes svg').insertAdjacentHTML('afterend','<div class="catLegend">'+legend+'</div>')
      for(const btn of root.querySelectorAll('[data-pin-link]'))btn.onclick=()=>{
        const o=objects.find(o=>o.name===catLandmarks[angle][btn.dataset.pinLink][0])
        modal.close();mode('pick');select(null);reveal(o);focus(o);select(o);main.classList.remove('show')
      }
    }
    find('[data-export]').onclick=()=>downloadSVG(find('.kCanvas svg'),'4С-'+(tier?'Ярус-'+(level+1):volume?catCameras[angle][0]:tabs[i][0])+'.svg')
    find('[data-locate]').onclick=()=>{
      modal.close()
      hidden.delete('pets')
      mode('pick');select(null);range(...(volume&&angle===3?[2040,2170]:tier?[[0,400],[400,430],[430,1408],[1438,1520],[1800,1820],[2132,2170]][level]:overview?[2132,2170]:levels))
      if(volume&&angle===4){hidden.delete('light');range(2132,2550);center=[6610,500];zoom=2.5;view()}
      else if(overview||i===2&&!chosen){center=[5330,450];zoom=1.78;view()}
      else{focus(item);select(item)}
      main.classList.remove('show')
    }
  }
  find('[data-landmarks]').onclick=()=>{pins=!pins;show(4,false)}
  picker.onchange=()=>show(2,false)
  find('.kCanvas').onclick=e=>{
    const block=e.target.closest('[data-block]')
    if(block)return isolate(block.dataset.block)
    const deck=e.target.closest('[data-deck]')
    if(!deck)return
    picker.value=picker.value===deck.dataset.deck?'':deck.dataset.deck
    show(2,false)
  }
  for(const b of root.querySelectorAll('[data-cat]'))b.onclick=()=>show(+b.dataset.cat)
  for(const b of root.querySelectorAll('[data-angle]'))b.onclick=()=>{angle=+b.dataset.angle;show(4)}
  for(const b of root.querySelectorAll('[data-tier]'))b.onclick=()=>{level=+b.dataset.tier;show(5)}
  show(start)
}
