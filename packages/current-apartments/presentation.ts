import type {MeasureContext,Guides} from '../shared/guides'
import document from './guides.json' with {type:'json'}

function metrics({bounds,dims,travel,plumbing}:MeasureContext,sheet:string,en:boolean){
  const g=document
  const labels:string[]=[]
  const word=(ru:string,english:string)=>en?english:ru
  const number=(value:number)=>String(Math.round(value*10)/10).replace('.',en?'.':',')
  const metric=(ru:string,english:string,...values:number[])=>{
    labels.push(word(ru,english)+' · '+values.map(number).join(' × ')+' '+word('мм','mm'))
  }
  const z=(id:string,edge:'min'|'max')=>bounds(id)[edge][2]/10
  const k=g.kitchen
  if(sheet==='kitchen'){
    const dish=bounds(g.appliances[0]),oven=bounds(g.appliances[3]),table=bounds(k.table)
    labels.push(word('Ширина секций','Module widths')+' · '+k.row.map(id=>dims(id)[0]).join(' + ')+' '+word('мм','mm'))
    metric('От дверцы ПММ до стола по диагонали','Dishwasher door to table, diagonal',
      Math.round(Math.hypot(table.min[0]-dish.max[0],dish.min[1]-table.max[1]-dims(g.appliances[0])[2]*10)/10))
    metric('От открытой духовки до дивана','Open oven to sofa',(oven.min[1]-bounds('sofa').max[1])/10-dims(g.appliances[3])[2])
    metric('Опора духовки','Oven shelf',z(k.ovenShelf,'max'))
    metric('Опора СВЧ','Microwave shelf',z(k.microwaveShelf,'max'))
    metric('Нижний ящик пенала','Bottom drawer',dims(k.columnBottom)[2])
    metric('Цоколь','Plinth',z(k.row[0],'min'))
    metric('Верх столешницы','Worktop level',z(g.taskSurface,'max'))
    metric('Между плитой и мойкой','Hob to sink',(bounds(k.sink).min[0]-bounds(k.hob).max[0])/10)
    metric('Тумба под мойкой','Sink base unit',...dims(k.row[0]))
    metric('Посудомойка','Dishwasher',...dims(k.row[2]))
  }else if(sheet==='storage'){
    const hood=g.lightRefs[1]
    metric('Над холодильником','Clearance above fridge',z('kitchen','max')-z(k.row.at(-1)!,'max'))
    metric('Низ навесных шкафов','Upper cabinet base',z(k.upper,'min'))
    metric('Верх навесных шкафов','Upper cabinet top',z(k.upper,'max'))
    metric('Высота шкафов','Cabinet height',dims(k.upper)[2])
    metric('Вытяжка','Hood',...dims(hood))
    metric('Нижняя отметка вытяжки','Hood base',z(hood,'min'))
    metric('Зазор над панелью','Clearance above hob',z(hood,'min')-z(k.hob,'max'))
    metric('Отсек под воздуховод','Duct bay',...dims(k.duct))
  }else if(sheet==='kitchen-light'){
    metric('Рабочие ящики','Kitchen drawer unit',...dims(k.row[4]))
    metric('Тумба под панелью','Hob unit',...dims(k.row[3]))
    metric('Карго','Pull-out unit',...dims(k.row[1]))
    const slide=travel(g.appliances[1])
    if(slide!==undefined)metric('Выдвижение','Travel',slide)
    metric('Подсветка напитков','Drinks light',dims(g.lightRefs[0])[0])
    metric('Подсветка мойки','Sink light',dims(g.lightRefs[2])[0])
    metric('Нижняя отметка','Light mounting height',z(g.lightRefs[0],'min'))
  }else if(sheet==='entry-heights'){
    metric('Полка для шапок','Hat shelf',...dims(g.sequences.upper[0]))
    metric('Две полки справа, каждая','Right shelves, each',...dims(g.sequences.upper[1]))
  }else if(sheet==='water-lines'||sheet==='pipe-check'){
    const normal=plumbing(0)
    if(sheet==='water-lines'){
      normal.pipes.forEach((p,i)=>labels.push([word('Душ','Shower'),word('Чаша','Basin'),'WC'][i]+' Ø'+p.diameter+
        ' · '+word('длина','length')+' '+Math.round(p.run)+' · '+word('перепад','fall')+' '+Math.ceil(p.fall)+' '+word('мм','mm')))
      metric('Ось у С2','Axis at C2',g.bath.inlet)
      metric('От оси сифона до борта','Trap axis to rim',g.bath.offset)
      metric('Высота борта','Rim height',normal.height)
    }else{
      const rear=plumbing(1)
      metric('Борт со сливом у входа','Rim with front drain',normal.height)
      metric('Борт со сливом у стены','Rim with rear drain',rear.height)
      metric('Разница','Difference',normal.height-rear.height)
      metric('Зазор между отводами душа и WC','Shower to WC branch gap',normal.gaps[0])
      metric('Сечение от левой стены','Section from left wall',g.bath.cut)
      const axes=[0,2,1].map(i=>number(normal.pipes[i].points.at(-1)![2]/10))
      labels.push(word('Оси у С2, душ / WC / чаша','C2 axes, shower / WC / basin')+' · '+axes.join(' / ')+' '+word('мм','mm'))
      metric('Расстояние до заднего слива','Rear drain reach',(rear.pipes[0].points[0][1]-bounds(g.bath.tray).min[1])/10)
      metric('До WC','Distance to WC',(bounds(g.bath.tray).min[0]-bounds(g.bath.toiletUnit).max[0])/10)
    }
  }
  return labels
}

export const guides={...document,presentation:{
  metrics,storageUnit:'entry',loftUnit:'corridor',levelsUnit:'cats',section:'shoe-section',
  dock:'entry-dock-dock-5290-3390-0',terraceDoor:'loggia-door',balcony:'11',
  unfolded:{study:'sofa-night',model:'sofa',screen:'tv',line:1820,centers:[1/6,3/6]},
  upperSlice:4,washerAxis:515,levelsMeal:3,plumbingSources:['Душ','Чаша','WC'],riserName:'С2',
  drainLabel:'Слив у входа',plumbingViews:['top','top','front','iso','right'],
  plumbingHeights:[1350,1350,400,2700,600],limits:[[35,240],[80,180],[90,350]],
  plumbingTitles:['Канализация','Вода','Высота душа','Доступ','Разрез короба'],
  drainTitles:['У входа','У задней стенки','По центру'],inletTitle:'Ось ветки душа у С2',toiletTitle:'Ось ветки WC у С2',
  platformNote:'Перед выкатом закройте дверь и створки шкафа.',
  robotNote:'Перед базой нет порога. Робот проходит мимо коврика. Не выдвигать секцию пылесоса на его пути.',
  robotRoute:'entry-route'
}} satisfies Guides

// Переименования прежних редакций применяются только при чтении записей этой квартиры.
function remarkId(id:string){
  const prior=id.replace(/^entry\/box(?=\/|$)/,'entry/loft')
    .replace(/^corridor\/built-6910-1250-2110\/face[23]$/,'corridor/built-6910-1250-2110/face1')
    .replace('kitchen/m2260/cab-2260-3600-1480','kitchen/m1660/cab-1660-3600-1480')
    .replace('kitchen/m2260/kBase-2260-3400-0/drawer2','kitchen/m1660/kBase-1660-3400-0/drawer2')
  if(prior==='entry/loft/panelEntry-5080-3360-2110/p5')return 'entry/rearLeaf'
  if(prior==='entry/loft/built-5780-3360-2110/p4')return 'entry/frontLeaf'
  return prior
}
export const schemaSettings={
  storage:'plan4c',remarkId,
  defaults:{
    'demo/index':{root:'entry',lens:'none',fasteningsHash:'fastenings'},
    'proposals/entry-fastenings':{root:'entry',lens:'fastenings'}
  },
  legacyOpen:{key:'sofa',value:'open'}
}
