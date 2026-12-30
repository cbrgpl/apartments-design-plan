import {assemblySteps, sequence, poseStep, type AssemblyStep} from './assembly.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import { mechanismScene } from './fastenings.ts'
import { Box3 } from 'three'
import { buildAssembly } from './geometry.ts'
import {catalog, type FasteningMethod, type FurnitureModel, type Node} from '../parametric/index.ts'
import {apartmentFile,products} from 'current-apartments'
import {required} from './lookup.ts'
import {createDesignEngine,mm,indexScene,pose,collisions} from '@apartments/design-engine'
import {buildFurnitureScene} from './model.ts'

const read=(file: string):FurnitureModel=>JSON.parse(readFileSync(new URL(file,import.meta.url),'utf8'))
const base=read('../parametric/examples/base.json')
const wardrobe=read('../parametric/examples/wardrobe.json')
const furniture=(file: string):FurnitureModel=>JSON.parse(readFileSync(apartmentFile(`furniture/${file}`),'utf8'))
const recipe:AssemblyStep[]=JSON.parse(readFileSync(apartmentFile('furniture/entry-wardrobe/assembly-r02.json'),'utf8'))
function current(id:string) {
  const product=products.find(p=>p.id===id)
  assert(product,id)
  return furniture(product.file)
}
function child(node:Node,id:string) {
  const item=node.children?.find(item=>item.id===id)
  assert(item,id)
  return item
}
const entry=current('entry'),kitchen=current('kitchen')

test('В папке мебели есть только модели из реестра и рецепты сборки',()=>{
  const files=readdirSync(apartmentFile('furniture/'),{recursive:true,encoding:'utf8'})
    .filter(file=>file.endsWith('.json')&&!/\/assembly-r\d+\.json$/.test(file))
  const registered=products.flatMap(p=>p.unfolded?[p.file,p.unfolded]:[p.file])
  assert.deepEqual(files.sort(),registered.sort())
  for(const {id,file,unfolded} of products){
    assert.equal(furniture(file).root.id,id)
    if(unfolded)assert.equal(furniture(unfolded).root.id,id)
  }
})

for (const model of [entry,base,wardrobe,kitchen]) test(model.root.name, () => {
  const original = structuredClone(model)
  const assembly = buildAssembly(model)
  const parts = assembly.group.children
  const positions = () => parts.map(p=>p.position.toArray())
  const closed = positions()
  if (model === entry) {
    assert.equal(parts.length,68)
    assert.deepEqual(assembly.size,[1690,580,2510])
    assert.deepEqual(assembly.group.getObjectByName('frontLeaf')?.position.toArray(),[-414.5,1054.5,265])
  }
  const boxes = () => parts.map(part=>new Box3().setFromObject(part))
  const initial = boxes()
  let previous = 0
  for (const value of [.25,.5,1]) {
    assembly.explode(value)
    const current = boxes()
    let distance = 0
    for (const [i,part] of parts.entries()) {
      distance += part.position.distanceTo(part.userData.closed)
      assert.deepEqual(part.scale.toArray(),[1,1,1])
      for (let j=0; j<i; j++) {
        if (!initial[i].intersectsBox(initial[j])) assert(!current[i].intersectsBox(current[j]))
      }
    }
    assert(distance>previous)
    previous=distance
  }
  assert.throws(()=>assembly.explode(NaN),RangeError)
  assembly.explode(0)
  assert.deepEqual(positions(),closed)
  assert.deepEqual(model,original)
  assembly.dispose()
})

test('Крепления шкафа следуют за опорами и подвижными деталями', () => {
  const assembly = buildAssembly(entry)
  const links = assembly.fastenings.children
  assert.equal(links.length,99)
  assert.equal(assembly.fastenings.visible,false)
  const initial = links.flatMap(link=>link.children.map(piece=>piece.position.clone()))
  for (const fraction of [.5,1,0]) {
    assembly.explode(fraction)
    let i=0
    for (const [index,link] of links.entries()) {
      const {partRef,supportRef,methodRef,qty}=entry.fastenings[index]
      assert.equal(link.userData.methodRef,methodRef)
      assert.equal(link.userData.qty,qty)
      const [fixed,moving]=link.children
      if(link.userData.motion){
        assert.equal(fixed.userData.mesh.name,supportRef)
        assert.equal(moving.userData.mesh.name,methodRef==='track'?partRef:partRef+(supportRef.endsWith('L')||supportRef==='upperRight'?'Left':'Right'))
      } else assert.equal(fixed.userData.mesh.name,partRef)
      for (const piece of link.children) {
        const {mesh}=piece.userData
        const delta=mesh.position.clone().sub(mesh.userData.closed)
        assert(piece.position.distanceTo(initial[i++].clone().add(delta))<1e-8)
      }
    }
  }
  assembly.dispose()
})

test('У каждого метода из справочника есть схема, неизвестный метод отклоняется', async () => {
  const sample=structuredClone(wardrobe)
  const joint=sample.fastenings.at(-1)
  assert(joint)
  for(const method of Object.keys(catalog.fastenings) as FasteningMethod[]){
    joint.methodRef=method
    const assembly=buildAssembly(sample)
    const link=assembly.fastenings.children.at(-1)
    assert(link?.userData.description)
    assert(!new Box3().setFromObject(link).isEmpty())
    const scene=mechanismScene(link)
    assert(scene.principle)
    assert(scene.update(0,true).every(n=>n>0 && Number.isFinite(n)))
    scene.dispose()
    assembly.dispose()
  }
  Object.assign(joint,{methodRef:'missing'})
  assert.throws(()=>buildAssembly(sample),/Нет способа крепления/)
})

test('ID узлов и креплений обязательны и уникальны в пределах изделия', () => {
  const model = structuredClone(entry)
  const link = model.fastenings[0]
  Reflect.deleteProperty(link,'id')
  assert.throws(()=>buildAssembly(model), /Некорректный id/)
  for (const id of [model.root.id, model.root.children[0].id, model.fastenings[1].id]) {
    link.id = id
    assert.throws(()=>buildAssembly(model), /Повторный id/)
  }
  const assembly = buildAssembly(entry)
  assert.deepEqual(assembly.fastenings.children.map(l=>l.userData.id),entry.fastenings.map(f=>f.id))
  assembly.dispose()
})

test('Полное разнесение ограничивает разлёт по ширине, высоте и глубине', () => {
  const assembly = buildAssembly(entry)
  assembly.explode(1)
  const [w,d,h] = assembly.size
  const box = new Box3().setFromObject(assembly.group)
  for (const [axis,limit] of [['x',1.7*w],['y',1.5*h],['z',2.8*d]] as const) {
    assert(box.max[axis]-box.min[axis] <= limit)
  }
  assembly.dispose()
})

test('Отдельные сцены десяти соединений сохраняют сборку и воспроизводят полный ход', () => {
  const assembly=buildAssembly(entry)
  assembly.explode(.7)
  const before=assembly.fastenings.children.flatMap(link=>link.children.map(piece=>piece.position.clone()))
  const distances=[540,540,350,350,350,350,829,829,-779,-779]
  for(const [i,link] of assembly.fastenings.children.filter(link=>link.userData.motion).entries()){
    const demo=mechanismScene(link)
    const moving=demo.scene.getObjectByName('moving')
    const fixed=demo.scene.getObjectByName('anchor')
    assert(fixed && moving && demo.motion)
    const original=fixed.position.clone()
    assert.equal(demo.motion.travel,distances[i])
    assert.throws(()=>demo.update(1.1),RangeError)
    for(const f of [0,.5,1,0]){
      for(const example of [false,true]){
        assert(demo.update(f,example).every(n=>Number.isFinite(n)&&n>0))
        assert.equal(demo.scene.getObjectByName('support')?.visible,example)
        assert.equal(demo.scene.getObjectByName('load')?.visible,example)
        assert.deepEqual(fixed.position,original)
        const travel=f*distances[i]
        if(link.userData.methodRef==='runner'){
          assert.equal(moving.position.z,travel)
          assert.equal(demo.scene.getObjectByName('middleStage')?.position.z,travel/2)
        } else {
          assert.equal(moving.position.x,travel)
          assert.equal(demo.scene.getObjectByName('wheelAxis')?.rotation.z,link.userData.up*travel/9)
        }
      }
    }
    demo.dispose()
  }
  assert.deepEqual(assembly.fastenings.children.flatMap(link=>link.children.map(piece=>piece.position)),before)
  assembly.dispose()
})

test('Поворот петли и неподвижный полкодержатель',()=>{
  const assembly=buildAssembly(wardrobe)
  const hinge=mechanismScene(assembly.fastenings.children[0])
  hinge.update(.5,true)
  assert.equal(hinge.scene.getObjectByName('moving')?.rotation.y,-Math.PI/4)
  const pin=mechanismScene(assembly.fastenings.children[1])
  assert.equal(pin.motion,undefined)
  assert.deepEqual(pin.update(0,true),pin.update(1,true))
  hinge.dispose()
  pin.dispose()
  assembly.dispose()
})

test('Одинаковые детали разделяют позицию, ID и количество экземпляров сохраняются', () => {
  const {nodes,group,fastenings,dispose}=buildAssembly(entry)
  const expected={dryLeft:'G1',dryRight:'G1',careInner:'G4',leftBack:'Z9',nicheLow:'P4',nicheHigh:'P4'}
  for(const [id,number] of Object.entries(expected)){
    assert.equal(nodes.get(id)?.number,number)
    assert.equal(group.getObjectByName(id)?.userData.number,number)
  }
  assert.equal(nodes.get('dryRight')?.quantity,2)
  assert.equal(new Set(group.children.map(mesh=>mesh.userData.number)).size,56)
  assert.deepEqual(fastenings.children.filter(link=>link.userData.motion).map(link=>link.userData.number),[...Array(6).fill('R1'),...Array(4).fill('R2')])
  dispose()
})

test('Автонумерация учитывает закреплённые номера, материал, рисунок и кромки', () => {
  const sample=structuredClone(base)
  const [left,right]=sample.root.children
  assert(left.kind==='panel' && right.kind==='panel')
  const read=()=>{
    const assembly=buildAssembly(sample)
    assembly.dispose()
    return assembly.nodes
  }
  right.number='G4'
  assert.equal(required(read(),left.id).number,'G4')
  left.edging={1:1}
  sample.edgings={1:{name:'Кромка',thickness:1,textureRef:'white'}}
  assert.equal(required(read(),left.id).number,'G1')
  left.number='G4'
  assert.throws(read,/Конфликт обозначения/)
  left.number='R1'
  assert.throws(read,/Неверное обозначение/)
  delete left.number
  delete left.edging
  sample.materials[4]={...sample.materials[1],textureRef:'oak'}
  left.material=4
  left.textureDirection='along:1'
  assert.notEqual(required(read(),left.id).number,'G4')
  right.material=4
  right.textureDirection='along:2'
  assert.notEqual(required(read(),left.id).number,'G4')
  right.textureDirection='along:1'
  assert.equal(required(read(),left.id).number,'G4')
})

test('Линзы ящика используют его детали, центр и крепления',()=>{
  const assembly=buildAssembly(entry)
  const shoes=child(entry.root,'shoes')
  const drawer=child(child(shoes,'shoeBay'),'care')
  const scope=assembly.branch(drawer)
  assert.equal(scope.parts.length,6)
  assert.deepEqual(scope.center,[-80,-630.5,16])
  assert.equal(scope.links.length,11)
  assert.deepEqual(scope.links.filter(l=>l.userData.motion).map(l=>l.userData.id),['runnerCareL','runnerCareR'])
  const front=assembly.branch(child(drawer,'careFront'))
  assert.deepEqual(front.parts.map(p=>p.name),['careFront'])
  assert.deepEqual(front.links.map(link=>link.userData.id),['woodScrewCareInnerToCareFront'])
  assert.equal(assembly.branch(entry.root).links.length,99)
  assembly.dispose()
})

test('Прихожая · ящики и створки опираются на парные крепления, неподвижные детали соприкасаются',()=>{
  const assembly=buildAssembly(entry)
  const supports={care:['upperRight','dockLeft'],robotKit:['robotKitSupportL','robotKitSupportR'],
    small:['smallSupportL','smallSupportR'],frontLeaf:['lowerTrack','upperTrack'],rearLeaf:['lowerTrack','upperTrack']}
  for(const [id,expected] of Object.entries(supports)){
    const links=entry.fastenings.filter(f=>f.partRef===id)
    assert.deepEqual(links.map(f=>f.supportRef).sort(),expected.sort(),id)
    for(const f of links)if(f.methodRef==='runner')assert.equal(f.qty,1)
  }
  const pairs=new Set<string>(), covered=new Set<string>()
  for(const link of assembly.fastenings.children){
    const {partRef,supportRef,methodRef,motion}=link.userData
    covered.add(partRef)
    covered.add(supportRef)
    const pair=[partRef,supportRef].sort().join('/')
    assert(!pairs.has(pair),pair)
    pairs.add(pair)
    if(motion)continue
    const a=required(assembly.nodes,partRef),b=required(assembly.nodes,supportRef)
    const spans=a.origin.map((v,i)=>Math.min(v+a.size[i],b.origin[i]+b.size[i])-Math.max(v,b.origin[i]))
    assert.equal(spans.filter(n=>n>0).length,2,pair)
    assert.equal(Math.min(...spans),0,pair)
    const joint=link.children[0].children[0]
    const {x,y,z}=joint.getWorldPosition(joint.position.clone())
    const point=[845+x,290-z,1255+y+(methodRef==='shelfPin'?5:0)]
    for(const node of [a,b])assert(point.every((v,i)=>v>=node.origin[i] && v<=node.origin[i]+node.size[i]),pair)
    const demo=mechanismScene(link)
    assert(demo.update(0).every(n=>n>0 && Number.isFinite(n)),pair)
    assert(demo.update(0,true).every(n=>n>0 && Number.isFinite(n)),pair)
    demo.dispose()
  }
  const free=assembly.group.children.map(p=>p.name).filter(id=>!covered.has(id))
  assert.deepEqual(free.sort(),['light','mat','pad','pocket','reserve','tray'])
  assembly.dispose()
})


test('Сборка по этапам обратима, позиции не проходят сквозь установленные детали',()=>{
  const assembly=buildAssembly(entry)
  const plan=assemblySteps(entry,recipe)
  const steps=sequence(assembly.branch(entry.root),plan)
  assert.equal(steps.length,36)
  assert.equal(steps.flatMap(s=>s.batch).length,68)
  assert(steps[0].numbers.includes('G1 × 2'))
  const poses=[]
  function snapshot(position:number){
    const {index}=poseStep(steps,position)
    return steps.slice(0,index+1).flatMap(step=>step.batch.map(p=>p.position.toArray()))
  }
  for(let i=0;i<steps.length;i++){
    assert(steps[i].offset.length()>0)
    for(const t of [.25,.5,.75,1]){
      poses.push(snapshot(i+t))
      for(const a of steps[i].batch)for(const b of steps.slice(0,i).flatMap(s=>s.batch)){
        const dims=['width','height','depth'] as const
        assert((['x','y','z'] as const).some((axis,j)=>Math.abs(a.position[axis]-b.position[axis])>=
          (a.geometry.parameters[dims[j]]+b.geometry.parameters[dims[j]])/2),a.name+' × '+b.name)
      }
    }
  }
  for(const part of assembly.group.children) assert.deepEqual(part.position,part.userData.closed)
  for(let i=poses.length;i>0;i--) assert.deepEqual(snapshot(i/4),poses[i-1])
  assert.deepEqual(snapshot(0),[])
  const drawer=child(child(child(entry.root,'shoes'),'shoeBay'),'care')
  const partial=sequence(assembly.branch(drawer),plan)
  assert.deepEqual(partial.map(s=>s.batch.length),[1,2,2,1])
  assert.deepEqual([...partial[3].methods],['R11'])
  assert(steps[23].methods.has('R1'))
  assert.throws(()=>poseStep(steps,steps.length+1),RangeError)
  assembly.dispose()
})

test('Порядок сборки проверяет полноту, дубли и неизвестные ID',()=>{
  const plan=assemblySteps(wardrobe)
  assert.equal(plan.at(-1)?.parts[0],'front')
  assert.throws(()=>assemblySteps(entry,recipe.slice(1)),/Пропущены/)
  assert.throws(()=>assemblySteps(entry,[...recipe,recipe[0]]),/повторная/)
  assert.throws(()=>assemblySteps(entry,[{name:'Узел',parts:['missing']}]),/Неизвестная/)
  assert.throws(()=>assemblySteps(entry,[{name:'Узел',parts:[]}]),/Пустой/)
})

test('Кухня · цоколь, уровни пенала и совместное открывание',()=>{
  assert.equal(kitchen.parameters.plinthHeight.value,100)
  for(const h of [100,120]){
    const model=structuredClone(kitchen)
    model.parameters.plinthHeight.value=h
    const assembly=buildAssembly(model)
    const {nodes}=assembly
    assert.deepEqual(assembly.size,[4500,620,2550])
    const level=(key:string,z:number,height:number)=>{
      const {origin,size}=required(nodes,key)
      assert.deepEqual([origin[2],size[2]],[z,height],key)
    }
    level('kitchen__plinth',0,h)
    assert.equal(nodes.get('kitchen__plinth')?.size[0],3900)
    level('kitchen__m460__fridge-460-3340-0',0,1990)
    for(const n of model.root.children){
      if(/__(kBase|kGap|dish)-/.test(n.id))level(n.id,h,865)
      if(n.id.includes('__cab-'))level(n.id,h+1480,1070-h)
    }
    level('kitchen__kTop-1660-3360-865',h+865,35)
    level('kitchen__m1060__cab-1078-3360-0__drawer0__face',h,280-h)
    level('kitchen__m1060__cab-1078-3360-0__drawer1__face',280,280)
    level('kitchen__m2860__oven-2860-3360-0',580,595)
    level('kitchen__m1060__micro06-1063-3360-1200',1200,382)
    const index=indexScene(buildFurnitureScene(model))
    assert.equal(index.movements.size,23)
    assert.equal([...index.movements.keys()].filter(k=>k.startsWith('kitchen/kitchen__m3760__cab-')).length,2)
    const base=pose(index)
    for(const progress of [0,.1,.5,1]){
      const state=new Map([...index.movements.keys()].map(key=>[key,progress]))
      const world=pose(index,state)
      for(const id of index.movements.keys()){
        const motion=nodes.get(index.nodes.get(id)!.localId!)!.motion!
        const body=world.get(id)!
        if(motion.travel!==undefined)assert.equal(body.origin[1]-base.get(id)!.origin[1],mm(motion.travel)*progress,id)
        else assert(Math.abs(body.axes[1][1]-Math.cos(motion.angleDeg*progress*Math.PI/180))<1e-8,id)
      }
      assert.deepEqual(collisions(index,world),[])
    }
    assert.deepEqual(pose(index),base)
    assembly.dispose()
  }
})

test('Свободный вид · общая дверь, внутренний ящик и реверс на полпути',()=>{
  const e=createDesignEngine(),unit=wardrobe.root.id
  e.scene.load(buildFurnitureScene(wardrobe))
  const door=unit+'/door',drawer=unit+'/drawer'
  assert(!e.motion.move(drawer,1))
  assert(e.motion.move(door,1,true))
  assert(e.motion.advance(.5))
  assert(Math.abs(e.scene.body(door).axes[0][0]-Math.SQRT1_2)<1e-8)
  assert(!e.motion.available(drawer,1))
  assert(!e.motion.advance(.5))
  assert(e.motion.move(drawer,1,true))
  e.motion.advance(.5)
  assert(!e.motion.move(door,0))
  for(const {id} of e.scene.index!.leaves){
    if(e.scene.index!.path(id).includes(drawer))assert.equal(e.scene.body(id).origin[1]-e.scene.body(id,'design').origin[1],mm(225))
  }
  assert(e.motion.move(drawer,0,true))
  e.motion.advance(.25)
  assert.equal(e.motion.progress(drawer),.25)
  e.motion.advance(.25)
  assert(e.motion.move(door,0,true))
  e.motion.advance(1)
  for(const {id} of e.scene.index!.leaves)assert.deepEqual(e.scene.body(id),e.scene.body(id,'design'))
  e.dispose()
})

test('Свободный вид · сдвиг по двум дорожкам и выкат поперёк фасада',()=>{
  const laundry=current('laundry')
  for(const [model,key,distance] of [[entry,'frontLeaf',829],[entry,'rearLeaf',-779],[laundry,'laundry__vacuum',-360]] as const){
    const e=createDesignEngine()
    e.scene.load(buildFurnitureScene(model))
    const motion=model.root.id+'/'+key
    assert(e.motion.move(motion,1),key)
    for(const {id} of e.scene.index!.leaves){
      const delta=e.scene.body(id).origin[0]-e.scene.body(id,'design').origin[0]
      assert.equal(delta,e.scene.index!.path(id).includes(motion)?mm(distance):0)
    }
    e.dispose()
  }
})
