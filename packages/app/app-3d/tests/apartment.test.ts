import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Box3,Group,Mesh,Vector3} from 'three'
import {inspect} from '@apartments/furniture-lib'
import {apartmentFile,apartmentPlan,kitchenActions,products,walkActions,walkProject} from 'current-apartments'
import {assemble} from '../assembly'
import {setPosition,waitingForClearance} from '../interaction'
import {parseGLB} from '../tour'

const rules=walkProject.profile.rules!

test('Квартира · загрузка по одному разу, все механизмы, промежуточное положение и возврат',async()=>{
  const files=new Set<string>()
  const {root,models,controls,doors}=await assemble({
    ...walkProject,
    language:{locale:'ru',t:id=>id,text:s=>s},base:new URL('../../../assets/',import.meta.url).href
  },new AbortController().signal,()=>{},async(url,hash)=>{
    assert(!files.has(url))
    files.add(url)
    const data=readFileSync(new URL(url))
    assert.equal(createHash('sha256').update(data).digest('hex'),hash)
    return (await parseGLB(data)).scene
  })
  assert.equal(files.size,261)
  assert.equal(models.size,280)
  assert.equal(root.children.filter(o=>o.type==='PerspectiveCamera').length,38)
  assert.equal(controls.filter(c=>c.kind==='door').length,apartmentPlan.openings.filter(o=>o.kind==='door').length)
  const bindings=new Set([...kitchenActions.map(c=>c.source),...walkActions.map(c=>c.key)])
  let count=0
  for(const item of products){
    const model=JSON.parse(readFileSync(apartmentFile(`furniture/${item.file}`),'utf8'))
    for(const [id,n] of inspect(model))if(n.motion){
      assert(bindings.has(id),id)
      count++
    }
  }
  assert.equal(count,59)
  const all=new Group()
  all.add(root,doors.doors)
  const meshes:Mesh[]=[]
  all.traverse(o=>{if(o instanceof Mesh&&o.userData.dynamic)meshes.push(o)})
  for(const c of controls)c.apply(0)
  all.updateMatrixWorld(true)
  const initial=meshes.map(m=>m.matrixWorld.clone())
  for(const c of controls){
    if(c.kind==='toggle'||c.kind==='kettle')continue
    for(const n of [.5,1,0]){
      c.apply(n)
      all.updateMatrixWorld(true)
      const moved=meshes.some((m,i)=>m.matrixWorld.elements.some((v,j)=>Math.abs(v-initial[i].elements[j])>1e-7))
      assert.equal(moved,n>0,c.key+' '+n)
    }
  }
  const cabinet=models.get('furniture/office-closet')!
  const leaves=cabinet.children.filter(o=>o.userData.action)
  assert.equal(leaves.length,2)
  for(const i of [1,2,3]){
    const open:Record<string,number>={}
    setPosition(rules,open,'officeBox'+i,1)
    for(const c of controls)c.apply(open[c.key]??0)
    const pull=controls.find(c=>c.key==='officeBox'+i)!
    const current=new Map(Object.entries(open))
    assert(!waitingForClearance(rules,current,pull.key,true))
    for(const step of [0,.25,.5,.75,1]){
      pull.apply(step)
      all.updateMatrixWorld(true)
      const box=new Box3().setFromObject(models.get('storage/office-box-'+i)!,true)
      for(const leaf of leaves)assert(!box.intersectsBox(new Box3().setFromObject(leaf,true)),leaf.userData.action)
    }
  }
  for(const c of controls)c.apply(0)
  for(const [key,id,travel] of [['laundry__vacuum','appliances/vacuum',.36],['corridor__platform','pets/litter',.655]] as const){
    const model=models.get(id)!
    const from=model.getWorldPosition(new Vector3())
    const action=controls.find(c=>c.key===key)!
    action.apply(1)
    assert(Math.abs(model.getWorldPosition(new Vector3()).distanceTo(from)-travel)<.00001)
    action.apply(0)
  }
})

test('Квартира · крышка и сиденье, доступ за створками',()=>{
  const open:Record<string,number>={}
  setPosition(rules,open,'seat',1)
  assert.equal(open.toilet,1)
  setPosition(rules,open,'toilet',0)
  assert.equal(open.seat,0)
  setPosition(rules,open,'bin5',1)
  assert.equal(open.frontLeaf,1)
  const values=new Map(Object.entries(open))
  assert(waitingForClearance(rules,values,'frontLeaf',false))
  values.set('bin5',0)
  assert(!waitingForClearance(rules,values,'frontLeaf',false))
  assert(waitingForClearance(rules,values,'rearLeaf',true))
  setPosition(rules,open,'rearLeaf',1)
  assert.equal(open.frontLeaf,0)
  assert.equal(open.bin5,0)
})

test('Сборка · поворот комплекта и отсутствие кухни не требуют изменения сборщика',async()=>{
  const build=(catalog:typeof walkProject.catalog)=>assemble({
    ...walkProject,catalog,language:{locale:'ru',t:id=>id,text:s=>s},base:new URL('../../../assets/',import.meta.url).href
  },new AbortController().signal,()=>{},async url=>(await parseGLB(readFileSync(new URL(url)))).scene)
  const catalog=structuredClone(walkProject.catalog)
  const kitchen=catalog.assemblies.find(a=>a.id===walkProject.station.assembly)!
  kitchen.yaw=90
  const rotated=await build(catalog)
  const {kettle}=walkProject.station.devices
  const original=catalog.instances.find(r=>r.id===kettle.model)!
  const center=new Vector3().fromArray(kitchen.position!)
  const expected=new Vector3().fromArray(original.position).sub(center).applyAxisAngle(new Vector3(0,1,0),-Math.PI/2).add(center)
  assert(rotated.models.get(kettle.model)!.getWorldPosition(new Vector3()).distanceTo(expected)<1e-6)
  const drawer=rotated.controls.find(c=>c.key==='drawers-drawer2')!
  const joint=rotated.root.getObjectsByProperty('isGroup',true).find(n=>n.userData.action===drawer.key)!
  const start=joint.getWorldPosition(new Vector3())
  drawer.apply(1)
  assert(joint.getWorldPosition(new Vector3()).sub(start).distanceTo(new Vector3(.45,0,0))<1e-6)
  catalog.assemblies=catalog.assemblies.filter(a=>a!==kitchen)
  catalog.instances=catalog.instances.filter(i=>!kitchen.members.includes(i.id))
  const other=await build(catalog)
  assert(!other.models.has(kettle.model))
  assert(!other.controls.some(c=>c.key===kettle.id||c.key===drawer.key))
  assert.deepEqual(other.spec,{})
  assert(other.controls.some(c=>c.key==='seat'))
  const open:Record<string,number>={}
  setPosition({},open,'seat',1)
  assert.deepEqual(open,{seat:1})
})
