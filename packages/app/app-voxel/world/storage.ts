import type {Part} from './blocks'

export type Motion =
  | {type:'drawer'|'oven',travel:number}
  | {type:'door'|'slide',travel?:never}
interface Row {
  label: string
  to: number
  count: number
  hinge?: 'left'|'right'
}
type RowInput=Partial<Row> & (Motion | {type?:never})

export interface Unit {
  room: number
  id?: string
  box?: number[]
  face?: '-x'|'+x'|'-z'|'+z'
  color?: number
  depth?: number
}

export interface Cabinet extends Required<Unit> {
  label: string
  rows: (Row & Motion)[]
  span: number
}

// Высоты рядов отсчитываются от пола, направления — по осям плана.
export function storageUnits(parts:Part[]){
  const units:Omit<Cabinet,'span'|'depth'>[]=[],skip=new Set<Part>()
  const take=(room:number,kind:string,test?:(box:number[])=>boolean)=>parts.filter(p=>p.room===room && p.kind===kind && (!test || test(p.box)))
  function bounds(pieces:Part[]){
    return [0,1,2,3,4,5].map(i=>(i<3?Math.min:Math.max)(...pieces.map(p=>p.box[i])))
  }
  function unit(pieces:Part[],id:string,label:string,face:Cabinet['face']='-z',rows:RowInput[]=[{}],color?:number,box=bounds(pieces)){
    if(!pieces.length)return
    for(const p of pieces)skip.add(p)
    units.push({id,label,room:pieces[0].room,box,face,color:color??pieces[0].color,
      rows:rows.map(row=>({type:'door',to:box[5],count:1,label,...row}))})
  }
  const drawer=(label:string,travel:number,to?:number)=>({type:'drawer' as const,label,travel,...(to===undefined?{}:{to})})
  const sea=0x488982,pale=0xedd3a4

  // Кухня. Деление ящиков и вылеты из kitchenBlocks и схемы открывания.
  const kitchen=(kind:string,x:number)=>take(4,kind,b=>b[0]===x)
  const fridge=take(4,'fridge'),oven=take(4,'oven')
  unit(fridge,'fridge','Холодильник','-z',[
    {to:650,hinge:'left',label:'Морозилка'},{hinge:'left'}
  ],0x627075,fridge.find(p=>p.box[2]===0)?.box)
  unit(oven,'oven','Духовка','-z',[{type:'oven',travel:550}],0x3b3944,oven.find(p=>p.box[2]===0)?.box)
  // Боковины пенала толщиной 18 мм вошли в корпуса, чтобы не перекрывать проём на сетке 50 мм.
  const column=take(4,'mwBoard')
  if(column.length){
    const [x,z,,X,Z]=bounds(column)
    for(const p of column)skip.add(p)
    unit(kitchen('cab',1078).filter(p=>!p.box[2]),'pantry','Пенал','-z',[
      drawer('Запасы',450,390),drawer('Посуда',450,790),drawer('Мелочи',450)
    ],pale,[x,z,0,X,Z,1180])
    unit(take(4,'micro06'),'microwave','Микроволновая печь','-z',[{hinge:'right'}],0x3b3944,[x,z,1180,X,Z,1620])
    unit(kitchen('cab',1078).filter(p=>p.box[2]>0),'pantry-top','Шкаф над СВЧ','-z',[{}],pale,[x,z,1620,X,Z,2550])
  }
  for(const [x,id,title,labels] of [
    [1660,'boards','Хранение',['Доски и противни','Хранение','Мелочи']],
    [2260,'cookware','Рабочие ящики',['Сковороды','Кастрюли','Приборы и ножи']]
  ] as const){
    const parts=kitchen('kBase',x)
    unit(parts,id,title,'-z',labels.map((label,i)=>drawer(label,450,parts[0]?.cuts?.[i+1])))
  }
  unit(take(4,'kGap'),'cargo','Корзина для ПММ','-z',[drawer('Средства для ПММ',470)])
  unit(kitchen('kBase',4360),'sink','Тумба под мойкой','-z',[{hinge:'left'}])
  for(const [x,id,label] of [[1660,'cups','Кружки'],[2260,'cooking','Для готовки'],[3460,'spices','Специи'],
    [3760,'plates','Тарелки'],[4360,'drying','Сушка']] as const){
    unit(kitchen('cab',x),id,label,'-z',[{hinge:x===4360?'left':'right'}])
  }
  unit(take(4,'duct06'),'hood','Доступ к воздуховоду')

  // Прихожая. В плане каждая деталь короба и фасада записана отдельным блоком.
  unit([...take(9,'robotKit'),...take(9,'built',b=>b[2]<1120)],'entry-drawers','Ящики над станцией','-z',[
    drawer('Уход за роботом',350,920),drawer('Мелочи',350)
  ],pale)
  unit(take(9,'shoeDrawer'),'shoes','Обувница','-z',[drawer('Уход за обувью',540)])

  unit(take(8,'built',b=>b[0]===6910 && b[5]===2110),'corridor-linen','Бельё в коридоре','-z',[{count:2}],sea)
  unit(take(8,'built',b=>b[0]===7600),'corridor-clothes','Одежда в коридоре','-z',[{count:2}],sea)

  unit(take(1,'linen'),'linen','Бельевой шкаф','-z',[{type:'slide',count:2}])
  unit(take(1,'loft'),'bedroom-loft','Антресоль спальни','-z',[{count:3}],pale)
  unit(take(1,'vanity',b=>b[2]>0),'vanity','Туалетный столик','-z',[drawer('Косметика',290)])
  // В открытые ниши прикроватных тумб добавлены условные выдвижные лотки.
  for(const p of take(1,'night')){
    const n=p.box[1]<-2000?1:2
    unit([p],'night-'+n,'Тумба у кровати '+n,'+x',[drawer('Прикроватный лоток '+n,180)])
  }
  unit(take(2,'coupe'),'office','Шкаф-купе в офисе','+x',[{type:'slide',count:2}])
  unit(take(3,'built'),'study','Шкаф в кабинете','-z',[{count:4}])

  unit(take(6,'petCab'),'pets','Уход за питомцами','+z',[{count:2}],pale)
  unit(take(6,'leftCab'),'laundry','Шкаф над машиной','-x',[{count:2}],sea)
  unit([...take(6,'vacBay'),...take(6,'stickVac')],'vacuum','Пылесос','-x',[drawer('Секция пылесоса',360)])
  unit(take(7,'leftCab',b=>b[2]<1000),'basin','Тумба раковины','-x',[
    drawer('Нижний ящик раковины',320,550),drawer('Верхний ящик раковины',320)
  ])
  unit(take(7,'leftCab',b=>b[2]>=1000),'mirror','Зеркальный шкаф','-x',[{count:2}],0x738e99)
  unit(take(7,'built',b=>b[1]===0),'towels','Пенал для полотенец','+z')
  unit(take(7,'built',b=>b[1]>0),'toilet','Шкаф над унитазом','-z',[{count:2}])
  return {units,skip}
}
