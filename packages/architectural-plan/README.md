# architectural-plan

Параметрический этаж v2. [Контракт](model/index.ts) · [JSON Schema Draft 7](model/schema.json) · [Пример](example.json) · [Выражения](../expressions/README.md)

```ts
import {buildArchitecturalScene, type ArchitecturalPlan} from 'architectural-plan'
import type {FurnitureModel} from '@apartments/furniture-lib'

export function openFloor(plan: ArchitecturalPlan, furniture: Record<string,FurnitureModel>) {
  return buildArchitecturalScene(plan, {furniture})
}
```

Для показа передайте результат в [DesignViewer](../viewer/README.md) либо в `engine.scene.load`. Пакет не зависит от Vue и конкретной квартиры. Зависимости — `@apartments/expressions`, `@apartments/furniture-lib`, `@apartments/design-engine` и Ajv 8.

1. `validatePlan` проверяет входную структуру. `resolvePlan(plan, overrides, sizes)` вычисляет формулы, координаты и привязки в мм. `sizes` задаёт Ш × Г × В по ID экземпляров. Для сцены эти значения получает `buildArchitecturalScene` из переданного реестра.
2. X направлена вправо, Y вниз по листу, Z вверх. Контур помещения задаётся ссылками на вершины без повторения первой точки. Стена задаётся осью и толщиной. Начало проёма отсчитывается от начала стены. Перекрытие в горизонтальном и вертикальном диапазонах одновременно недопустимо.
3. У изделия опорная точка находится в середине нижнего заднего ребра. На стене `side` выбирает нормаль и направление фасада. Положительный свободный поворот направлен по часовой стрелке.
4. В `bindings` объявляются ссылки для полей размещения. Например, `"kitchenSpan": {"instanceRef":"kitchen","property":"width"}` даёт ширину в формуле `"$exterior + $kitchenWidth - $kitchenSpan / 2"`. Также доступны `depth`, `height`, `xMin`, `xMax`, `yMin`, `yMax`, `zMin`, `zMax`. Зависимости от граней вычисляются по запросу. При цикле ошибка содержит путь через экземпляры.
5. `fixtures` описывает оборудование и обстановку вне реестра мебели. `labelAt` задаёт положение подписи помещения. У двери `swing` задаёт сторону и петлю. Отсутствующие данные о навеске не дополняются догадками.
6. Для проверки другого проекта замените документ, реестр и прикладные примечания. [Учебная комната](http://127.0.0.1:8766/demo/plan.html) изменяет ширину и глубину без правок в движке и виджете.

Для линзы «Доступ» передайте в `traces` результат `furnitureAccess(index, roomId)`. Без номера комнаты функция строит зоны для всего этажа. Для раскладной мебели `unfoldedAccess(body, depth)` показывает дополнительную полосу от закрытого габарита до полной глубины в единицах движка.

Сборка выполняется командой `npm run build:lib` из корня. Нормативный контракт находится в [документации формата](../../docs/technical/2026-12-29-architectural-plan-r01.md).
