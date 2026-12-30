import {test} from 'node:test'
import assert from 'node:assert/strict'
import {
  ExpressionError, calculator, evaluateExpression, parseExpression,
  tokenizeExpression, type ExpressionErrorCode
} from './index.ts'

test('Токены сохраняют исходное написание и полуоткрытые диапазоны',()=>{
  const source='max($w-2, +1.5e2)'
  const tokens=tokenizeExpression(source)
  assert.deepEqual(tokens.map(t=>[t.kind,t.text,t.start,t.end]),[
    ['identifier','max',0,3],['leftParen','(',3,4],['reference','$w',4,6],
    ['operator','-',6,7],['number','2',7,8],['comma',',',8,9],['operator','+',10,11],
    ['number','1.5e2',11,16],['rightParen',')',16,17],['eof','',17,17]
  ])
  for(const t of tokens)assert.equal(source.slice(t.start,t.end),t.text)
})

test('Приоритет, левая ассоциативность, унарный знак и повторное вычисление дерева',()=>{
  const tree=parseExpression('$width - 2 * $gap')
  assert(tree.kind==='binary'&&tree.token.text==='-'&&tree.right.kind==='binary')
  assert.equal(tree.right.token.text,'*')
  assert.equal(evaluateExpression(tree,{width:800,gap:10}),780)
  assert.equal(evaluateExpression(tree,{width:400,gap:20}),360)
  assert.equal(evaluateExpression('-(1 + 3) * -2.5'),10)
  assert.equal(evaluateExpression('10 - 4 - 2'),4)
  assert.equal(evaluateExpression('24 / 3 * 2'),16)
  assert.equal(evaluateExpression('1 + 2 * 3 / 4'),2.5)
  assert.equal(evaluateExpression('max(min(1100, 900), abs(-5))'),900)
  assert.equal(evaluateExpression('round(2.5) + ceil(1.1) + floor(sqrt(10))'),8)
  assert.equal(evaluateExpression('1e-2 + +1.25'),1.26)
})

function error(code:ExpressionErrorCode,start:number,end:number,path=''){
  return (e:unknown)=>e instanceof ExpressionError&&e.code===code&&e.path===path&&e.start===start&&e.end===end
}

test('Диагностика токенов, синтаксиса и вычисления',()=>{
  assert.throws(()=>tokenizeExpression('2 + %'),error('syntax',4,5))
  assert.throws(()=>parseExpression('(1+2'),error('syntax',4,4))
  assert.throws(()=>parseExpression('2 3'),error('syntax',2,3))
  assert.throws(()=>parseExpression('2 + * 4'),error('syntax',4,5))
  assert.throws(()=>evaluateExpression('1 / (3-3)'),error('divisionByZero',2,3))
  assert.throws(()=>evaluateExpression('min(1)'),error('arity',0,3))
  assert.throws(()=>evaluateExpression('sqrt(-1)'),error('nonFinite',0,4))
  assert.throws(()=>evaluateExpression('1e999'),error('nonFinite',0,5))
  assert.throws(()=>evaluateExpression('constructor(1)'),error('unknownFunction',0,11))
  assert.throws(()=>evaluateExpression('$toString'),error('unknownReference',0,9))
  for(const s of ['', '$', '2x', '1.2.3', '3 +', 'min(1,)', 'max(,2)', '1;2', 'globalThis.x', '$a[0]', '2(3)', 'x = 1']){
    assert.throws(()=>evaluateExpression(s),ExpressionError)
  }
  assert.throws(()=>parseExpression('-'.repeat(200)+'1'),{code:'limit'})
  assert.throws(()=>parseExpression('1'.repeat(4097)),{code:'limit'})
})

test('Цепочки формул не зависят от порядка, переопределения локальны',()=>{
  const entries=Array.from({length:1000},(_,i)=>['v'+i,i?'$v'+(i-1)+' + 1':'$width'])
  const parameters={width:3600}
  for(const list of [entries,entries.slice().reverse()]){
    const formulas=Object.fromEntries(list)
    assert.equal(calculator(parameters,formulas,{width:4000}).values.v999,4999)
    assert.equal(calculator(parameters,formulas).values.v999,4599)
  }
})

test('Пропущенные ссылки, запрещённые имена и циклы содержат путь',()=>{
  assert.throws(()=>calculator({},{w:'$h',h:'2 * $w'}),error('cycle',4,6,'formulas.h'))
  assert.throws(()=>calculator({},{w:'$h'}),error('unknownReference',0,2,'formulas.w'))
  assert.throws(()=>calculator({'bad-name':1},{}),error('invalidName',0,0,'parameters'))
  assert.throws(()=>calculator({width:1},{width:2}),error('invalidName',0,0,'parameters'))
  assert.throws(()=>calculator({},{},{missing:1}),error('unknownReference',0,0,'overrides'))
})
