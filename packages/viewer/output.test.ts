import {test} from 'node:test'
import assert from 'node:assert/strict'
import {printScale} from './output/index.ts'
import {placeCaption} from './viewport/index.ts'

test('A3 · выбирается масштаб с запасом места для всего вида',()=>{
  assert.equal(printScale(25000,250),10)
  assert.equal(printScale(25001,250),15)
  assert.equal(printScale(120000,240),50)
  assert.throws(()=>printScale(1,0))
})

test('Подписи обходят панели и ранее размещённые надписи, остаются в границах холста',()=>{
  const occupied=[{x:0,y:0,width:320,height:54},{x:25,y:235,width:270,height:45}]
  for(const [x,y] of [[160,20],[160,20],[300,5],[160,273],[160,273],[-20,160],[40,160]]){
    const [u,v]=placeCaption(occupied,320,280,[x,y],80,18)
    assert(u>=40&&u<=280&&v>=9&&v<=271)
    for(const r of occupied.slice(0,-1)){
      assert(u+40<=r.x||u-40>=r.x+r.width||v+9<=r.y||v-9>=r.y+r.height)
    }
  }
  assert.deepEqual(placeCaption([],320,280,[150,130],80,18),[150,130])
})
