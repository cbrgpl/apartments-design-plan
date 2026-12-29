import {assemblySteps, sequence, poseStep, openingParts} from './assembly.js'
import recipe from '../furniture/entry-wardrobe/assembly-r02.json' with {type:'json'}
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import { mechanismScene } from './fastenings.js'
import { Box3, OrthographicCamera } from 'three'
import { buildAssembly } from './viewer.js'
import {inspect} from './parametric/resolve.js'
import products from '../plan/products.json' with {type:'json'}
import base from './parametric/examples/base.json' with { type: 'json' }
import wardrobe from './parametric/examples/wardrobe.json' with { type: 'json' }

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')
const furniture=file=>JSON.parse(read('furniture/'+file))
const current=id=>furniture(products.find(p=>p.id===id).file)
const entry=current('entry'),kitchen=current('kitchen')

test('В папке мебели есть только модели из реестра и рецепты сборки',()=>{
  const files=readdirSync(new URL('../furniture/',import.meta.url),{recursive:true})
    .filter(file=>file.endsWith('.json')&&!/\/assembly-r\d+\.json$/.test(file))
  const registered=products.flatMap(p=>p.unfolded?[p.file,p.unfolded]:[p.file])
  assert.deepEqual(files.sort(),registered.sort())
  for(const {id,file,unfolded} of products){
    assert.deepEqual(JSON.parse(read('plan/modules/products/'+id+'.json')),furniture(file),id)
    if(unfolded)assert.deepEqual(JSON.parse(read('plan/modules/products/'+id+'-open.json')),furniture(unfolded),id)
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
    assert.deepEqual(assembly.group.getObjectByName('frontLeaf').position.toArray(),[-414.5,1054.5,265])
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
  const {default:catalog}=await import('./parametric/catalog-v1.json',{with:{type:'json'}})
  const sample=structuredClone(wardrobe)
  const joint=sample.fastenings.at(-1)
  for(const method of Object.keys(catalog.fastenings)){
    joint.methodRef=method
    const assembly=buildAssembly(sample)
    const link=assembly.fastenings.children.at(-1)
    assert.ok(link.userData.description)
    assert(!new Box3().setFromObject(link).isEmpty())
    const scene=mechanismScene(link)
    assert(scene.principle)
    assert(scene.update(0,true).every(n=>n>0 && Number.isFinite(n)))
    scene.dispose()
    assembly.dispose()
  }
  joint.methodRef='missing'
  assert.throws(()=>buildAssembly(sample),/Нет способа крепления/)
})

test('ID узлов и креплений обязательны и уникальны в пределах изделия', () => {
  const model = structuredClone(entry)
  const link = model.fastenings[0]
  delete link.id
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
  for (const [axis,limit] of [['x',1.7*w],['y',1.5*h],['z',2.8*d]]) {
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
    const original=fixed.position.clone()
    assert.equal(demo.motion.travel,distances[i])
    assert.throws(()=>demo.update(1.1),RangeError)
    for(const f of [0,.5,1,0]){
      for(const example of [false,true]){
        assert(demo.update(f,example).every(n=>Number.isFinite(n)&&n>0))
        assert.equal(demo.scene.getObjectByName('support').visible,example)
        assert.equal(demo.scene.getObjectByName('load').visible,example)
        assert.deepEqual(fixed.position,original)
        const travel=f*distances[i]
        if(link.userData.methodRef==='runner'){
          assert.equal(moving.position.z,travel)
          assert.equal(demo.scene.getObjectByName('middleStage').position.z,travel/2)
        } else {
          assert.equal(moving.position.x,travel)
          assert.equal(demo.scene.getObjectByName('wheelAxis').rotation.z,link.userData.up*travel/9)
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
  assert.equal(hinge.scene.getObjectByName('moving').rotation.y,-Math.PI/4)
  const pin=mechanismScene(assembly.fastenings.children[1])
  assert.equal(pin.motion,undefined)
  assert.deepEqual(pin.update(0,true),pin.update(1,true))
  hinge.dispose()
  pin.dispose()
  assembly.dispose()
})

test('Габариты чертежа не зависят от масштаба, скрытая ось не подписана', async()=>{
  const {dimensionLines}=await import('./drawing.js')
  for(const k of [.1,1,2]){
    const svg=dimensionLines([[1690*k,0],[0,-2510*k],[0,0]],[1690,2510,580],[250,300])
    assert.match(svg,/>1690<\/text>/)
    assert.match(svg,/>2510<\/text>/)
    assert.doesNotMatch(svg,/data-axis="v"/)
    assert.equal(svg.match(/fill="currentColor"/g).length,4)
  }
})

test('Сечение по глубине учитывает центр выбранного ящика и границы плит', async()=>{
  const {sectionParts}=await import('./drawing.js')
  const assembly=buildAssembly(entry)
  const drawer=assembly.group.children.filter(m=>m.name.startsWith('care'))
  const ids=depth=>sectionParts(drawer,548/2-depth).map(m=>m.name).sort()
  assembly.group.position.z=548/2-580/2
  assert.deepEqual(ids(0),['careFront'])
  assert.deepEqual(ids(16),['careBottom','careInner','careLeft','careRight'])
  assert.deepEqual(ids(274),['careBottom','careLeft','careRight'])
  assert.deepEqual(ids(547),['careBack','careBottom','careLeft','careRight'])
  assert.deepEqual(ids(548),[])
  assembly.dispose()
})

test('Одинаковые детали разделяют позицию, ID и количество экземпляров сохраняются', () => {
  const {nodes,group,fastenings,dispose}=buildAssembly(entry)
  const expected={dryLeft:'G1',dryRight:'G1',careInner:'G4',leftBack:'Z9',nicheLow:'P4',nicheHigh:'P4'}
  for(const [id,number] of Object.entries(expected)){
    assert.equal(nodes.get(id).number,number)
    assert.equal(group.getObjectByName(id).userData.number,number)
  }
  assert.equal(nodes.get('dryRight').quantity,2)
  assert.equal(new Set(group.children.map(mesh=>mesh.userData.number)).size,56)
  assert.deepEqual(fastenings.children.filter(link=>link.userData.motion).map(link=>link.userData.number),[...Array(6).fill('R1'),...Array(4).fill('R2')])
  dispose()
})

test('Автонумерация учитывает закреплённые номера, материал, рисунок и кромки', () => {
  const sample=structuredClone(base)
  const [left,right]=sample.root.children
  const read=()=>{
    const assembly=buildAssembly(sample)
    assembly.dispose()
    return assembly.nodes
  }
  right.number='G4'
  assert.equal(read().get(left.id).number,'G4')
  left.edging={1:1}
  sample.edgings={1:{name:'Кромка',thickness:1,textureRef:'white'}}
  assert.equal(read().get(left.id).number,'G1')
  left.number='G4'
  assert.throws(read,/Конфликт обозначения/)
  left.number='R1'
  assert.throws(read,/Неверное обозначение/)
  delete left.number
  delete left.edging
  sample.materials[4]={...sample.materials[1],textureRef:'oak'}
  left.material=4
  left.textureDirection='along:1'
  assert.notEqual(read().get(left.id).number,'G4')
  right.material=4
  right.textureDirection='along:2'
  assert.notEqual(read().get(left.id).number,'G4')
  right.textureDirection='along:1'
  assert.equal(read().get(left.id).number,'G4')
})

test('Обозначения видимых деталей, разнесение и сечение', async()=>{
  const {drawingMarkup}=await import('./drawing.js')
  const assembly=buildAssembly(entry)
  const camera=new OrthographicCamera(-1200,1200,1500,-1500,1,10000)
  camera.position.z=5000
  camera.updateMatrixWorld()
  const parts=assembly.group.children
  function marks(show,cut=null){
    assembly.group.updateMatrixWorld(true)
    return drawingMarkup(camera,800,1000,parts,assembly.size,cut,false,show)
  }
  assert.equal(marks(false),'')
  const front=marks(true)
  assert.match(front,/data-part="frontLeaf"[^>]*>Левая[^<]*</)
  assert.doesNotMatch(front,/data-part="leftBack"/)
  assert.match(marks(true,575),/data-part="leftBack"[^>]*>Задник[^<]*</)
  assert.doesNotMatch(marks(false,575),/data-part=/)
  assembly.explode(.5)
  assert.notEqual(marks(true),front)
  assembly.explode(0)
  assert.equal(marks(true),front)
  assembly.dispose()
})

test('Выноски содержат Ш × Г × В, пунктир, выделение и фильтр по экземпляру', async()=>{
  const {drawingMarkup}=await import('./drawing.js')
  const assembly=buildAssembly(entry)
  const camera=new OrthographicCamera(-1200,1200,1500,-1500,1,10000)
  camera.position.z=5000
  camera.updateMatrixWorld()
  assembly.group.updateMatrixWorld()
  const parts=assembly.group.children
  function markup(active,hidden=new Set()){
    return drawingMarkup(camera,800,1000,parts,assembly.size,null,false,true,{active,hidden})
  }
  const svg=markup('dryLeft')
  assert.match(svg,/class="callout active"[^>]*data-id="dryLeft"[^<]*<rect[^<]*<text[^>]*>Левая[^<]*<\/text><text[^>]*>16×580×360</)
  assert.doesNotMatch(svg,/>[A-Z]\d+</)
  assert.match(svg,/<title>Левая стойка сушки<\/title>/)
  assert.match(svg,/class="leader active"><path stroke-dasharray=/)
  assert.match(svg,/class="callout muted"/)
  assert.equal(svg.match(/stroke-dasharray=/g).length,svg.match(/class="callout /g).length)
  const filtered=markup('dryRight',new Set(['dryLeft']))
  assert.doesNotMatch(filtered,/data-id="dryLeft"/)
  assert.match(filtered,/data-id="dryRight"/)
  assembly.dispose()
})

test('При выделении короба сечение подсвечивает его детали и приглушает соседей', async()=>{
  const {drawingMarkup}=await import('./drawing.js')
  const assembly=buildAssembly(entry)
  const camera=new OrthographicCamera(-1200,1200,1500,-1500,1,10000)
  camera.position.z=5000
  camera.updateMatrixWorld()
  assembly.group.updateMatrixWorld()
  const focused=new Set(['careLeft','careRight','careBottom','careInner','careBack'])
  const svg=drawingMarkup(camera,800,1000,assembly.group.children,assembly.size,274,false,true,{active:'careBox',focused})
  assert.equal(svg.match(/slicePart active/g).length,3)
  assert.match(svg,/slicePart muted/)
  assert.match(svg,/callout active/)
  assembly.dispose()
})

test('Линзы ящика используют его детали, центр и крепления',()=>{
  const assembly=buildAssembly(entry)
  const shoes=entry.root.children.find(n=>n.id==='shoes')
  const drawer=shoes.children.find(n=>n.id==='shoeBay').children.find(n=>n.id==='care')
  const scope=assembly.branch(drawer)
  assert.equal(scope.parts.length,6)
  assert.deepEqual(scope.center,[-80,-630.5,16])
  assert.equal(scope.links.length,11)
  assert.deepEqual(scope.links.filter(l=>l.userData.motion).map(l=>l.userData.id),['runnerCareL','runnerCareR'])
  const front=assembly.branch(drawer.children.find(n=>n.id==='careFront'))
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
  const pairs=new Set(), covered=new Set()
  for(const link of assembly.fastenings.children){
    const {partRef,supportRef,methodRef,motion}=link.userData
    covered.add(partRef)
    covered.add(supportRef)
    const pair=[partRef,supportRef].sort().join('/')
    assert(!pairs.has(pair),pair)
    pairs.add(pair)
    if(motion)continue
    const a=assembly.nodes.get(partRef),b=assembly.nodes.get(supportRef)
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
  function snapshot(position){
    const {index}=poseStep(steps,position)
    return steps.slice(0,index+1).flatMap(step=>step.batch.map(p=>p.position.toArray()))
  }
  for(let i=0;i<steps.length;i++){
    assert(steps[i].offset.length()>0)
    for(const t of [.25,.5,.75,1]){
      poses.push(snapshot(i+t))
      for(const a of steps[i].batch)for(const b of steps.slice(0,i).flatMap(s=>s.batch)){
        const dims=['width','height','depth']
        assert(['x','y','z'].some((axis,j)=>Math.abs(a.position[axis]-b.position[axis])>=
          (a.geometry.parameters[dims[j]]+b.geometry.parameters[dims[j]])/2),a.name+' × '+b.name)
      }
    }
  }
  for(const part of assembly.group.children) assert.deepEqual(part.position,part.userData.closed)
  for(let i=poses.length;i>0;i--) assert.deepEqual(snapshot(i/4),poses[i-1])
  assert.deepEqual(snapshot(0),[])
  const drawer=entry.root.children[0].children[1].children.find(n=>n.id==='care')
  const partial=sequence(assembly.branch(drawer),plan)
  assert.deepEqual(partial.map(s=>s.batch.length),[1,2,2,1])
  assert.deepEqual([...partial[3].methods],['R11'])
  assert(steps[23].methods.has('R1'))
  assert.throws(()=>poseStep(steps,steps.length+1),RangeError)
  assembly.dispose()
})

test('Порядок сборки проверяет полноту, дубли и неизвестные ID',()=>{
  const plan=assemblySteps(wardrobe)
  assert.equal(plan.at(-1).parts[0],'front')
  assert.throws(()=>assemblySteps(entry,recipe.slice(1)),/Пропущены/)
  assert.throws(()=>assemblySteps(entry,[...recipe,recipe[0]]),/повторная/)
  assert.throws(()=>assemblySteps(entry,[{name:'Узел',parts:['missing']}]),/Неизвестная/)
  assert.throws(()=>assemblySteps(entry,[{name:'Узел',parts:[]}]),/Пустой/)
})

function checkMechanisms(assembly){
  for(const link of assembly.fastenings.children){
    const demo=mechanismScene(link)
    for(const progress of [0,.5,1])assert(demo.update(progress,true).every(x=>Number.isFinite(x)&&x>0),link.name)
    if(link.userData.motion?.front==='-u'&&link.userData.methodRef==='roller')
      assert.equal(demo.scene.getObjectByName('moving').position.x,-360)
    demo.dispose()
  }
}

test('Геометрия, вложения и ходы текущих моделей совпадают с планом',()=>{
  const context={}
  for(const name of ['model','geometry','proposal','kitchen-product','rooms','drawing','kitchen','entry','cats','furniture']){
    runInNewContext(read('plan/'+name+'.js'),context)
  }
  context.setKitchenProduct(kitchen,inspect(kitchen))
  for(const unfolded of [false,true]){
    const catalog=runInNewContext('furnitureCatalog(layout06(layout05(layout04(storagePlan(objects))),'+unfolded+'))',context)
    assert.deepEqual(products.map(p=>p.id),Array.from(catalog.roots.filter(n=>!n.item),n=>n.id))
    for(const product of products){
      if(unfolded&&!product.unfolded)continue
      const model=furniture(unfolded?product.unfolded:product.file)
      const root=catalog.nodes.get(product.id)
      assert.equal(root.room,product.room)
      assert.equal(model.root.id,root.id)
      const assembly=buildAssembly(model)
      const frame=context.furnitureFrame(root.box,root.side)
      // В прихожей на плане учтена ещё и выступающая ложка для обуви.
      const offset=product.id==='entry'?30:0
      assert.equal(frame.d-assembly.size[1],offset)
      const checked=new Set()
      for(const n of catalog.nodes.values()){
        if(n!==root&&!n.id.startsWith(root.id+'/'))continue
        const id=product.aliases?product.aliases[n.id]:n.id.replaceAll('/','__')
        if(!id)continue
        const item=assembly.nodes.get(id)
        assert(item,n.id)
        checked.add(id)
        const box=Array.from(frame.local(n.box))
        box[1]-=offset
        box[4]-=offset
        assert.deepEqual([...item.origin,...item.size.map((s,i)=>s+item.origin[i])],box,n.id)
        if(n.travel)assert.equal(item.motion.travel,n.travel,n.id)
        if(n.kind==='slide')assert.equal(item.motion.travel,context.furnitureSlideReach(n)*(n.hinge==='left'?1:-1))
        else if(n.hinge)assert.equal(item.motion.angleDeg,n.hinge==='left'?-90:90)
        if(n.productId)assert.deepEqual(n.motion,item.motion,n.id)
      }
      // У остальных комплектов один узел плана может объединять несколько деталей объёмного силуэта.
      if(product.id==='entry'||product.id==='kitchen')
        for(const part of assembly.group.children)assert(checked.has(part.name),part.name)
      checkMechanisms(assembly)
      assembly.explode(1)
      assembly.explode(0)
      assembly.dispose()
    }
  }
})

test('Кухня · цоколь, уровни пенала и совместное открывание',()=>{
  assert.equal(kitchen.parameters.plinthHeight.value,100)
  for(const h of [100,120]){
    const model=structuredClone(kitchen)
    model.parameters.plinthHeight.value=h
    const assembly=buildAssembly(model)
    const {nodes,group}=assembly
    assert.deepEqual(assembly.size,[4500,620,2550])
    const level=(key,z,height)=>{
      const {origin,size}=nodes.get(key)
      assert.deepEqual([origin[2],size[2]],[z,height],key)
    }
    level('kitchen__plinth',0,h)
    assert.equal(nodes.get('kitchen__plinth').size[0],3900)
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
    const {all,advance,owners}=openingParts(assembly,model.root)
    assert.equal(all.length,23)
    assert.equal(all.filter(a=>a.item.id.startsWith('kitchen__m3760__cab-')).length,2)
    for(const a of all)a.goal=1
    for(const progress of [0,.1,.5,1]){
      advance(progress-all[0].value)
      if(progress>=.5)for(const {item,parts} of all){
        const {travel,angleDeg}=nodes.get(item.id).motion
        for(const mesh of parts){
          if(travel)assert.equal(mesh.position.z-mesh.userData.closed.z,travel*progress,item.id)
          else assert(Math.abs(mesh.quaternion.w-Math.cos(angleDeg*progress*Math.PI/360))<1e-8,item.id)
        }
      }
      const boxes=group.children.map(mesh=>new Box3().setFromObject(mesh).expandByScalar(-1e-5))
      for(const [i,a] of group.children.entries())for(let j=0;j<i;j++){
        const b=group.children[j]
        // При повороте габариты деталей одной жёсткой створки могут перекрываться.
        if(progress&&owners.has(a)&&owners.get(a)===owners.get(b))continue
        assert(!boxes[i].intersectsBox(boxes[j]),a.name+' × '+b.name)
      }
    }
    for(const a of all)a.goal=0
    advance(1)
    for(const mesh of group.children)assert.deepEqual(mesh.position,mesh.userData.closed)
    assembly.dispose()
  }
})

test('Свободный вид · общая дверь, внутренний ящик и реверс на полпути',()=>{
  const assembly=buildAssembly(wardrobe)
  const {all,owners,advance,available}=openingParts(assembly,wardrobe.root)
  const [door,drawer]=['door','drawer'].map(id=>all.find(a=>a.item.id===id))
  assert(!available(drawer))
  door.goal=1
  assert(advance(.5))
  assert(Math.abs(door.face.rotation.y+Math.PI/4)<1e-8)
  assert(!available(drawer))
  assert(!advance(.5))
  assert(available(drawer))
  drawer.goal=1
  advance(.5)
  assert(!available(door))
  for(const mesh of drawer.parts){
    assert.equal(owners.get(mesh),drawer)
    assert.equal(mesh.position.z-mesh.userData.closed.z,225)
  }
  drawer.goal=0
  advance(.25)
  assert.equal(drawer.value,.25)
  advance(.25)
  assert(available(door))
  door.goal=0
  advance(1)
  for(const mesh of assembly.group.children){
    assert.deepEqual(mesh.position,mesh.userData.closed)
    assert.equal(mesh.quaternion.w,1)
  }
  assembly.dispose()
})

test('Свободный вид · сдвиг по двум дорожкам и выкат поперёк фасада',()=>{
  const laundry=current('laundry')
  for(const [model,key,axis,distance] of [[entry,'frontLeaf','x',829],[entry,'rearLeaf','x',-779],[laundry,'laundry__vacuum','x',-360]]){
    const assembly=buildAssembly(model)
    const {all,advance}=openingParts(assembly,model.root)
    const action=all.find(a=>a.item.id===key)
    action.goal=1
    advance(1)
    for(const mesh of assembly.group.children){
      assert.equal(mesh.position[axis]-mesh.userData.closed[axis],action.parts.includes(mesh)?distance:0)
    }
    assembly.dispose()
  }
})
