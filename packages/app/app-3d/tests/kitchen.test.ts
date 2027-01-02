import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {Box3,Group,Vector3} from 'three'
import {apartmentFile,devices,kitchenActions,products,walkModels} from 'current-apartments'
import {inspect} from '@apartments/furniture-lib'
import {parseGLB} from '../tour'
import {bindOpenings,heatStep,initial,moveKettle,restore} from '../kitchen-state'

test('Кухня · привязки GLB совпадают с механизмами чертежа, ход обратим',async()=>{
  const file=products.find(p=>p.id==='kitchen')!.file
  const nodes=inspect(JSON.parse(readFileSync(apartmentFile(`furniture/${file}`),'utf8')))
  const set=walkModels.assemblies.find(s=>s.id==='kitchen')!
  assert.equal(set.yaw,180)
  assert.equal(set.members.length,24)
  const root=new Group(),models=new Map<string,Group>()
  for(const id of set.members){
    const row=walkModels.instances.find(i=>i.id===id)!
    assert.equal(row.yaw,set.yaw)
    const group=(await parseGLB(readFileSync(new URL('../../../assets/'+row.assetRef+'/model.glb',import.meta.url)))).scene
    group.position.fromArray(row.position).sub(new Vector3().fromArray(set.position!)).multiply(new Vector3(-1,1,-1))
    models.set(id,group)
    root.add(group)
  }
  root.updateMatrixWorld(true)
  const original=new Map(root.children.flatMap(model=>model.children[0].children.map(o=>[o,o.matrixWorld.clone()] as const)))
  const joints=bindOpenings(root,models,kitchenActions)
  assert.equal(joints.length,23)
  assert.equal(new Set(joints.map(m=>m.key)).size,joints.length)
  assert.deepEqual(new Set(kitchenActions.map(a=>a.source)),new Set([...nodes].filter(([,n])=>n.motion).map(([id])=>id)))
  for(const [i,m] of joints.entries()){
    const action=kitchenActions[i]
    const {motion,origin}=nodes.get(action.source)!
    assert.equal(action.type,motion!.methodRef)
    if(motion!.pivot){
      const [x,d,h]=origin.map((n,i)=>n+motion!.pivot![i])
      assert.deepEqual(action.pivot,[x-2250,h,320-d])
      assert.equal(action.angle,motion!.angleDeg)
    }else assert.equal(action.offset,motion!.travel)
    const closed=new Box3().setFromObject(m.joint,true)
    for(const value of [.5,1]){
      m.apply(value)
      const open=new Box3().setFromObject(m.joint,true)
      assert(open.max.z>closed.max.z+.08,m.key)
      if(action.offset)assert(Math.abs(open.min.z-closed.min.z-action.offset*value/1000)<1e-6)
    }
    m.apply(0)
  }
  root.updateMatrixWorld(true)
  for(const [part,matrix] of original)assert(matrix.elements.every((n,i)=>Math.abs(n-part.matrixWorld.elements[i])<1e-6))
})

test('Кухня · нагрев, снятие с базы, защита при восстановлении',()=>{
  const s=initial()
  s.heat=s.oven=true
  heatStep(s,12)
  assert.equal(s.water,100)
  assert.equal(s.heat,false)
  assert.equal(s.temperature,166)
  s.heat=true
  moveKettle(s,'hand')
  assert.equal(s.heat,false)
  assert.deepEqual(restore('{',kitchenActions,devices),initial())
  const loaded=restore(JSON.stringify({...s,heat:true,open:{'oven-door':.5,'cups-face0':3}}),kitchenActions,devices)
  assert.deepEqual(loaded.open,{'oven-door':.5})
  assert(!loaded.heat&&!loaded.oven)
  heatStep(loaded,300)
  assert.equal(loaded.water,22)
  assert.equal(loaded.temperature,22)
})
