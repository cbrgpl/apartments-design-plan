import assert from 'node:assert/strict'
import {test} from 'node:test'
import {apartment,newDemo} from '@apartments/voxel'
import {rooms,voxelPlan} from 'current-apartments'
const home=apartment({rooms,voxelPlan})
test('На плане 06 все подходы связаны при обоих положениях дверцы',()=>{
  const targets=Object.values(home.targets)
  for(const open of [true,false])for(const a of targets)for(const b of targets){
    const path=home.route(a,b,open)
    assert(path,a.label+' → '+b.label)
    let p={x:a.x,z:a.z}
    for(const q of path){
      const steps=Math.ceil(Math.hypot(q.x-p.x,q.z-p.z)/10)
      for(let j=1;j<=steps;j++){
        const point={x:p.x+(q.x-p.x)*j/steps,z:p.z+(q.z-p.z)*j/steps}
        assert(home.can(point,open),JSON.stringify(point))
      }
      p=q
    }
  }
})
test('Каждое действие обратимо, не требует ресурсов и не запускает сценарий',()=>{
  const demo=newDemo({rooms,voxelPlan}),initial=demo.state(),objects=demo.objects()
  assert.equal(objects.length,91)
  assert.equal(new Set(objects.map(f=>f.id)).size,objects.length)
  for(const {id,active} of objects){
    assert(demo.use(id).ok,id)
    assert.equal(demo.state().fixtures[id],!active)
    assert(demo.use(id).ok)
    assert.deepEqual(demo.state(),initial)
  }
  assert(!demo.use('__proto__').ok)
  demo.use('office-1-1')
  demo.use('office-1-2')
  assert(!demo.values['office-1-1'])
  demo.use('light-4')
  assert(!demo.values['light-4'] && demo.values['light-work'])
  demo.use('coffee')
  demo.reset()
  assert.deepEqual(demo.state(),initial)
})
test('Ходьба и длина пути учитывают препятствия, при тесном проходе открытие запрещено',()=>{
  const demo=newDemo({rooms,voxelPlan})
  assert(demo.preview(['stove']).ok)
  demo.use('cookware-1-1')
  assert(!demo.preview(['stove']).ok)
  demo.use('cookware-1-1')
  assert(demo.preview(['stove']).ok)
  const closed=demo.preview(['machine'])
  demo.use('dish')
  const opened=demo.preview(['machine'])
  assert(opened.metres!==undefined && closed.metres!==undefined && opened.metres>closed.metres)
  demo.use('dish')
  demo.use('cookware-2-1')
  demo.move(0,620,0)
  demo.move(-435,0,0)
  demo.move(0,1000,0)
  const z=demo.person.z
  assert(z<=2950-225)
  demo.use('cookware-2-1')
  demo.move(0,1000,0)
  assert(demo.person.z>z+300)
  assert(!demo.use('cookware-2-1').ok)
  assert.throws(()=>demo.move(Infinity,0,0),RangeError)
})
test('Душевая · вход и выход через сдвинутые створки, нельзя закрыть в проходе',()=>{
  const demo=newDemo({rooms,voxelPlan}),cabin={x:9587.5,z:1312.5},start=home.targets.home
  assert(!demo.route(start,cabin))
  assert(demo.use('showerDoor').ok)
  assert(demo.route(start,cabin))
  assert(demo.locate(9250,900))
  assert(!demo.use('showerDoor').ok)
  assert(demo.locate(cabin.x,cabin.z))
  assert(demo.use('showerDoor').ok)
  assert(!demo.route(cabin,start))
  assert(demo.use('showerDoor').ok)
  assert(demo.route(cabin,start))
})
test('Платформа лотка · выкат занимает коридор и не перекрывает сквозной проход',()=>{
  const d=newDemo({rooms,voxelPlan})
  assert(d.can({x:7250,z:800}))
  assert(d.use('litter').ok)
  assert(!d.can({x:7250,z:800}))
  assert(d.preview(['basin']).ok)
})
test('Посадка не меняет состояние комнаты, шаг возвращает к месту подхода',()=>{
  const d=newDemo({rooms,voxelPlan})
  d.use('sofa')
  d.use('screen-4')
  assert.equal(d.seat?.id,'sofa')
  d.move(36,0,0)
  assert(!d.seat && !d.values['screen-4'])
  assert.equal(d.person.distance,.036)
})
test('Распашная дверца не проходит сквозь наблюдателя при повороте',()=>{
  const demo=newDemo({rooms,voxelPlan})
  assert(demo.locate(790,2740))
  assert(!demo.use('fridge-2-1').ok)
  assert.equal(demo.values['fridge-2-1'],false)
  demo.reset()
  demo.use('drying-1-1')
  demo.use('spices-1-1')
  assert(!demo.values['drying-1-1'] && demo.values['spices-1-1'])
})
