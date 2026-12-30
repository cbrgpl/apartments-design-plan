import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog} from '@apartments/furniture-lib'
import {examples,openFastening} from '../hardware'

test('Справочник · одна учебная связь на метод и отдельный пример установки',()=>{
  const methods=examples()
  assert.deepEqual(methods.map(m=>m.number),Array.from({length:18},(_,i)=>'R'+(i+1)))
  for(const {key,model,fastening,moving} of methods){
    assert.deepEqual(model.fastenings,[fastening])
    assert.equal(fastening.methodRef,key)
    assert.equal(moving,Object.values(catalog.openings).some(o=>o.fasteningRef===key))
    const sample=openFastening(model,fastening.id)
    const demo=sample.detail
    try{
      assert.equal(sample.scene.links?.length,1)
      assert.equal(!!demo.motion,moving,key)
      assert(demo.principle.length>0)
      const before=demo.update(0)
      for(const t of [0,.5,1]){
        const size=demo.update(t,true)
        assert(size.every(v=>v>0&&Number.isFinite(v)),key)
        assert(demo.scene.getObjectByName('load')?.visible)
      }
      assert.deepEqual(demo.update(0),before)
      assert(!demo.scene.getObjectByName('load')?.visible)
    }finally{sample.dispose()}
  }
  assert.throws(()=>openFastening(methods[0].model,'missing'),/unknown fastening/)
})
