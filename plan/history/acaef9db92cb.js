'use strict'

// Из прихожей смотрим на стену напротив постирочной. Справа на развёртке — кухня.
function entryFace(open=false){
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
  const uid=open?'inside':'outside'
  let out='<defs><linearGradient id="hallOak" x2="0" y2="1"><stop stop-color="#ffe6b2"/><stop offset="1" stop-color="#c49363"/></linearGradient>'+
    '<linearGradient id="hallGlass" x2="1" y2="1"><stop stop-color="#acc7c8"/><stop offset=".58" stop-color="#f1f2e9"/><stop offset="1" stop-color="#b5ceca"/></linearGradient></defs>'
  out+=panel(0,0,1710,2550,oak)+panel(0,0,1710,40,cream)
  // Сезонные отсеки и шкаф у двери.
  for(const [x,w,h] of [[20,540,400],[560,450,580],[1010,700,580]]){
    if(open)out+=panel(x,40,w,h,'#f2dcc0')+bin(x+32,h-205,w-64)
    else{
      out+=panel(x,40,w,h,cream)
      if(w===700)out+=line('M1360 40V620')
      out+=grip(x+w/2-48,h-6,96)
    }
  }
  out+=panel(20,440,540,1660,open?'#f4e1c4':green)
  if(open){
    out+=line('M35 580H545',outline,13)+ledge(22,1880,536)
    for(const [x,c] of [[145,'#7d928e'],[290,'#c98358'],[430,'#667587']]){
      out+=line(`M${x-20} 586a23 23 0 1 1 23 25v42`)+
        L(`M${x} 638l-85 52 -23 496 28 5 -6 563h172l-6-563 27-5 -20-496Z`,outline,4,c)+
        line(`M${x-47} 670l47 104 45-104m-45 104v980`,cream,6)
    }
    out+=boot(80,2080,'#a57e5a')+boot(304,2080,'#a57e5a')
  }else out+=line('M290 440V2100')+line('M260 1210v195M320 1210v195','#eed8b5',12)
  // Открытая сушка. Розетки показаны на проекции боковины.
  out+=panel(40,2100,500,450,'#d9b68e')+panel(60,2520,460,30,'#476360')+
    boot(78,2518,cream)+boot(306,2518,cream)+sockets(365,2200,2)+
    line('M405 2240q-10 100 -165 97t-100 85M485 2240q38 98 -68 160','#756754',6)
  // Зеркало в нише, ложка и мобильный пуф.
  out+=panel(560,620,450,1930,'#d0a679')+panel(590,640,410,1410,'url(#hallGlass)',76)+
    line('M639 1190l310-345M639 1264l310-345','#ffffffaa',16)+
    line('M582 1200v635','#60452f',16)+panel(567,1790,30,110,brass,13)+C(582,1200,15,brass,outline,4)+
    panel(631,2502,308,48,'#8d673e')+panel(600,2110,370,402,'#86aa99',55)+
    seq(12,i=>line('M'+(625+i*29)+' 2240v235','#6a917f',5))+panel(600,2110,370,110,'#a4c1ad',46)
  // Светлый дуб, панно с силуэтами гор и три латунных крючка.
  out+=panel(1010,620,700,1010,oak)+
    L('M1040 1630V989Q1040 669 1360 669T1680 989V1630Z',outline,6,'url(#hallOak)')+
    C(1440,958,89,'#ffedc6','none')+
    L('M1040 1350l186-249 179 168 148-219 127 163V1630H1040Z','none',0,'#90a694')+
    L('M1040 1440l254-171 163 125 223-144V1630H1040Z','none',0,'#58766b')+
    line('M1160 655h400','#fff0be',12)+seq(3,i=>C(1140+i*220,1100,23,brass,'#765738',5))+
    line('M1140 1110q-88 286 0 286t0-286','#805231',14)+panel(1260,1580,324,50,'#cea277',18)+
    panel(1010,1630,700,30,oak)+panel(1010,1660,700,160,cream)+grip(1290,1710,140)
  // Пылесос без порога. Справа от ниши съёмный экран перед С3.
  out+=panel(1030,1820,490,730,'#af8b68')+sockets(1040,1955,1)+
    panel(1050,2150,450,400,'#f7f6ef',34)+line('M1060 2220h430')+
    panel(1070,2370,410,180,'#485457',20)+panel(1103,2453,344,97,'#dfebe7',38)+
    C(1275,2287,17,'#88ab9d','none',0)+panel(1540,1820,170,730,open?'#f9e7cc':oak)
  if(open)out+=panel(1565,1823,120,722,'#df9e72')+label(1625,2220,'С3')
  else out+=seq(6,i=>line('M'+(1555+i*28)+' 1845v678','#b4875d',8))
  out+=width(0,560)+width(560,450)+width(1010,700)+label(855,2870,'1 710 мм')
  for(const [y,t] of [[40,'2 510'],[620,'1 930'],[1630,'920'],[1820,'730'],[2150,'400'],[2550,'0']])
    out+=line('M1710 '+y+'h60','#8b9690',4)+T(1880,y+19,t,60,'#50655e',500)
  return kitchenSvg('-65 -54 2080 2990','Прихожая со стороны постирочной · размеры в мм',out.replaceAll('hallOak',uid+'Oak').replaceAll('hallGlass',uid+'Glass'))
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

function openEntry(){
  const views=[
    ['Фасад',()=>entryFace(),[
      ['У двери · 560 мм','Шкаф цвета шалфея. Две створки по 270 мм, внизу открытая ниша с поддоном для сушки обуви.'],
      ['В центре · 450 мм','Мягкий пуф 370 × 370 мм, высота 440 мм. За ним узкое зеркало, на боковине длинная ложка.'],
      ['У кухни · 700 мм','Дубовая арка с тёплой подсветкой. Крючки для поводка и шлейки, лоток для ключей и закрытый ящик.']]],
    ['Хранение',()=>entryFace(true),[
      ['Одежда и обувь','Штанга +1 970 мм. Нижняя полка для сухой обуви. В трёх антресолях сезонные вещи.'],
      ['Мелочи','На высоте 920 мм полка для ключей и телефона. Под ней ящик, за панно две съёмные кассеты в разных ярусах.'],
      ['Доступ к С3','Выдвинуть станцию, снять узкий экран и разделитель. Выше снимаются ящик и задник арки. Размер ревизии уточнить по месту.']]],
    ['Робот',()=>entryMap(objects),[
      ['Станция · Ш × Г × В','450 × 500 × 400 мм. Открытая ниша 490 × 580 × 730 мм. По 20 мм по бокам, 330 мм сверху.'],
      ['Маршрут','Закрыть дверь постирочной. От передней грани станции до стены 1 190 мм. Робот объезжает коврик со стороны кухни.'],
      ['Перед заказом','Сверить боковые зазоры, выезд и подъём крышки с паспортом станции. При необходимости выдвигать базу для обслуживания.']]],
    ['Точки',()=>entryMap(objects,true),[
      ['1 · Домофон','На стене справа при входе, центр трубки +1 440 мм.'],
      ['2 · Сушилки','Две розетки на боковине, центр +310 мм. Шнуры над поддоном внутри ниши.'],
      ['3 · Ложка','Длина 700 мм. Верх +1 350 мм, со стороны пуфа.'],
      ['4 · Станция','Отдельная розетка над базой, центр +555 мм.'],
      ['5 · Подсветка','Тёплый профиль 400 мм в арке, низ +1 890 мм.']]]
  ]
  dialog('Прихожая',`<div class="kitchenStudy entryStudy">
    <div class="kTabs" role="group" aria-label="Вид прихожей">${views.map(([name],i)=>'<button data-entry="'+i+'">'+name+'</button>').join('')}</div>
    <div class="kBody"><div class="kBoard"><div class="kTools"><span></span><button data-enlarge aria-pressed="false">Увеличить</button></div>
    <div class="kViewport"><div class="kCanvas"></div></div><p class="kHint"></p></div>
    <div class="kSide"><dl class="kStack" aria-live="polite"></dl><button class="link" data-locate>Показать на плане ↗</button></div></div>
  </div>`)
  const root=modal.querySelector('.entryStudy')
  const find=s=>root.querySelector(s)
  let current=0
  function scale(on){
    const view=find('.kViewport')
    view.classList.toggle('enlarged',on)
    find('[data-enlarge]').textContent=on?'Вписать':'Увеличить'
    find('[data-enlarge]').setAttribute('aria-pressed',on)
    view.scrollTo((view.scrollWidth-view.clientWidth)/2,(view.scrollHeight-view.clientHeight)/2)
  }
  function render(i){
    current=i
    for(const b of root.querySelectorAll('[data-entry]'))b.setAttribute('aria-pressed',+b.dataset.entry===i)
    const [,draw,notes]=views[i]
    find('.kTools span').textContent=i<2?'От постирочной · вход слева':'План сверху · вход справа'
    find('.kHint').textContent=i===3?'Точки предварительные. Сверить размещение, защиту и выводы с электриком.':i===2?'Штриховая линия — маршрут при закрытой двери.':'Размеры в мм. Высоты указаны от пола.'
    find('.kCanvas').innerHTML=draw()
    find('.kStack').innerHTML=notes.map(([label,t])=>'<div><dt>'+label+'</dt><dd>'+t+'</dd></div>').join('')
    scale(false)
  }
  find('[data-locate]').onclick=()=>{modal.close();focusEntry(current)}
  find('[data-enlarge]').onclick=()=>scale(!find('.kViewport').classList.contains('enlarged'))
  for(const b of root.querySelectorAll('[data-entry]'))b.onclick=()=>render(+b.dataset.entry)
  render(0)
}
