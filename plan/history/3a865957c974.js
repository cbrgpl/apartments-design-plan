'use strict'

// Одинаковая траектория на плане, в альбоме и в окне маршрута.
function catPath(){
  return L('M2600 630H3030V160H8020M5130 160V838H6390V160','#fff9e8',40)+
    L('M2600 630H3030V160H8020M5130 160V838H6390V160','#a04e33',19,'none','50 32')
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

function catTower(plan){
  const box=n=>bounds(plan.find(o=>o.name===n).parts)
  const steps=['крыша домика','ступень 1','кормовая площадка','ступень 2','верхняя площадка'].map(n=>box('Кошка · '+n))
  const [x,y,,X,Y,Z]=box('Домик шпица у ТВ'),floor=2710,sea='#266c68',dark='#23444b',coral='#d57250'
  const label=(x,y,t,size=76)=>T(x,y,t,size,dark,650)
  const dog=L('M448 2340L453 2200Q460 2184 541 2262Q590 2244 651 2262Q729 2184 736 2200L740 2338L779 2410L750 2414L777 2465L741 2464Q698 2557 600 2568Q461 2541 438 2462L415 2465L438 2414L408 2410Z','#9e6035',7,'#e9a458')+
    L('M473 2240L523 2291L478 2325ZM712 2240L664 2291L710 2325Z','none',0,'#b66c43')+
    L('M463 2385Q493 2331 594 2421Q695 2331 725 2385Q712 2530 594 2540Q476 2530 463 2385','none',0,'#fff0ce')+
    [535,653].map(a=>C(a,2378,18,dark,'none')+C(a-5,2372,5,paper,'none')).join('')+
    R(565,2422,58,34,dark,17,'none')+L('M594 2455q-24 39-52 4M594 2455q24 39 52 4',dark,7)
  let art=R(0,0,3320,3010,'#fffaf1',60,'none')+R(90,160,1070,2550,'#f5ead8',20,'none')+
    label(610,110,'Из гостиной')+label(2360,110,'Сбоку · стена слева')+
    L('M65 2710H3260M65 160H3260','#a8957e',8)+
    R(335,floor-Z,X-x,Z,sea,54,dark,8)+R(405,2115,380,580,'#173c42',186,'none')+
    R(405,2350,380,318,'#173c42',6,'none')+dog+R(379,2548,432,99,coral,45,dark,9)+
    seq(3,i=>C(535+60*i,2053,14,wood,'none'))+
    R(329,579,36,1381,sea,12,dark,5)+R(369,596,68,1350,'#bf8550',20,'none')+
    seq(48,i=>L('M371 '+(615+27*i)+'l64 17','#f4d099',11))+
    R(1790+y,floor-Z,Y-y,Z,'#a5c9bd',30,dark,8)+
    R(1910,2020,550,635,'#cb955a',20,dark,6)+seq(19,i=>L('M1920 '+(2045+32*i)+'h529','#efc38d',12))+
    label(2185,2870,'700 мм')+label(592,2870,'520 мм')+
    R(840,540,355,38,wood,7,dark,5)+L('M850 384h252m-65-66 66 66-66 66',sea,15)
  for(const [i,[l,d,z,r,D,h]] of steps.entries()){
    const v=floor-h,f=i%2?sea:coral,u=1790+d
    art+=R(335+l-x,v,r-l,h-z,wood,12,dark,6)+R(335+l-x,v-10,r-l,17,f,7,'none')+
      R(u,v,D-d,h-z,wood,10,dark,6)+R(u,v-10,D-d,17,f,8,'none')+
      L('M'+(u+D-d)+' '+v+'H2830','#7d928e',5,'none','16 12')+label(3025,v+26,mm(h),83)
    if(i>0){
      const last=steps[i-1],prev=floor-last[5],from=1790+(last[1]+last[4])/2,to=1790+(d+D)/2
      art+=L(`M${from} ${prev-30}Q${from} ${v-160} ${to} ${v-40}`,coral,13,'none','24 14')+
        L(`M${to} ${v-40}l${i%2?62:-62} -22v50Z`,coral,5,coral)
    }
  }
  art+=catFig(598,375,1.28)+L('M355 535V464Q477 395 602 464T855 464V535Z',dark,8,sea)+
    R(685,1188,125,49,'#fff5db',18,dark,7)+[490,665].map(d=>R(1790+d,1188,125,49,'#fff5db',18,dark,7)).join('')+
    label(1145,1210,'× 2')+L('M835 1200H1030',dark,5)+label(3040,2960,'мм',62)
  return kitchenSvg('0 0 3320 3010','Маяк у ТВ. Фасад и подъём сбоку',art)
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
  return plan.filter(o=>o.layer==='pets'&&o.parts[0][2]===2132)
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
  art+=decks.map(o=>symbol(o,o.parts)).join('')+catPath()
  for(const [x,y,label] of [[2620,550,'Маяк'],[4430,0,'Рубка'],[6010,580,'Окно в полу'],[8020,0,'Лежанка']]){
    art+=L(`M${x} -374V${y+40}`,sea,9)+C(x,y+40,32,sea,paper,6)+T(x,-458,label,148,sea,700)
  }
  for(const [i,o] of decks.entries()){
    const [x,y,,X,Y]=bounds(o.parts)
    art+='<g data-deck="'+i+'" cursor="pointer"><title>'+esc(o.name)+'</title>'+
      R(x,y,X-x,Y-y,'transparent',18,o===active?'#aa3819':'none',30)+'</g>'
  }
  return kitchenSvg('2050 -810 6600 2530','Маршрут от телевизора до спальни. Вид сверху',art)
}

function openCats(){
  const decks=catDecks(objects)
  const tabs=[
    ['Маяк',catTower,'Башня у телевизора','Домик шпица у ТВ',
      'Шпиц отдыхает в нижней арке. На торце — сменный сизаль для кошки. С крыши она поочерёдно прыгает к стене и обратно. Две миски стоят у края, сбоку остаётся место для приземления.',
      'Первый прыжок 750 мм. Проверьте, легко ли кошке подняться и не достаёт ли шпиц до мисок с дивана.',[0,720]],
    ['Рубка',catCabin,'Укрытие над роутером','Кошка · рубка',
      'Два входа с торцов, внутри съёмный коврик. Через прозрачные иллюминаторы можно наблюдать за гостиной. Фасад снимается для уборки. До потолка над настилом 380 мм, отдельной крыши нет.',
      'Окно в полу на петле можно накрыть войлоком. У спальни — тихая лежанка с мягким бортиком.',[2132,2470]],
    ['Маршрут',catMap,'От ТВ до спальни','Кошка · окно в полу',
      'По прямой дорожке можно сразу дойти до лежанки. На развилке — петля с обзорным окном и выходом обратно к рубке. Жёлтым показаны плафоны над проходом, зелёным — открывание шкафа.',
      'Настил на высоте 2 170 мм. До открытых фасадов от лежанки в плане не менее 420 мм. Над проёмами запас 32 мм до низа моста. Проверить наличники.',[2132,2170]]
  ]
  dialog('Кошкин порт',`<div class="kitchenStudy catStudy">
    <div class="kTabs" role="group" aria-label="Зона кошки">${tabs.map(([title],i)=>'<button data-cat="'+i+'">'+title+'</button>').join('')}</div>
    <div class="kBody"><div class="kBoard">
      <div class="kTools"><span></span><div class="hallActions"><button data-export>SVG ↓</button><button data-enlarge aria-pressed="false">Увеличить</button></div></div>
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
    find('.kPicker').hidden=i!==2
    const chosen=i===2?decks[picker.value]:null
    const item=chosen||objects.find(o=>o.name===name)
    const [x,y,,X,Y,Z]=item.box
    for(const b of root.querySelectorAll('[data-cat]'))b.setAttribute('aria-pressed',+b.dataset.cat===i)
    find('.kTools>span').textContent=['Фасад и разрез','Вид из комнаты','Вид сверху'][i]
    find('.kCanvas').innerHTML=draw(objects,chosen)
    if(reset)fitCat()
    const sizeLabel=chosen?'Ш × Г':['Домик шпица','Настил рубки','Площадка с окном'][i]
    find('.kNotes').innerHTML='<h3>'+esc(chosen?item.name:title)+'</h3><p>'+esc(chosen?item.note:note)+'</p><dl class="kStats kOverall"><div><dt>'+
      sizeLabel+'</dt><dd>'+mm(X-x)+' × '+mm(Y-y)+'</dd></div><div><dt>'+
      (i?'Верх настила':'Крыша домика')+'</dt><dd>'+mm(i?Z:bounds(objects.find(o=>o.name==='Кошка · крыша домика').parts)[5])+' мм</dd></div></dl><p>'+check+'</p>'
    find('[data-export]').onclick=()=>downloadSVG(find('svg'),'4С-'+tabs[i][0]+'.svg')
    find('[data-locate]').onclick=()=>{
      modal.close()
      hidden.delete('pets')
      mode('pick');select(null);range(...levels)
      if(i===2&&!chosen){center=[5330,450];zoom=1.78;view()}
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
  show(0)
}
