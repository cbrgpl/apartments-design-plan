# @apartments/expressions

Пакет TypeScript без зависимостей от Vue, Three.js и моделей проекта. [Публичный API](index.ts) · [Токены, грамматика и диагностика](../../docs/technical/2026-12-30-expressions-r01.md).

```ts
import {calculator, evaluateExpression, parseExpression, tokenizeExpression} from '@apartments/expressions'

const source = 'floor(($width - 2 * $gap) / 3)'
const tokens = tokenizeExpression(source)
const tree = parseExpression(source)
const size = evaluateExpression(tree, {width: 3600, gap: 20}) // 1186

const {values, calculate} = calculator(
  {width: 600, side: 18, gap: 15},
  {opening: '$width - 2 * $side', boxWidth: '$opening - 2 * $gap'},
  {width: 700}
)
console.log(values.boxWidth) // 634
console.log(calculate('$boxWidth / 2', 'center')) // 317
```

`calculator(parameters, formulas, overrides?)` принимает числовые параметры, именованные выражения и необязательные переопределения. Каждое окружение изолировано. Метод `calculate` принимает число или строку и путь к полю для сообщения об ошибке. Имена передаются без префикса `$`. Текст выражения не исполняется как JavaScript.

Из корня запустите `npm test -w @apartments/expressions`.

Необязательный третий аргумент `calculate` — функция поиска дополнительных переменных конкретного поля. Параметры и формулы имеют приоритет. Для ссылок на экземпляры её передаёт библиотека архитектурного плана.
