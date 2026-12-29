'use strict'

function kitchenSvg(viewBox,label,body){
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+viewBox+'" role="img" aria-label="'+esc(label)+'" font-family="Arial,sans-serif">'+body+'</svg>'
}

const kitchenPlanes=[
  ['Открывание','Условные вылеты дверец и ящиков. Открывайте технику по очереди.'],
  ['Тумбы','Срез на высоте 500 мм. Тумбы 560 мм, пенал 600 мм. Резерв техники 590 мм.'],
  ['Столешница','Столешница 3 300 × 600 мм. Между краями панели и мойки свободно 1 010 мм.'],
  ['Навесные','Срез на высоте 1 650 мм. Шкафы 360 мм, вытяжка 400 мм.'],
  ['Над вытяжкой','Срез на высоте 2 300 мм через те же шкафы и съёмную панель канала. Над холодильником свободно.']
]
const kitchenCameras=['От окна','От стола','От мойки']
function kitchenLoad(space){
  const [x,y,z,X,Y,Z]=space.box,w=X-x,d=Y-y,h=Z-z
  const [name,a,b,c]=space.name==='Приборы'?['Вставка для ножей',168,480,60]:
    space.name==='Доски'?['Доска на ребре',20,400,300]:
    space.name==='Сковороды'?['Сковорода с ручкой',280,450,110]:
    space.name==='Кастрюли'?['Кастрюля',320,280,180]:
    space.name.includes('Тарелки')?['Стопка тарелок',250,250,140]:
    space.name.includes('Кружки')?['Кружка',125,95,115]:['Контейнер',180,240,140]
  const fits=a<=w&&b<=d&&c<=h
  const across=Math.floor(w/a),count=Math.min(across*Math.floor(d/b),name==='Доска на ребре'?5:8)
  const items=Array.from({length:fits?count:0},(_,i)=>[i%across*a,Math.floor(i/across)*b,a,b,c])
  return {w,d,h,name,a,b,c,fits,items}
}
function kitchenSample(space,empty){
  const {w,d,h,name,a,b,c,fits,items}=kitchenLoad(space)
  let out=R(0,0,w,d,'#e4f4eb',0,ink,3)
  if(!empty)for(const [u,v] of items)out+=R(w-u-a,d-v-b,a,b,'#efc994',Math.min(a,b)/8,ink,2)
  return kitchenSvg([-12,-12,w+24,d+24].join(' '),'Раскладка сверху · фасад внизу',out)+
    '<p>Внутри '+[w,d,h].join(' × ')+' мм. '+(empty?'':esc(name)+' · '+[a,b,c].join(' × ')+' мм. '+(fits?'Пробная раскладка без зазоров.':'Не помещается.'))+'</p>'
}

function openKitchen(start='drawing'){
  if(start==='section')return openFurniture('kitchen',{tab:'plan',plane:5})
  if(start==='front')return openFurniture('kitchen',{projection:'front'})
  openFurniture('kitchen',{tab:start})
}
