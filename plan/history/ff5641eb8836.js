'use strict'

// Модули в порядке взгляда из комнаты. На плане ось X идёт в обратную сторону.
function kitchenModules(plan=objects){
  const fridge=bounds(plan.find(o=>o.kind==='fridge'&&o.room===4).parts)
  const column=bounds(microwave06.sides)
  return [...kitchen06.slice().reverse(),[column[0],column[3]-column[0],'Пенал СВЧ'],
    [fridge[0],fridge[3]-fridge[0],'Холодильник']].map(([x,w,name])=>({
    x,w,name:name==='300'?'Для ПММ':name,
    index:kitchen06.findIndex(k=>k[0]===x)
  }))
}

// Внутренние полки и посуда показаны условно, габариты корпусов взяты из плана.
function kitchenInside(modules){
  const line='#725944',edge='#c19b70',blue='#496b73',sand='#f3d6b2',cream='#fffaf2'
  const box=(x,y,w,h,fill=cream,r=3,stroke=line)=>R(x,y,w,h,fill,r,stroke,5)
  const path=(d,c=blue)=>L(d,c,8)
  const plate=(x,y)=>seq(5,i=>box(x+35,y-26*(i+1),206,23,'#eff7f9',11,blue))
  const cup=(x,y,i)=>path(`M${x+87} ${y-86}h23a26 26 0 0 1 0 52h-23`)+box(x,y-111,96,111,i%2?'#b3ceca':'#f1bd93',18,blue)
  const jar=(x,y,h,i)=>box(x,y-h,88,h,i%2?'#e4ab78':'#b6cfc8',14)+box(x+6,y-h-15,76,22,'#846849',6)
  const pan=(x,y,i)=>box(x,y-133,303,131,i?'#b5cecb':'#e0b591',25,blue)+
    path(`M${x-38} ${y-94}h42m295 0h${i?132:45}M${x-8} ${y-133}h320m-175 -2v-23h43v23`)
  const bin=(x,y,w)=>box(x,y-157,w,155,sand,10)+box(x+w/2-46,y-122,92,31,cream,7)
  const shelf=(x,y,w)=>box(x+15,y,w-30,17,edge)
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
    out+=open(x,40,w,350)+bin(x+32,370,w-64)
    out+=open(x,390,w,680)+shelf(x,720,w)+rack(x,w,i,718)+rack(x,w,i,1053)
    if(i===4)continue
    out+=open(x,1685,w,865)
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
        out+=shelf(x,1920,w)+shelf(x,2210,w)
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
        out+=shelf(x,1870,w)+shelf(x,2075,w)+bin(x+49,1868,502)+bin(x+49,2070,502)
        out+=seq(5,j=>box(x+75+j*98,j<3?2225:2160,36,j<3?280:345,j<3?'#eab47d':'#91b5b4',10))
        out+=seq(6,j=>box(x+40+j*98,2315,11,193,blue,4,blue))
      }
    }
  }
  const x=4960-microwave06.sides[1][3]
  out+=open(x,40,600,350)+bin(x+38,370,524)+open(x,390,600,540)+shelf(x,650,600)
  for(const y of [645,910])out+=seq(4,j=>jar(x+50+125*j,y,100+31*j,j))
  out+=open(x,1370,600,1180)
  for(const y of [1755,2150,2530])out+=shelf(x,y,600)+bin(x+48,y,504)
  return out
}

function kitchenSvg(viewBox,label,body){
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+viewBox+'" role="img" aria-label="'+esc(label)+'" font-family="Arial,sans-serif">'+body+'</svg>'
}

function kitchenCut({x,w,name,index}){
  if(x===microwave06.sides[0][0])return microwaveSection()
  // Вертикальная плоскость проходит через центр модуля, у зоны напитков — через приборы.
  const device=objects.find(o=>o.kind===(index===0?'coffee06':'kettle06'))
  const axis=index===0||index===1?(Math.max(x,device.box[0])+Math.min(x+w,device.box[3]))/2:x+w/2
  const parts=objects.filter(o=>o.room===4&&o.layer!=='custom'&&o.box[1]>=3300&&o.box[0]<=axis&&axis<o.box[3])
    .sort((a,b)=>a.box[2]-b.box[2])
  const labels={kTop:'Столешница',cab:'Шкаф',loft:'Антресоль',oven:'Духовка',dish:'ПММ',
    hob:'Панель',hood06:'Вытяжка',duct06:'Канал',vent:'Доступ к каналу',fridge:'Холодильник',
    kBase:index===5?'Тумба':name,kettle06:'Чайник',kGap:'Корзины ПММ',coffee06:'Кофемашина',tap:'Смеситель',sink:'Мойка'}
  let out=R(830,25,28,2555,'#d9dfe1',0,'none')+L('M60 2580H882',ink,6)
  const notes=[]
  for(const item of parts){
    const k=item.kind
    if(!labels[k])continue
    const [,y,z,,Y,Z]=item.box, a=y-3130, b=2580-Z, depth=Y-y, height=Z-z
    const fill=k==='kTop'||k==='loft'?wood:k==='cab'?paper:item.layer==='tech'?'#536877':
      k==='vent'||k==='duct06'?'#c2d4df':item.layer==='water'?'#abd1dc':'#b8d3c9'
    if(k==='tap'){
      out+=L(`M${a+depth-25} ${b+height}v-210q0-90-90-90H${a+15}v60`,'#4a7384',23)
    }else out+=R(a,b,depth,height,fill,k==='kettle06'?38:3,ink,4)
    if(k==='coffee06')out+=R(a,b+77,84,265,'#283b44',6,ink,4)+R(a,b+232,68,94,paper,9,ink,4)
    if(k==='kettle06')out+=R(a+42,b-5,depth-84,25,wood,6,ink,4)
    if(k==='cab'||k==='kBase'&&index!==5){
      const levels=k==='cab'?[340]:index===0?[185,390]:[235,525]
      for(const t of levels)out+=R(a+15,b+t,depth-30,15,'#ecbd85',0,ink,3)
    }
    if(k==='kGap'){
      out+=R(a+36,b+102,495,590,'#e5eeec',6,ink,4)
      for(const t of [315,663])out+=R(a+46,b+t,475,30,'#7daea9',4,ink,3)
    }
    if(k==='kBase'&&index===0)out+=R(a+55,b+485,400,280,'#eab47d',22,ink,5)
    if(k==='kBase'&&index===1)out+=R(a+46,b+125,480,43,wood,7,ink,4)
    if(k==='cab')out+=R(522,1100,16,10,'#ffce61',1,'#935c3f',3)
    if(k==='fridge')out+=L('M'+a+' 1790h'+depth,ink,6)
    if(k==='oven'||k==='dish'||k==='fridge')out+=R(a+12,b+18,29,height-36,'#dfe9e9',2,'none')
    if(k==='sink')out+=L('M480 1840v65q0 100 110 100H810','#497485',26)+
      L('M330 1680v95q0 65 65 65h195q65 0 65-65v-95',ink,5,'#d1e3e9')
    if(k==='hood06'||k==='duct06'||k==='vent')out+=L('M487 '+b+'v'+height+'M615 '+b+'v'+height,ink,5,'none','16 13')
    notes.push({x:a+depth,y:b+height/2,text:labels[k]+' · '+depth+' мм',z:Z})
  }
  // Разводим выноски тонких деталей, сохраняя фактические отметки.
  let last=-100
  for(const note of notes.sort((a,b)=>a.y-b.y)){
    const y=Math.max(note.y,last+185,110)
    out+=L('M'+note.x+' '+note.y+' L875 '+note.y+' L960 '+y+' H1010','#718691',4)+
      '<text x="1050" y="'+(y+18)+'" fill="#233849" font-size="65">'+esc(note.text)+'</text>'+
      '<text x="1050" y="'+(y+88)+'" fill="#506b78" font-size="53">верх +'+mm(note.z)+'</text>'
    last=y
  }
  const depth=parts.find(o=>o.box[2]===0).box
  const a=depth[1]-3130,d=depth[4]-depth[1]
  out+=L(`M${a} 2610v100m0-50h${d}m0-50v100`,ink,5)+T(a+d/2,2780,mm(d)+' мм',68,ink,600)
  return kitchenSvg('0 0 2180 2830','Разрез · '+name,out)
}

const kitchenPlanes=[
  ['Открывание',0,1350,'Условные вылеты дверец и ящиков. Открывайте технику по очереди.'],
  ['Тумбы',500,500,'Срез на высоте 500 мм. Глубина нижнего ряда и пенала 590 мм.'],
  ['Столешница',865,1190,'Уровень 865–1 190 мм. Видны мойка, плита и зона напитков.'],
  ['Навесные',1650,1650,'Срез на высоте 1 650 мм. Глубина обычного шкафа 340 мм, вытяжки 400 мм.'],
  ['Антресоли',2300,2300,'Срез на высоте 2 300 мм. Над вытяжкой проходит канал, над холодильником свободно.']
]
function kitchenTop(i){
  const [label,low,high]=kitchenPlanes[i]
  const section=objects.filter(o=>o.room===4&&o.layer!=='custom'&&o.box[4]>1330&&o.box[0]<4960)
    .sort((a,b)=>a.box[2]-b.box[2])
  let body=R(0,1260,4960,2700,'#fffdf9',0,'none')+L('M-20 1310V3980H4980V3320','#475866',40)
  for(const o of section){
    const parts=slice(o.parts,low,high)
    if(!parts.length)continue
    body+=symbol(o,parts)
    if(i>=3&&['cab','loft','vent'].includes(o.kind)){
      const [x,y,,X,Y]=o.box
      const name=o.kind==='vent'?'Канал':o.name.startsWith('Пенал')?'Пенал':o.name.split(' · ').at(-1)
      body+=T((x+X)/2,(y+Y)/2+27,name,Math.min(81,(X-x)/(name.length*.68)),ink,700)
    }
  }
  if(!i)body+=kitchenAccess(low,high)
  return kitchenSvg(i<2?'-100 1260 5160 2840':'-100 2310 5160 1790',label,body)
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
      'При вылете дверцы 600 мм до стола остаётся 440 мм. Проверьте возможность загрузки сбоку.'],
    ['Мойка','Доступ к сифону, кранам и выводам С3.','Сушка для посуды.','Запасные принадлежности.',
      'Мойка шириной 600 мм примыкает к стене. Проверить вырез и петли у стены по шаблону модели.'],
    ['Пенал СВЧ','Три ящика до опорной полки.','СВЧ на высоте 1 200 мм. Выше закрытый шкаф.','Для редко используемой посуды.',
      'Проём 564 × 400 мм. Боковины 18 мм, полка 20 мм. Резерв сзади 50 мм. Проверить нагрузку, вентиляцию и открывание по паспорту печи.'],
    ['Холодильник','Морозильное отделение условно внизу.','Полки холодильника.','Открыто до потолка, зазор 560 мм.',
      'До радиатора по эскизу 305 мм. Рядом миски шпица. Проверить подход, вентили и допустимое примыкание холодильника к пеналу.']
  ]
  return info[i>=0?i:x===microwave06.sides[0][0]?6:7]
}

function openKitchen(start='front'){
  const modules=kitchenModules()
  const tabs={front:'Фасад',storage:'Хранение',section:'Разрезы',plan:'Вид сверху',lighting:'Освещение'}
  const scenes={'Готовка':[100,100,100],'Кофе':[100,0,0],'Вечер':[20,0,20],'Выключить':[0,0,0]}
  let lights=[...scenes['Готовка']]
  let current=modules.findIndex(m=>m.index===1),plane=0,tab=start
  if(start==='storage')current=modules.findIndex(m=>m.index===3)
  const options=modules.map((m,i)=>'<option value="'+i+'">'+kitchenInfo(m)[0]+' · '+m.w+' мм</option>').join('')
  const bar=(values,key)=>values.map(([id,label])=>'<button type="button" data-'+key+'="'+id+'">'+label+'</button>').join('')
  const picker='<div class="kPicker"><button data-step="-1" aria-label="Предыдущая секция">‹</button>'+
    '<select aria-label="Секция гарнитура">'+options+'</select><button data-step="1" aria-label="Следующая секция">›</button></div>'
  dialog('Кухонный гарнитур',`<div class="kitchenStudy">
    <div class="kTabs" role="group" aria-label="Вид гарнитура">${bar(Object.entries(tabs),'kview')}</div>
    <div class="kBody">
      <div class="kBoard">
        <div class="kTools"><span></span><button data-enlarge aria-pressed="false">${icon('search')}<span>Увеличить</span></button></div>
        <div class="kPlanes" role="group" aria-label="Высотный срез">${bar(kitchenPlanes.map(([label],i)=>[i,label]),'plane')}</div>
        <div class="kScenes" role="group" aria-label="Сценарий освещения">${bar(Object.keys(scenes).map(key=>[key,key]),'scene')}</div>
        <div class="kViewport"><div class="kCanvas"></div></div>
        <p class="kHint"></p>
      </div>
      <div class="kSide">${picker}<div class="kNotes" aria-live="polite"></div></div>
    </div>
  </div>`)
  const root=modal.querySelector('.kitchenStudy')
  const el=s=>root.querySelector(s)
  const sheet=el('.kCanvas'),viewport=el('.kViewport'),choose=el('select')
  function enlarge(on){
    viewport.classList.toggle('enlarged',on)
    el('[data-enlarge]').setAttribute('aria-pressed',on)
    el('[data-enlarge] span').textContent=on?'Вписать':'Увеличить'
    if(!on)viewport.scrollTo(0,0)
    else{
      const m=modules[current]
      const part=tab==='section'||tab==='plan'||tab==='lighting' ? 0.5 : 1-(m.x+m.w/2)/4960
      viewport.scrollTo(sheet.clientWidth*part-viewport.clientWidth/2,(sheet.clientHeight-viewport.clientHeight)/2)
    }
  }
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
    for(const b of root.querySelectorAll('[data-kview]'))b.setAttribute('aria-pressed',b.dataset.kview===tab)
    for(const b of root.querySelectorAll('[data-plane]'))b.setAttribute('aria-pressed',+b.dataset.plane===plane)
    choose.value=current
    const lighting=tab==='lighting'
    el('.kScenes').hidden=!lighting
    el('.kPicker').hidden=top||lighting
    el('.kPlanes').hidden=!top
    el('.kTools>span').textContent=top?'На плане · окно слева':cut?'Сбоку · стена справа':'Из комнаты · окно справа'
    el('.kHint').textContent=top?kitchenPlanes[plane][3]:cut?'Глубины и отметки от пола в мм. Раскладка полок условная.':
      inside?'Выберите секцию на схеме. Полки и наполнение показаны условно.':'Выберите секцию на схеме или в списке. Размеры в мм.'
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
    if(top)sheet.innerHTML=kitchenTop(plane)
    else if(cut)sheet.innerHTML=kitchenCut(m)
    else{
      const hits=modules.map(({x,w},i)=>'<rect data-module="'+i+'" x="'+(4960-x-w+4)+'" y="36" width="'+(w-8)+'" height="2518" rx="12" class="'+(i===current?'chosen':'')+'"><title>'+kitchenInfo(modules[i])[0]+'</title></rect>').join('')
      sheet.innerHTML=kitchenSvg('-65 -55 5090 2930',tabs[tab]+' · вид из комнаты',(inside?kitchenInside(modules):kitchenFace())+hits)
    }
    const notes=el('.kNotes')
    if(top&&plane){
      const [title,rows,description]=[
        null,
        ['Нижний ряд',[['Глубина тумб',590],['Ширина пенала',600],['Модуль между приборами',300]],'Слева от духовки приборы и ножи, справа корзины для ПММ. Доски в тумбе у пенала.'],
        ['Рабочая поверхность',[['Длина','3 300'],['Глубина',615],['Высота',900],['Плита → мойка',910],['Чайник → плита',485]],'Для кофемашины и чайника нужны две розетки. Проверить свободный выход пара и доступ к баку.'],
        ['Глубина модулей',[['Обычный шкаф',340],['Вытяжка',400],['Пенал',590]],'Кружки над кофемашиной, тарелки над ПММ. Сушка над мойкой. Вытяжка по центру варочной панели.'],
        ['Верхний ряд',[['Высота модуля',350],['Глубина',560],['До потолка',40]],'Секция над вытяжкой оставлена под воздуховод. Съёмный фасад нужен для обслуживания. Над холодильником шкафа нет.']
      ][plane]
      notes.innerHTML='<h3>'+title+'</h3><dl class="kStats">'+rows.map(row=>stat(...row)).join('')+'</dl><p>'+description+'</p>'
    }else if(top){
      notes.innerHTML='<h3>Проходы</h3><dl class="kStats">'+stat('Стол → гарнитур',mm(3340-table06[0][4]))+
        stat('Рейки → гарнитур',810)+stat('Стол → стена',910)+'</dl><h3>С открытой дверцей</h3><dl class="kStats">'+
        stat('Духовка → стол',2790-table06[0][4])+stat('ПММ → стол',2740-table06[0][4])+stat('Корзина → стол',front06-470-table06[0][4])+stat('СВЧ → рейки',350)+
        '</dl><p>Вылеты условные. Проверьте зазоры по выбранной технике.</p>'
    }else{
      const fridge=m.name==='Холодильник'
      const stack='<dl class="kStack">'+line(fridge?'Над холодильником':'Антресоль',high)+line(m.index<0?'Средняя часть':'Навесной шкаф',middle)+line('Нижний ярус',bottom)+'</dl>'
      const metrics='<dl class="kStats">'+stat('Ширина',m.w)+stat('Глубина внизу',fridge?610:back06-front06)+
        (m.index<0?stat('Высота',fridge?'1 990':'2 510'):stat('Глубина сверху',m.index===2?400:340)+stat('Глубина антресоли',560))+'</dl>'
      notes.innerHTML=inside?stack:'<h3>'+name+'</h3>'+metrics+'<p>'+tip+'</p>'
      if(tab==='front')notes.innerHTML+='<dl class="kStats kOverall">'+stat('Длина столешницы','3 300')+stat('Высота от пола',900)+'</dl>'
      if(cut&&m.index===2)notes.innerHTML+='<p>Шкаф и антресоль отведены под канал вытяжки.</p>'
    }
  }
  choose.onchange=()=>{current=+choose.value;render();enlarge(false)}
  root.onclick=e=>{
    const button=e.target.closest('button,[data-module]')
    if(!button)return
    const d=button.dataset
    if('enlarge' in d)return enlarge(!viewport.classList.contains('enlarged'))
    if(d.scene){lights=[...scenes[d.scene]];return showLight()}
    if(d.lamp!==undefined){
      const i=+d.lamp
      lights[i]=lights[i]?0:100
      return showLight()
    }
    if(d.kview)tab=d.kview
    if(d.step)current=(current+Number(d.step)+modules.length)%modules.length
    if(d.plane!==undefined)plane=+d.plane
    if(d.module!==undefined)current=+d.module
    else enlarge(false)
    render()
  }
  render()
}
