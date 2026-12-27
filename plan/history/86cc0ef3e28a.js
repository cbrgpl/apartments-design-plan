'use strict'
// Схема ВК, помещение 7. Отсчёт от верхнего левого угла плана, Z от чистого пола.
// Линии — оси для примерки, без монтажных длин конкретных фасонных частей.
function bathStudy(items,{position=0,inlet=60,offset=90,toilet=180}={}){
  const room=roomModel(7,items)
  const box=name=>bounds(items.find(o=>o.name===name).parts)
    .map((n,i)=>n-[room.x,room.y,0][i%3])
  const riser=box('С2 • Санузел'),tray=box('Душевой поддон'),wc=box('Умный унитаз'),sink=box('Раковина')
  const upper=box('Люк к С2'),low=box('Панель за унитазом'),vanity=box('Ревизия под раковиной')
  const shelf=box('Полка в коробе 1'),valve=box('Скрытый блок душа'),cabinet=box('Шкаф над унитазом')
  const width=room.X-room.x,depth=room.Y-room.y
  const end=[(riser[0]+riser[3])/2,(riser[1]+riser[4])/2]
  const [sx,sy]=items.find(o=>o.name==='Душевой поддон').outlet
  const drain=[[tray[0]+sx,tray[1]+sy],[tray[0]+150,tray[4]-150],
    [(tray[0]+tray[3])/2,(tray[1]+tray[4])/2]][position]
  const wash=[sink[3]-200,(sink[1]+sink[4])/2]
  const wcAxis=(wc[0]+wc[3])/2
  const rear=end[1],side=width-70
  // Повороты условно из двух отводов по 45°. 80 — проекция диагонального отрезка.
  const turn=([x,y])=>[[x,y],[x,rear-80],[x-80,rear],end]
  function branch(points,slope,color,label){
    const run=points.slice(1).reduce((s,[x,y],i)=>s+Math.hypot(x-points[i][0],y-points[i][1]),0)
    return {points,slope,color,label,run,fall:run*slope/1000}
  }
  const pipes=[
    branch(turn(drain),30,'#08796c','Душ · 50'),
    branch([wash,[side-80,wash[1]],...turn([side,wash[1]+80])],30,'#7457ae','Чаша · 50'),
    branch(turn([wcAxis,wc[4]]),20,'#b95419','Унитаз · 100')
  ]
  const outlet=inlet+pipes[0].fall
  // Поперечник в прямой части всех трёх отводов, в стороне от поворота WC.
  const cut=260,dx=cut-end[0],basin=450-pipes[1].fall
  const axes=[inlet+dx*.03,basin+dx*.03,toilet+dx*.02]
  const gapWC=axes[2]-axes[0]-(110+50)/2
  const gapSink=axes[1]-axes[2]-(110+50)/2
  const top=Math.ceil(outlet+offset)
  return {width,depth,tray,riser,wc,sink,cabinet,upper,low,vanity,shelf,valve,drain,wash,end,pipes,
    position,inlet,offset,toilet,outlet,gapWC,gapSink,top,box,axes,cut,basin}
}

const bathDrains=['У входа','У задней стенки','По центру']
const bathTabs=['Канализация','Вода','Высота душа','Доступ','Разрез короба']
function bathDrawing(b,tab,only=-1){
  const {width:w,depth:d,tray,wc,sink,shelf,cabinet,end,pipes,low,upper,vanity,valve}=b
  const dark='#233f47',muted='#526d73',ochre='#995020',hot='#c04332',cold='#1469b4',teal=pipes[0].color
  const paper='#fffdf8',green='#d5e8dc',amber='#f7d4a6',steel='#96abad'
  const rect=(x,y,W,H,fill,stroke=steel,r=12)=>R(x,y,W,H,fill,r,stroke,6)
  const txt=(x,y,t,s=57,c=dark)=>T(x,y,t,s,c,650)
  const line=(points,c,weight=15,dash='')=>L('M'+points.map(p=>p.join(' ')).join('L'),c,weight,'none',dash)
  const arrow=(x,y,deg,c)=>`<g transform="translate(${x} ${y}) rotate(${deg})">`+L('M-34 -21L9 0L-34 21Z',c,4,c)+'</g>'
  const dot=(x,y,color)=>C(x,y,21,paper,color,10)
  const pill=(x,y,t,col=dark,s=56)=>{const W=t.length*s*.57+62
    return R(x-W/2,y-s*.9,W,s*1.4,paper,18,'none')+txt(x,y+6,t,s,col)}
  const span=(p,q,t)=>{
    if(q[0]===p[0]&&q[1]>p[1])return span(q,p,t)
    const [x,y]=p,[X,Y]=q,len=Math.hypot(X-x,Y-y)
    return `<g transform="translate(${x} ${y}) rotate(${Math.atan2(Y-y,X-x)*180/Math.PI})">`+
      L('M0 -26V26M0 0H'+len+'m0 -26v52',muted,5)+pill(len/2,5,t,muted,50)+'</g>'
  }
  const mark=(x,y,label)=>C(x,y,53,ochre,paper,6)+txt(x,y+18,label,50,paper)
  const deliver=(view,svg)=>kitchenSvg(view,'Санузел · '+bathTabs[tab]+' · эскиз, мм',
    R(...view.split(' ').map(Number),paper,0,'none')+svg)
  const conflict=b.gapWC<=0||b.gapSink<=0
  if(tab===4){
    const base=1400,k=2.7,face=650,wall=face+(d-tray[4])*k,cx=face+(end[1]-tray[4])*k
    const labels=['Душ','Чаша','WC']
    let s=txt(910,64,'За унитазом · поперечный разрез',58)+
      txt(910,134,'Пример на расстоянии '+b.cut+' мм от левой стены',45,muted)+
      rect(face,325,wall-face,base-325,'#edf3f0',steel,0)+
      rect(face,325,41*k,base-325,amber,ochre,0)+
      rect(wall,325,65,base-325,'#d4dad9',steel,0)+line([[140,base],[1660,base]],dark,10)+
      span([face,231],[wall,231],mm(d-tray[4])+' мм')+
      txt(380,360,'В комнату',46,muted)+txt(1390,255,'Стена',46,muted)+
      txt(face+55,base+90,'41',48,ochre)+txt(wall-205,base+90,'159 в свету',47,dark)
    for(const i of [1,2,0]){
      const z=b.axes[i],r=i===2?55:25,Y=base-k*z,left=i===2
      const c=pipes[i].color
      s+=C(cx,Y,k*r,c+'22',c,8)+C(cx,Y,k*r-21,paper,c,4)+
        line([[cx,Y],[left?523:1330,Y]],c,5,'20 9')+dot(cx,Y,c)+
        txt(left?317:1525,Y-20,labels[i]+' Ø'+(r*2),50,c)+txt(left?317:1525,Y+48,'ось '+mm(z),44,dark)
    }
    s+=txt(900,1598,conflict?'Конфликт · изменить уровни':'До стенки от Ø110 · 20 мм',54,ochre)+
      txt(900,1673,'Без учёта раструбов, ревизии и креплений',46,muted)+
      txt(900,1750,'Пример · оси у С2 от пола '+b.inlet+' / '+b.toilet+' / '+mm(b.basin)+' мм',42,muted)
    return deliver('0 0 1810 1810',s)
  }
  if(tab===2){
    // Продольная схема по развёрнутой оси душа. Высоты и длины в разных масштабах.
    const {inlet,offset,outlet,top,gapWC,position}=b
    const floor=968,k=620/Math.max(300,top,b.toilet+70),z=h=>floor-h*k
    const p=pipes[0],right=1490,left=310
    const status=conflict?'Конфликт уровней в разрезе':'Душ и WC · зазор в сечении '+Math.floor(gapWC)+' мм'
    const body=rect(0,0,1940,1450,paper,'none')+
      txt(970,78,'Слив · '+bathDrains[position].toLowerCase(),60)+
      txt(970,150,'Пример · оси труб от чистого пола, мм',44,muted)+
      rect(left-74,240,148,floor-240,'#dde9e8')+txt(left,218,'С2',50)+
      line([[95,floor],[1830,floor]],dark,9)+
      rect(1135,z(top),495,k*tray[5],'#d4e6ea',dark,5)+
      rect(1370,z(top-tray[5]),185,k*(offset-tray[5]+25),'#f8d4ab',ochre,12)+
      line([[left,z(inlet)],[right,z(outlet)]],teal,k*50)+line([[left,z(inlet)],[right,z(outlet)]],paper,4,'22 15')+
      arrow(809,z((outlet+inlet)/2),180,paper)+
      dot(left,z(inlet),teal)+dot(right,z(outlet),teal)+
      txt(1380,z(top)-33,'Верх ≈ '+mm(top),52,teal)+
      span([151,z(inlet)],[151,floor],mm(inlet))+span([1758,z(top)],[1758,z(outlet)],mm(offset))+
      txt(770,z(outlet)-99,'Перепад '+mm(Math.ceil(p.fall))+' · 30 мм/м',46,teal)+
      span([left,1050],[right,1050],mm(p.run)+' мм по трассе')+
      txt(970,1160,mm(inlet)+' + '+mm(Math.ceil(p.fall))+' + '+mm(offset)+' ≈ '+mm(top)+' мм до верха',54)+
      rect(140,1208,1660,105,'#fff0dc','none')+txt(970,1278,status,50,ochre)+
      txt(970,1390,'Ось WC у С2 · '+b.toilet+' мм. Без раструбов и опор.',43,muted)
    return deliver('-15 -10 1970 1475',body)
  }
  if(tab===3){
    // Смотрим на нижнюю стену из комнаты: справа стояк, слева душ.
    const W=tray[3],floor=2550,front=(box,color,stroke=dark)=>rect(W-box[3],floor-box[5],box[3]-box[0],box[5]-box[2],color,stroke)
    const panel=(box,name)=>front(box,amber,ochre)+txt(W-(box[0]+box[3])/2,floor-(box[2]+box[5])/2-10,name,52,ochre)+
      txt(W-(box[0]+box[3])/2,floor-(box[2]+box[5])/2+62,(box[3]-box[0])+' × '+(box[5]-box[2]),47,ochre)
    let s=rect(0,0,W,floor,'#f7f3e9')+rect(0,0,tray[3]-tray[0],floor,'#e1eff0')+
      front(cabinet,green)+txt(W-(cabinet[0]+cabinet[3])/2,533,'Шкаф',64)+
      panel(upper,'А · С2')+panel(low,'Б · низ')+
      L('M'+(W-wc[3])+' 2550v-'+wc[5]+'h'+(wc[3]-wc[0])+'v'+wc[5],dark,7,'none','25 18')+
      txt(W-(wc[0]+wc[3])/2,2460,'WC',47)+
      front(valve,amber,ochre)+mark(W-(valve[0]+valve[3])/2,1450,'В')+
      line([[425,1340],[425,450]],steel,18)+rect(305,410,240,40,steel,dark)+
      txt(425,1675,'Сервис спереди',51)+txt(425,1745,'через накладку',47,muted)+
      txt(425,2350,'Душ · 850',56)+span([0,-105],[W,-105],mm(W))+
      span([1790,floor-upper[5]],[1790,floor-upper[2]],'650')+
      span([1790,floor-upper[2]],[1790,floor],'780')+
      txt(838,2675,'Б — только после снятия унитаза',57,ochre)
    return deliver('-80 -210 2010 2980',s)
  }
  const view='-235 -185 2150 2480'
  const plan=(box,color,r=14)=>rect(box[0],box[1],box[3]-box[0],box[4]-box[1],color,steel,r)
  const origin=b.box('Проём · Санузел')
  let s=rect(0,0,w,d,paper,dark)+plan(b.box('Короб · боковые ниши'),'#e3eae7')+
    rect(0,tray[4],tray[3],d-tray[4],'#e3eae7')+
    plan(tray,'#eaf4f5')+plan(wc,'#eef0f1',172)+plan(sink,'#eef0f1',52)+
    rect(sink[0]+44,sink[1]+58,237,505,paper,steel,60)+
    line([[0,origin[1]],[0,origin[4]]],paper,15)+
    span([0,-90],[w,-90],mm(w))+span([-130,d],[-130,0],mm(d))+
    txt(365,266,'Вход слева',55,muted)+
    txt(395,1430,'WC',62)+txt(1280,1010,'Душ',64)+
    txt(1280,1080,'850 × 850',49,muted)+
    txt(960,497,'Раковина',57)+
    line([[shelf[0],shelf[1]],[shelf[0],shelf[4]]],steel,12,'22 13')+
    '<g transform="translate(1600 1315) rotate(-90)">'+txt(0,0,'Ниши выше',46,muted)+'</g>'
  if(!tab){
    // За унитазом отводы совпадают в плане, но находятся на разных высотах.
    for(const i of [2,0,1]){
      if(only!==-1&&i!==only)continue
      const {points,color}=pipes[i]
      s+=line(points,color,only===-1?[33,13,66][i]:28,only===-1&&i===1?'32 20':'')+dot(...points[0],color)
      if(i===1)s+=arrow(points[2][0],1040,90,color)
      if(i===0)s+=arrow(points[0][0],1750,90,color)
      if(i===2)s+=arrow(394,1780,90,color)
    }
    s+=arrow(235,end[1],180,pipes[only===-1?0:only].color)
    if(only===-1||only===0){
      s+=pill(b.drain[0],b.drain[1]-69,'Слив',teal,47)
      if(b.position===0)s+=line([[tray[0]+35,tray[1]],[tray[0]+495,tray[1]]],ochre,17,'26 12')+
        line([[955,688],[955,tray[1]-20]],ochre,11)+arrow(955,tray[1]-18,90,ochre)+txt(953,655,'Экран',45,ochre)
    }
    s+=txt(905,2055,'К С2 · разные высоты',58)+pipes.map(({label,color},i)=>
      line([[i*626,2170],[i*626+78,2170]],color,16)+txt(i*626+300,2186,label,50,color)).join('')
  }else{
    // Схема независимых линий. Разнесение осей на рисунке не задаёт межосевые зазоры.
    const mixer=(valve[0]+valve[3])/2
    s+=plan(upper,amber)+plan(vanity,amber)+plan(valve,amber)
    for(const [c,i] of [[cold,0],[hot,1]]){
      const y=1797+i*31,x=1707+i*44
      s+=line([[312,y],[mixer-20+i*40,y],[mixer-20+i*40,1740]],c,13)+
        line([[252,1876+i*34],[x,1876+i*34],[x,540+i*44],[1660,540+i*44]],c,13)+
        dot(1660,540+i*44,c)+dot(mixer-20+i*40,1740,c)
    }
    s+=line([[193,1840],[193,1670],[285,1670]],cold,14)+dot(285,1670,cold)+
      mark(256,1838,'А')+mark(mixer,1706,'В')+mark(1628,562,'Г')+
      txt(905,2055,'От узла А · линии разнесены условно',53)+
      line([[268,2170],[398,2170]],cold,18)+txt(541,2186,'ХВС',54,cold)+
      line([[1080,2170],[1210,2170]],hot,18)+txt(1355,2186,'ГВС',54,hot)
  }
  s+=plan(b.riser,'#f3dcba')+txt(end[0],end[1]+18,'С2',51,ochre)
  return deliver(view,s)
}

function bathDrainNote(b){
  const reach=b.drain[1]-b.tray[1]
  return ['Слив в 150 мм от передней и левой кромок. Предпочтительный вариант со съёмным экраном со стороны входа, если позволяет высота.',
    'До передней кромки '+reach+' мм. Слева всего '+(b.tray[0]-b.wc[3])+' мм до WC. Сифон менять сложнее, может потребоваться снять поддон.',
    'До передней кромки '+reach+' мм. По длине трасса такая же, как у входа, а дотянуться до сифона сложнее.'][b.position]
}
function bathNotes(b,tab){
  const {upper,low,cabinet,vanity,shelf,wc,tray,box}=b
  const height=v=>mm(v)+' мм'
  const stat=(name,value)=>'<div><dt>'+name+'</dt><dd>'+value+'</dd></div>'
  const group=(title,rows)=>'<h3>'+title+'</h3><dl class="kStats" aria-live="polite">'+rows.join('')+'</dl>'
  const head=(title,text)=>'<details><summary>'+title+'</summary><p>'+text+'</p></details>'
  const conflict=b.gapWC<=0||b.gapSink<=0
  const notice=conflict?'<p class="pipeConflict" role="status">Трубы не помещаются. Проверьте высоты и тип врезки.</p>':''
  if(tab===0)return group('Длина / перепад',b.pipes.map(p=>stat(p.label,mm(p.run)+' / '+height(Math.ceil(p.fall)))))+
    '<h3>Прокладка и обслуживание</h3>'+
    head('Уклон и диаметры','Перепад округлён вверх. Пример для поэтажных отводов по п. 17.3 СП 30.13330.2020. Душ и раковина — 30 мм/м, WC — 20 мм/м. Для WC условный проход 100 мм, наружный размер 110 мм. Уточнить по системе.')+
    head('Слив в поддоне',bathDrainNote(b))+
    head('Три уровня за унитазом','Снизу душ, выше выпуск WC, ещё выше отдельный слив чаши. Линии сходятся в зоне С2. Компоновку врезок и раструбов должен проверить проектировщик ВК. Общий отвод потребует перерасчёта.')+
    head('Проверить глубину','Правый короб 150 мм. При обшивке 41 мм остаётся 109 мм, за нишами лишь 50 мм до стены ещё до вычета отделки. Слив ниже обеих ниш. Проверить повороты на шаблоне 1:1.')+
    head('Где чистить','От сифона чаши по правому и заднему коробам. Повороты показаны двумя отводами по 45°. Проверить проход троса с обоих концов. Если он не проходит — нужна доступная прочистка или смена трассы.')
  if(tab===1)return '<h3>Подключения</h3>'+
    head('А · распределение','Место для кранов и распределения воды справа от С2 на плане. Вводы пока не обмерены. Счётчики и фильтры размещать здесь только после проверки глубины и возможности их снять.')+
    head('В · душ','Две цельные подводки до задней стены. Для замены блока предпочтителен наружный смеситель со стойкой. У скрытого через накладку обычно доступен лишь картридж — проверить паспорт.')+
    head('Г · раковина','Пару линий провести ниже ниш, ориентировочно на 600 и 680 мм от пола. Подключения в зоне съёмной панели. За вычетом ниши остаётся '+height(b.width-shelf[3])+' до стены без учёта отделки.')+
    head('WC · отдельная ХВС','Кран должен быть доступен до снятия унитаза. Не прятать соединения за глухую плитку. Полотенцесушитель в разводку не включён, тип подключения неизвестен.')
  if(tab===4)return group('Зазоры в одном сечении',[
    stat('Душ → WC',Math.floor(b.gapWC)+' мм'),stat('WC → чаша',Math.floor(b.gapSink)+' мм')])+
    notice+'<h3>Монтаж и проверки</h3>'+
    head('Как читать разрез','Показан прямой участок. Положительный зазор здесь не гарантирует, что поместятся фасонные части у С2 и поворот WC.')+
    head('Глубина 200 мм','41 мм условно отведён под отделку. При наружном Ø110 остаётся 29 мм спереди и 20 мм сзади. Измерить наиболее широкий раструб, учесть хомуты и шумоизоляцию.')+
    head('У самого С2','Перед резервом 150 × 150 остаётся всего 50 мм до лица короба. Не ставить узел ввода перед стояком. Проверить ориентацию крышки ревизии и глубину люка. Если тесно — локально увеличить короб с сухой стороны и заново проверить посадку WC.')+
    head('Раковина','В примере ось после сифона раковины 450 мм, у С2 около '+mm(b.basin)+' мм. При иной отметке пересчитать. Срез показан только до высоты 400 мм, вода проходит выше.')
  if(tab===2)return group('Расчёт по осям',[
    stat('Длина',height(b.pipes[0].run)),stat('Перепад',height(Math.ceil(b.pipes[0].fall))),
    stat('Выход сифона от пола',height(Math.ceil(b.outlet))),stat('Верх поддона','≈ '+height(b.top)),
    stat('Подъём корпуса '+tray[5]+' мм',height(b.top-tray[5]))])+
    notice+'<h3>Монтаж и проверки</h3>'+
    head('Установка',bathDrainNote(b)+' Под лейкой останется около '+mm(box('Душевая лейка')[2]-b.top)+' мм от борта. До дна чаши расстояние будет другим.')+
    head('Пересечение у WC',(conflict?'В сечении нарушен порядок уровней.':'Между гладкими трубами на разрезе остаётся '+height(Math.floor(b.gapWC))+'.')+' Проверить раструбы и тройники в разрезе. В расчёте приняты наружные габариты 50 и 110 мм. Выпуск WC показан отдельной веткой. Высота его оси у С2 и ось душевой ветки — разные отметки.')+
    head('Что измерять','Все высоты от чистого пола. Второй размер — от оси выходного патрубка сифона до борта с учётом самого поддона. Проверить по чертежу также низ сифона, опоры, стекло и зазор до лейки. Расчёт не меняет модель.')
  return group('Габариты панелей',[
      stat('А · верхняя',(upper[3]-upper[0])+' × '+height(upper[5]-upper[2])),
      stat('До шкафа',height(cabinet[2]-upper[5])),stat('До чаши WC',height(upper[2]-wc[5])),
      stat('Б · нижняя',(low[3]-low[0])+' × '+height(low[5]-low[2])),
      stat('Г · за ящиками',(vanity[4]-vanity[1])+' × '+height(vanity[5]-vanity[2]))])+
    '<h3>Доступ к узлам</h3>'+
    head('А · повседневный доступ','Панель над WC снимается на себя. Краны и фильтры расположить в пределах досягаемости. Против ревизии оставить рабочий проём и место для троса. Проверьте, не мешает ли чаша.')+
    head('Б · ремонт выпуска','Зазор за WC всего '+height(tray[4]-wc[4])+'. Перекрыть воду через А, снять прибор и разборный низ с вырезом под выпуск. Заранее проверить крепления и возможность снять панель без разрушения плитки.')+
    head('В · смеситель и сифон','Сервис картриджа спереди. Сифон чистить сверху. Для замены корпуса предусмотреть разборный экран поддона или съём самого поддона. Гидроизоляцию мокрой стены не прорезать.')+
    head('Г · раковина','Вынуть оба ящика, снять задник тумбы и панель. Проверить, что проходят рука, ключ и сифон. Вылет ящиков — 320 мм. До стекла от чаши '+height(tray[1]-box('Раковина')[4])+'.')
}

function openPlumbing(start=0,back){
  const buttons=(key,labels)=>labels.map((t,i)=>'<button data-'+key+'="'+i+'">'+t+'</button>').join('')
  const params=[['inlet','Ось ветки душа у С2',35,240,60],['offset','От оси сифона до борта',80,180,90],['toilet','Ось ветки WC у С2',90,350,180]]
  dialog('Санузел · трубы и доступ',`<div class="kitchenStudy pipeStudy">
    <div class="kTabs" role="group" aria-label="Инженерные схемы">${buttons('bath',bathTabs)}</div>
    <div class="kBody"><div class="kBoard"><div class="kTools"><span></span></div>
      <div class="eProjections" role="group" aria-label="Слив поддона">${buttons('drain',bathDrains)}</div>
      <div class="kPlanes" role="group" aria-label="Прибор">${buttons('branch',['Все','Душ','Раковина','WC'])}</div>
      <div class="kViewport"><div class="kCanvas"></div></div>
    </div>
    <div class="kSide">
      <div class="pipeAssumption">Эскиз · фактические вводы и высоты у С2 неизвестны</div>
      <div class="pipeInputs"><div class="row"><h3>Высоты, мм</h3>
      <button class="link" data-defaults>Сбросить пример</button></div>
      ${params.map(([key,name,min,max,value])=>`<label>${name}<output for="vk-${key}">${value}</output><input type="range" id="vk-${key}" min="${min}" max="${max}" value="${value}" step="1"></label>`).join('')}
      </div>
      <div class="kNotes"></div>
      ${studioButton('locate','Санузел на плане','pin','Санузел на плане')}
    </div></div></div>`)
  const root=modal.querySelector('.pipeStudy'),find=s=>root.querySelector(s)
  const fitSheet=drawingViewport(root,back)
  let tab=start,position=0,only=-1
  function render(reset=false){
    const values={position}
    for(const [key] of params){
      const input=find('#vk-'+key)
      values[key]=input.valueAsNumber
      input.previousElementSibling.value=input.value
    }
    const data=bathStudy(objects,values)
    for(const [key,value] of [['bath',tab],['drain',position],['branch',only+1]])
      for(const button of root.querySelectorAll('[data-'+key+']'))button.setAttribute('aria-pressed',+button.dataset[key]===value)
    find('.kPlanes').hidden=tab!==0
    find('.eProjections').hidden=tab!==2&&(tab!==0||only>0)
    find('.pipeInputs').hidden=tab!==2&&tab!==4
    find('#vk-offset').parentElement.hidden=tab===4
    find('.kCanvas').innerHTML=bathDrawing(data,tab,only)
    const graphic=find('.kCanvas svg')
    if(tab===2||tab===4)graphic.setAttribute('aria-label',graphic.getAttribute('aria-label')+' · оси у С2 — душ '+data.inlet+', WC '+data.toilet+', раковина ≈ '+mm(data.basin)+' мм')
    const notes=find('.kNotes')
    const opened=reset?[]:Array.from(notes.querySelectorAll('details'),d=>d.open)
    notes.innerHTML=bathNotes(data,tab)
    notes.querySelectorAll('details').forEach((d,i)=>{d.open=opened[i]??(i===0&&tab===1)})
    find('.kTools>span').textContent=tab===4?'Сечение · мм':tab===3?'Вид на заднюю стену':tab===2?'От пола · пример':'План · вход слева'
    if(reset)fitSheet()
  }
  root.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    const d=button.dataset
    if('bath' in d)tab=+d.bath
    else if('drain' in d)position=+d.drain
    else if('branch' in d)only=d.branch-1
    else if('defaults' in d)for(const [key,,,,value] of params)find('#vk-'+key).value=value
    else if('locate' in d){
      modal.close()
      document.querySelector('[data-area="bath"]').click()
      if(!service)$('service').click()
      main.classList.remove('show')
      return
    }else return
    render('bath' in d)
  }
  find('.pipeInputs').oninput=()=>render()
  render(true)
}
