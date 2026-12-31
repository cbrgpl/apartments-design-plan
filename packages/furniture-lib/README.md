# @apartments/furniture-lib

Модель мебели v2, справочник v1 и вычисления для отдельного изделия или экземпляра этажа. Из корня выполните `npm run build:lib`. Пакет использует `@apartments/expressions`, `@apartments/design-engine` и Three.js 0.180.0. Vue подключает [Viewer](../viewer/README.md).

```ts
import {buildFurnitureScene, inspect, sampleBase} from '@apartments/furniture-lib'

const parts = inspect(sampleBase)
console.log(parts.get('drawer')?.size) // [564, 528, 200] в мм
const scene = buildFurnitureScene(sampleBase, {instanceId: 'desk'})
console.log(scene.roots[0].id) // desk
```

1. Исходный документ хранит мм и формулы. `inspect` проверяет версии, материалы, обозначения, вложенность, опоры, методы и порядок доступа. Идентификатор детали и номер типовой позиции различаются. Отсутствующее `qty` означает неизвестное количество.
2. В локальной системе U идёт вправо по фасаду, V от фасада к стене, Z вверх. `buildFurnitureScene` фиксирует общие грани и переносит все детали в дерево. У экземпляра `desk` локальный ящик `drawer` получает ID `desk/drawer`. Два экземпляра одного изделия управляются независимо.
3. В `opening` находятся ход, ось или угол и зависимости `requiresOpen`. `drawerSpace` вычисляет внутренние размеры прямоугольного короба и резервы направляющих. `shelfSpaces` возвращает нижние углы и размеры отделений прямоугольного шкафа с горизонтальными полками. В ведомость идут наружные размеры.
4. `assemblySteps` проверяет полноту рецепта и уникальность частей. `furnitureTools(model, recipe)` даёт связи выбранной ветви, крупный план соединения и порядок установки. После просмотра освободите пример и инструменты через `dispose`.
5. `tools.overlay()` предоставляет группу `object` и метод `update(engine, instanceId, ids, highlight)` для показа соединений на изделии. Передавайте набор локальных ID из `tools.links(localId)` и необязательный ID выделенной связи. Маркеры следуют за деталями при движении и разнесении. Их положения условные, без координат присадки.

## Наполнение

В [примере](parametric/examples/content.json) ваза задана одним компонентом, банка с крышкой — модулем. У обоих есть `isContent: true`. Признак поддерживается в формате v2, не требует нового декора или метода крепления в справочнике. `inspect` возвращает локальный `contentId`, а `buildFurnitureScene` привязывает его к экземпляру. Вкладка состава, разнесение и сборка работают с предметом целиком. Движения потомков остаются доступны на уровне изделия.

## Переход с furniture-4c-viewer

| Экспорт | Пакет назначения |
|---|---|
| `inspect`, `catalog`, `buildAssembly`, `mechanismScene`, типы модели | `@apartments/furniture-lib` |
| `mountViewer`, `DesignViewer` | `@apartments/viewer` |
| Команды сцены, камера и выбор | `@apartments/design-engine` |

Вместо передачи JSON вторым аргументом в `mountViewer` передайте объект с полем `scene: buildFurnitureScene(model)`.

[Формат](../../docs/technical/2026-12-28-furniture-model-r01.md) · [Шкаф в прихожей](http://127.0.0.1:8766/demo/) · [Проверка соединений](http://127.0.0.1:8766/proposals/entry-fastenings.html)
