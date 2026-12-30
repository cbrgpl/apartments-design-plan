import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Ajv} from 'ajv'
import example from './example.json' with {type:'json'}
import {planSchema, resolvePlan, type ArchitecturalPlan} from './index.ts'

const validate=new Ajv({strict:true}).compile<ArchitecturalPlan>(planSchema)
function plan(){
  const input:unknown=structuredClone(example)
  assert(validate(input))
  return input
}

test('Путь и позиция относятся к полю, в котором допущена ошибка',()=>{
  const source=plan()
  source.vertices[2].at[1]='2 + $missing'
  assert.throws(()=>resolvePlan(source),{code:'unknownReference',start:4,end:12,path:'vertices[2].at[1]'})
  source.formulas.center='$half'
  source.formulas.half='-$center'
  assert.throws(()=>resolvePlan(source),{code:'cycle',start:1,end:8,path:'formulas.half'})
  source.formulas.half='$width / 0'
  assert.throws(()=>resolvePlan(source),{code:'divisionByZero',start:7,end:8,path:'formulas.half'})
})

test('Контракт JSON и синтаксис выражения проверяются раздельно',()=>{
  const source=plan()
  assert(!validate({...source,version:'1'}))
  assert(!validate({...source,formulas:{foo:['+',1,2]}}))
  assert(!validate({...source,parameters:{'bad-name':1}}))
  assert(!validate({...source,vertices:[{id:'a',at:[1]}]}))
  assert(!validate({...source,rooms:[{...source.rooms[0],extra:1}]}))
  source.furniture[0].anchor={kind:'free',at:['$width / 2','max(100, $depth - 500)'],rotation:'45 * 2'}
  assert(validate(source))
  assert.equal(resolvePlan(source).furniture[0].rotation,90)
  source.formulas.center='1 +'
  assert(validate(source))
  assert.throws(()=>resolvePlan(source),{code:'syntax',start:3,end:3,path:'formulas.center'})
})
