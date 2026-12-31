import assert from 'node:assert/strict'
import { test } from 'node:test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { catalog, inspect, type FurnitureModel } from './index.ts'

const base: FurnitureModel = JSON.parse(readFileSync(new URL('./examples/base.json',import.meta.url),'utf8'))
const wardrobe: FurnitureModel = JSON.parse(readFileSync(new URL('./examples/wardrobe.json',import.meta.url),'utf8'))
const content:FurnitureModel=JSON.parse(readFileSync(new URL('./examples/content.json',import.meta.url),'utf8'))
const models: FurnitureModel[] = [base, wardrobe, content, ...process.argv.slice(2).map(path => JSON.parse(readFileSync(path, 'utf8')))]

test('Справочник и исходные JSON соответствуют типам', () => {
  // При обычном импорте JSON TypeScript теряет литеральные типы и длины кортежей.
  const dir = mkdtempSync(join(tmpdir(), 'furniture-'))
  const file = join(dir, 'check.ts')
  writeFileSync(file, [
    'import type { Catalog, FurnitureModel } from ' + JSON.stringify(join(import.meta.dirname, 'model')),
    'const catalog: Catalog = ' + JSON.stringify(catalog),
    ...models.map((model, i) => 'const model' + i + ': FurnitureModel = ' + JSON.stringify(model))
  ].join('\n'))
  try {
    execFileSync(process.execPath, [fileURLToPath(import.meta.resolve('typescript/bin/tsc')), '--noEmit', '--skipLibCheck', '--strict', '--target', 'es2022', '--module', 'commonjs',
      '--resolveJsonModule', file], { stdio: 'inherit' })
  } finally {
    unlinkSync(file)
    rmdirSync(dir)
  }
})

for (const model of models) test(model.project.name, () => { inspect(model) })

test('Шесть деталей drawerBox и пересчёт при ширине 700 мм', () => {
  const nodes = inspect(base)
  function bounds(id:string) {
    const node = nodes.get(id)
    assert(node,id)
    const { origin, size } = node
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
  assert.deepEqual(changed.get('drawer')?.size, [664, 528, 200])
  assert.deepEqual(changed.get('box')?.size, [634, 512, 184])
})

test('Доступ через дверь, ошибочные ссылки и циклы', () => {
  const sample = structuredClone(wardrobe)
  const nodes = inspect(sample)
  assert.deepEqual(nodes.get('drawer')?.opening?.requiresOpen, ['door'])
  const door = nodes.get('door')?.opening
  assert(door)
  door.requiresOpen = ['drawer']
  assert.throws(() => inspect(sample), /Цикл доступа/)
  door.requiresOpen = ['shelf']
  assert.throws(() => inspect(sample), /Нет механизма/)
  sample.formulas.bay = '$drawerWidth'
  assert.throws(() => inspect(sample), {code:'cycle',path:'formulas.drawerWidth'})
  sample.formulas.bay = '$missing'
  assert.throws(() => inspect(sample), {code:'unknownReference',path:'formulas.bay'})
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
  assert(right.kind === 'panel')
  right.dimensions[1] = 850
  assert.throws(() => inspect(model), /Конфликт обозначения G1/)
  delete right.number
  assert.equal(inspect(model).get(right.id)?.number,'G2')
  model.root.children.reverse()
  assert.equal(inspect(model).get(right.id)?.number,'G2')
})

test('Общий язык выражений в размерах, смещении, толщине и ходе', () => {
  const model=structuredClone(base)
  model.formulas.opening='round($width - 2 * $side)'
  model.formulas.boxWidth='max(1, $opening - 2 * $gap)'
  model.materials[1].thickness='sqrt($side * $side)'
  const drawer=model.root.children[2]
  assert(drawer.kind==='module'&&drawer.opening?.methodRef==='pullOut')
  drawer.at[2]='($height - $frontHeight) / 2'
  drawer.opening.travel='min($travel, 400)'
  const nodes=inspect(model)
  assert.deepEqual(nodes.get('box')?.size,[534,512,184])
  assert.equal(nodes.get('left')?.size[0],18)
  assert.equal(nodes.get('drawer')?.origin[2],332.5)
  assert.equal(nodes.get('drawer')?.motion?.travel,400)
  drawer.opening.travel='$travel / 0'
  assert.throws(()=>inspect(model),{code:'divisionByZero',path:'root.children[2].opening.travel',start:8,end:9})
})

test('Поворот, путь до вложенного поля и ошибки материалов',()=>{
  const model=structuredClone(wardrobe)
  const section=model.root.children[4]
  assert(section.kind==='module')
  const door=section.children[0]
  assert(door.kind==='panel'&&door.opening?.methodRef==='swing')
  door.opening.angleDeg='-abs(45 * 2)'
  door.opening.pivot[1]='$t / 2'
  assert.deepEqual(inspect(model).get('door')?.motion,{methodRef:'swing',pivot:[0,9,0],angleDeg:-90})
  door.dimensions[0]='1 + $missing'
  assert.throws(()=>inspect(model),{code:'unknownReference',path:'root.children[4].children[0].dimensions[0]',start:4,end:12})
  model.materials[2].thickness='abs('
  assert.throws(()=>inspect(model),{code:'syntax',path:'materials.2.thickness',start:4,end:4})
})

test('Граница документа · повреждённая геометрия и комбинации полей механизма',()=>{
  const bad=structuredClone(base)
  const drawer=bad.root.children[2]
  assert(drawer.opening)
  Object.assign(drawer.opening,{methodRef:'absent'})
  assert.throws(()=>inspect(bad),/opening.methodRef/)
  Object.assign(drawer.opening,{methodRef:'slide',angleDeg:30})
  assert.throws(()=>inspect(bad),/opening/)
  Object.assign(bad.root.children[0],{at:null})
  assert.throws(()=>inspect(bad),/left.at/)
})

test('Наполнение · одиночный предмет и стилизованная группа',()=>{
  const nodes=inspect(content)
  assert.equal(nodes.get('shelf')?.contentId,undefined)
  assert.equal(nodes.get('vase')?.contentId,'vase')
  for(const id of ['jar','glass','lid'])assert.equal(nodes.get(id)?.contentId,'jar')
  const item=structuredClone(content)
  Object.assign(item.root.children[0],{isContent:'false'})
  assert.throws(()=>inspect(item),/shelf.isContent/)
  const nested=structuredClone(content)
  nested.root.isContent=true
  assert.throws(()=>inspect(nested),/Вложенный предмет/)
  const panel=structuredClone(base)
  Object.assign(panel.root.children[0],{isContent:true})
  assert.throws(()=>inspect(panel),/left.isContent/)
})
