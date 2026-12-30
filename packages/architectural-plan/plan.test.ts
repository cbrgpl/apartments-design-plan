import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {resolvePlan, type ArchitecturalPlan} from './index.ts'

const example=readFileSync(new URL('./example.json',import.meta.url),'utf8')
const plan=():ArchitecturalPlan=>JSON.parse(example)

test('Изменение ширины пересчитывает контур, стену, проём и привязки',()=>{
  const source=plan()
  const initial=resolvePlan(source)
  const wider=resolvePlan(source,{width:4200})
  assert.equal(initial.rooms[0].areaM2,10.8)
  assert.equal(wider.rooms[0].areaM2,12.6)
  assert.equal(wider.walls[0].length,4200)
  assert.equal(wider.openings[0].offset,3200)
  assert.deepEqual(wider.furniture[0],{id:'desk1',name:'Стол',modelRef:'desk',roomRef:'room',x:2100,y:20,z:0,rotation:0})
  assert.equal(wider.connections[0].x,2100)
  assert.equal(wider.connections[0].y,0)
  assert.equal(wider.connections[0].z,900)
  assert.deepEqual(source,plan())
})

test('Левая грань вертикальной стены, свободная установка и отметка пола',()=>{
  const source=plan()
  source.rooms[0].floor=50
  source.walls[0].startRef='a'
  source.walls[0].endRef='d'
  source.openings=[]
  source.furniture[0].anchor={kind:'wall',wallRef:'north',side:'left',offset:300,gap:20}
  source.connections[0].anchor={kind:'free',at:[100,200],rotation:45}
  const result=resolvePlan(source)
  const {x,y,z,rotation}=result.furniture[0]
  assert.deepEqual([x,y,z,rotation],[100,300,50,270])
  assert.deepEqual(result.connections[0],{id:'outlet',name:'Розетка',system:'power',roomRef:'room',x:100,y:200,z:950,rotation:45})
})

test('Некорректные формулы и геометрия не дают частичный результат',()=>{
  const source=plan()
  assert.throws(()=>resolvePlan(source,{missing:0}),/параметр/)
  assert.throws(()=>resolvePlan(source,{width:800}),/Проём/)
  assert.throws(()=>resolvePlan(source,{wall:0}),/стены/)
  source.formulas.center='2 * $loop'
  source.formulas.loop='$center'
  assert.throws(()=>resolvePlan(source),/Циклическая/)
  source.formulas.loop='$missing'
  assert.throws(()=>resolvePlan(source),/Неизвестная ссылка/)
  source.formulas.loop='1 / 0'
  assert.throws(()=>resolvePlan(source),/Деление/)
})

test('Ссылки учитывают вид объекта, идентификаторы уникальны во всём документе',()=>{
  const source=plan()
  source.openings[0].wallRef='room'
  assert.throws(()=>resolvePlan(source),/Неизвестный объект/)
  source.connections[0].id='desk1'
  assert.throws(()=>resolvePlan(source),/повторный id/)
})

test('Входные данные · два проёма могут касаться и стоять один над другим, перекрытие недопустимо',()=>{
  const document=plan()
  const door=document.openings[0]
  document.openings.push({...door,id:'upper',kind:'window',bottom:2100,height:500})
  assert.equal(resolvePlan(document).openings.length,2)
  document.openings[1].bottom=2099.9
  assert.throws(()=>resolvePlan(document),/door × upper/)
  document.openings[1].wallRef='missing'
  assert.throws(()=>resolvePlan(document),/demo.upper.wallRef.*missing/)
  document.openings[1].wallRef='north'
  document.openings[1].swing={side:'left',hinge:'end'}
  assert.throws(()=>resolvePlan(document),/upper.swing/)
})
