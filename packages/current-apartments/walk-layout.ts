import type {Box,Devices,Layout,Rules} from '../shared/walk'

export const rules:Rules={
  requires:[['seat','toilet']],
  pairs:[
    ['frontLeaf','rearLeaf',['bin5','bin6'],['bin7']],
    ['corridor__built-6910-1250-2110__face0','corridor__built-6910-1250-2110__face1',['bin1','bin2'],['bin3','bin4']],
    ['office-closet__coupe-4350--1400-0__face0','office-closet__coupe-4350--1400-0__face1',['officeBox1','officeBox2','officeBox3'],[]],
    ['bedroom__linen-8320--440-0__face0','bedroom__linen-8320--440-0__face1',[],[]]
  ]
}

export const devices={
  kettle:{
    id:'kettle',model:'appliances/kettle',base:'Base',lid:'Lid',body:['Body','Handle','HandleUpper','HandleLower'],
    indicator:'HandleLower',pivot:[.056,.254,0],angle:-85,water:[-.028,.2543,0],radius:.078,
    table:'furniture/worktop',counter:[-1.12,1.14,.105],baseCenter:[-.02,.16,0],drop:-.018,hand:[.08,1.16,.64]
  },
  oven:{
    door:'oven-door',model:'appliances/oven',display:'K02-0c41cc17e83c',
    panel:['K02-8fc5a57b850e','K02-ebd36db53683','K02-899079ce0461'],glass:'K02-a23e437ad93a',bulb:[1.35,.98,.18]
  },
  light:{id:'light',strips:[
    {model:'lighting/work-light-a',bulbs:[[-.225,1.49,-.008],[.225,1.49,-.008]]},
    {model:'lighting/work-light-b',bulbs:[[-.675,1.49,-.008],[-.225,1.49,-.008],[.225,1.49,-.008],[.675,1.49,-.008]]}
  ]}
} satisfies Devices

// В GLB старый блок с тремя фасадами. В прогулке показываем разбивку study-closet r01.
export const layout:Layout={
  replacements:[{model:'furniture/study-cabinet',keep:1,boxes:[
    ...[-.7545,.6295].map((x):Box=>[.016,2.16,.434,x,1.08,-.011,0xc89668]),
    ...[.008,2.152].map((y):Box=>[1.368,.016,.434,-.0625,y,-.011,0xc89668]),
    [1.368,2.128,.016,-.0625,1.08,-.22,0xd0af8e]
  ],groups:[0,1,2,3].map(i=>{
    const x=-.5875+i*.35
    return {name:'leaf'+i,boxes:[
      [.348,2.156,.016,x,1.08,.214,0xf4ede1],
      [.012,.16,.016,x+(i%2?-.14:.14),1.12,.23,0x735437]
    ]}
  })}],
  doors:[
    ['study-door','Дверь кабинета',3,3.825,-.13,180,.872,1],
    ['office-door','Дверь офиса',2,6.67,-.13,180,.872,1],
    ['bed-door','Дверь спальни',1,8.21,-.13,180,.872,1],
    ['bath-door','Дверь санузла',7,8.28,.405,-90,.77,1],
    ['loggia-door','Выход на лоджию',10,1.102,-1.537,90,.794,-1,true],
    ['balcony-door','Выход на балкон',11,.05,-2.24,0,.74,1,true]
  ],
  windows:[1,2,3,4,5].map(i=>({model:'architecture/window-'+i,key:'window-'+i,width:i<=3?.834:.574,
    height:1.386,y:.75,gap:.027,handle:'Защёлка',angle:1.5})),
  shades:[
    ...[1,2,3,4,5].map(i=>({model:'decor/blind-'+i,key:'blind-'+i,axis:'y' as const,stretch:5})),
    ...[1,2].map(i=>({model:'decor/curtain-'+i,key:'curtain-'+i,axis:'x' as const,pivot:i===1?-.1515:.1515,stretch:3.2}))
  ],
  glazing:{model:'architecture/loggia-window',width:.627,height:1.59,y:.8,spacing:.038,panes:[
    {x:-.64,key:'glass-0'},{x:0},{x:.64,key:'glass-2'}
  ]},
  extensions:[{model:'furniture/sofa',key:'sofa',name:'Диван',travel:.45,boxes:[0,.7].flatMap(x=>[
    [.656,.296,1.16,x,.15,1.03,0x45484a],[.692,.155,1.18,x,.3775,1.04,0x588b7e]
  ])}],
  lamps:[
    'lighting/vanity-left',
    'lighting/vanity-right',
    'lighting/sconce-a',
    'lighting/sconce-b',
    'lighting/ceiling-3',
    'lighting/entry-strip',
    'lighting/desk-3',
    'lighting/desk-2',
    'lighting/ceiling-1',
    'lighting/ceiling-2',
    'lighting/ceiling-4',
    'lighting/ceiling-5',
    'lighting/ceiling-6',
    'lighting/ceiling-7',
    'lighting/ceiling-8',
    'lighting/ceiling-9',
    'lighting/ceiling-10',
    'lighting/pendant-1',
    'lighting/pendant-2'
  ].map(model=>({model,offset:model.includes('desk-')?.32:-.11,materials:['Опал','Тёплый рассеиватель','Лента 3000 К']})),
  screens:[
    {model:'electronics/tv-75',panel:'ТВ 75 • 16:9',color:0x77b7eb},
    {model:'electronics/tv-65',panel:'Экран 65″',color:0x77b7eb},
    {model:'electronics/monitor-1',panel:'Экран',color:0x63c4b4},
    {model:'electronics/monitor-2',panel:'Экран',color:0x63c4b4},
    {model:'electronics/monitor-3',panel:'Экран',color:0x63c4b4}
  ]
}
