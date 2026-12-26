'use strict'

// Стоимость одной игровой порции или одного применения.
const products={
  eggs:{label:'Яйца',price:45}, veg:{label:'Овощи',price:60},
  pasta:{label:'Макароны',price:40}, oats:{label:'Хлопья',price:25},
  milk:{label:'Молоко',price:35}, coffee:{label:'Кофе',price:40},
  pet:{label:'Корм',price:70}, powder:{label:'Порошок',price:55}
}
const deliveryFee=80
const recipes={
  omelet:{label:'Омлет',ingredients:{eggs:1,milk:1},minutes:11,food:65},
  pasta:{label:'Паста с овощами',ingredients:{pasta:1,veg:1},minutes:21,food:80},
  salad:{label:'Салат',ingredients:{veg:2},minutes:6,food:45},
  porridge:{label:'Овсяная каша',ingredients:{oats:1,milk:1},minutes:9,food:55}
}

// Этапы привязаны к местам в квартире. Длительность задана в игровых секундах.
const activities={
  cook:{label:'Приготовить',steps:[['fridge',30,'Берёт продукты'],['stove',600,'Готовит на плите'],['table',30,'Накрывает на стол']]},
  eat:{label:'Поесть',steps:[['table',900,'Ест за столом']]},
  dishes:{label:'Мыть посуду',steps:[['table',30,'Собирает посуду'],['machine',90,'Загружает посуду']]},
  handwash:{label:'Вымыть вручную',steps:[['table',30,'Собирает посуду'],['sink',270,'Моет посуду в раковине']]},
  drink:{label:'Выпить воды',steps:[['sink',45,'Пьёт воду']]},
  coffee:{label:'Сварить кофе',steps:[['floorKitchen',150,'Варит кофе'],['table',300,'Пьёт кофе']]},
  collect:{label:'Забрать заказ',steps:[['entry',30,'Забирает пакет у двери'],['fridge',90,'Раскладывает продукты']]},
  work:{label:'Поработать',steps:[['desk',3600,'Работает за компьютером']]},
  project:{label:'Сдать проект',steps:[['desk',7200,'Готовит и сдаёт проект']]},
  rest:{label:'Отдохнуть',steps:[['sofa',1200,'Отдыхает на диване']]},
  tv:{label:'Смотреть кино',steps:[['sofa',5400,'Смотрит фильм']]},
  read:{label:'Почитать',steps:[['floorStudy',30,'Выбирает книгу'],['loggia',1770,'Читает на лоджии']]},
  air:{label:'На балкон',steps:[['balcony',600,'Дышит свежим воздухом']]},
  sleep:{label:'Лечь спать',steps:[['bed',28800,'Спит']]},
  wash:{label:'Умыться',steps:[['basin',300,'Умывается']]},
  shower:{label:'Принять душ',steps:[['shower',720,'Принимает душ']]},
  toilet:{label:'В туалет',steps:[['wc',180,'В туалете'],['basin',45,'Моет руки']]},
  clean:{label:'Пропылесосить',steps:[
    ['vacuum',30,'Берёт пылесос'],['floorHall',90,'Пылесосит у двери'],['floorKitchen',150,'Убирает кухню'],
    ['floorLiving',150,'Пылесосит ковёр'],['floorStudy',120,'Убирает кабинет'],['floorOffice',120,'Убирает офис'],
    ['floorBedroom',150,'Убирает спальню'],['floorCorridor',60,'Убирает коридор'],['vacuum',30,'Возвращает пылесос']
  ]},
  wipe:{label:'Протереть кухню',steps:[['sink',30,'Смачивает губку'],['stove',150,'Чистит плиту'],['table',90,'Протирает стол']]},
  trash:{label:'Вынести мусор',steps:[['sink',45,'Завязывает пакет'],['entry',135,'Выносит мусор']]},
  laundry:{label:'Постирать',steps:[['floorBedroom',90,'Собирает вещи'],['washer',60,'Загружает машину']]},
  hang:{label:'Развесить бельё',steps:[['washer',60,'Выгружает бельё'],['balcony',300,'Развешивает бельё']]},
  fold:{label:'Убрать бельё',steps:[['balcony',120,'Снимает сухое бельё'],['floorBedroom',300,'Складывает вещи в шкаф']]},
  feed:{label:'Покормить',steps:[['bowls',60,'Кормит шпица'],['cat',60,'Кормит кошку']]},
  litter:{label:'Убрать лоток',steps:[['litter',180,'Меняет наполнитель'],['basin',45,'Моет руки']]},
  plants:{label:'Полить цветы',steps:[['sink',30,'Наполняет лейку'],['floorOffice',60,'Поливает цветы в офисе'],['balcony',60,'Поливает цветы на балконе']]}
}
function stepsFor(id,recipe){
  if(id!=='cook')return activities[id].steps
  const dish=recipes[recipe]
  const prep=recipe==='salad'?'sink':'stove'
  return [activities.cook.steps[0],[prep,(dish.minutes-1)*60,'Готовит · '+dish.label],activities.cook.steps[2]]
}

function startHome(){
  return {
    balance:1250,groceries:{eggs:2,veg:2,pasta:1,oats:1,milk:2,coffee:2,pet:2,powder:2},
    meal:null,delivery:null,cleanliness:62,trash:39,laundry:56,washer:0,washed:false,drying:0,dry:false,
    petFood:68,litter:61,plants:60
  }
}
function hasIngredients(stock,recipe){
  return typeof recipe==='string' && Object.hasOwn(recipes,recipe) &&
    Object.entries(recipes[recipe].ingredients).every(([id,n])=>stock[id]>=n)
}
function purchase(house,cart){
  if(house.delivery)return {ok:false,reason:'Сначала заберите предыдущий заказ'}
  if(!cart || typeof cart!=='object' || Array.isArray(cart))return {ok:false,reason:'Некорректная корзина'}
  const order={}
  let cost=deliveryFee
  for(const [id,n] of Object.entries(cart)){
    if(!Object.hasOwn(products,id) || !Number.isInteger(n) || n<0 || n>20)return {ok:false,reason:'Проверьте товары и количество'}
    if(!n)continue
    order[id]=n
    cost+=n*products[id].price
  }
  if(!Object.keys(order).length)return {ok:false,reason:'Добавьте продукты в корзину'}
  if(cost>house.balance)return {ok:false,reason:'Недостаточно денег. Поработайте за компьютером'}
  house.balance-=cost
  house.delivery={cart:order,cost,remaining:25*60}
  return {ok:true,cost}
}

const routineBook={activities,recipes,products,deliveryFee,stepsFor,startHome,hasIngredients,purchase}
if(typeof module!=='undefined')module.exports=routineBook
