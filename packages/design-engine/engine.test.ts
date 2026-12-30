import {test} from 'node:test'
import assert from 'node:assert/strict'
import {axes,mm,toMm,toMetres,toSquareMetres,world,createDesignEngine,measure,polygonArea,translation,rotation,compose,local,transform,
  indexScene,contact,collisions,pose,checkConstraints,section,sweep,dimensionLines,type DesignScene,type Body,type Vec3,type PrecisionLoss} from './index.ts'

const body=(at:Vec3,size:Vec3=[10,10,10]):Body=>({...translation(at),size})
const node=(id:string,at:Vec3=[0,0,0])=>({id,name:id,at,size:[10,10,10] as Vec3})
const scene:DesignScene={id:'sample',roots:[
  {...node('one'),size:[30,30,30],children:[
    {...node('a'),children:[node('a1'),node('a2',[0,10,0])]},node('b',[10,0,0])]},
  node('two',[50,50,0])
]}

test('Числовая граница — полушаг от нуля, отрицательные координаты, площадь и GLB',()=>{
  const precision:PrecisionLoss[]=[]
  assert.equal(mm(-.05,'x',precision),-1)
  assert.equal(mm(.05),1)
  assert.deepEqual(precision,[{path:'x',source:-.05,result:-.1}])
  assert.equal(mm(-.01),0)
  assert.equal(toMm(mm(-16.5)),-16.5)
  assert.equal(toMetres(mm(16.5)),.0165)
  assert.equal(toSquareMetres(mm(1000)**2),1)
  assert.deepEqual(world([-165,35,14]),[-165,14,35])
  for(const value of [Infinity,NaN,Number.MAX_SAFE_INTEGER])assert.throws(()=>mm(value))
})
test('Поворот, вложенность и отражение обратимы',()=>{
  const transform1=compose(translation([-20,-30,40]),rotation(axes[2],90))
  const transform2=compose(transform1,{...translation([5,3,1]),axes:[[-1,0,0],axes[1],axes[2]]})
  const point:Vec3=[3,4,8]
  assert.deepEqual(transform(transform2,point),[-27,-28,49])
  assert.deepEqual(local(transform2,[-27,-28,49]),point)
  assert.equal(polygonArea([[0,0],[20,0],[10,10]]),100)
  assert.throws(()=>polygonArea([[0,0],[10,20],[0,10],[20,0]]),/self-intersection/)
  assert.throws(()=>polygonArea([[0,0],[1,0],[1,0]]))
})
test('Выбор не перемещает камеру, сестринские ветви, выгрузка, независимые подписки и линзы',()=>{
  const e=createDesignEngine(),other=createDesignEngine()
  const events:string[]=[],off=e.on('selectionChange',e=>events.push(e.reason))
  e.scene.load(scene);other.scene.load(scene)
  const camera=e.camera.snapshot()
  for(const [hit,id] of [['a1','one'],['a1','a'],['a1','a1'],['a2','a2'],['b','b']]){
    e.selection.pick(hit)
    assert.deepEqual(e.selection.ids,[id])
  }
  e.selection.parent()
  assert.deepEqual(e.selection.ids,['one'])
  assert.equal(e.scene.root,undefined)
  const released:string[]=[]
  e.lenses.register({id:'foo',hideSelection:true,enter:()=>()=>{released.push('foo')}})
  e.lenses.activate('foo')
  assert(!e.scene.visible().some(i=>i.active))
  e.lenses.activate()
  assert(e.scene.visible().some(i=>i.active))
  assert.deepEqual(e.camera.snapshot(),camera)
  assert.deepEqual(released,['foo'])
  assert.deepEqual(other.selection.ids,[])
  assert.throws(()=>e.scene.load({id:'bad',roots:[node('x'),node('x')]}))
  assert.equal(e.scene.index?.scene.id,scene.id)
  e.scene.isolate('one');e.selection.pick('a1')
  assert.deepEqual(e.selection.ids,['a'])
  e.scene.load(scene)
  assert.equal(events.at(-1),'removed')
  assert(!e.scene.root)
  off();e.selection.select(['b'])
  assert.equal(events.at(-1),'removed')
  e.dispose();e.dispose();other.dispose()
})
test('Наложение, контакт, расстояние между углами и точный отбор повёрнутого тела',()=>{
  const a=body([0,0,0])
  assert.equal(contact(a,body([10,0,0])).code,'touch')
  assert.equal(contact(a,body([11,0,0]),2).code,'clearance')
  assert.equal(contact(a,body([9,0,0])).actual,-1)
  assert.equal(contact(a,body([13,14,0]),5).actual,5)
  const rotated={...compose(translation([12,9,0]),rotation(axes[2],45)),size:[10,2,10] as Vec3}
  assert.equal(contact(a,rotated).code,'gap')
  const curved:Body={...a,shape:'cylinder'}
  assert.equal(contact(curved,body([9,9,0])).code,'gap')
  assert.equal(contact(curved,body([10,0,0])).code,'touch')
  assert.equal(contact(curved,body([9,0,0])).code,'intersection')
})
test('Ограничения обнаруживают конфликт без перестройки и ошибку в середине одновременного хода',()=>{
  const ids:[string,string]=['a','b'],points:[Vec3,Vec3]=[[1,0,0],[1,1,0]]
  assert.deepEqual(checkConstraints([{kind:'distance',ids,points,distance:1},{kind:'coincident',ids,points},
    {kind:'parallel',ids,points}]).map(r=>r.code),['conflict','coincident','parallel'])
  const doc:DesignScene={id:'test',roots:[{...node('a'),motion:{offset:[40,0,0]}},{...node('b',[20,20,0]),motion:{offset:[0,-40,0]}}]}
  const idx=indexScene(doc),end=new Map([['a',1],['b',1]])
  assert.equal(collisions(idx,pose(idx)).length,0)
  assert.equal(collisions(idx,pose(idx,end)).length,0)
  const [hit]=sweep(idx,new Map(),end,2)
  assert.equal(hit.progress,.5)
  assert.equal(hit.code,'intersection')
  assert.equal(hit.actual,-10)
  assert.equal(measure([0,0,0],[0,30,40]).distance,50)
})
test('Сечение и размеры сохраняют геометрию при масштабировании',()=>{
  const b=body([0,0,0])
  assert.equal(section(b,[1,1,1],15).length,6)
  assert.equal(section(b,[0,0,1],11).length,0)
  for(const k of [.5,1,2])assert.deepEqual(dimensionLines(b,([x,y])=>[x*k,y*k]).map(e=>e.value),[10,10])
})

test('Плоскость среза цилиндра и эллипсоида проходит через реальные поверхности',()=>{
  const cylinder:Body={...body([0,0,0],[40,20,60]),shape:'cylinder'}
  assert.equal(section(cylinder,axes[0],20).length,4)
  for(const [x,y,z] of section(cylinder,axes[2],18)){
    assert.equal(z,18)
    assert(Math.abs(((x-20)/20)**2+((y-10)/10)**2-1)<1e-9)
  }
  const sphere:Body={...cylinder,shape:'ellipsoid'}
  assert.equal(section(sphere,axes[0],41).length,0)
  const cap=section(sphere,[1,1,0],30)
  assert.equal(cap.length,48)
  for(const [x,y,z] of cap){
    assert(Math.abs(x+y-30)<1e-9)
    assert(Math.abs(((x-20)/20)**2+((y-10)/10)**2+((z-30)/30)**2-1)<1e-9)
  }
})
