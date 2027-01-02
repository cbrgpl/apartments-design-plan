import type {TourProfile,WalkProfile} from '../shared/walk'
import {environment} from './environment.ts'
import {layout,rules} from './walk-layout.ts'

const tour:TourProfile={
  roomViews:{1:'Спальня',2:'Офис',3:'Кабинет',4:'Старт',6:'Постирочная',7:'Санузел',8:'Коридор и вход',9:'Прихожая',10:'Лоджия',11:'Балкон'},
  initial:'Старт',overhead:['Шнур','Подвес','Опал','Накладной','Рассеиватель'],
  preset:{8:{eye:[6.06,1.52,.54],target:[7.95,1.32,.92]}},
  extraViews:[{room:11,name:'Балкон',eye:[.64,1.5,-2.55],yaw:-1.1,pitch:-.24}],
  adjust:[
    {name:'Офис',nearest:true},
    {name:'Кухня',whenX:.38,eye:[5.16,1.57,2.77],yaw:-1.88,pitch:-.25},
    {name:'Кошачья галерея',whenX:4.82,eye:[3.68,2.32,.67],yaw:1.5,pitch:-.09}
  ],
  lofts:[
  {name:'Антресоль в коридоре',hash:'#loft-corridor',prefix:'LoftCorridor',halfWidth:.70,left:.674,right:.624},
  {name:'Антресоль в прихожей',hash:'#loft-entry',prefix:'LoftEntry',halfWidth:.84,left:.829,right:.779}
],
  groups:[
    ['Кухня-гостиная',['Старт','Кухня','Гостиная','Стол у постирочной','Диван','Взгляд лёжа','ТВ 75','Окна'],'M3 14V8q0-3 3-3h12q3 0 3 3v6M6 15V12a2 2 0 0 0-4 0v6h20v-6a2 2 0 0 0-4 0v3H6M5 18v2m14-2v2M12 5v7'],
    ['Прихожая',['Прихожая','Шкаф у входа','Антресоль в прихожей','Выезд робота'],'M4 21h16M6 21V3h12v18M14 12h1'],
    ['Спальня',['Спальня','Хранение спальни','Туалетный столик','Столик'],'M3 20V5h18v15M3 17h18M3 12h18M6 12V9h4v3m4 0V9h4v3'],
    ['Санузел',['Санузел','Раковина','Душ и ниши','Тумба и сифон'],'M3 12h18v2q0 5-5 5H8q-5 0-5-5zM5 12V6a3 3 0 0 1 6 0M9 6h4M7 19v2m10-2v2'],
    ['Кабинет',['Кабинет','Стол с ПК','Лоток в кабинете','Игры шпица'],'M3 4h18v11H3zM12 15v4m-5 0h10'],
    ['Офис',['Офис','Купе в офисе','Лоток в офисе'],'M3 11h18M5 11v10m14-10v10M8 6h8v5M5 15h14'],
    ['Постирочная',['Постирочная'],'M5 2h14v20H5zM5 7h14M8 4.5h1m2 0h1M16 14a4 4 0 1 1-8 0 4 4 0 0 1 8 0'],
    ['Коридор',['Коридор','Коридор и вход','Ниша','Бельевой шкаф','Антресоль в коридоре','Лоток в коридоре','Зеркало'],'M3 3h18v18H3zM9 7h6v10H9zM3 3l6 4m6 0 6-4M3 21l6-4m6 0 6 4'],
    ['Лоджия и балкон',['Лоджия','Балкон'],'M12 2v3m7 0-2 2M5 5l2 2m-5 6h20M6 17h12M9 21h6M7 13a5 5 0 0 1 10 0'],
    ['Кошкин порт',['Кошкин порт','Кошачья галерея','Миски кошки','Гамак','Окно над зеркалом'],'M12 11c-3 0-8 5-7 8s5 1 7 1 6 2 7-1-4-8-7-8ZM5 10a1.5 2 0 1 1-3 0 1.5 2 0 0 1 3 0m17 0a1.5 2 0 1 1-3 0 1.5 2 0 0 1 3 0M10 6a1.6 2.4 0 1 1-3 0 1.6 2.4 0 0 1 3 0m7 0a1.6 2.4 0 1 1-3 0 1.6 2.4 0 0 1 3 0']
  ],
  environment,
  scenario:{name:'Утро дома',help:'В меню «Ещё» выберите «Утро дома». Нажмите «Пуск» или переходите по шагам кнопкой «Дальше». Клавиша M меняет план на вид от первого лица. Esc завершает сценарий и возвращает время и ракурс.',from:'Спальня',steps:[
    {to:'Санузел',action:'Умыться',seconds:60},
    {to:'Стол у постирочной',action:'Позавтракать',seconds:600},
    {to:'Стол с ПК',action:'Проверить почту',seconds:300}
  ]},
  sun:{city:'Новосибирск',lat:55.055,lon:82.97,utcMinutes:420,date:'2026-06-21',minute:840,bearing:11,
    examples:[
      {title:'По фото · 23 сентября 2026 · азимут плана 11°',views:[
        {name:'Гостиная', minutes:1118, label:'18:38 · Гостиная', pose:'4.2,1.3,-.85,-.14', date:'2026-09-23'},
        {name:'Кабинет', minutes:1118, label:'18:38 · Кабинет', pose:'3.6,-.38,-.60,-.43', date:'2026-09-23'}
      ]},
      {title:'Солнечный день · 21 июня',views:[
        {name:'Офис', minutes:360, label:'06:00 · Офис', pose:'6.47,-.66,-.65,-.13'},
        {name:'Гостиная', minutes:1230, label:'20:30 · Гостиная', pose:'1.38,.48,2.54,-.14'},
        {name:'Кабинет', minutes:350, label:'05:50 · Кабинет', pose:'3.05,-.75,-.89,-.13'},
        {name:'Кухня', minutes:1260, label:'21:00 · Кухня'},
        {name:'Кабинет', minutes:840, label:'Окно на 9Б', pose:'2.39,-2.69,.04,-.32'},
        {name:'Гостиная', minutes:840, label:'Окно на 5Б', pose:'.47,1.55,-1.43,-.31'}
      ]}
    ]
  },
  lighting:{
    background:'Свет за окном',ceiling:'Потолок • полотно',floor:'Линолеум • ясень',
    shade:'Обои • лён',shadePrefix:'Плафон',diffuser:'Тёплый рассеиватель',opal:'Опал',strip:'Лента 3000 К',
    mirror:'Зеркало',indicator:'индикатор',sill:['Подоконник','sill'],wood:['Линолеум','Дуб'],cloth:['текстиль','Ткань','Рогожка','Хлопок','подушки'],
    windowPoints:(x,z)=>[-.37,.37].flatMap(u=>[1.2,1.96].map(h=>[x+(x<.2?.1:u),h,z+(x<.2?u:.1)] as [number,number,number])),
    mirrorView:{name:'Зеркало',other:'Ниша',minZ:1.4,eye:[0,1.58,-.83]}
  },
  // shortcut: высоты по фото sun-01…03, заменяются после обмера.
  calibration:{
    worldModels:['architecture/'],levels:[['04–05 • Стена с двумя окнами',.85,-.225],['03 • Окно кабинета',.85,-.225],
      ['03 • К лоджии',2.1,.25],['10 • Лоджия • Ограждение',1.1,0]],
    frame:'Рама',panel:'10 • Лоджия • Ограждение',glass:'Остекление лоджии',post:'Профиль лоджии.002',postZ:-.98,newPostZ:-.56,
    bars:[
      [-.112,1.085,1.2,.085,.108,1.21],[-.112,2.256,1.2,.085,.096,1.21],
      [-.112,1.085,2.89,.085,.108,1.21],[-.112,2.256,2.89,.085,.096,1.21],
      [3.03,1.49,-3.178,.075,1.65,.085],[2,1.102,-3.178,.51,.095,.085],[3.295,1.102,-3.178,.51,.095,.085],
      [1.15,1.175,-1.54,.09,2.35,.096],[1.055,.06,-1.14,.09,.12,.91],[1.055,2.035,-1.14,.09,.083,.91]
    ],
    rails:[[-.116,.55,-1.91,.115,1.1,.70],[-.116,1.35,-.44,.115,2.7,.24],[-.116,1.102,-1.06,.06,.087,1],[-.116,.05,-1.06,.06,.1,1]],
    adjust(name,p,scale){
      const near=(a:number,b:number)=>Math.abs(a-b)<.006
      if(name.startsWith('Подоконник') && (p.x<0 || near(p.x,2.645)) && near(p.y,.865))p.y-=.225
      if(!name.startsWith('Рама'))return
      if(p.x<0 || near(p.z,-3.178)){
        if(near(p.y,1.6)){
          p.y-=.1125
          scale.y*=1.725/1.5
        }else if(near(p.y,.877))p.y-=.225
        if(near(p.x,2.645) && near(p.y,1.4875))p.x=2.26
        if(p.x<0 && (near(p.z,1.2)||near(p.z,2.89)) && near(p.y,1.4875)){
          p.y=1.66
          if(p.z<2)p.z-=.24
          scale.y=1.1/1.5
          scale.z=2.6
        }
      }
      if(!near(p.x,1.053))return
      if(near(p.y,1.05)){
        p.y=1.175
        scale.y=2.35/2.1
      }else if(near(p.y,2.072))p.y=2.32
    }
  },
  focus(key,room,target,eye){
    const [x,y,z]=target
    if(key==='sofa')return [3.32,1.58,1]
    if(key==='basin-hatch')return [9.45,.51,.54]
    if(key==='shower-side')return [8.85,1.57,.63]
    if(key==='drain')return [9.57,1.35,1.36]
    if(key.startsWith('lighting/ceiling'))return [x,1.32,z]
    if(room===6||room===7){
      eye[0]=x+(eye[0]-x)*2/3
      eye[2]=z+(eye[2]-z)*2/3
    }
    if(room===8||room===9)eye[2]=Math.max(.26,eye[2])
    if(room===6)eye[2]=Math.min(1.92,eye[2])
    if(room===7)eye[2]=Math.max(.27,Math.min(1.66,eye[2]))
    if(room===4&&z>3.25&&y<1.05)eye[1]=1.52
    if(key==='light')eye[1]=1.25
    if(key==='wc-hatch')eye[1]=1.28
    if(key.startsWith('bin'))eye[1]=2.22
    if(['office-door','study-door','bed-door'].includes(key))eye[2]=.79
    if(key==='bed-door')eye[0]=7.62
    if(key==='bath-door')return [7.18,1.5,.72]
    if(key==='loggia-door')eye[2]=-1.26
    if(key==='balcony-door')eye[2]=-1.42
    if(key.startsWith('glass-'))eye[0]=.5
    if(key==='shower-front')eye[2]=.55
    if(key==='entrance')eye[0]=5.75
    return eye
  }
}

export const walkProfile:WalkProfile={
  storage:'4c.apartment.06cq-01.v1',rooms:[4,1,3,2,9,8,6,7,10,11],
  aliases:{'loft-entry':'frontLeaf','loft-corridor':'corridor__built-6910-1250-2110__face0'},
  layout,rules,tour
}
