import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve,join} from 'node:path'
import {check,cycles,violation} from './boundaries.ts'

const absolute=(name:string)=>resolve(import.meta.dirname,'../packages',name)
const modules=new Set(['order','order/lines','order/tax','cart','page','shared/ui'].map(absolute))
const issue=(source:string,target:string)=>violation(absolute(source),absolute(target),modules)

test('Внутренний файл и публичные точки входа соседних и дочерних модулей',()=>{
  assert.equal(issue('order/index.ts','order/model.ts'),undefined)
  assert.equal(issue('order/model.ts','order/lines/index.ts'),undefined)
  assert.equal(issue('order/lines/model.ts','order/tax/index.ts'),undefined)
  assert.equal(issue('page/index.ts','order/index.ts'),undefined)
  assert(issue('page/index.ts','order/model.ts'))
  assert(issue('cart/index.ts','order/lines/index.ts'))
  assert(issue('order/lines/model.ts','order/index.ts'))
  assert(issue('order/lines/model.ts','order/model.ts'))
})
test('Граф обнаруживает длинный цикл без ложной ошибки для общего импорта',()=>{
  const graph=new Map([['a',new Set(['b','c'])],['b',new Set(['c'])]])
  assert.deepEqual(cycles(graph),[])
  graph.set('c',new Set(['a']))
  assert.deepEqual(cycles(graph),['цикл: a → b → c → a'])
})
test('Пакетные границы распространяются на типы, динамические импорты, Vue и реэкспорты',t=>{
  const root=mkdtempSync(join(tmpdir(),'boundary-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const put=(file:string,source:string)=>writeFileSync(join(root,file),source)
  for(const name of ['viewer','design-engine','current-apartments']){
    mkdirSync(join(root,name))
    put(name+'/package.json',JSON.stringify({name}))
    put(name+'/index.ts','export type T = number')
  }
  put('viewer/index.ts',"export {T} from './bridge'")
  put('viewer/bridge.ts',"export type {T} from 'design-engine'")
  assert.equal(check(root),3)
  put('design-engine/index.ts',"export type T = import('viewer').T")
  assert.throws(()=>check(root),/цикл: .*viewer\/bridge.ts/)
  put('design-engine/index.ts',"export type T = number")
  put('viewer/Panel.vue',"<script setup lang='ts'>void import('current-apartments')</script>")
  assert.throws(()=>check(root),/запрещённая зависимость/)
  put('viewer/Panel.vue',"<script setup lang='ts'>void import('design-engine/private')</script>")
  assert.throws(()=>check(root),/приватный импорт/)
})
