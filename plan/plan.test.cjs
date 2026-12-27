const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {bounds,slice,gap,neighbors}=require('./geometry.js')
const data=readFileSync(__dirname+'/model.js','utf8')
const objects=JSON.parse(data.slice(data.indexOf('[')))
const find=name=>objects.find(o=>o.name===name)
const parts=name=>find(name).parts

for(const o of objects){
  for(const p of o.parts){
    assert.equal(p.length,6)
    assert(p.every(Number.isInteger) && p[2]>=0 && p[5]<=2700,o.name)
    assert(p[0]<p[3] && p[1]<p[4] && p[2]<p[5],o.name)
  }
}
const tray=parts('Шпиц • лоток 1')
assert.equal(gap(tray,parts('Шпиц • лоток 2')).flat,32)
const shelf=parts('Дно шкафа')
assert.equal(gap(tray,shelf).flat,0)
assert.equal(gap(shelf,tray).rise,607)
assert.equal(gap(tray,shelf).spatial,607)
assert.equal(slice(tray,650,680).length,0)
assert.equal(slice(shelf,660,660).length,1)
assert.equal(slice(parts('Галерея над дверями'),0,1350).length,0)
assert.equal(gap(parts('Галерея над дверями'),parts('Галерея над зеркалом')).flat,360)
assert.equal(gap(parts('Кровать 160 × 200'),parts('Комод')).flat,610)
assert.equal(neighbors(find('Кровать 160 × 200'),objects,0,1350)['Справа'].distance,920)
const sofa=parts('Угловой диван'),test=[[1900,1110,0,2000,1220,300]]
assert.equal(gap([bounds(sofa)],test).flat,0)
assert.equal(gap(sofa,test).flat,230)
assert.equal(gap([[0,0,0,100,100,200]],[[400,500,200,620,520,220]]).flat,500)
console.log(objects.length+' объектов · проверены габариты, диапазон высот и расстояния')

// SVG 03 · предложения проверяются отдельно от неизменённой выгрузки.
const {storagePlan,layout04,layout05}=require('./proposal.js')
const draft=storagePlan(objects)
const item=name=>draft.find(o=>o.name===name)
const envelope=name=>bounds(item(name).parts)
const size=name=>{
  const b=envelope(name)
  return b.slice(3).map((v,i)=>v-b[i])
}
const dogs=draft.filter(o=>o.kind==='tray')
assert.deepEqual(dogs.map(o=>o.room).sort(),[2,3])
for(const o of dogs)assert.deepEqual(size(o.name).slice(0,2).sort(),[400,600])
assert(!item('Домик шпица') && !item('Кошкин дом') && !item('Шкаф · Офис'))
assert.deepEqual(size('Шаровой лоток кошки'),[600,600,650])
assert.deepEqual(size('Большой входной коврик'),[900,1100,10])
assert.deepEqual(size('Шкаф-купе · офис'),[620,1280,2700])
assert.deepEqual(size('Туалетный столик'),[820,405,760])
assert.deepEqual(size('Место пылесоса'),[300,300,1500])
assert.deepEqual(size('Вертикальный пылесос').slice(0,2),[250,250])
assert.deepEqual(size('Душевой поддон'),[850,850,52])
for(const n of [1,2])assert.deepEqual(size('Полка в коробе '+n),[540,130,340])
assert.equal(gap(item('Кровать 160 × 200').parts,item('Высокий комод').parts).flat,610)
assert.equal(gap(item('Станция робота').parts,item('Шкаф над роботом').parts).rise,508)
assert.equal(gap(item('Шаровой лоток кошки').parts,item('Встроенный шкаф · штанга').parts).rise,150)
assert.equal(gap(item('Встроенный шкаф · полки').parts,item('Большой входной коврик').parts).flat,30)
const embedded=[
  ['Скрытый блок душа','Короб · скрытый смеситель'],
  ['Короб · от С2 за унитазом','Люк к С2'],
  ['Вертикальный пылесос','Место пылесоса']
]
function checkIntersections(items){
for(const o of items.filter(o=>o.proposed))for(const other of items){
  if(o===other||embedded.some(pair=>pair.includes(o.name)&&pair.includes(other.name)))continue
  for(const a of o.parts)for(const b of other.parts){
    assert(![0,1,2].every(i=>a[i]<b[i+3]&&b[i]<a[i+3]),o.name+' / '+other.name)
  }
}
}
checkIntersections(draft)
console.log('SVG 03 · '+draft.length+' элементов, размеры и пересечения проверены')

const next=layout04(draft)
checkIntersections(next)
const r4=name=>next.find(o=>o.name===name).parts
const box=name=>bounds(r4(name))
const span=(a,b)=>gap(r4(a),r4(b))
assert.equal(box('Системный блок')[2],box('Рабочий стол · Кабинет')[5])
assert.equal(span('Системный блок','Настенная полка · Кабинет').rise,310)
assert.equal(span('Боковые рейки · стол и диван','Угловой диван').flat,25)
assert.equal(span('Боковые рейки · стол и диван','Обеденный стол').flat,25)
assert.equal(span('Стена · К гостиной','Обеденный стол').flat,860)
assert.equal(span('Реечная перегородка','Столешница кухни').flat,810)
assert.equal(box('Проём · Кабинет')[0]-box('Шаровой лоток кошки')[3],100)
assert.equal(span('Проём · Кабинет','Шаровой лоток кошки').flat,Math.hypot(100,190))
assert.equal(span('Телевизор 85″','Кошка · старт над лотком').rise,50)
assert.equal(span('Шаровой лоток кошки','Кошка · старт над лотком').rise,70)
assert.equal(next.filter(o=>o.kind==='catBowl').length,2)
for(const bowl of next.filter(o=>o.kind==='catBowl')){
  assert.equal(bowl.parts[0][2],1470)
  assert.equal(span('Кошка · кормовая площадка',bowl.name).spatial,0)
}
const walk=['Кошка · верхняя площадка','Мост · поворот у ТВ','Мост · над входом в кабинет','Мост · к галерее коридора','Галерея над дверями']
for(const [i,name] of walk.entries()){
  assert.equal(box(name)[5],2170)
  if(i)assert.equal(span(name,walk[i-1]).spatial,0)
}
assert.equal(box('Встроенный шкаф · бельё')[0],6910)
assert.equal(box('Встроенный шкаф · одежда')[3],8295)
assert.equal(box('Встроенный шкаф · одежда')[2],0)
assert.equal(span('Встроенный шкаф · одежда','Проём · Санузел').flat,60)
assert.equal(span('Раковина','Проём · Санузел').flat,1260)
assert.equal(span('Раковина','Раздвижное стекло душа').flat,40)
assert.equal(box('Шаровой лоток кошки')[0],2240)
assert.equal(envelope('Шаровой лоток кошки')[0],7655)
console.log('SVG 04 · '+next.length+' элементов, путь кошки, габариты и проходы проверены')

const ceilingPlan=layout05(next)
checkIntersections(ceilingPlan)
for(const o of ceilingPlan)for(const a of o.parts){
  assert(a[2]<a[5],o.name)
  if(o.layer!=='walls'&&o.kind!=='pipe'&&o.room!==10)assert(a[5]<=2550,o.name)
}
const zone=n=>ceilingPlan.find(o=>o.name===n).parts
assert.equal(gap(zone('С3 · арка у входа'),zone('С3 • Прихожая у кухни')).flat,54)
assert.equal(bounds(zone('Антресоль · ниша'))[5],2550)
assert.equal(bounds(zone('Плафон 1'))[2],2474)
assert.equal(2550-bounds(zone('Мост · над входом в кабинет'))[5],380)
console.log('SVG 05 · ниша, потолок и габариты проверены')

// SVG 06. Робот на базе и съёмные панели занимают место в своих корпусах.
embedded.push(['Робот-пылесос','Станция робота'],
  ['Короб · от С2 за унитазом','Панель за унитазом'],['Короб · за душем','Скрытый блок душа'],['Короб · боковые ниши','Ревизия под раковиной'])
const {layout06,layout06Base,kitchen06}=require('./proposal.js')
const original=JSON.stringify(ceilingPlan)
for(const open of [false,true]){
  const plan=layout06(ceilingPlan,open)
  checkIntersections(plan)
  const part=n=>plan.find(o=>o.name===n).parts
  const distance=(a,b)=>gap(part(a),part(b))
  const extent=n=>bounds(part(n))
  for(const o of plan.filter(o=>o.proposed))for(const p of o.parts){
    assert(p.every(Number.isInteger)&&p[2]>=0&&p[5]<=2550 && [0,1,2].every(i=>p[i]<p[i+3]),o.name)
  }
  assert.equal(extent('Шкаф · Кабинет')[0],1195)
  assert.equal(extent('Шкаф · Кабинет')[4],-120)
  assert.equal(distance('Шкаф · Кабинет','Проём · Кабинет').flat,220)
  assert.equal(distance('Кровать 160 × 200','Телевизор 65″ · спальня').flat,830)
  const bed='Кровать 160 × 200',linen='Шкаф для белья · спальня'
  assert.equal(distance(bed,linen).flat,650)
  assert.equal(distance(bed,'Окно спальни').flat,590)
  assert.deepEqual(extent('Туалетный столик'),[9360,-535,0,10180,-130,760])
  assert.equal(distance('Антресоль · спальня','Зеркало столика').rise,120)
  // Сектор внутреннего открывания с петлёй на правом косяке.
  const [jamb,hingeY,,hingeX]=extent('Проём · Спальня')
  for(const o of plan.filter(o=>o.room===1))for(const [x,y,z,X,Y] of o.parts){
    if(x>=hingeX||z>=2100)continue
    assert(Math.hypot(Math.max(0,hingeX-X),hingeY-Y)>=hingeX-jamb,o.name)
  }
  assert.equal(plan.find(o=>o.name==='Проём · Постирочная').kind,'passage')
  assert(!plan.some(o=>o.room===6&&['hatch','reserve'].includes(o.kind)))
  assert.equal(distance('Шкаф над машиной','Рабочая поверхность').rise,455)
  assert.deepEqual(extent('Шкаф для ухода за кошкой'),[5090,1120,1020,5710,1460,2490])
  assert.deepEqual(extent('Шпиц • лоток 1'),[1230,-2630,0,1630,-2030,43])
  assert.deepEqual(extent('Шпиц • лоток 2'),[5135,-540,0,5735,-140,43])
  const trolley='Выкатная секция пылесоса',vac='Вертикальный пылесос'
  assert.equal(part(trolley)[2][2]-extent(vac)[5],50)
  // Отдельно проверяем выкат модуля влево, выезд наружу, подход к С1,
  // сектор люка, выдвинутый пуф и подход к окну.
  for(const [area,skip] of [
    [[5670,1770,0,6330,2070,1740],[trolley,vac]],
    [[5670,1770,0,5970,2540,1740],[trolley,vac,'Проём · Постирочная','Большой входной коврик']],
    [[6010,1760,0,6640,2080,2100],[trolley,vac]],
    [[5080,1225,0,6230,1655,850],[]],
    [[9590,-945,0,9950,-150,440],['Пуф у зеркала']],
    [[7575,-3280,10,9580,-2690,2000],[]]
  ])for(const o of plan)if(!skip.includes(o.name))for(const b of o.parts)
    assert(![0,1,2].every(i=>area[i]<b[i+3]&&b[i]<area[i+3]),o.name+' / '+area)
  const platform='Платформа лотка',sphere='Шаровой лоток кошки',linenBay='Встроенный шкаф · бельё'
  const [leftBay,rightBay,rearBay,litterShelf]=part('Ниша для лотка')
  const [x,y,,X,Y]=extent(platform)
  assert.deepEqual(extent(platform),[6945,1285,0,7565,1905,30])
  assert.deepEqual(extent(sphere),[6955,1295,30,7555,1895,680])
  assert.equal(plan.find(o=>o.name===sphere).kind,'sphere')
  for(const name of [platform,sphere,'Ниша для лотка',linenBay])
    assert.deepEqual(plan.filter(o=>o.name===name).map(o=>o.room),[8])
  assert.deepEqual(extent(linenBay),[6910,1250,938,7600,1940,2110])
  assert.deepEqual(litterShelf,[leftBay[3],leftBay[1],772,rightBay[0],leftBay[1]+300,788])
  assert.equal(gap([litterShelf],part(linenBay)).rise,150)
  assert.equal(gap([litterShelf],part(sphere)).rise,92)
  assert.deepEqual([x-leftBay[3],rightBay[0]-X,rearBay[1]-Y],[18,18,19])
  const end=extent(linenBay)[1]-(Y-y)
  assert.deepEqual([end,y-end],[630,655])
  const [doorX,doorY,,,doorEnd]=extent('Проём · Санузел')
  const toDoor=t=>Math.hypot(doorX-X,t-doorY)
  assert(toDoor(y)>doorEnd-doorY && toDoor(end)<doorEnd-doorY)
  for(const o of plan)if(o.name!==sphere&&o.name!==platform)
    assert(gap([[x,end,0,X,Y,680]],o.parts).spatial>0,o.name)
  const dock=extent('Станция робота'),pipe='С3 • Прихожая у кухни'
  assert.deepEqual(dock.slice(3).map((v,i)=>v-dock[i]),[450,500,400])
  assert.equal(plan.filter(o=>o.kind==='dock').length,1)
  assert.equal(plan.filter(o=>o.kind==='robot').length,1)
  assert.equal(distance('Станция робота',pipe).flat,60)
  const bot=extent('Робот-пылесос')
  assert.equal(bot[3]-bot[0],344)
  assert.equal(extent('Большой входной коврик')[0]-bot[3],163)
  assert.equal(dock[1]-extent('Проём · Постирочная')[4],1190)
  const personal=extent('С3 · ящик для мелочей'),kit=extent('Ящик для робота')
  assert.deepEqual(kit,[5080,3360,730,5780,3756,920])
  assert.deepEqual(personal,[5080,3360,920,5780,3756,1120])
  assert.deepEqual(extent('С3 · полка для ключей'),[5080,3360,1120,5780,3756,1136])
  assert(!plan.some(o=>o.name==='С3 · крючки'))
  const shelves=part('С3 · полки справа')
  assert.equal(shelves.length,2)
  const [first,second]=shelves
  const niche=part('С3 · ниша у входа')
  assert.deepEqual(extent('С3 · ниша у входа'),[5080,3360,1136,5780,3756,2110])
  assert.deepEqual(extent('С3 · подсветка'),[5130,3410,2070,5730,3426,2080])
  assert.equal(distance('Полка для шапок и мелочей','С3 · подсветка').rise,210)
  for(const board of shelves){
    assert.equal(board[0],niche[0][3])
    assert.deepEqual([board[3]-board[0],board[4]-board[1],board[5]-board[2]],[120,380,16])
    assert.equal(niche[1][0]-board[3],548)
  }
  assert.deepEqual([first[2]-extent('С3 · полка для ключей')[5],second[2]-first[5],extent('Полка для шапок и мелочей')[2]-second[5]],[228,224,224])
  assert.equal(distance('С3 · полки справа',pipe).flat,70)
  assert.equal(distance('Станция робота','Ящик для робота').rise,330)
  assert.equal(distance('Розетка станции','Ящик для робота').rise,135)
  assert.equal(extent(pipe)[1]-extent('С3 · съёмный экран')[4],434)
  assert.equal(distance('Станция робота','С3 · ящик для мелочей').rise,520)
  assert.equal(distance('С3 · кассета · мелочи',pipe).flat,30)
  assert.equal(distance('Станция робота','С3 · съёмная щека').flat,24)
  assert.equal(distance('Станция робота','С3 · боковина ниши').flat,24)
  assert.equal(distance('Трубка домофона','Проём · Постирочная').flat,510)
  assert(!plan.some(o=>o.room===9&&/пуф/i.test(o.name)))
  assert(!plan.some(o=>o.room===9&&o.kind==='entryMirror'))
  const coats='Встроенный шкаф · верхняя одежда'
  assert.deepEqual(extent(coats),[5780,3360,680,6770,3940,2110])
  assert.equal(part(coats).length,3)
  const coatMat=extent('Коврик под верхней одеждой')
  assert.deepEqual(coatMat,[5787,3367,part(coats)[1][5],6747,3917,701])
  assert.deepEqual(extent('Штанга для верхней одежды'),[5780,3635,1965,6754,3665,1995])
  assert.equal(extent('Обувница · ящик ухода')[5],extent(coats)[2])
  assert.equal(extent('Обувница · полка над сушкой')[5],extent(coats)[2])
  assert(!plan.some(o=>o.name==='Цоколь обувницы'))
  assert.deepEqual(extent('Подложка · полка 1'),[5780,3360,0,6230,3860,5])
  assert.equal(extent('Обувница · полка 2')[2]-extent('Подложка · полка 1')[5],304)
  assert.deepEqual(extent('Правая опора шкафа'),[5080,3360,0,5096,3756,730])
  assert.equal(distance('Правая опора шкафа',pipe).flat,54)
  assert.equal(extent('Правая опора шкафа')[5],kit[2])
  assert.equal(extent('Правая опора шкафа')[3],extent('С3 · съёмный экран')[0])
  assert.equal(extent('Обувница · ящик ухода')[2],569)
  assert.equal(extent('Обувница · ящик ухода')[5]-extent('Обувница · ящик ухода')[2],111)
  assert.equal(extent('Полка для шапок и мелочей')[5],1860)
  assert.equal(plan.filter(o=>o.kind==='shoeDrawer').length,1)
  assert.equal(plan.filter(o=>o.kind==='shoeShelf').length,2)
  const openShelves=['Обувница · полка 2','Обувница · полка над сушкой']
  for(const [i,name] of openShelves.entries()){
    const [board,back]=part(name)
    assert.equal(part(name).length,2)
    assert.equal(board[3]-board[0],i===1?508:450)
    assert.equal(back[5]-board[5],[244,304][i])
  }
  assert.equal(part(coats).filter(p=>p[5]-p[2]===16).length,1)
  assert.equal(part('Антресоль · прихожая')[1][2],extent(coats)[5])
  assert.equal(part(coats)[0][0]-part(coats)[1][0],974)
  assert.equal(part(coats)[0][5]-part(coats)[1][5],1414)
  for(const name of [...openShelves,coats,'Антресоль · прихожая','С3 · большой ящик для мелочей','Обувница · полка над сушкой','С3 · ниша у входа','С3 · полка для ключей','Ящик для робота','С3 · ящик для мелочей','Полка для шапок и мелочей',...plan.filter(o=>o.kind==='shoeDrawer').map(o=>o.name)]){
    const boards=part(name)
    for(const [i,b] of boards.entries()){
      assert.equal(Math.min(b[3]-b[0],b[4]-b[1],b[5]-b[2]),16,name)
      for(const a of boards.slice(i+1))assert(![0,1,2].every(j=>a[j]<b[j+3]&&b[j]<a[j+3]),name)
    }
  }
  // В каждом вертикальном сечении учитываем общую плиту только один раз.
  const panels=plan.filter(o=>o.room===9&&o.layer==='furn'&&!['shoeTray','dock','robot','rail'].includes(o.kind))
  const at=(x,y)=>panels.flatMap(o=>o.parts).filter(([a,b,,A,B])=>a<=x&&x<A&&b<=y&&y<B)
  for(const x of [5900,6500]){
    const levels=at(x,3500).filter(b=>b[5]-b[2]===16).map(b=>b[2]).sort((a,b)=>a-b)
    assert.deepEqual(levels,x===5900?[309,569,680,2110,2494]:[360,680,2110,2494])
  }
  for(const h of [200,470,640,1200,2300]){
    const walls=panels.flatMap(o=>o.parts).filter(([x,y,z,X,Y,Z])=>y<=3500&&3500<Y&&z<=h&&h<Z&&X-x===16)
    assert.equal(walls.filter(b=>b[0]>=5764&&b[0]<=5780).length,1)
    if(h<569)assert.equal(walls.filter(b=>b[0]>=6214&&b[0]<=6230).length,1)
  }
  const loads=plan.filter(o=>o.kind==='shoeLoad')
  assert.equal(loads.length,4)
  const dryer='Подложка · сушка', outlet=extent('Розетки для сушилок · 2 шт.')
  assert.equal(outlet[3],part('Ниша сушки · боковины')[1][0])
  assert.equal((outlet[2]+outlet[5])/2,310)
  const shelfBottom=extent('Обувница · полка над сушкой')[2]
  assert.equal(shelfBottom,360)
  assert.equal(part('Обувница · полка над сушкой')[1][1]-3360,350)
  for(const name of ['Ящик для робота','С3 · ящик для мелочей']){
    const [left,right,base,back,l,r,face,inner]=part(name)
    assert.deepEqual([l[0]-left[3],right[0]-r[3]],[15,15])
    assert.equal(r[0]-l[3],606)
    assert.equal(inner[1],face[4])
    assert.deepEqual([inner[0],inner[3]],[l[3],r[0]])
    assert.equal(back[1]-inner[4],330)
    assert.equal(back[5]-base[5],name==='Ящик для робота'?158:168)
    assert.deepEqual([face[3]-face[0],base[3]-base[0],base[4]-base[1],back[4]-face[1],right[4]-back[4]],[668,638,362,378,18])
  }
  const care=part('Обувница · ящик ухода')
  assert.deepEqual([care[2][0]-5780,6230-care[3][3],care[3][0]-care[2][3]],[15,15,388])
  const [bottom,careBack,sideL,sideR,facade,front]=care
  assert.equal(care.length,6)
  assert.equal(facade[4],front[1])
  assert.equal(front[4]+500,careBack[1])
  assert.deepEqual([sideL[3],sideR[0]],[front[0],front[3]])
  assert.deepEqual([bottom[3]-bottom[0],bottom[4]-bottom[1],careBack[5]-bottom[2]],[420,532,95])
  assert.deepEqual([facade[3]-facade[0],careBack[4]-facade[1],facade[5]-facade[2]],[450,548,111])
  assert.equal(careBack[5]-bottom[5],79)
  assert.equal(shelfBottom-outlet[5],10)
  assert.equal(shelfBottom-extent(dryer)[5],330)
  assert.deepEqual(extent('Антресоль · прихожая'),[5780,3360,2110,6770,3940,2510])
  assert.deepEqual(extent('С3 · большой ящик для мелочей'),[5080,3360,2110,5780,3756,2510])
  assert(!plan.some(o=>o.name.includes('сезонный ярус')))
  assert.equal(extent(dryer)[3]-extent(dryer)[0],490)
  for(const load of loads){
    const shell=part(load.name.replace(' · обувь',''))
    const [left,right,base,top,back]=shell
    assert.equal(load.parts.length,4)
    for(const [j,shoe] of load.parts.entries()){
      const [x,y,z,X,Y,Z]=shoe
      assert.deepEqual([X-x,Y-y].sort((a,b)=>a-b),[115,320])
      if(load.name===dryer+' · обувь'){
        assert.equal(z,left[5])
        assert(x>=left[0]+5&&X<=left[3]-5&&y>=left[1]+5&&Y<=left[4]-5&&Z<outlet[2])
      }else{
        assert.equal(z,left[5])
        const top=right?right[5]:extent('Обувница · полка 2')[2]
        assert(x>=left[0]&&X<=left[3]&&y>=left[1]&&Y<=left[4]&&Z<=top)
      }
      for(const other of load.parts.slice(j+1))assert(gap([shoe],[other]).flat>0)
    }
  }
  // Выкат станции, поворот робота, ревизия, проход и доступ к одежде проверяются по отдельности.
  const freeEntry=[
    [[kit[0],kit[1]-350,kit[2],kit[3],kit[1],kit[5]],[]],
    [[personal[0],personal[1]-350,personal[2],personal[3],personal[1],personal[5]],[]],
    [[5290,2700,0,5740,3390,400],['Робот-пылесос']],
    [[4510,2500,0,5715,2910,110],[]],
    [[5096,3320,0,5250,3810,730],['С3 · съёмный экран']],
    [[5210,2200,0,6010,3000,2100],['Большой входной коврик']],
    [[5780,3360,coatMat[5],6754,3924,1965],[]],
    [[5780,2820,569,6230,3360,680],[]],
    [[5080,2330,10,6790,3330,2100],[]]]
  for(const [box,exceptions] of freeEntry)for(const o of plan){
    if(exceptions.includes(o.name))continue
    for(const p of o.parts)assert(![0,1,2].every(i=>box[i]<p[i+3]&&p[i]<box[i+3]),o.name+' / '+box)
  }
  const table=extent('Обеденный стол'),laundryWall=extent('Стена · К гостиной')
  assert.deepEqual(table,[4260,1000,0,4960,2200,900])
  assert.deepEqual([table[3],table[1],table[4]],[laundryWall[0],laundryWall[1],laundryWall[4]])
  for(const n of [1,2]){
    const light=extent('Подвес '+n),stool=extent('Табурет '+n)
    assert.equal((light[1]+light[4])/2,table[1]+300+600*(n-1))
    assert.equal(light[1]+light[4],stool[1]+stool[4])
    assert.equal(light[0]+light[3],table[0]+table[3])
    assert.equal(table[0]-stool[3],20)
  }
  assert.equal(distance('Диван · правое место','Табурет 2').flat,1110)
  const back=extent(open?'Диван · задний борт':'Диван · правое место')[4]
  assert.equal(extent('Столешница кухни')[1]-back,910)
  assert.equal(extent('Холодильник')[1]-back,890)
  assert.equal(distance('Диван · правое место','Обеденный стол').flat,1510)
  for(const o of plan.filter(o=>o.room===4))
    assert.doesNotMatch(o.name+' '+o.note,/реечн|рейк|реек|обвязк|панели за диваном|панель со стороны стола|перемычка над просветом/i)
  const older=layout06Base(ceilingPlan,open)
  for(const o of plan.filter(o=>o.name==='Ковёр у дивана' || o.name.startsWith('Диван ·'))){
    const old=bounds(older.find(t=>t.name===o.name).parts)
    assert.equal(bounds(o.parts)[0],old[0]-250)
  }
  const seat=open?'Диван · двое лёжа':'Диван · два выкатных модуля'
  assert.equal(distance(seat,'Радиатор у гостиной').flat,495)
  assert.equal(distance('Духовой шкаф','Посудомойка').flat,300)
  const hood=extent('Вытяжка'),hob=extent('Варочная панель')
  assert.equal(hood[3]-hood[0],600)
  assert.equal(hood[0]+hood[3],hob[0]+hob[3])
  assert.equal(hood[2]-hob[5],654)
  const slab=extent('Столешница кухни')
  assert.deepEqual([hob[1]-slab[1],slab[4]-hob[4]],[45,45])
  assert.equal(extent('Верх · Сушка')[1]-hood[1],40)
  assert.equal(extent('Шкаф вытяжки · резерв воздуховода')[2],hood[5])
  assert.deepEqual(extent('Шкаф вытяжки · резерв воздуховода'),[2860,3600,1870,3460,3960,2550])
  assert.deepEqual(extent('Столешница кухни'),[1660,3360,865,4960,3960,900])
  assert(!plan.some(o=>o.room===4&&(o.kind==='loft'||o.kind==='vent'||/антресоль/i.test(o.name))))
  const hung=plan.filter(o=>o.room===4&&o.name.startsWith('Верх · '))
  assert.equal(hung.length,5)
  for(const module of hung){
    const [x,y,z,X,Y,Z]=extent(module.name)
    assert.deepEqual([y,z,Y,Z],[3600,1480,3960,2550])
    assert.equal(Y-y,360)
  }
  assert.equal(distance('Посудомойка','Тумба под мойкой').flat,0)
  assert.equal(distance('Варочная панель','Кухонная мойка').flat,910)
  assert.equal(distance('Обеденный стол','Столешница кухни').flat,1160)
  assert.equal(distance('Коврик под мисками','Холодильник').flat,10)
  const microwave='Микроволновая печь · СВЧ'
  const [body,face]=part(microwave)
  const [left,right,...rest]=part('Пенал СВЧ · корпус')
  const cap=rest.at(-1)
  assert.equal(rest[0][1],face[4])
  assert.equal(rest[1][1],face[4])
  const shelf=extent('Опорная полка СВЧ')
  assert.equal(body[2],shelf[5])
  assert.equal(shelf[5],1200)
  assert(body[0]>=shelf[0]&&body[3]<=shelf[3]&&body[1]>=shelf[1]&&body[4]<=shelf[4])
  assert.deepEqual([shelf[0],shelf[3]],[left[3],right[0]])
  assert.deepEqual([right[0]-left[3],cap[2]-shelf[5]],[564,400])
  assert.equal(face[4],body[1])
  assert.equal(body[4]-body[1],450)
  const drawers=extent('Пенал · нижние ящики')
  const counterUnit=extent('01 · Хранение')
  for(const box of [left,right,drawers,extent('Пенал · верхний шкаф')])
    assert.deepEqual([box[1],box[4]],[3360,3960])
  assert.equal(face[1],extent('Столешница кухни')[1])
  assert.equal(shelf[1],face[1])
  assert.equal(drawers[4]-shelf[4],50)
  assert.equal(counterUnit[1]-face[1],40)
  assert.equal(drawers[1]-450-back,460)
  assert.equal(face[1]-480-back,430)
  assert.equal(distance('Кофемашина','Верх · Кружки').rise,173)
  assert.equal(extent('Верх · Тарелки')[0],extent('Посудомойка')[0])
  assert.equal(kitchen06[0][2],'Хранение')
  assert.match(plan.find(o=>o.name==='02 · Рабочие ящики').note,/вилки и ложки/)
  assert.equal(right[3],extent('01 · Хранение')[0])
  assert.equal(extent('Пенал · нижние ящики')[5],shelf[2])
  assert.equal(extent('Пенал · верхний шкаф')[2],cap[5])
  assert.equal(extent('Пенал · верхний шкаф')[5],2550)
  for(const n of ['Кофемашина','Чайник']){
    const [x,y,z,X,Y]=extent(n)
    assert.equal(z,extent('Столешница кухни')[5])
    assert(x>=1660&&y>=3340&&X<=2870&&Y<=3955)
  }
  assert.equal(distance('Чайник','Кофемашина').flat,60)
  assert.equal(distance('Чайник','Варочная панель').flat,485)
  assert.equal(distance('Пенал СВЧ · корпус','Кофемашина').flat,50)
  assert(extent('Кофемашина')[3]<extent('Чайник')[0])
  for(const name of ['Тумба под мойкой','Верх · Сушка','Кухонная мойка','Посудомойка','Духовой шкаф','Пенал СВЧ · корпус'])
    assert.equal(extent(name)[3]-extent(name)[0],600,name)
  const names=['01 · Хранение','02 · Рабочие ящики','Духовой шкаф','04 · Для ПММ','Посудомойка','Тумба под мойкой']
  const fridge=extent('Холодильник'), wall=extent('Стена · У кухни')[0]
  assert.deepEqual(fridge,[460,3340,0,1060,3950,1990])
  assert.equal(fridge[3],left[0])
  assert.equal(distance('Радиатор у кухни','Холодильник').flat,305)
  assert.equal(wall-right[3],3300)
  for(const n of [1,2]){
    const bowl=extent('Миска шпица '+n),mat=extent('Коврик под мисками')
    assert(bowl[0]>=mat[0]&&bowl[3]<=mat[3]&&bowl[1]>=mat[1]&&bowl[4]<=mat[4])
  }
  assert.equal(extent('Тумба под мойкой')[0],extent('Кухонная мойка')[0])
  assert(!plan.some(o=>o.name==='Добор у стены'||o.name==='Антресоль над холодильником'))
  const sink=extent('Кухонная мойка'), tap=extent('Смеситель кухни')
  assert.equal(sink[0]+sink[3],tap[0]+tap[3])
  let edge=right[3]
  kitchen06.forEach(([x,w],i)=>{
    assert.equal(x,edge)
    assert.deepEqual(extent(names[i]),[2,4].includes(i)?[x,3360,0,x+w,3950,865]:[x,3400,0,x+w,3960,865])
    edge+=w
  })
  assert.equal(edge,wall)
  for(const n of ['Кухонная мойка','Столешница кухни','Верх · Сушка'])
    assert.equal(extent(n)[3],wall,n)
  // Расстояния до торца стола в плане, в том числе по диагонали.
  const cargo=extent('04 · Для ПММ')
  assert.equal(cargo[3]-cargo[0]-2*18,264)
  const basket=[cargo[0],cargo[1]-470,0,cargo[3],cargo[1],cargo[5]]
  assert.equal(Math.round(gap([basket],part('Обеденный стол')).flat),885)
  const strips=plan.filter(o=>o.kind==='workLight')
  assert.deepEqual(strips.map(o=>o.parts[0][3]-o.parts[0][0]),[1200,1500])
  for(const strip of strips){
    const [x,y,z,X,Y,Z]=strip.parts[0]
    assert.equal(strip.layer,'light')
    assert.equal((y+Y)/2,3650)
    assert.deepEqual([z,Z],[1470,1480])
    assert(X<=hood[0]||x>=hood[3])
  }
  assert.equal(distance('Кофемашина','Подсветка · Напитки').rise,163)
  const ovenDoor=[2860,2810,0,3460,3360,700],dishDoor=[3760,2760,0,4360,3360,750]
  assert.equal(Math.round(gap([ovenDoor],part('Обеденный стол')).flat),1006)
  assert.equal(gap([dishDoor],part('Обеденный стол')).flat,560)
  assert.equal(Math.round(gap([ovenDoor],part(open?'Диван · задний борт':'Диван · правое место')).flat),376)
  for(const box of [[fridge[0],fridge[1],fridge[5],fridge[3],fridge[4],2550],
    [460,2740,0,1060,3340,1990],[drawers[0],drawers[1]-450,0,drawers[3],drawers[1],drawers[5]],[face[3]-480,face[1]-480,face[2],face[3],face[1],face[5]],
    ovenDoor,dishDoor,basket,[2750,1000,0,3860,2450,1900],[4260,2200,0,4960,3360,1900],
    [2860,table[4],0,3460,2810,1900],[3760,table[4],0,4360,2760,1900],
    [160,600,0,640,3340,1900],[155,3050,0,460,3540,480]]){
    for(const o of plan)for(const p of o.parts)
      assert(![0,1,2].every(i=>box[i]<p[i+3]&&p[i]<box[i+3]),o.name+' / '+box)
  }
  assert.deepEqual(part('Душевой поддон'),zone('Душевой поддон'))
  assert.equal(extent('Скрытый блок душа')[1],1740)
  assert.equal(extent('Полка в коробе 1')[0],10075)
  assert.equal(plan.filter(o=>o.kind==='tray').length,2)
  assert(plan.find(o=>o.name==='Антресоль · ниша').sliding)
  const [bottomTrack,upperTrack,frontLeaf,rearLeaf]=part('Купе · прихожая')
  assert.deepEqual(bottomTrack,[5096,3360,2126,6754,3460,2145])
  assert.equal(upperTrack[5],2494)
  assert.equal(rearLeaf[3]-frontLeaf[0],25)
  assert.deepEqual(part('С3 · большой ящик для мелочей')[1],[5764,3460,2126,5780,3756,2494])
  const path=['Мост · разворот у ТВ','Мост · над кабинетом','Кошка · рубка','Галерея · северная ветка','Галерея · развилка','Галерея · тихая ветка','Кошка · лежанка у спальни']
  const loop=['Мост у гостиной','Галерея · над зеркалом','Кошка · окно в полу','Галерея · поворот','Мост над постирочной']
  for(const run of [path,[path[3],...loop,path[4]]])for(let i=1;i<run.length;i++){
    const a=extent(run[i-1]),b=extent(run[i])
    assert.equal(distance(run[i-1],run[i]).spatial,0)
    assert.equal(a[5],2170)
    assert(Math.max(...[0,1].map(k=>Math.min(a[k+3],b[k+3])-Math.max(a[k],b[k])))>=320)
  }
  const home='Домик шпица у ТВ',bag='Кошка · гамак над домиком',feed='Кошка · кормовая площадка'
  const boxSize=([x,y,z,X,Y,Z])=>[X-x,Y-y,Z-z]
  assert.deepEqual(boxSize(extent(home)),[500,550,400])
  assert.equal(extent(home)[5],extent('Кошка · крыша домика')[2])
  assert.deepEqual(boxSize(extent(bag)),[500,440,130])
  assert.equal(distance(bag,feed).rise,570)
  assert(!plan.some(o=>o.name.startsWith('Когтеточка · вход')))
  const post=extent('Когтеточка · высокая')
  const meal=extent(feed),turn=extent('Мост · разворот у ТВ')
  const footprint=([x,y,,X,Y])=>[x,y,X,Y]
  const roof=extent('Кошка · крыша домика')
  assert.deepEqual(footprint(meal),[roof[0],roof[1],roof[3]-100,roof[4]])
  assert.deepEqual(boxSize(meal),[590,550,32])
  assert.deepEqual(post,[roof[3]-190,roof[4]-190,430,roof[3]-30,roof[4]-30,2132])
  assert(!plan.some(o=>o.name==='Мост · к гамаку'))
  assert.equal(distance('Мост · разворот у ТВ',bag).flat,190)
  assert.equal(turn[0]-post[3],30)
  const sling=extent(bag)
  assert.deepEqual(sling,[2230,220,2040,2730,660,2170])
  assert.equal(sling[1]+sling[4],post[1]+post[4])
  assert.equal(sling[3],post[0])
  assert.equal(distance('Когтеточка · высокая',bag).spatial,0)
  assert(!plan.some(o=>o.kind==='slingMount'||o.name==='Кошка · площадка у моста'))
  assert.equal(distance('Когтеточка · высокая','Кошка · крыша домика').spatial,0)
  assert.equal(meal[5]-post[2],1040)
  const steps=plan.filter(o=>o.kind==='catStep').map(o=>bounds(o.parts))
  assert.deepEqual(steps.map(boxSize),[[190,230,20]])
  assert.deepEqual([meal,...steps,turn].map(b=>b[5]),[1470,1820,2170])
  assert.equal(steps[0][0],extent(home)[3])
  assert.equal(extent('Проём · Кабинет')[0]-steps[0][3],20)
  assert.deepEqual(boxSize(extent('Кошка · крыша домика')),[690,550,30])
  for(const o of plan)for(const [x,y,z,X,Y,Z] of o.parts)
    assert(!(X>steps[0][0]&&x<steps[0][3]&&Y>0&&y<steps[0][4]&&Z>1820&&z<2550),o.name)
  const panel=extent('Панель за ТВ'),tv=extent('Телевизор 75″')
  assert.equal(panel[3]-panel[0],1740)
  assert.deepEqual([tv[0]-panel[0],panel[3]-tv[3]],[31,31])
  assert(!plan.some(o=>o.name==='Защита со стороны ТВ'))
  assert.equal(distance('Панель за ТВ',home).flat,22)
  assert.equal(distance('Телевизор 75″',feed).flat,53)
  assert.equal(steps[0][3],turn[0])
  for(const support of part('Кошка · опоры площадки')){
    assert.equal(support[1],0)
    assert.equal(support[5],meal[2])
  }
  // Диск для разворота не заходит на зону мисок, вырез или край.
  const cx=2540,cy=160,radius=150
  assert(cx-radius>=meal[0]+150&&cy-radius>=meal[1]&&cx+radius<=meal[3]-12&&cy+radius<=meal[4])
  assert(Math.hypot(cx-post[0]-80,cy-post[1]-80)>=radius+120)
  for(const [x,y,,X,Y] of part(feed))
    assert(Math.hypot(Math.max(post[0]+80-X,0),Math.max(y-post[1]-80,post[1]+80-Y,0))>=120)
  for(const i of [1,2]){
    const bowl=extent('Миска кошки '+i)
    assert.deepEqual(boxSize(bowl),[125,125,50])
    assert(bowl[0]>=meal[0]&&bowl[3]<=meal[0]+150&&bowl[1]>=meal[1]&&bowl[4]<=meal[4])
  }
  assert.equal(distance('Рубка · иллюминаторы','Кошка · рубка').spatial,0)
  assert.equal(distance('Кошка · рубка','Роутер · у коридора').rise,242)
  assert.equal(distance('Кошка · окно в полу','Плафон 8').flat,95)
  assert.equal(extent('Проём · Кабинет')[0]-extent('Кошка · нижняя когтеточка')[3],190)
  assert.equal(distance('Мост · над кабинетом','Проём · Кабинет').rise,32)
  assert.equal(distance('Кошка · лежанка у спальни','Антресоль · ниша').flat,770)
  for(const n of [1,2])assert.equal(distance('Миска кошки '+n,'Кошка · кормовая площадка').spatial,0)
  const screen=part('Телевизор 75″')[1]
  assert.deepEqual(boxSize(screen),[1660,3,934])
  assert.deepEqual([(screen[0]+screen[3])/2,(screen[2]+screen[5])/2],[1338,1350])
  assert.equal(distance(open?'Диван · двое лёжа':'Диван · два выкатных модуля','Телевизор 75″').flat,open?81:1261)
  for(const x of [1000,1700])assert(x>=screen[0]&&x<=screen[3])
  assert.deepEqual(part('Телевизор 65″ · спальня'),[[10120,-2610,930,10210,-1170,1740]])
  if(open){
    const n='Диван · двое лёжа'
    assert.deepEqual(extent(n),[650,370,0,2050,2370,455])
    assert.equal(distance(n,'Домик шпица у ТВ').flat,180)
  }
  console.log('SVG 06 · '+plan.length+' элементов · диван '+(open?'на двоих':'собран'))
}
assert.equal(JSON.stringify(ceilingPlan),original)

// Рисуем все проекции без браузера по тем же данным, что и рабочая SVG 06.
{
  const kitchen={objects:layout06(ceilingPlan)}
  kitchen.objects.forEach(o=>o.box=bounds(o.parts))
  for(const file of ['geometry.js','proposal.js','rooms.js','drawing.js','kitchen.js','cats.js','entry.js','room-drawing.js','studio.js','plumbing.js','furniture.js','furniture-drawing.js','furniture-notes.js','furniture-context.js','furniture-remarks.js','workshop.js'])
    require('node:vm').runInNewContext(readFileSync(__dirname+'/'+file,'utf8'),kitchen,{filename:file})
  // Одна и та же ориентация и ведомость при обходе всех комнат и срезов.
  const roomItems=[...kitchen.objects,{name:'Личная отметка',kind:'custom',layer:'custom',room:1}]
  const defs=new Set()
  for(const id of [1,2,3,4,6,7,8,9,10,11]){
    const room=kitchen.roomModel(id,roomItems)
    assert(room.area>0&&room.X>room.x&&room.Y>room.y)
    assert(!room.items.some(o=>o.kind==='custom'))
    const schedule=kitchen.roomSchedule(room)
    assert.equal(schedule.length,room.items.length+1)
    for(const [i,o] of room.items.entries()){
      const [x,y,z,X,Y,Z]=o.box
      assert.deepEqual([...schedule[i+1]],[i+1,o.name,x-room.x,y-room.y,X-x,Y-y,Z-z,z,Z])
    }
    for(const view of ['plan','axon','wall'])for(let turn=0;turn<(view==='plan'?1:4);turn++)for(let level=0;level<4;level++){
      const svg=kitchen.roomDrawing(room,{view,turn,level})
      assert.doesNotMatch(svg,/NaN|undefined|Infinity|(?:width|height|rx|ry)="-/)
      assert.match(svg,/^<svg [^>]*viewBox=/)
      const uid=svg.match(/<clipPath id="([^"]+)"/)[1]
      assert(!defs.has(uid))
      defs.add(uid)
    }
    if(id===1){
      const selected=room.items.findIndex(o=>o.kind==='bed')
      assert(selected>=0)
      const clean=kitchen.roomDrawing(room,{selected}).replace(/\s/g,'')
      for(const value of [3015,3160,1600,2090])assert(clean.includes('>'+value+'</text>'))
      assert(!kitchen.roomDrawing(room,{selected,dims:false}).includes('3 015'))
    }
    if(id===4)assert(!kitchen.roomDrawing(room,{view:'wall',level:2,turn:2}).includes('>564</text>'))
    if(id===6||id===8){
      const litter=room.items.filter(o=>['Шаровой лоток кошки','Платформа лотка'].includes(o.name))
      assert.equal(litter.length,id===8?2:0)
    }
    if(id===8){
      assert(room.items.some(o=>o.name==='Кошка · окно в полу'))
      assert.match(kitchen.roomDrawing(room,{view:'wall',turn:2,level:2}),/#9e6147/)
      const view=kitchen.roomDrawing(room)
      assert(view.indexOf('Шаровой лоток кошки')>view.indexOf('Встроенный шкаф · бельё'))
    }
  }
  assert.equal(defs.size,360)
  console.log('Комнаты · 10 помещений, 360 видов и срезов, координаты и ведомости')
  const wet=kitchen.bathStudy(kitchen.objects)
  assert.deepEqual([wet.width,wet.depth,wet.tray[3],wet.tray[4]],[1810,1940,1660,1740])
  assert.deepEqual([...wet.drain],[960,1040])
  assert.equal(wet.cabinet[2]-wet.upper[5],70)
  assert.equal(wet.upper[2]-wet.wc[5],221)
  assert.equal(wet.tray[4]-wet.wc[4],7)
  assert.equal(wet.tray[0]-wet.wc[3],217)
  assert.deepEqual([...wet.low],[10,1740,20,750,1760,740])
  assert(wet.low[5]<wet.upper[2]&&wet.low[3]<wet.tray[0])
  assert.deepEqual(Array.from(wet.pipes,p=>Math.round(p.run)),[1663,3176,404])
  assert.deepEqual(Array.from(wet.pipes,p=>Math.ceil(p.fall)),[50,96,9])
  assert.equal(wet.top,200)
  assert.equal(Math.floor(wet.gapWC),38)
  assert.equal(Math.floor(wet.gapSink),96)
  for(const [position,height] of [[0,200],[1,184],[2,200]]){
    const b=kitchen.bathStudy(kitchen.objects,{position})
    assert.equal(b.top,height)
    assert(b.drain[0]>b.tray[0]&&b.drain[0]<b.tray[3]&&b.drain[1]>b.tray[1]&&b.drain[1]<b.tray[4])
    for(const p of b.pipes)assert.deepEqual([...p.points.at(-1)],[75,1865])
    for(let tab=0;tab<5;tab++){
      assert.doesNotMatch(kitchen.bathDrawing(b,tab)+kitchen.bathNotes(b,tab),/NaN|undefined|Infinity/)
    }
  }
  for(const params of [{inlet:120},{toilet:320}]){
    const clash=kitchen.bathStudy(kitchen.objects,params)
    assert.match(kitchen.bathDrawing(clash,4),/Конфликт/)
    assert.match(kitchen.bathDrawing(clash,2),/Конфликт/)
  }
  assert.equal(kitchen.bathStudy(kitchen.objects,{inlet:85,offset:100}).top,235)
  assert.match(kitchen.symbol(kitchen.objects.find(o=>o.kind==='shower'),zone('Душевой поддон')),/cx="150" cy="150"/)
  const opening=kitchen.objects.find(o=>o.kind==='passage')
  assert.doesNotMatch(kitchen.symbol(opening,opening.parts),/<path|rotate/)
  assert.match(kitchen.clearance(0,1000,true),/M6180 1920H5820/)
  assert.match(kitchen.clearance(0,680),/x="6945" y="630" width="620" height="620"/)
  assert(!kitchen.clearance(0,680,true).includes(kitchen.litterAccess()))
  assert(!kitchen.clearance(680,1000).includes(kitchen.litterAccess()))
  assert.doesNotMatch(kitchen.clearance(1741,2000),/M6180 1920H5820/)
  const catBlocks=kitchen.catBlocks(kitchen.objects)
  assert.equal(catBlocks.length,9)
  for(const [keys,expected] of [
    [['kennel'],[500,550,400]],
    [['kennel','hammock'],[500,660,2170]],
    [catBlocks.map(b=>b.id),[1080,660,2170]]
  ]){
    const blocks=catBlocks.filter(b=>keys.includes(b.id))
    const [x,y,z,X,Y,Z]=bounds(blocks.map(b=>b.box))
    assert.deepEqual([X-x,Y-y,Z-z],expected)
    for(const proj of ['axon','front','side','top']){
      const drawing=kitchen.catDrawing(blocks,{proj,plane:200})
      assert.doesNotMatch(drawing,/NaN|undefined|Infinity/)
      assert.equal(drawing.includes('data-block="hammock"'),keys.includes('hammock')&&proj!=='top')
      if(proj==='axon')for(const size of expected)assert(drawing.replace(/\s/g,'').includes('>'+size+'</text>'))
      const clean=kitchen.catDrawing(blocks,{proj,dims:false,axis:true,plane:200})
      assert(!clean.includes('data-dimensions'))
      assert.equal(clean.includes('data-elevations'),['front','side'].includes(proj))
    }
  }
  const trayView=kitchen.catDrawing(catBlocks,{proj:'top',plane:1470})
  assert.equal(trayView.split('data-block="mealDeck"').length-1,3)
  assert(!trayView.includes('data-block="kennel"'))
  assert.equal(kitchen.catAngle(kitchen.objects,0,true).split('data-pin=').length-1,3)
  assert(!kitchen.catAngle(kitchen.objects,0,false).includes('data-pin='))
  const decks=kitchen.catDecks(kitchen.objects)
  assert.equal(decks.length,13)
  const map=kitchen.catMap(kitchen.objects,decks.find(o=>o.kind==='spyglass'))
  assert.match(map,/Кошка · гамак над домиком/)
  assert.equal(map.split('data-deck=').length-1,decks.length)
  assert.equal(map.split('stroke="#aa3819"').length,2)
  for(const angle of [0,1,2]){
    const volume=kitchen.catAngle(kitchen.objects,angle)
    assert.doesNotMatch(volume+kitchen.catGuide(kitchen.objects,angle),/NaN|undefined|Infinity/)
    assert.equal(volume.includes('data-piece="Кошка · гамак над домиком"'),angle!==1)
    assert.equal(volume.match(/data-piece="Миска кошки/g).length,2)
    assert.equal(volume.split('data-piece="Кошка · ступень').length-1,angle===1?0:1)
    assert.equal(volume.match(/data-piece="Кошка · кормовая площадка"/g).length,1)
    assert.equal(volume.includes('Мост · разворот у ТВ'),angle!==1)
    assert.equal(volume.includes('Кошка · лежанка у спальни'),angle===2)
    assert.equal(volume.includes('Кошка · окно в полу'),angle===2)
  }
  for(let i=0;i<6;i++){
    const tier=kitchen.catLevel(kitchen.objects,i)
    assert.match(tier,/вид сверху/)
    assert.doesNotMatch(tier,/NaN|undefined|Infinity/)
    if(i===2)assert.equal(tier.split('>30</text>').length-1,2)
  }
  const upperPort=kitchen.catAngle(kitchen.objects,3)
  const corridor=kitchen.catAngle(kitchen.objects,4)
  assert.match(upperPort,/Гамак 500 × 440/)
  assert.match(upperPort,/Мост · разворот у ТВ/)
  assert.doesNotMatch(upperPort,/Мост · к гамаку|Миска кошки|NaN|undefined/)
  assert.deepEqual([...corridor.matchAll(/data-light="(\d+)"/g)].map(m=>m[1]),['8','9'])
  assert.doesNotMatch(corridor,/NaN|undefined/)
  const sideView=kitchen.catDrawing(catBlocks,{proj:'side',axis:true})
  const mealView=kitchen.catLevel(kitchen.objects,3)
  assert.match(mealView,/A120 120/);assert.match(mealView,/R120/)
  assert.match(mealView,/r="150"/)
  for(const h of [430,1470,1820,2170])assert(sideView.replace(/\s/g,'').includes('>'+h+'</text>'))
  for(const svg of [map,sideView,mealView,kitchen.catTower(kitchen.objects),kitchen.catCabin(kitchen.objects)]){
    assert.match(svg,/^<svg .*viewBox=/)
    assert.doesNotMatch(svg,/undefined|NaN|Infinity/)
  }
  assert.doesNotMatch(kitchen.names(6,2132,2170),/Кухня-гостиная|Коридор/)
  const cabinet=kitchen.objects.filter(o=>o.kind!=='entryPhone')
  const heightsByPoint=require('node:vm').runInNewContext('entryPoints.map(([name,,,,edge])=>pointHeight(objects.find(o=>o.name===name).box,edge))',kitchen)
  assert.deepEqual([...heightsByPoint],[310,1880,555,2070])
  assert.equal(kitchen.entryMap(cabinet,true).match(/fill="#954824"/g).length,4)
  const route=kitchen.entryMap(cabinet)
  for(const label of ['Опора','Ø344','154','Подложка','Станция'])assert(route.includes('>'+label+'<'),label)
  assert.match(route,/stroke-width="344"/)
  assert.equal(route,kitchen.entryMap(cabinet.filter(o=>o.kind!=='shoeLoad'&&o.kind!=='shoeShelf')))
  assert.doesNotMatch(kitchen.entryMap(cabinet,true),/data-route=/)
  for(const state of [true,false]){
    assert.match(kitchen.entryFace(state),/data-coat-mat/)
    assert.doesNotMatch(kitchen.entryFace(state),/NaN|undefined/)
    assert.doesNotMatch(kitchen.entryMap(kitchen.objects,state),/NaN|undefined/)
  }
  for(const angle of [0,1,2]){
    const parked=kitchen.entryAngle(cabinet,angle)
    assert.equal(parked.includes('data-coat-mat'),angle!==2)
    for(const svg of [parked,kitchen.entryGuide(angle)]){
      assert.match(svg,/^<svg .*role="img"/)
      assert.doesNotMatch(svg,/NaN|undefined|Infinity/)
    }
  }
  for(const n of [0,3]){
    const filled=kitchen.entryFace(true,null,n)
    assert.equal(filled.match(/data-shoe=/g).length,16)
    assert.match(filled,/data-care="true"/)
    assert.doesNotMatch(kitchen.entryFace(true,null,n,true),/data-shoe=/)
    for(const angle of [0,1]){
      const view=kitchen.entryAngle(kitchen.objects,angle,n)
      assert.equal(view.includes('data-reach="540"'),n===3)
      assert.doesNotMatch(view,/>С3</)
      assert.doesNotMatch(view,/NaN|undefined|Infinity/)
      assert.doesNotMatch(kitchen.entryAngle(kitchen.objects,angle,0),/data-reach=/)
    }
  }
  for(const n of [3,4,5])assert(kitchen.entryFace(true,null,n).includes('#bcead9'))
  assert.match(kitchen.entryFace(true,null,4),/data-kit="350"/)
  assert.doesNotMatch(kitchen.entryFace(false),/data-kit=|data-personal=|data-reach=|>С3</)
  assert.match(kitchen.entryFace(false),/M1026 440h668v974h-668Z/)
  assert.match(kitchen.entryFace(true,null,5),/data-personal="350"/)
  for(const angle of [0,1])assert.match(kitchen.entryAngle(kitchen.objects,angle,5),/data-personal="350"/)
  for(const angle of [0,1])assert.match(kitchen.entryAngle(kitchen.objects,angle,4),/data-kit="350"/)
  for(const [name,w,d,h,litres] of [
    ['Обувница · ящик ухода',388,500,79,'15,3'],
    ['С3 · ящик для мелочей',606,330,168,'33,6'],
    ['Ящик для робота',606,330,158,'31,6']
  ]){
    const parts=cabinet.find(o=>o.name===name).parts.slice(-6)
    const space=kitchen.drawerSpace(parts)
    assert.deepEqual([space.w,space.d,space.h,space.litres],[w,d,h,litres])
  }
  const places=require('node:vm').runInNewContext('shoePlaces06',kitchen)
  let pairs=0
  for(const {clear:[w,d,h],across} of places){
    assert(across?w>=320&&d>=4*115:w>=4*115&&d>=320)
    assert(h>=140)
    pairs+=2
  }
  assert.equal(pairs,8)
  const sizes=kitchen.entryShelfSizes(kitchen.entryBlocks(kitchen.objects).find(b=>b.id==='arch'))
  assert.match(sizes,/668 × 260 × 16/)
  assert.match(sizes,/120 × 380 × 16/)
  const numLabels=svg=>Array.from(svg.matchAll(/<text [^>]*>(.*?)<\/text>/g),m=>Number(m[1].replace(/\s/g,'')))
  for(const unfolded of [false,true]){
    const source=layout06(ceilingPlan,unfolded)
    source.forEach(o=>o.box=bounds(o.parts))
    const snapshot=JSON.stringify(source)
    const model=kitchen.furnitureCatalog([...source,{name:'Личное',kind:'custom',layer:'custom'}])
    const parts=[...model.nodes.values()]
    assert.equal(model.byItem.size,source.length)
    assert.equal(parts.filter(n=>n.item).length,source.length)
    for(const o of source){
      const n=model.byItem.get(o)
      assert(n,o.name)
      assert.deepEqual([...n.box],o.box,o.name)
      assert.equal(model.nodes.get(n.id),n)
    }
    const assembly=id=>model.nodes.get(id)
    const byName=name=>model.byItem.get(source.find(o=>o.name===name))
    for(const id of [1,2,3,4,6,7,8,9,10,11]){
      const room=kitchen.roomModel(id,source,model)
      const tree=kitchen.roomTree(room)
      const indices=tree.roots.flatMap(r=>r.indices)
      assert.equal(indices.length,room.items.length)
      assert.equal(new Set(indices).size,room.items.length)
      assert(tree.roots.every(r=>!r.node.parent))
    }
    const set=assembly('kitchen')
    const lower=model.modules.filter(m=>m.tier==='base'),upper=model.modules.filter(m=>m.tier==='upper')
    assert.equal(lower.length,6)
    assert.equal(upper.length,6)
    assert.equal(new Set(model.modules.map(m=>m.id)).size,14)
    assert.equal(kitchen.kitchenInside(model.modules),kitchen.kitchenInside(kitchen.kitchenBlocks(source)))
    for(const base of lower){
      const wall=upper.find(m=>m.x===base.x)
      const a=kitchen.kitchenSectionNode(set,base),b=kitchen.kitchenSectionNode(set,wall)
      assert.equal(a.parent,set)
      assert.equal(b.parent,set)
      assert.equal(a.item,base.target)
      assert.equal(b.item,wall.target)
      assert.equal(kitchen.furnitureNode(model,'kitchen/m'+base.id),a)
      assert.equal(a.box[5],865)
      assert.equal(b.box[5],2550)
      assert.equal(b.box[2],b.kind==='duct06'?1870:1480)
      assert.equal(b.box[4]-b.box[1],360)
      assert(!base.opening&&base.spaces.every(s=>s.parts))
      assert(!wall.drawers.length&&wall.spaces.every(s=>!s.parts))
      for(const n of [a,b]){
        const scene=kitchen.furnitureScene(set,{visible:new Set([n.id])})
        assert.deepEqual([...scene.envelope],[...scene.frame.local(n.box)])
        assert(scene.solids.length&&scene.solids.every(s=>s.branch===n))
      }
    }
    assert.equal(set.children.filter(n=>n.box[2]===0&&n.box[5]===2550).length,1)
    assert.equal(assembly('kitchen/m1060').module.tier,'column')
    const mechanisms=parts.filter(p=>(p.travel||p.hinge)&&p.id.startsWith('kitchen/'))
    const motions=Object.fromEntries(mechanisms.map((p,i)=>[p.id,(i%4+1)/4]))
    const together=kitchen.furnitureScene(set,{motions})
    for(const part of mechanisms){
      const solo=kitchen.furnitureScene(set,{travel:part.id,progress:motions[part.id]})
      const shapes=scene=>scene.solids.filter(o=>o.node.id===part.id||o.node.id.startsWith(part.id+'/'))
        .map(o=>[o.box,o.corners])
      assert(shapes(solo).length)
      assert.deepEqual(shapes(together),shapes(solo),part.id)
    }
    const pose=kitchen.furnitureRoomPose(set,mechanisms[0],.25,motions)
    assert.equal(pose.changes.length,mechanisms.length)
    const markup=kitchen.furnitureDrawing(set,{lens:'markup',dims:false,motions})
    const positions=svg=>Array.from(svg.matchAll(/data-index="(\d+)"/g),m=>+m[1])
    assert.deepEqual(positions(markup),Array.from(set.children,(_,i)=>i+1))
    assert(!markup.includes('data-dimension='))
    assert.doesNotMatch(markup,/NaN|undefined|Infinity/)
    const measures=svg=>Array.from(svg.matchAll(/data-dimension="\d"[^>]*>.*?<text [^>]*>([^<]+)<\/text>/g),m=>Number(m[1].replace(/\s/g,'')))
    const drawer=assembly('kitchen/m2260/kBase-2260-3400-0/drawer1')
    const box=drawer.children[1]
    for(const [projection,expected] of Object.entries({axon:[534,512,276],front:[534,276],top:[534,512],side:[512,276]})){
      const svg=kitchen.furnitureDrawing(drawer,{projection,lens:'markup',highlight:box.id})
      assert.deepEqual(measures(svg),expected)
      assert.match(svg,/>534 × 512 × 276<\/text>/)
    }
    const skin=mechanisms.find(p=>p.hinge&&p.parent.kind==='cab')
    for(const progress of [0,.5,1]){
      const svg=kitchen.furnitureDrawing(skin.parent,{lens:'markup',highlight:skin.id,travel:skin.id,progress})
      assert.deepEqual(measures(svg),[...kitchen.furnitureSize(skin)])
    }
    assert.deepEqual([...kitchen.furnitureSize(assembly('kitchen'))],[4500,620,2550])
    assert.deepEqual([...kitchen.furnitureSize(assembly('entry'))],[1690,610,2510])
    assert.deepEqual([...kitchen.furnitureSize(byName('Обеденный стол'))],[1200,700,900])
    assert.deepEqual([...kitchen.furnitureSize(byName('Чайник'))],[260,220,280])
    assert.deepEqual([...kitchen.furnitureSize(assembly('sofa'))],unfolded?[2100,2080,760]:[2100,900,855])
    assert.equal(byName('Шкаф для белья · спальня').children.filter(p=>p.kind==='shelf').length,10)
    assert.equal(byName('Встроенный шкаф · бельё').children.filter(p=>p.kind==='shelf'||p.key==='base').length,5)
    const litterShelf=byName('Ниша для лотка').children.find(p=>p.kind==='shelf')
    assert.deepEqual([...kitchen.furnitureSize(litterShelf)],[656,300,16])
    assert.match(kitchen.furnitureGuide(litterShelf).why,/150 мм/)
    const wardrobe=assembly('corridor'),platform=assembly('corridor/platform')
    assert.deepEqual([...kitchen.furnitureSize(wardrobe)],[1385,690,2550])
    const loftDoors=byName('Антресоль · ниша').children.filter(n=>n.hinge)
    const lift=angle=>kitchen.loftLift(byName('Антресоль · ниша'),angle)
    const raised=lift(85)
    assert.equal(lift(0).edge,2112)
    assert.equal(Math.round(raised.reach),426)
    assert.equal(Math.round(raised.edge-raised.base),361)
    assert.equal(lift(107).hit,true)
    const manual=(mode,value)=>kitchen.loftLeaves(byName('Антресоль · ниша'),mode,value)
    for(const mode of ['swing','fold','slide']){
      const {from,to}=manual(mode,0)
      assert.equal(from,to)
    }
    const swing=manual('swing',90)
    assert.equal(swing.to-swing.from,1353)
    for(let percent=-100;percent<=100;percent++){
      const {leaves,track,top,height,rear}=manual('slide',percent)
      assert.deepEqual([...track],[16,16,1369,116])
      assert.equal(rear-track[3],558)
      assert.equal(height,369)
      assert(top>=16&&top+height<=424)
      for(const [i,[[u,v],[U]]] of leaves.entries()){
        assert(u>=track[0]&&U<=track[2]&&-v-8>=track[1]&&-v+8<=track[3])
        assert(Math.abs(U-u-(i?679:699))<.001)
      }
      if(!percent)assert.equal(leaves[1][1][0]-leaves[0][0][0],25)
    }
    for(const percent of [-100,100]){
      const slide=manual('slide',percent)
      assert.equal(slide.to-slide.from,percent>0?654:624)
      if(percent<0)assert.equal(slide.leaves[0][1][0]-slide.leaves[1][1][0],50)
      assert.equal(slide.reach,0)
      assert.equal(slide.from===16,percent>0)
    }
    const lamp=byName('Плафон 9').box
    for(let angle=0;angle<=90;angle++){
      const pose=lift(angle)
      assert(!pose.hit&&pose.edge>2110)
      assert(pose.front-pose.reach>lamp[4])
      for(const mode of ['fold','swing']){
        const {leaves}=manual(mode,angle)
        for(const [i,[[a,b],[A,B]]] of leaves.entries()){
          const dx=A-a,dy=B-b,length=Math.hypot(dx,dy)
          assert(Math.abs(length-(i?690:695))<.001)
          const u=wardrobe.box[3]-(lamp[0]+lamp[3])/2-a,v=pose.front-(lamp[1]+lamp[4])/2-b
          const p=Math.max(0,Math.min(1,(u*dx+v*dy)/length**2))
          assert(Math.hypot(u-dx*p,v-dy*p)>(lamp[3]-lamp[0])/2+8)
        }
      }
    }
    assert.equal(loftDoors.length,2)
    assert.equal(loftDoors[0].box[0],byName('Встроенный шкаф · бельё').box[3])
    assert.equal(kitchen.furnitureLeaves(wardrobe).filter(p=>p.kind==='door').length,4)
    assert.equal(kitchen.furnitureNode(model,'entry/box'),byName('С3 · большой ящик для мелочей'))
    assert.equal(kitchen.furnitureNode(model,'entry/loft/built-5780-3360-2110/p4').kind,'slide')
    assert.equal(kitchen.furnitureNode(model,'corridor/built-6910-1250-2110/face3'),loftDoors[1])
    const [deck,...rollers]=byName('Платформа лотка').children
    assert.deepEqual([...kitchen.furnitureSize(deck)],[620,620,16])
    assert.equal(rollers.length,4)
    assert(rollers.every(n=>!n.box[2]&&n.box[5]===deck.box[2]))
    assert.equal(deck.box[5],byName('Шаровой лоток кошки').box[2])
    const closed=kitchen.furnitureScene(wardrobe),load=kitchen.corridorLoad(wardrobe)
    assert.equal(load.filter(o=>o.kind==='linen').length,10)
    assert.equal(load.filter(o=>o.kind==='coat').length,5)
    const separated=(a,b)=>[0,1,2].some(k=>a[k+3]<=b[k]||b[k+3]<=a[k])
    for(const [loft,widths,height,moves,openings] of [
      [byName('Антресоль · ниша'),[679,699],369,[674,624],[654,624]],
      [assembly('entry/loft'),[829,854],329,[829,779],[804,779]]
    ]){
      const leaves=kitchen.furnitureLeaves(loft)
      const slides=leaves.filter(n=>n.kind==='slide')
      assert.equal(slides.length,2)
      assert.equal(leaves.filter(n=>n.kind==='track').length,2)
      assert.equal(slides[1].box[3]-slides[0].box[0],25)
      const frame=kitchen.furnitureFrame(loft.box,loft.side)
      const bins=loft.room===9?require('node:vm').runInNewContext('entryLoftBins06',kitchen):
        load.filter(b=>b.part.parent===loft).map(b=>b.box)
      for(const bin of bins){
        const world=frame.world(bin.map((a,i)=>i%3===2?a-loft.box[2]:a))
        assert(leaves.every(p=>separated(world,p.box)))
      }
      for(const [i,n] of slides.entries()){
        assert.deepEqual([...kitchen.furnitureSize(n)],[widths[i],16,height])
        assert.equal(kitchen.furnitureSlideReach(n),moves[i])
        const access=kitchen.loftLeaves(loft,'slide',i?-100:100)
        assert.equal(access.to-access.from,openings[i])
        assert.equal(bins.filter(([x,,,X])=>x>=access.from&&X<=access.to).length,loft.room===9&&i?1:2)
        for(const progress of [0,.5,1]){
          const pose=kitchen.furnitureRoomPose(loft,n,progress)
          assert.deepEqual([...pose.box],Array.from(n.box,(v,j)=>j%3===0?v+(i?1:-1)*moves[i]*progress:v))
          assert(leaves.every(p=>p===n||separated(pose.box,p.box)),n.id)
          assert(source.filter(o=>o.kind==='lamp'||o.kind==='pipe'||o.layer==='pets').every(o=>o.parts.every(p=>separated(pose.box,p))))
        }
      }
    }
    for(const [i,{box,part}] of load.entries()){
      assert(load.slice(i+1).every(other=>separated(box,other.box)))
      assert(closed.solids.every(s=>s.node===part||separated(box,s.box)),part.id)
      if(part.kind!=='rod')assert.equal(box[2],part.box[5])
    }
    const corridorRoom=kitchen.roomModel(8,source,model)
    for(const travel of [0,327.5,567,568,655]){
      const pose=kitchen.furnitureRoomPose(wardrobe,platform,travel/platform.travel)
      assert.deepEqual([...pose.box],[6945,1285-travel,0,7565,1905-travel,680])
      const {hit,remaining}=kitchen.corridorClearance(corridorRoom,wardrobe,pose.changes)
      assert.equal(hit,travel>=568)
      assert.equal(remaining,Math.min(1250,1285-travel))
    }
    assert.equal(byName('Антресоль · спальня').children.filter(p=>p.kind==='door').length,3)
    assert.equal(byName('Тумба раковины').children.filter(p=>p.siphon).length,2)
    assert.equal(new Set(parts.filter(p=>p.item?.room===2&&p.kind==='plant').map(p=>p.id)).size,2)
    for(const n of parts){
      const dims=[...kitchen.furnitureSize(n)]
      assert(dims.every(d=>Number.isFinite(d)&&d>0),n.id)
      const guide=kitchen.furnitureGuide(n)
      for(const text of [guide.why,guide.how,guide.check])assert(text&&text.length>10&&!text.includes('undefined'),n.name)
      for(const part of n.children||[]){
        assert.equal(part.parent,n)
        assert([0,1,2].every(i=>part.box[i]>=n.box[i]&&part.box[i+3]<=n.box[i+3]),n.id+' / '+part.name)
      }
      if(unfolded&&!n.id.startsWith('sofa'))continue
      const plans={front:[dims[0],dims[2]],side:[dims[1],dims[2]],top:[n.box[3]-n.box[0],n.box[4]-n.box[1]],axon:dims}
      for(const [projection,labels] of Object.entries(plans)){
        const svg=kitchen.furnitureDrawing(n,{projection})
        assert.doesNotMatch(svg,/NaN|undefined|Infinity|(?:width|height|rx|ry)="-|data-usable=/)
        assert.deepEqual(numLabels(svg),labels.map(Math.round),n.id+' / '+projection)
        assert(svg.includes('data-part="'),n.id)
      }
      assert.deepEqual(numLabels(kitchen.furnitureDrawing(n,{dims:false})),[])
      if(n.children?.length){
        const ids=n.children.filter((v,i)=>i%2===0)
        const visible=new Set(ids.map(c=>c.id))
        const labelled=kitchen.furnitureDrawing(n,{lens:'markup',compact:true,visible,spread:true})
        assert.deepEqual(positions(labelled),Array.from(ids,p=>n.children.indexOf(p)+1),n.id)
        for(const child of ids)assert(labelled.includes('>'+kitchen.furnitureSize(child).map(Math.round).join('×')+'</text>'),child.id)
        const svg=kitchen.furnitureDrawing(n,{visible})
        const box=bounds(ids.map(c=>c.box))
        assert.deepEqual(numLabels(svg),[...kitchen.furnitureSize({box,side:n.side})].map(Math.round))
        for(const child of n.children)assert.equal(svg.includes('data-part="'+child.id+'"'),visible.has(child.id))
        const exploded=kitchen.furnitureDrawing(n,{spread:true})
        assert(!exploded.includes('data-dimension='))
        const separated=kitchen.furnitureScene(n,{spread:true}).solids
        for(const [i,a] of separated.entries())for(const b of separated.slice(i+1)){
          if(a.branch===b.branch)continue
          assert([0,1,2].some(k=>a.box[k+3]<=b.box[k]||b.box[k+3]<=a.box[k]),a.node.id+' × '+b.node.id)
        }
        assert.deepEqual(numLabels(exploded),Array.from(n.children,(_,i)=>i+1))
        for(const {node:peer} of kitchen.furnitureJoints(n))assert(kitchen.furnitureJoints(peer).some(j=>j.node===n))
        assert.doesNotMatch(kitchen.furnitureDrawing(n,{cut:40}),/NaN|undefined|Infinity/)
      }
    }
    const drawers=parts.filter(n=>n.kind==='drawer')
    assert.equal(drawers.length,15)
    const [left,right,cargo]=byName('04 · Для ПММ').children
    for(const tray of cargo.children.slice(1)){
      assert.deepEqual([tray.box[0]-right.box[3],left.box[0]-tray.box[3]],[15,15])
    }
    for(const drawer of drawers){
      const frame=kitchen.furnitureFrame(drawer.box,drawer.side)
      const [face,body]=drawer.children.map(p=>frame.local(p.box))
      assert.deepEqual([body[0]-face[0],face[3]-body[3]],[15,15],drawer.id)
      for(const a of drawer.children[1].children)for(const b of drawer.children[1].children)
        if(a!==b)assert([0,1,2].some(i=>a.box[i+3]<=b.box[i]||b.box[i+3]<=a.box[i]),drawer.id)
      if(drawer.load)assert.deepEqual([face[3]-face[0],body[3]-body[0]],[564,534])
      assert.match(kitchen.furnitureGuide(drawer).how,/15 мм/)
    }
    for(const n of parts.filter(p=>p.travel)){
      const branch=n.parent
      const opening=kitchen.furnitureScene(branch,{travel:n.id})
      const closed=kitchen.furnitureScene(branch,{})
      assert.equal(opening.solids.length,closed.solids.length)
      for(const [i,s] of opening.solids.entries()){
        const owner=kitchen.furnitureLineage(n)[0]
        const relative=n.side===branch.side
        const diff=s.box.slice(0,3).map((v,k)=>v-closed.solids[i].box[k])
        assert.equal(Math.hypot(...diff),s.branch===n?n.travel:0,owner.name)
        if(relative&&s.branch===n)assert.equal(diff[1],-n.travel)
      }
    }
    const hinges=parts.filter(p=>p.conflicts)
    const conflicts=hinges.flatMap(p=>[...p.conflicts].map(hit=>[hit.item.name,hit.overlap]))
    assert.deepEqual(conflicts,[['Плафон 5',76],['Плафон 6',16]])
    for(const n of hinges){
      assert.deepEqual([...kitchen.furnitureHinge(n,0).box],[...n.box])
      for(const angle of [0,37,90]){
        const door=kitchen.furnitureHinge(n,angle)
        const w=kitchen.furnitureSize(n)[0]
        assert(Math.abs(Math.hypot(...door.corners[1].map((v,i)=>v-door.corners[0][i]))-w)<.001)
      }
    }
    for(const n of parts.filter(p=>p.travel||p.hinge)){
      const root=kitchen.furnitureLineage(n)[0]
      const pose=kitchen.furnitureRoomPose(root,n,.75)
      const room=kitchen.roomModel(root.room,source,model)
      for(const view of ['plan','axon','wall']){
        const svg=kitchen.roomDrawing(room,{pose,view,level:2,turn:n.side})
        assert.doesNotMatch(svg,/NaN|undefined|Infinity|(?:width|height|rx|ry)="-/,n.id+' · '+view)
      }
      if(n.kind==='platform')assert.equal(pose.byItem.size,2)
    }
    const coats=assembly('entry/coats'),mat=byName('Коврик под верхней одеждой')
    assert.equal(mat.parent,coats)
    assert.deepEqual([...kitchen.furnitureSize(mat)],[960,550,5])
    assert(!kitchen.furnitureLeaves(coats).some(p=>p.hinge||p.travel))
    assert.doesNotMatch(kitchen.clearance(700,1350),/a487 487/)
    for(const open of [false,true]){
      const svg=kitchen.furnitureDrawing(assembly('entry'),{open})
      assert.match(svg,/Штанга для верхней одежды/)
      assert(svg.includes(mat.id))
    }
    const marked=kitchen.furnitureDrawing(assembly('entry'),{markers:[{number:1,label:'Розетка',box:byName('Розетка станции').box}]})
    assert.equal(marked.match(/fill="#a74e26"/g).length,1)
    assert.equal(JSON.stringify(source),snapshot)
    console.log('Чертежи · '+model.byItem.size+' объектов · '+parts.length+' узлов и деталей · '+drawers.length+' ящиков')
  }
  assert.doesNotMatch(kitchen.shoeLayout(),/undefined|NaN/)
  for(const place of places){
    const top=kitchen.shoeLayout(place)
    assert.equal(top.match(/<g transform="translate/g).length,4)
    assert(top.includes(place.name+' сверху'))
  }
  for(const [device,gap] of Object.entries({dish:560,oven:1006,cargo:885,column:460,micro:430,fridge:305})){
    const access=kitchen.kitchenAccess(0,1350,device)
    assert(access.includes('>'+gap.toLocaleString('ru-RU')+'</text>'))
    if(gap!==460)assert.doesNotMatch(access,/>460</)
  }
  const kitchens=kitchen.kitchenBlocks()
  assert.doesNotMatch(kitchen.kitchenInside(kitchens,true),/Соль/)
  assert.match(kitchen.kitchenInside(kitchens,true),/Сифон/)
  assert.equal(new Set(kitchens.map(m=>m.id)).size,8)
  assert.equal(kitchens[6].target.name,'Пенал · нижние ящики')
  assert.equal(kitchens[7].target.kind,'fridge')
  for(const [selection,dimensions] of [
    [kitchens,[4500,620,2550]],[[kitchens[0],kitchens[6]],[3900,600,2550]],[[kitchens[7]],[600,610,1990]]
  ]){
    const [x,y,z,X,Y,Z]=bounds(selection.map(m=>m.box))
    assert.deepEqual([X-x,Y-y,Z-z],dimensions)
    const svg=kitchen.kitchenDrawing(selection).replace(/\s/g,'')
    for(const d of dimensions)assert(svg.includes('>'+d+'</text>'))
    assert.equal(svg.match(/data-block=/g).length,selection.length)
  }
  for(const m of kitchens.filter(m=>m.opening)){
    const [l,,base,r,,top]=m.opening.box
    for(const projection of ['front','axon']){
      const svg=kitchen.kitchenDrawing([m],{projection})
      const label='>'+(r-l)+' × '+(top-base)+'</text>'
      assert(!svg.includes(label))
      assert.doesNotMatch(svg,/× (322|354|252|270)<\/text>/)
    }
  }
  const stove=kitchens.find(m=>m.index===2)
  const stack=['600 × 400 × 300','600 × 360 × 680']
  assert.equal(stove.spaces.length,0)
  for(const projection of ['front','side','axon']){
    const detail=kitchen.kitchenDrawing([stove],{projection,clear:false})
    const noDims=kitchen.kitchenDrawing([stove],{projection,dims:false})
    const cabinet=kitchen.kitchenDrawing([kitchens[0]],{projection})
    for(const size of stack){
      assert(detail.includes(size),projection+' '+size)
      assert(!noDims.includes(size))
    }
    assert(cabinet.includes('>Г 360<'))
    assert(cabinet.includes('>Г 560<'))
    assert(!cabinet.includes('Вытяжка'))
  }
  for(const plane of [3,4]){
    const svg=kitchen.kitchenDrawing(kitchens,{projection:'top',plane})
    for(const depth of plane===3?[360,400]:[360])assert(svg.includes('>Г '+depth+'<'))
  }
  for(const size of stack){
    assert(kitchen.kitchenFace().includes(size))
    assert(kitchen.kitchenCut(stove).includes(size))
  }
  const front=kitchen.kitchenDrawing(kitchens,{projection:'front',clear:false,points:[2]})
  // На стыке двух тумб чайник остаётся целым, в том числе при изоляции любой из них.
  const drinks=kitchens.filter(m=>m.index===0||m.index===1)
  for(const selection of [drinks,...drinks.map(m=>[m])]){
    for(const projection of ['front','axon','top']){
      const svg=kitchen.kitchenDrawing(selection,{projection,plane:2})
      if(projection==='top'){
        const [x,,w]=svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number)
        assert(x<=2125&&x+w>=2385)
        assert.equal(svg.split('translate(2125 3410)').length,2)
      }else assert.equal(svg.split('data-appliance="kettle"').length,2)
    }
  }
  for(const drawing of [front,kitchen.kitchenFace()])assert.match(drawing,/data-appliance="oven"/)
  assert.doesNotMatch(front,/506 ×|#bcead9|>\+/)
  assert.match(front,/#a74e26/)
  assert.match(front,/4\s?500/)
  const clear=kitchen.kitchenDrawing(kitchens,{projection:'front',dims:false,axis:true})
  assert.equal(drinks.length,2)
  for(const m of drinks){
    assert.deepEqual(Array.from(m.drawers,d=>[d.box[2],d.box[5],d.box[3]-d.box[0],d.box[4]-d.box[1]]),
      [[16,357,502,480],[389,649,502,480],[681,849,502,480]])
    assert(m.drawers.every(d=>kitchen.kitchenLoad(d).fits))
  }
  assert.doesNotMatch(clear,/50[26] × /)
  assert.match(clear,/>\+2\s?550/)
  assert.doesNotMatch(clear,/>4\s?500<|#a74e26/)
  assert.equal(kitchen.kitchenSlice(kitchens,4).length,7)
  assert(!kitchen.kitchenSlice(kitchens,2).some(m=>m.bodies.some(o=>o.kind==='kBase')))
  assert.equal(kitchens.flatMap(m=>m.drawers).length,9)
  for(const m of kitchens){
    if(m.index>=0&&m.index!==2){
      const upper=m.spaces.filter(a=>!a.parts)
      assert.equal(upper.length,3)
      assert.deepEqual(Array.from(upper,o=>o.box[4]-o.box[1]),[326,326,326])
      assert.equal(upper.at(-1).box[5],2532)
    }
    for(const d of m.drawers){
      const box=bounds(d.parts)
      assert.equal(box[1],m.index<0?3360:3400)
      assert.equal(3960-box[4],m.index<0?72:32)
    }
    const side=kitchen.kitchenDrawing([m],{projection:'side'})
    for(const space of m.spaces){
      const {w,d,h,items}=kitchen.kitchenLoad(space)
      assert(!side.includes('>'+w+' × '+h+'<'))
      for(const [u,v,a,b,c] of items)assert(u>=0&&v>=0&&u+a<=w&&v+b<=d&&c<=h)
      if(!space.parts)continue
      const box=bounds(space.parts)
      assert.equal(box[4]-box[1],d+48)
      assert.equal(box[3]-box[0],w+62)
      assert.equal(space.box[4]-box[1]-space.travel,62)
      for(const [i,a] of space.parts.entries())for(const b of space.parts.slice(i+1))
        assert([0,1,2].some(j=>a[j+3]<=b[j]||b[j+3]<=a[j]))
    }
  }
  assert.equal(kitchen.kitchenFace().split('data-bowl=').length-1,2)
  for(const camera of [0,1,2]){
    const view=kitchen.kitchenDrawing(kitchens,{projection:'view',camera,empty:true})
    for(const kind of ['oven','kettle'])assert.equal(view.split('data-appliance="'+kind+'"').length,2)
    assert(view.includes(kitchen.drawPart('sink',600,410,'Кухонная мойка')))
    const bowls=[...view.matchAll(/data-bowl="true".*?<ellipse cx="([^"]+)" cy="([^"]+)" rx="([^"]+)" ry="([^"]+)"/g)]
    assert.equal(bowls.length,2)
    for(const [,x,y,rx,ry] of bowls){
      assert(Number.isFinite(+x)&&Number.isFinite(+y))
      assert.equal(+rx,103)
      assert(+ry>0&&+ry<+rx)
    }
    // На виде от окна коврик ближе холодильника, на виде от мойки — за ним.
    const fridge=view.indexOf('data-block="460"')
    assert(fridge>=0)
    assert.equal(bowls[0].index>fridge,camera===0)
    assert.equal(view.includes('data-radiator='),camera!==0)
    if(camera===0)assert(+bowls[0][2]<+bowls[1][2])
  }
  for(const camera of [0,1,2]){
    const opts={projection:'view',camera,opened:kitchens[4].drawers[2]}
    assert.match(kitchen.kitchenDrawing(kitchens,opts),/#e19e65/)
    assert.doesNotMatch(kitchen.kitchenDrawing(kitchens,{...opts,empty:true}),/#e19e65|undefined|NaN/)
    assert.doesNotMatch(kitchen.kitchenGuide(camera),/NaN|undefined/)
  }
  const units=kitchen.kitchenModules()
  assert.equal(units.length,8)
  assert.equal(units[0].name,'Мойка')
  assert.equal(units.at(-1).name,'Холодильник')
  for(const [index,unit] of units.entries()){
    if(index)assert.equal(unit.x+unit.w,units[index-1].x)
    const cut=kitchen.kitchenCut(unit)
    assert.match(cut,/role="img"/)
    assert.doesNotMatch(cut,/NaN|undefined|Infinity/)
  }
  assert.match(kitchen.kitchenInfo(units[4])[1],/вилки и ложки/)
  assert.match(kitchen.kitchenInside(units),/Сифон/)
  assert.match(kitchen.kitchenInfo(units[2])[1],/таблетки/)
  assert.match(kitchen.kitchenInfo(units[4])[1],/ножей/)
  assert.match(kitchen.kitchenInfo(units[5])[1],/доски/)
  assert.equal(kitchen.kitchenLighting().split('url(#taskBeam)').length-1,3)
  assert.doesNotMatch(kitchen.kitchenLighting([0,0,0]),/url\(#taskBeam\)/)
  for(let i=0;i<5;i++)assert.doesNotMatch(kitchen.kitchenTop(i),/NaN|undefined|Infinity/)
}

// Восстановление истории не должно зависеть от временных копий или текущей версии просмотрщика.
const saved=JSON.parse(readFileSync(__dirname+'/history/log.json','utf8'))
const changes=new Map()
for(const item of saved){
  assert(!changes.has(item.commit))
  assert(Number.isFinite(Date.parse(item.updated)))
  if(item.parent)assert.equal(changes.get(item.parent)?.group,item.group)
  const snapshot=__dirname+'/history/'+item.commit
  const html=readFileSync(snapshot+'.html','utf8')
  assert.match(html,/id="plan"/)
  for(const [,asset] of html.matchAll(/(?:src|href)="([\da-f]{12}\.(?:js|css|webp))"/g)){
    const bytes=readFileSync(__dirname+'/history/'+asset)
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex').slice(0,12),asset.split('.')[0])
  }
  assert.match(readFileSync(snapshot+'.svg','utf8'),/id="kitchen"/)
  changes.set(item.commit,item)
}
assert.deepEqual(saved.filter(c=>!c.parent).map(c=>c.group),['straight'])
assert(saved.every(c=>c.group==='straight'))
assert.equal(changes.get(saved.find(c=>c.id==='e05').parent).id,'r06')
console.log('История · прямая кухня · редакций — '+changes.size)
