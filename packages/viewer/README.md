# @apartments/viewer

Виджет Vue 3.5 для общей сцены. Требуются `@apartments/design-engine` и Three.js 0.180.0. Для проверки в монорепозитории выполните `npm run build:lib`, затем `npm run test:packages`. При установке вне проекта передайте npm локальные архивы зависимостей в одной команде. Тест [внешнего приложения](../../tools/packages.test.ts) показывает порядок установки.

```ts
import {mountViewer} from '@apartments/viewer'
import '@apartments/viewer/style.css'
import {buildFurnitureScene, sampleBase} from '@apartments/furniture-lib'

const host = document.querySelector<HTMLElement>('#viewer')!
host.style.height = '70vh'
const {viewer, dispose} = mountViewer(host, {
  scene: buildFurnitureScene(sampleBase),
  root: 'base',
  view: 'iso',
  locale: 'ru'
})
viewer.engine?.motion.move('base/drawer', 1, true)
// При закрытии страницы или панели вызовите dispose().
```

Для проекта Vue используйте именованный компонент `DesignViewer`. Вход `scene` принимает результат `buildArchitecturalScene` или `buildFurnitureScene`. Высоту области задаёт контейнер. Входы `root`, `focus` и `selected` отвечают за изоляцию, область просмотра и выбор. `view`, `styleMode`, `slice` и `initialLens` независимы.

| Назначение | API |
|---|---|
| Язык | `locale` для RU/EN, `translate` для имён модели и `names` для ключей линз и слоёв |
| События | `ready`, `selection`, `open`, `back`, `point`, `drag`, `lens`, `error` |
| Линзы | `lenses` регистрирует предметные режимы. `lensIds` ограничивает список встроенных и предметных линз. Режим `none` всегда доступен. Предикат `accepts` проверяет открытый узел. Слот `top` получает доступный список в `lenses` |
| Камера линзы | `initialView` задаёт начальный ракурс с возможностью переключения, `fixedView` закрепляет его. При выходе виджет восстанавливает прежний ракурс. |
| Клик по контурам | `handlePick(owners, hit)` получает ID владельцев попавших под курсор линий и областей `traces` и ID детали под ними. Верните `true`, если клик уже обработан. |
| Открывание | Встроенная линза `opening` доступна для корня с механизмами. Клик выбирает ближайший подвижный узел или сразу переключает его движение. В режиме выбора слот `lens` получает этот узел в `selected` для дополнительных сведений. |
| Инструменты | `spreadEnabled=false` отключает разнесение. `previewMode` оставляет ракурс и выбор линз для самостоятельного примера. Линза с `separatePanel` резервирует место рядом с холстом |
| Встраивание | Слоты `top`, `inspector`, `lens`. Предметную панель предоставляет приложение |
| Настройка | `orient`, `fit`, `lens`, `select`, `setLayers`, `usePreview` |
| Выдача | `createPictures()` использует отдельный холст для набора миниатюр или масштабных листов. После получения снимков вызовите `dispose()` |

Ctrl и перетаскивание левой кнопкой сдвигают камеру в тех же направлениях, что и WASD. На сенсорных экранах джойстик справа внизу управляет сдвигом, а панель инструментов располагается слева.

Каждый виджет владеет своими обработчиками, камерой и ресурсами. Для нового проекта передайте новую сцену. Связи и предписания по сборке передавайте через предметные линзы, как в [приложении](../app/app-schema/Schema.vue).
