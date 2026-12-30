const messages={
  view:['Ракурс','View'],style:['Стиль','Style'],projection:['Проекция','Projection'],top:['Сверху','Top'],
  bottom:['Снизу','Bottom'],front:['Спереди','Front'],back:['Сзади','Back'],left:['Слева','Left'],right:['Справа','Right'],
  iso:['Изометрия','Isometric'],free:['Свободный обзор','Orbit'],orthographic:['Ортографическая','Orthographic'],
  perspective:['Перспективная','Perspective'],materials:['Материалы','Materials'],diagram:['Схема','Diagram'],
  drawing:['Чертёж','Drawing'],wireframe:['Каркас','Wireframe'],xray:['Рентген','X-ray'],
  lens:['Линза','Lens'],none:['Без линзы','No lens'],ids:['Копирование ID','Copy IDs'],copy:['Скопировать','Copy'],
  copied:['Скопировано','Copied'],measure:['Измерить','Measure'],dimensions:['Размеры','Dimensions'],
  selectTwo:['Укажите две точки','Choose two points'],reset:['Сбросить','Reset'],cut:['Сечение','Section'],
  empty:['Пустой срез','Empty section'],section:['Секущая плоскость','Cutting plane'],high:['До','To'],low:['От','From'],
  arbitrary:['Под углом','Oblique'],angle:['Угол','Angle'],offset:['Смещение','Offset'],labels:['Выноски','Callouts'],
  names:['Названия','Labels'],filter:['Фильтр обозначений','Filter part numbers'],layers:['Слои','Layers'],
  details:['Открыть отдельно','Isolate'],parent:['На уровень выше','Parent'],closer:['Приблизить','Zoom in'],
  farther:['Отдалить','Zoom out'],fit:['Вписать в окно','Fit to view'],close:['Закрыть','Close'],show:['Показать всё','Show all'],
  hideAll:['Скрыть всё','Hide all'],hide:['Скрыть','Hide'],remove:['Снять выбор','Clear selection'],open:['Открыть','Open'],shut:['Закрыть','Close'],
  motion:['Открывание','Movement'],blocked:['Сначала измените положение','Change first'],floor:['Низ от пола','Above floor'],
  opening:['Открывание','Opening'],clickMode:['Действие по нажатию','Click action'],selectMode:['Выделение','Select'],
  interactive:['Интерактив','Interactive'],travel:['Ход','Travel'],
  selectHint:['Выберите подвижную часть на модели или в списке, чтобы настроить ход.','Select a moving part in the model or list to adjust its travel.'],
  toggleHint:['Нажмите на подвижную часть, чтобы открыть или закрыть её.','Click a moving part to open or close it.'],
  spread:['Разнесение','Explode'],tools:['Инструменты','Tools'],units:['мм','mm'],controls:['Управление видом','View controls'],
  pan:['Сдвиг камеры','Pan camera'],panLeft:['Влево','Move left'],panRight:['Вправо','Move right'],
  panUp:['Вверх','Move up'],panDown:['Вниз','Move down'],
  canvas:['Модель. WASD или Ctrl и перетаскивание — сдвиг, + и − — масштаб, Home — вписать.','Model. WASD or Ctrl-drag to pan, + and − to zoom, Home to fit.'],
  unavailable:['Нет WebGL 2. Проверьте аппаратное ускорение.','WebGL 2 unavailable. Check hardware acceleration.'],
  lost:['Восстанавливаем изображение…','Restoring graphics…'],return:['Назад','Back'],
  disabled:['Недоступно в этой линзе','Unavailable in this lens'],part:['Выбрать элемент','Select an item'],
  collisions:['Коллизии','Collisions'],clearance:['Зазор','Clearance'],intersection:['Пересечение','Intersection'],
  junction:['Свободный торец','Free wall end'],outline:['Граница помещения','Room boundary'],
  'above-ceiling':['Выше потолка','Above ceiling'],'floor-step':['Перепад пола','Floor step'],'below-floor':['Ниже пола','Below floor'],conflict:['Конфликт','Conflict'],
  parallel:['Параллельность','Parallelism'],coincident:['Совпадение','Coincidence'],distance:['Расстояние','Distance'],
  checks:['Проверки','Checks'],sample:['Проверить ход','Check movement'],result:['Найдено','Found'],
  required:['Требуется','Required'],actual:['Фактически','Actual'],selectMotion:['Выберите механизм','Select a mechanism'],
  openSize:['Открытый габарит','Open bounds'],azimuth:['Азимут','Azimuth'],elevation:['Наклон','Tilt']
}
export type Label=keyof typeof messages
export type Locale='ru'|'en'
export function label(id:string,locale:Locale){
  return Object.hasOwn(messages,id)?messages[id as Label][locale==='en'?1:0]:id
}
export function format(value:number,locale:Locale){
  return String(Math.round(value*10)/10).replace('.',locale==='ru'?',':'.')
}
