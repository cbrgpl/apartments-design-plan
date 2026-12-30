import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createDesignEngine,center,measure,mm,toMm,section,cutNormal,intersects,world,transform} from '@apartments/design-engine'
import {Group,Mesh,Vector3,type Object3D} from 'three'
import {buildFurnitureScene} from './model.ts'
import {sampleBase,sampleWardrobe} from '../parametric/index.ts'
import {furnitureLenses,furnitureTools} from '../lenses/index.ts'

test('Тумба · вид сверху, изометрия, половина хода и полный ход ящика 450 мм',()=>{
  const model=sampleBase
  const engine=createDesignEngine()
  engine.scene.load(buildFurnitureScene(model))
  engine.camera.setView('top')
  engine.renderer.setStyle('drawing')
  const closed=engine.scene.body('base/front')
  assert.deepEqual(engine.scene.body('base').size.map(toMm),[600,560,865])
  assert.deepEqual(engine.camera.snapshot().eye,[0,0,1])
  engine.camera.setView('iso')
  engine.camera.setProjection('perspective')
  engine.scene.explode(1)
  assert(engine.motion.move('base/drawer',1,true))
  for(const n of [.5,1]){
    engine.motion.advance(.5)
    const moved=engine.scene.body('base/front')
    const travel=measure(center(closed),center(moved))
    assert.deepEqual(travel.delta,[0,mm(450*n),0])
    assert.equal(toMm(travel.distance),450*n)
    assert.deepEqual(moved.size,closed.size)
  }
  assert.deepEqual(engine.scene.body('base/front','design'),closed)
  assert(engine.motion.move('base/drawer',0))
  assert.deepEqual(engine.scene.body('base/front'),closed)
  const cut={axis:'z' as const,min:mm(700),max:mm(700)}
  engine.clipping.set(cut)
  assert(intersects(closed,cut))
  assert.equal(section(closed,cutNormal(cut),cut.min).length,4)
  engine.scene.load(buildFurnitureScene(model,{overrides:{width:700}}))
  assert.equal(toMm(engine.scene.body('base/drawer').size[0]),664)
  engine.dispose()
})

const position=(node:Object3D)=>node.getWorldPosition(new Vector3()).toArray()

test('Линза доступна только на ветвях с привязанными деталями, включая вложенную створку',t=>{
  const model=structuredClone(sampleWardrobe)
  const section=model.root.children.find(n=>n.id==='section')!
  assert(section.children)
  const panel=section.children[0]
  assert(panel.kind==='panel')
  const {opening,...insert}=panel
  section.children[0]={id:panel.id,name:panel.name,kind:'module',role:'door',at:panel.at,opening,
    size:[560,18,860],children:[{...insert,id:'glass',at:[0,0,0]}]}
  const e=createDesignEngine()
  const accepts=furnitureLenses.find(l=>l.id==='fastenings')!.accepts!
  for(const product of [sampleBase,model]){
    const tools=furnitureTools(product)
    t.after(()=>tools.dispose())
    e.scene.load(buildFurnitureScene(product,{instanceId:'rotated'}))
    const index=e.scene.index!
    for(const n of index.nodes.values()){
      assert.equal(accepts(index,n.id),!!tools.links(n.localId!).length,n.id)
    }
    if(product===sampleBase){
      assert(accepts(index,'rotated/boxLeft'))
      assert(!accepts(index,'rotated/bottom'))
      continue
    }
    assert(accepts(index,'rotated/glass'))
    e.scene.isolate('rotated/glass')
    assert(e.motion.move('rotated/door',.5))
    const layer=tools.overlay(),ids=new Set(tools.links('glass'))
    layer.update(e,'rotated',ids)
    layer.object.updateMatrixWorld(true)
    const link=layer.object.getObjectByName('hingeDoorLeft')!
    const axis=new Vector3(1,0,0).transformDirection(link.children[0].matrixWorld)
    assert(axis.distanceTo(new Vector3(Math.SQRT1_2,0,Math.SQRT1_2))<1e-8)
    let dots=0
    const count=(n:Object3D)=>{if(n.name==='locator')dots++}
    layer.object.traverseVisible(count)
    assert(dots>0)
    dots=0
    e.scene.hide(['rotated/door'])
    layer.update(e,'rotated',ids)
    layer.object.traverseVisible(count)
    assert.equal(dots,0)
  }
  e.dispose()
})

test('Ход направляющей сохраняет масштаб кадра и положение наружной шины в просмотрщике',t=>{
  const tools=furnitureTools(sampleBase),demo=tools.open('runnerDrawerLeft')
  t.after(()=>{demo.dispose();tools.dispose()})
  const frame=demo.update(0)
  const preview=new Group()
  preview.scale.setScalar(10)
  preview.add(demo.scene)
  const rail=demo.scene.getObjectByName('anchor')!
  const start=position(rail)
  for(const value of [.01,.5,1,0]){
    assert.deepEqual(demo.update(value),frame)
    assert.deepEqual(position(rail),start)
  }
})

test('Направляющие на повёрнутом экземпляре следуют за ящиком и опорой, включая разнесение',t=>{
  const scene=buildFurnitureScene(sampleBase,{instanceId:'unit'})
  scene.roots[0].at=[1100,-2300,500]
  scene.roots[0].rotation=90
  const e=createDesignEngine(),tools=furnitureTools(sampleBase)
  t.after(()=>{tools.dispose();e.dispose()})
  e.scene.load(scene)
  e.scene.isolate('unit')
  const layer=tools.overlay()
  assert.equal(layer,tools.overlay())
  const id='runnerDrawerLeft',ids=new Set([id])
  layer.update(e,'unit',ids)
  const link=layer.object.getObjectByName(id)!
  assert.equal(link.userData.pickId,id)
  const [fixed,moving]=link.children
  const middle=moving.getObjectByName('middle')!
  const closed=position(middle)
  assert.deepEqual(position(fixed),[-1780,8150,-2120])
  assert.deepEqual(position(moving),[-1780,8150,-1970])
  assert.equal(layer.object.getObjectByName('runnerDrawerRight')?.visible,false)
  for(const t of [.5,1,0]){
    assert(e.motion.move('unit/drawer',t))
    layer.update(e,'unit',ids)
    assert.deepEqual(position(fixed),[-1780,8150,-2120])
    assert.deepEqual(position(moving),[-1780-mm(450*t),8150,-1970])
    assert.equal(position(middle)[0],closed[0]-mm(225*t))
  }
  e.scene.explode(.5)
  layer.update(e,'unit',ids)
  const body=(id:string)=>e.scene.visible().find(v=>v.node.localId===id)!.body
  assert.deepEqual(position(fixed),world(transform(body('left'),[180,2880,7650])))
  assert.deepEqual(position(moving),world(transform(body('boxLeft'),[0,2560,840])))
  e.scene.isolate('unit/drawer')
  layer.update(e,'unit',ids)
  assert.equal(fixed.visible,false)
  assert(moving.visible&&moving.getObjectByName('locator'))
  e.scene.hide(['unit/boxLeft'])
  layer.update(e,'unit',ids)
  assert.equal(link.visible,false)
})

test('Планка петли остаётся на боковине, две стороны стыка доступны отдельно, подсветка не меняет справочник',t=>{
  const tools=furnitureTools(sampleWardrobe),e=createDesignEngine()
  t.after(()=>{tools.dispose();e.dispose()})
  e.scene.load(buildFurnitureScene(sampleWardrobe))
  e.scene.isolate('wardrobe')
  const id='hingeDoorLeft',ids=new Set(tools.links('wardrobe')),layer=tools.overlay()
  layer.update(e,'wardrobe',ids)
  const link=layer.object.getObjectByName(id)!,plate=link.getObjectByName('plate')!
  const fixed=position(plate)
  assert(plate instanceof Mesh)
  const material=plate.material
  assert(e.motion.move('wardrobe/door',1))
  layer.update(e,'wardrobe',ids,id)
  assert.deepEqual(position(plate),fixed)
  assert.deepEqual(position(link.children[0]),world(center(e.scene.body('wardrobe/door'))))
  assert.notEqual(plate.material,material)
  const demo=tools.open(id)
  const example=demo.scene.getObjectByName('plate')
  assert(example instanceof Mesh&&example.material===material)
  assert.equal(demo.scene.getObjectByName('locator'),undefined)
  demo.dispose()
  for(const part of ['left','shelf']){
    e.scene.isolate('wardrobe/'+part)
    layer.update(e,'wardrobe',new Set(tools.links(part)))
    assert(layer.object.getObjectByName('shelfPinShelfLeft')?.visible)
    assert.equal(layer.object.getObjectByName('shelfPinShelfRight')?.visible,part==='shelf')
    assert.equal(link.visible,part==='left')
  }
  e.scene.isolate('wardrobe')
  e.scene.hide(['wardrobe/shelf'])
  layer.update(e,'wardrobe',ids)
  assert.equal(layer.object.getObjectByName('shelfPinShelfLeft')?.visible,false)
  assert.equal(plate.material,material)
})

test('Внешняя опора и маркеры крепежа ограничены экземпляром и освобождаются с линзой',()=>{
  const model=structuredClone(sampleBase)
  model.fastenings.push({id:'wall',partRef:'left',supportRef:'@wall',methodRef:'wallMount',qty:2})
  const e=createDesignEngine(),tools=furnitureTools(model),layer=tools.overlay()
  e.scene.load(buildFurnitureScene(model,{instanceId:'a'}))
  const ids=new Set(['wall'])
  layer.update(e,'b',ids)
  const link=layer.object.getObjectByName('wall')!
  assert.equal(link.visible,false)
  layer.update(e,'a',ids)
  assert(link.visible)
  const dot=link.getObjectByName('locator')
  assert(dot instanceof Mesh)
  const disposed:string[]=[]
  dot.material.addEventListener('dispose',()=>disposed.push('material'))
  dot.geometry.addEventListener('dispose',()=>disposed.push('sphere'))
  tools.dispose()
  assert.deepEqual(disposed.sort(),['material','sphere'])
  assert.equal(layer.object.children.length,0)
  e.dispose()
})
