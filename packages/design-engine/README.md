# @apartments/design-engine

Программное управление сценой. При передаче холста используется WebGL 2. Без холста доступны расчёт положения, камера, проверка расстояний, сечения, выбор и движение. Зависимость для рендеринга — Three.js 0.180.0. Сборка из корня — `npm run build:lib`.

```ts
import {createDesignEngine, center, measure, toMm, mm} from '@apartments/design-engine'
import {buildFurnitureScene, sampleBase} from '@apartments/furniture-lib'

const engine = createDesignEngine()
engine.scene.load(buildFurnitureScene(sampleBase))
engine.camera.setProjection('orthographic')
engine.camera.setView('top')
engine.renderer.setStyle('drawing')
engine.clipping.set({axis: 'z', min: mm(0), max: mm(1350)})
const a = center(engine.scene.body('base/front'))
engine.camera.setView('iso')
engine.motion.move('base/drawer', 1)
const b = center(engine.scene.body('base/front'))
console.log(toMm(measure(a, b).distance)) // 450
engine.dispose()
```

## Единицы

| Значение | Контракт |
|---|---|
| JSON и подписи | мм |
| Целая единица длины | 0,1 мм. `mm(16.5)` даёт 165 |
| Three.js | `(x, z, y)` в единицах движка, повторное масштабирование исключено |
| Метры GLB | `toMetres` делит на 10 000 |
| Площадь в м² | `toSquareMetres` делит на 100 000 000 |

Положительный угол вокруг Z направлен по часовой стрелке на плане. Половина шага округляется от нуля при фиксации граней. Для преобразованных значений в `precision` сохраняются путь, исходные и полученные миллиметры. Недопустимы нечисловые значения, выход за границы безопасного целого и вырожденные размеры. Численный допуск контакта — 0,000001 единицы сцены. Монтажный зазор задаётся отдельно.

## Состояние

1. `scene.load` проверяет дерево, ID, связи и порядок доступа до замены предыдущей сцены. У каждого узла свои локальные `at` и `size`. Группа задаёт габарит, визуализацию выполняют листья. `scene.body(id, 'design')` возвращает проектное положение, `scene.body(id)` физическое. `scene.visible()` учитывает видимость и экранные смещения.
2. `selection.select`, `selection.pick` и `selection.parent` меняют выбор. `scene.isolate` задаёт корень, `scene.region` обрезает вид по контуру. `camera.fit` вызывается отдельно. `camera.snapshot` и `camera.restore` переносят ракурс, проекцию, масштаб и сдвиг.
3. `motion.move(id, fraction, animate)` возвращает `false` при блокировке. Без холста шаг выполняет `motion.advance`. При открывании родителя перемещаются все подчинённые детали. `scene.explode` и `scene.offsets` меняют только представление.
4. `scene.collisions` отбирает кандидатов по мировым габаритам и проверяет разделяющие оси и опорные точки тел. `scene.sweep` проверяет совместное движение через заданное количество интервалов. Это дискретная проверка. `checkConstraints` диагностирует несовпадение, расстояние, параллельность и противоречия без автоматического перемещения.
5. `lenses.register` возвращает функцию удаления. `enter` может вернуть функцию очистки. `engine.on('selectionChange', callback)` возвращает отписку. Доступные события перечислены в [API](index.ts). После завершения вызовите `dispose`.
6. `renderer.setOverlay` принимает интерактивный слой Three.js с обновлением перед отрисовкой. Родитель выбираемого объекта задаёт `userData.pickId`. При выходе из линзы снимите слой вызовом `renderer.setOverlay()` и освободите его ресурсы. Для одноразового холста передайте `ownsCanvas: true` при создании движка, чтобы при уничтожении сразу освободить контекст WebGL.
