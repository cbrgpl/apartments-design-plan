'use strict'

// Хозяйство живёт по тем же часам, что и персонаж. Все таймеры отсчитывают секунды до события.
function createDay(log){
  const {activities,recipes,hasIngredients,purchase,startHome}=typeof module!=='undefined'?require('./routines.js'):routineBook
  const needs={food:35,energy:68,hygiene:49,water:65,comfort:74,mood:66}
  const items={meal:false,dirty:false,door:false,cycle:0}
  const stats={cooked:0,eaten:0,washed:0,hours:0,earned:0,spent:0,orders:0,cleaned:0,loads:0,projects:0,blocked:0}
  const house=startHome()
  const stock=house.groceries
  const clamp=n=>Math.min(100,Math.max(0,n))
  const available=recipe=>hasIngredients(stock,recipe)
  function bestRecipe(){
    const options=Object.keys(recipes).filter(available)
    return options.length?options[stats.cooked%options.length]:null
  }
  function buy(cart){
    const result=purchase(house,cart)
    if(result.ok){
      stats.spent+=result.cost
      log('Заказ на '+result.cost+' ₽ · доставка через 25 мин')
    }
    return result
  }
  function unavailable(id,recipe){
    if(typeof id!=='string' || !Object.hasOwn(activities,id))return 'Неизвестное действие'
    switch(id){
      case 'cook':
        if(items.meal)return 'Еда уже на столе'
        if(items.dirty)return 'Сначала вымойте посуду'
        if(items.cycle)return 'Идёт мойка посуды'
        if(!available(recipe))return 'Нужны продукты. Откройте доставку'
        break
      case 'eat':if(!items.meal)return 'Сначала приготовьте еду';break
      case 'dishes':case 'handwash':if(!items.dirty)return 'Грязной посуды нет';break
      case 'collect':
        if(!house.delivery)return 'Нет заказа'
        if(house.delivery.remaining)return 'Заказ ещё в пути'
        break
      case 'coffee':if(!stock.coffee)return 'Закажите кофе';break
      case 'feed':if(!stock.pet)return 'Закажите корм';break
      case 'work':case 'project':
        if(needs.energy<(id==='work'?15:32))return 'Сначала отдохните'
        if(id==='project' && (needs.mood<40 || needs.food<25 || needs.water<25))return 'Для проекта нужны еда, вода и хорошее настроение'
        break
      case 'laundry':
        if(house.washer)return 'Идёт стирка'
        if(house.washed)return 'Развесьте мокрое бельё'
        if(house.drying || house.dry)return 'Сначала освободите сушилку'
        if(house.laundry<15)return 'Пока мало грязных вещей'
        if(!stock.powder)return 'Закажите порошок'
        break
      case 'hang':if(!house.washed)return 'В машине нет выстиранного белья';break
      case 'fold':if(!house.dry)return 'Нет сухого белья';break
      case 'trash':if(house.trash<1)return 'Ведро пустое';break
      case 'clean':case 'wipe':if(house.cleanliness>=99)return 'Дома чисто';break
    }
    return ''
  }

  function choose(clock){
    const hour=clock/3600
    if(house.delivery?.remaining===0)return 'collect'
    if(needs.comfort<25)return 'toilet'
    if(needs.water<30)return 'drink'
    if(items.dirty)return 'dishes'
    if(items.meal)return 'eat'
    if(needs.energy<14 || hour>=22 || hour<5)return 'sleep'
    const canCook=bestRecipe()
    if(!house.delivery && (!canCook || !stock.pet || !stock.powder)){
      const cart={eggs:3,milk:4,oats:1,pasta:2,veg:2,pet:4,powder:2}
      for(const id in cart)cart[id]=Math.max(0,cart[id]-stock[id])
      if(!buy(cart).ok && !canCook)buy({oats:1,milk:1})
    }
    if(needs.food<48 && canCook && !items.cycle)return 'cook'
    if(house.trash>=73)return 'trash'
    if(house.petFood<36 && stock.pet)return 'feed'
    if(house.litter<29)return 'litter'
    if(house.plants<30)return 'plants'
    if(house.washed)return 'hang'
    if(house.dry)return 'fold'
    if(house.laundry>=65 && !unavailable('laundry'))return 'laundry'
    if(house.cleanliness<42)return 'clean'
    if(needs.hygiene<38)return 'shower'
    if(needs.mood<35)return 'read'
    if(needs.energy<33)return 'rest'
    if(house.balance<300 && !house.delivery)return 'work'
    if(hour>=9 && hour<18)return hour<13 && !unavailable('project')?'project':'work'
    if(hour>=19 && hour<20)return 'tv'
    if(needs.mood<65)return 'air'
    return 'rest'
  }

  function finish(id,recipe){
    const dirty=n=>{house.trash=clamp(house.trash+n)}
    function paid(hours,amount){
      house.balance+=amount
      stats.hours+=hours
      stats.earned+=amount
      log((hours===1?'Час работы':'Проект сдан')+' · +'+amount+' ₽')
    }
    switch(id){
      case 'cook':
        for(const [key,n] of Object.entries(recipes[recipe].ingredients))stock[key]-=n
        house.meal=recipe;items.meal=true;stats.cooked++
        house.cleanliness=clamp(house.cleanliness-8);dirty(14)
        log('На столе · '+recipes[recipe].label);break
      case 'eat':
        needs.food=clamp(needs.food+recipes[house.meal].food)
        needs.mood=clamp(needs.mood+7)
        items.meal=false;house.meal=null;items.dirty=true;stats.eaten++
        log('Посуда ждёт мойки');break
      case 'dishes':items.door=false;items.dirty=false;items.cycle=1800;log('Посудомойка запущена на 30 мин');break
      case 'handwash':items.dirty=false;stats.washed++;log('Посуда вымыта вручную');break
      case 'collect':
        for(const [key,n] of Object.entries(house.delivery.cart))stock[key]+=n
        house.delivery=null;stats.orders++;dirty(8)
        log('Покупки разложены');break
      case 'drink':needs.water=100;needs.comfort=clamp(needs.comfort-12);log('Стакан воды');break
      case 'coffee':
        stock.coffee--;dirty(3)
        needs.energy=clamp(needs.energy+18);needs.comfort=clamp(needs.comfort-16)
        log('Кофе готов');break
      case 'wash':needs.hygiene=100;log('Умывание завершено');break
      case 'toilet':needs.comfort=100;log('Санузел · руки вымыты');break
      case 'shower':needs.hygiene=100;needs.mood=clamp(needs.mood+12);house.laundry=clamp(house.laundry+13);log('После душа');break
      case 'work':paid(1,350);break
      case 'project':stats.projects++;paid(2,850);break
      case 'rest':log('Отдых завершён');break
      case 'tv':log('Фильм просмотрен');break
      case 'read':log('Глава прочитана');break
      case 'air':log('Перерыв на балконе');break
      case 'sleep':log('Доброе утро');break
      case 'wipe':house.cleanliness=clamp(house.cleanliness+18);log('Кухня чистая');break
      case 'clean':house.cleanliness=100;stats.cleaned++;dirty(7);log('Полы чистые, пылесос на месте');break
      case 'trash':house.trash=0;log('Мусор вынесен');break
      case 'laundry':stock.powder--;house.laundry=0;house.washer=2700;log('Началась стирка · 45 мин');break
      case 'hang':house.washed=false;house.drying=7200;log('Бельё на сушилке · 2 ч');break
      case 'fold':house.dry=false;stats.loads++;log('Чистые вещи в шкафу');break
      case 'feed':stock.pet--;house.petFood=100;dirty(3);log('Шпиц и кошка накормлены');break
      case 'litter':house.litter=100;dirty(12);log('Лоток чистый');break
      case 'plants':house.plants=100;log('Цветы политы');break
    }
  }
  function timer(){
    return Math.min(items.cycle||Infinity,house.delivery?.remaining||Infinity,house.washer||Infinity,house.drying||Infinity)
  }
  function finished(object,key,seconds){
    if(!object?.[key])return false
    object[key]=Math.max(0,object[key]-seconds)
    return object[key]===0
  }
  function tick(seconds,doing){
    const h=seconds/3600,sleep=doing==='sleep'
    const working=doing==='work' || doing==='project'
    const rest=doing==='rest'||doing==='tv'||doing==='read'||doing==='air'
    needs.food=clamp(needs.food-h*(sleep?2:6))
    needs.water=clamp(needs.water-h*(sleep?2:10))
    needs.comfort=clamp(needs.comfort-h*(sleep?2:8))
    needs.hygiene=clamp(needs.hygiene-h*(doing==='clean'?16:3))
    needs.energy=clamp(needs.energy+h*(sleep?13:doing==='rest'?72:rest?12:working?-11:doing==='clean'?-18:-5))
    const irritation=house.trash>=75?4:0
    needs.mood=clamp(needs.mood+h*((rest?40:sleep?3:working?-10:-2)-irritation))
    house.cleanliness=clamp(house.cleanliness-1.4*h)
    house.petFood=clamp(house.petFood-5*h)
    house.litter=clamp(house.litter-4*h)
    house.plants=clamp(house.plants-1.8*h)
    house.laundry=clamp(house.laundry+1.7*h)
    if(finished(items,'cycle',seconds)){stats.washed++;log('Посуда чистая')}
    if(finished(house.delivery,'remaining',seconds))log('Курьер оставил пакет у двери')
    if(finished(house,'washer',seconds)){house.washed=true;log('Пора развесить бельё')}
    if(finished(house,'drying',seconds)){house.dry=true;log('Бельё высохло')}
  }
  return {needs,items,house,stats,bestRecipe,buy,unavailable,choose,finish,timer,tick}
}
if(typeof module!=='undefined')module.exports={createDay}
