const assert = require('node:assert/strict')
const { test } = require('node:test')
const { execFileSync } = require('node:child_process')
const { mkdtempSync, readFileSync, writeFileSync, unlinkSync, rmdirSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const catalog = require('./catalog-v1.json')
const { inspect } = require('./resolve.js')
const base = require('./examples/base.json')
const wardrobe = require('./examples/wardrobe.json')
const models = [base, wardrobe, ...process.argv.slice(2).map(path => JSON.parse(readFileSync(path, 'utf8')))]

test('Справочник и исходные JSON соответствуют типам', () => {
  // При обычном импорте JSON TypeScript теряет литеральные типы и длины кортежей.
  const dir = mkdtempSync(join(tmpdir(), 'furniture-'))
  const file = join(dir, 'check.ts')
  writeFileSync(file, [
    'import type { Catalog, FurnitureModel } from ' + JSON.stringify(join(__dirname, 'model')),
    'const catalog: Catalog = ' + JSON.stringify(catalog),
    ...models.map((model, i) => 'const model' + i + ': FurnitureModel = ' + JSON.stringify(model))
  ].join('\n'))
  try {
    execFileSync('tsc', ['--noEmit', '--strict', '--target', 'es2022', '--module', 'commonjs',
      '--resolveJsonModule', file], { stdio: 'inherit' })
  } finally {
    unlinkSync(file)
    rmdirSync(dir)
  }
})

for (const model of models) test(model.project.name, () => { inspect(model) })

test('Шесть деталей drawerBox и пересчёт при ширине 700 мм', () => {
  const nodes = inspect(base)
  function bounds(id) {
    const { origin, size } = nodes.get(id)
    return [...origin, ...origin.map((n, i) => n + size[i])]
  }
  assert.deepEqual(bounds('bottom'), [33, 16, 665, 567, 528, 681])
  assert.deepEqual(bounds('back'), [49, 512, 681, 551, 528, 849])
  assert.deepEqual(bounds('boxLeft'), [33, 16, 681, 49, 528, 849])
  assert.deepEqual(bounds('boxRight'), [551, 16, 681, 567, 528, 849])
  assert.deepEqual(bounds('front'), [18, 0, 665, 582, 16, 865])
  assert.deepEqual(bounds('inner'), [49, 16, 681, 551, 32, 849])
  const wider = structuredClone(base)
  wider.parameters.width.value = 700
  const changed = inspect(wider)
  assert.deepEqual(changed.get('drawer').size, [664, 528, 200])
  assert.deepEqual(changed.get('box').size, [634, 512, 184])
})

test('Доступ через дверь, ошибочные ссылки и циклы', () => {
  const sample = structuredClone(wardrobe)
  const nodes = inspect(sample)
  assert.deepEqual(nodes.get('drawer').opening.requiresOpen, ['door'])
  nodes.get('door').opening.requiresOpen = ['drawer']
  assert.throws(() => inspect(sample), /Цикл доступа/)
  nodes.get('door').opening.requiresOpen = ['shelf']
  assert.throws(() => inspect(sample), /Нет механизма/)
  sample.formulas.bay = '$drawerWidth'
  assert.throws(() => inspect(sample), /Цикл формул/)
  sample.formulas.bay = '$missing'
  assert.throws(() => inspect(sample), /Нет параметра/)
})

test('Буквы групп и номера методов зарезервированы в справочнике', () => {
  for (const table of Object.values(catalog.prefixes)) {
    for (const prefix of Object.values(table)) assert.match(prefix,/^[A-QS-Z]$/)
  }
  const methods = Object.values(catalog.fastenings).map(f => f.number)
  assert.equal(new Set(methods).size,methods.length)
  for (const number of methods) assert.match(number,/^R[1-9][0-9]*$/)
})

test('Изменение габарита одной стойки требует новой позиции', () => {
  const model = structuredClone(base)
  const [left,right] = model.root.children
  left.number = right.number = 'G1'
  right.dimensions[1] = 850
  assert.throws(() => inspect(model), /Конфликт обозначения G1/)
  delete right.number
  assert.equal(inspect(model).get(right.id).number,'G2')
  model.root.children.reverse()
  assert.equal(inspect(model).get(right.id).number,'G2')
})
