import {schedule} from '../output'
import {cabinetLoads,configureFigure,figureLegend,platformAccess,pipeStudy,robotPath} from '../studies'
import type {Sheet} from '../project'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {apartmentFile,apartmentPlan,products,rooms,guides,sheets,details} from 'current-apartments'
import {architecturalLenses,buildArchitecturalScene,furnitureAccess,unfoldedAccess,resolvePlan,type ArchitecturalPlan} from 'architectural-plan'
import {inspect,buildFurnitureScene,furnitureTools,drawerSpace,type FurnitureModel} from '@apartments/furniture-lib'
import {center,createDesignEngine,extent,indexScene,mm,pose,toMm,type Vec3} from '@apartments/design-engine'
import reference from './reference.json' with {type:'json'}

const load=(file:string):FurnitureModel=>JSON.parse(readFileSync(apartmentFile(`furniture/${file}`),'utf8'))
const registry=(open=false)=>Object.fromEntries(products.map(p=>[p.id,load(open&&p.unfolded?p.unfolded:p.file)]))
const furniture=registry()
const scene=buildArchitecturalScene(apartmentPlan,{furniture})
const boxes=(rows:(string|number)[][])=>rows.map(row=>row.join(':')).sort()
test('4С · контуры, площади и 71 участок стен и проёмов совпадают с эталоном 06cp',()=>{
  const {plan}=scene
  assert.equal(plan.rooms.length,10)
  assert.equal(plan.walls.length,27)
  assert.equal(plan.openings.length,14)
  assert.equal(plan.rooms.reduce((sum,r)=>sum+r.areaM2,0),61.84005)
  assert.deepEqual(plan.rooms.map(r=>[Number(r.id),r.name,r.outline.map(p=>p.x+','+p.y).join(' ')]),
    rooms.map(([id,name,,,outline])=>[id,name,outline]))
  const index=indexScene(scene),world=pose(index)
  const actual=index.leaves.filter(n=>n.layer==='walls'||n.layer==='openings').map(n=>{
    const b=extent(world.get(n.id)!)
    return [n.role!,...[...b.min,...b.max].map(toMm)]
  })
  assert.deepEqual(boxes(actual),boxes(reference.walls))
  const lower=buildArchitecturalScene(apartmentPlan,{furniture,parameters:{ceiling:2600}})
  assert(lower.plan.rooms.filter(r=>Number(r.id)<10).every(r=>r.ceiling===2600))
  assert.equal(lower.plan.walls.find(w=>w.id==='west')?.height,2700)
})

test('Стены и проёмы · границы комнат включают общие двери, проход и остекление',()=>{
  const expected:Record<string,string[]>={
    1:['bed-window','bed-door'],2:['office-window','office-door'],3:['study-window','study-door','loggia-door'],
    4:['living-window','kitchen-window','study-door'],6:['laundry-passage'],7:['bath-door'],
    8:['office-door','bed-door','bath-door'],9:['entry-door','laundry-passage'],
    10:['loggia-door','balcony-door','glazing'],11:['balcony-door']
  }
  const e=createDesignEngine()
  e.scene.load(scene)
  e.lenses.register(architecturalLenses.find(l=>l.id==='architecture')!)
  e.camera.setView('top')
  e.clipping.set({axis:'z',min:0,max:mm(1350)})
  e.lenses.activate('architecture')
  const ids=(layer:string)=>e.scene.visible().filter(i=>i.node.layer===layer).map(i=>i.node.id).sort()
  for(const [id,openings] of Object.entries(expected)){
    e.scene.region(id)
    assert.deepEqual(ids('rooms'),[id])
    assert(ids('walls').length)
    assert.deepEqual(ids('openings'),openings.sort(),id)
    assert.deepEqual(e.scene.annotations().filter(a=>a.fill).map(a=>a.owner).sort(),openings,id)
  }
  e.scene.region('3')
  const wall=(key:string)=>extent(e.scene.visible().find(i=>i.node.id===key)!.body)
  assert.equal(wall('study-facade/0').min[0],wall('loggia-entry/0').min[0])
  assert.equal(wall('hall-north/0').min[0],mm(1195))
  e.scene.region()
  assert.deepEqual(ids('openings'),scene.plan.openings.map(o=>o.id).sort())
  e.lenses.activate()
  assert(!e.scene.annotations().some(a=>a.fill))
  e.scene.region('3')
  assert.deepEqual(ids('openings'),[])
  e.dispose()
})

test('4С · 23 размещения, состав, крепления, движения и оба положения дивана',()=>{
  for(const open of [false,true]){
    const models=open?registry(true):furniture
    const current=open?buildArchitecturalScene(apartmentPlan,{furniture:models,opened:['sofa']}):scene
    const index=indexScene(current),world=pose(index)
    assert.equal(current.plan.furniture.length,23)
    assert.equal(current.roots.some(o=>o.role==='rug'&&o.roomId==='4'),!open)
    const horn=current.roots.find(o=>o.role==='shoeHorn')!
    assert.equal(horn.at[1],mm(3330))
    for(const [i,item] of current.plan.furniture.entries()){
      const root=index.nodes.get(item.id)!
      const parts=[...index.nodes.values()].filter(n=>n.instanceId===item.id)
      const separate=buildFurnitureScene(models[item.modelRef])
      assert.deepEqual(root.size,separate.roots[0].size)
      const links=current.links!.filter(l=>l.id.startsWith(item.id+'/'))
      assert.deepEqual(links,separate.links)
      const {min,max}=extent(world.get(item.id)!)
      if(item.id==='entry'){
        assert.equal(min[1],mm(3360))
        min[1]=horn.at[1]
      }
      const actual=[item.id,item.x,item.y,item.z,item.rotation,...root.size.map(toMm),parts.length,links.length,
        parts.filter(n=>n.motion).length,...[...min,...max].map(toMm)]
      assert.deepEqual(actual,open&&item.id==='sofa'?reference.sofaOpen:reference.products[i],item.id)
      const isolated=indexScene(separate)
      for(const n of parts){
        assert.deepEqual(n.size,isolated.nodes.get(n.id)!.size,n.id)
        assert.deepEqual(n.motion,isolated.nodes.get(n.id)?.motion,n.id)
      }
    }
  }
})
test('Доступ · все механизмы, выкат в проход и дополнительная глубина дивана',()=>{
  const index=indexScene(scene)
  const zones=furnitureAccess(index)
  assert.deepEqual(new Set(zones.map(t=>t.owner)),new Set(index.movements.keys()))
  assert.equal(zones.filter(t=>t.sliding).length,8)
  const platform=zones.find(t=>t.owner===guides.portal.platform&&t.arrow)!
  const sofa=pose(index).get('sofa')!
  const depth=buildFurnitureScene(registry(true).sofa).roots[0].size[1]
  const strip=unfoldedAccess(sofa,depth).find(t=>t.arrow)!
  assert.deepEqual(strip.points.map(p=>toMm(p[1])),[1550,370])
  assert.equal(toMm(platform.points[0][1]-platform.points[1][1]),655)
})
test('4С · шесть подключений, высота слива и диагностика округления',()=>{
  const world=pose(indexScene(scene))
  assert.equal(scene.plan.connections.length,6)
  for(const [id,x,y,z] of reference.points){
    const p=scene.plan.connections.find(o=>o.id===id)!
    assert.deepEqual([p.x,p.y,p.z],[x,y,z])
    assert.deepEqual(center(world.get(p.id)!),[p.x,p.y,p.z].map(v=>mm(v)))
  }
  assert(scene.precision?.some(loss=>loss.path==='shower-drain.z'&&loss.result===109.9))
})
test('Ширина кухни меняет левый торец 460 → 560, правая граница остаётся на 4960',()=>{
  for(const width of [4500,4400]){
    const kitchen:Vec3=[width,620,2550]
    const {x}=resolvePlan(apartmentPlan,{},{kitchen,entry:[1690,580,2510]}).furniture[0]
    assert.equal(x-width/2,width===4500?460:560)
    assert.equal(x+width/2,4960)
  }
})
test('Связи по граням работают независимо от порядка, цикл сохраняет последнюю сцену',()=>{
  const model=load('entry-wardrobe/r02.json')
  const plan:ArchitecturalPlan=structuredClone(apartmentPlan)
  plan.furniture=[{...plan.furniture[1],id:'left',anchor:{kind:'free',at:['$edge + 20',0],rotation:0}},
    {...plan.furniture[1],id:'right',anchor:{kind:'free',at:[100,0],rotation:90}}]
  plan.bindings={edge:{instanceRef:'right',property:'xMax'}}
  plan.fixtures=[]
  const options={furniture:{entry:model}}
  const engine=createDesignEngine()
  const current=buildArchitecturalScene(plan,options)
  engine.scene.load(current)
  assert.equal(current.plan.furniture[0].x,120)
  assert(engine.motion.move('right/care',1))
  assert.equal(engine.motion.progress('left/care'),0)
  assert.notDeepEqual(engine.scene.body('right/careBox').origin,engine.scene.body('right/careBox','design').origin)
  plan.bindings.other={instanceRef:'left',property:'xMax'}
  plan.furniture[1].anchor={kind:'free',at:['$other',10],rotation:0}
  assert.throws(()=>engine.scene.load(buildArchitecturalScene(plan,options)),/left → right → left/)
  assert.equal(engine.scene.index?.scene,current)
  engine.dispose()
})
test('На всех изделиях открываются отдельные сцены креплений и корректны связи опор',()=>{
  for(const model of [...Object.values(furniture),registry(true).sofa]){
    const data=inspect(model),tools=furnitureTools(model)
    assert.deepEqual(tools.links(model.root.id),model.fastenings.map(f=>f.id))
    for(const link of model.fastenings){
      const demo=tools.open(link.id)
      assert(data.has(link.partRef))
      for(const p of [0,.5,1])assert(demo.update(p,true).every(x=>Number.isFinite(x)&&x>0))
      if(demo.motion?.front==='-u'&&demo.motion.methodRef==='rollOut')assert.equal(demo.scene.getObjectByName('moving')?.position.x,-360)
      demo.dispose()
    }
    tools.dispose()
  }
})

test('Смена высоты цоколя пересчитывает одинаковую деталь в квартире и отдельно',()=>{
  const options={plinthHeight:120}
  const altered=buildArchitecturalScene(apartmentPlan,{furniture,instances:{kitchen:options}})
  const index=indexScene(altered),world=pose(index)
  const isolated=pose(indexScene(buildFurnitureScene(furniture.kitchen,{overrides:options})))
  const id='kitchen/kitchen__kTop-1660-3360-865'
  assert.equal(world.get(id)!.origin[2],mm(985))
  assert.equal(world.get(id)!.origin[2],isolated.get(id)!.origin[2])
  assert.deepEqual(world.get(id)!.size,isolated.get(id)!.size)
  assert.equal(altered.plan.furniture[0].x,scene.plan.furniture[0].x)
  assert.equal(furniture.kitchen.parameters.plinthHeight.value,100)
})

test('4С · связи сценариев, варианты разрезов, габариты ящиков и инженерные отметки',()=>{
  const index=indexScene(scene)
  for(const key of [...Object.keys(details),...guides.appliances,...guides.lightRefs,...guides.deck,
    ...Object.values(guides.sectionsAt),...guides.cat.flatMap(c=>c.members),...Object.values(guides.cameras).flatMap(list=>list.flatMap(c=>'pins' in c?c.pins??[]:[]))]){
    assert(index.nodes.has(key),key)
  }
  for(const p of products)for(const id of Object.values(p.aliases??{}))assert(index.nodes.has(id)||index.nodes.has(p.id+'/'+id),id)
  const engine=createDesignEngine()
  engine.scene.load(scene)
  let count=0
  for(const sheet of sheets)for(const [i,figure] of sheet.figures.entries()){
    engine.scene.isolate(figure.target||undefined)
    engine.scene.region(figure.target?undefined:sheet.room)
    const traces=configureFigure(engine,scene,guides,sheet,i)
    assert(traces.every(t=>t.points.flat().every(Number.isFinite)),figure.title)
    assert(engine.scene.visible().length,figure.title)
    count++
  }
  assert.equal(count,45)
  const drawers=[...index.nodes.values()].filter(n=>n.role==='drawer')
  assert.equal(drawers.length,13)
  for(const n of drawers)assert.deepEqual(drawerSpace(n)?.gaps,[150,150])
  const pipes=pipeStudy(scene,guides.bath)
  assert.equal(pipes.height,200)
  assert.deepEqual(pipes.pipes.map(p=>Math.round(p.run)),[1663,3176,404])
  assert(pipeStudy(scene,guides.bath,{toilet:90}).gaps[0]<0)
  assert.equal(robotPath(scene,guides.robot).gap,163)
  assert.equal(platformAccess(engine,guides.portal).gap,630)
  engine.motion.reset()
  assert.equal(platformAccess(engine,guides.portal).gap,1285)
  engine.dispose()
})

test('Кухня · 22 отделения, условное наполнение и свет в пределах столешницы',()=>{
  const e=createDesignEngine()
  e.scene.load(scene)
  e.scene.isolate('kitchen')
  const count=e.scene.index!.nodes.size
  const loads=cabinetLoads(e,'kitchen',guides)
  assert.equal(loads.length,22)
  assert.equal(loads.reduce((sum,n)=>sum+n.count,0),93)
  assert.equal(loads.find(n=>n.size[0]===20)?.count,5)
  assert.deepEqual(loads.filter(n=>n.size[0]===125).map(n=>n.count),[8,8,8])
  assert.deepEqual(loads.filter(n=>n.size[0]===250).map(n=>n.count),[2,2,2])
  const light=sheets.find(s=>s.id==='kitchen-light')!
  const upper=sheets.find(s=>s.id==='storage')!
  const surroundings=configureFigure(e,scene,guides,upper,0)
  assert.equal(surroundings.length,8)
  assert.deepEqual(e.clipping.current,{axis:'z',min:23000,max:23000})
  const bins=configureFigure(e,scene,guides,light,0)
  assert.equal(bins.length,93*6)
  const lamps=configureFigure(e,scene,guides,light,1)
  const top=e.scene.bounds(guides.taskSurface)
  assert.equal(lamps.length,3)
  for(const lamp of lamps)assert(lamp.points.every(([x])=>x>=top.min[0]&&x<=top.max[0]))
  assert.equal(e.scene.index!.nodes.size,count)
  e.dispose()
})

test('Альбом · привязанные размеры, обход дивана, высоты кошачьей башни и балкон',()=>{
  const engine=createDesignEngine()
  engine.scene.load(scene)
  function figure(key:string,i:number){
    const sheet=sheets.find(s=>s.id===key)!
    const target=sheet.figures[i].target
    engine.scene.isolate(target||undefined)
    engine.scene.region(target?undefined:sheet.room)
    return configureFigure(engine,scene,guides,sheet,i)
  }
  const lengths=(traces:ReturnType<typeof figure>)=>traces.filter(t=>t.dimension).map(t=>
    Math.hypot(...t.points[0].map((v,i)=>v-t.points[1][i]))/10)
  assert.deepEqual(lengths(figure('lounge',0)),[495,910,1110])
  const way=figure('lounge',1).find(t=>t.arrow&&t.points.length===4)
  assert(way?.dashed)
  assert.deepEqual(way.points.map(p=>p.map(toMm)),[[4630,2460,0],[4630,2960,0],[400,2960,0],[400,1080,0]])
  const levels=figure('pets',1).map(t=>t.label)
  for(const height of [0,35,365,400,430,1408,1438,1470,1520,1800,1820,2040,2132,2170])assert(levels.includes(String(height)))
  const meal=figure('pets',2)
  assert(meal.some(t=>t.label==='Ø300'))
  const circle=meal.find(t=>t.dashed&&t.points.length===65)!
  assert.equal(circle.points[0][0]-circle.points[32][0],mm(300))
  assert.deepEqual(lengths(meal),[590,100,550])
  const appliances=figure('kitchen',1)
  assert.deepEqual(appliances.flatMap(t=>t.label?[t.label]:[]),['600','470','450','550'])
  for(const key of ['sofa','dining','kitchen'])assert(engine.scene.visible().some(v=>v.node.instanceId===key),key)
  const hall:Sheet=sheets.find(s=>s.id==='entry-views')!
  for(const [i,f] of hall.figures.entries()){
    const tags=figure(hall.id,i).filter(t=>t.label)
    assert.equal(tags.length,figureLegend(guides,f).length)
    assert(f.markers?.length)
    for(const id of f.markers)assert(engine.scene.visible().some(v=>engine.scene.index!.path(v.node.id).includes(id)),id)
    if(!i)assert.equal(engine.motion.progress('entry/care'),1)
  }
  assert.deepEqual(lengths(figure('entry-hall',3)),[450,154,1190])
  assert.deepEqual(lengths(figure('entry-heights',0)),[2510,580,610])
  assert.deepEqual(lengths(figure('loggia',0)),[950,800,1940,770,910])
  const doors=engine.scene.annotations().filter(a=>a.dashed).map(a=>a.owner)
  for(const key of ['loggia-door','balcony-door'])assert(doors.includes(key))
  for(const key of ['3','10','11'])assert(engine.scene.visible().some(v=>v.node.id===key))
  assert.deepEqual(lengths(figure('loggia',1)),[1940,800,1100,460])
  for(const key of ['loggia-rail','balcony-rail'])assert(engine.scene.visible().some(v=>v.node.id.startsWith(key+'/')))
  engine.dispose()
})

test('Наполнение · единый выбор, шаг сборки и строка ведомости при сохранении механизмов',t=>{
  const e=createDesignEngine()
  const tools=furnitureTools(furniture.kitchen)
  t.after(()=>{tools.dispose();e.dispose()})
  e.scene.load(scene)
  e.scene.isolate('kitchen')
  const index=e.scene.index!
  const content=[...index.nodes.values()].filter(n=>n.instanceId==='kitchen'&&n.contentId===n.id)
  assert.equal(content.length,10)
  const stages=tools.assembly('kitchen').steps
  const rows=schedule(scene,'kitchen',[],name=>name)
  for(const appliance of content){
    const {id,name,number}=appliance
    const parts=index.leaves.filter(n=>n.contentId===id)
    assert(parts.length)
    e.selection.select([id])
    e.selection.pick(parts[0].id)
    assert.deepEqual(e.selection.ids,[id])
    e.selection.pick(parts[0].id,true)
    assert.deepEqual(e.selection.ids,[])
    const one=schedule(scene,id,[],s=>s)
    assert.equal(one.length,1)
    assert.deepEqual(one[0].slice(2),[name,...appliance.size.map(toMm)])
    assert.equal(rows.filter(r=>r[2]===name).length,1)
    assert.equal(schedule(scene,'kitchen',[id],s=>s).length,rows.length-1)
    assert.deepEqual(stages.filter(s=>s.name===name).map(s=>s.numbers),[[number]])
  }
  e.scene.explode(1)
  const kettle=content.find(n=>n.name==='Чайник')!
  const shifts=e.scene.visible().filter(i=>i.node.contentId===kettle.id).map(({node,body})=>
    body.origin.map((v,i)=>Math.round(v-e.scene.body(node.id).origin[i])))
  assert(shifts.length>1&&shifts.some(v=>v.some(Boolean)))
  assert(shifts.every(delta=>delta.every((v,i)=>v===shifts[0][i])))
  e.scene.explode(0)
  const oven=content.find(n=>n.name==='Духовой шкаф')!
  const door=[...index.movements.keys()].find(k=>index.nodes.get(k)?.contentId===oven.id)!
  assert(e.motion.move(door,1))
  const leaf=index.leaves.find(n=>index.path(n.id).includes(door))!
  const opened=e.scene.body(leaf.id)
  assert.notDeepEqual(opened,e.scene.body(leaf.id,'design'))
  e.scene.isolate(oven.id)
  assert.deepEqual(e.scene.visible().find(i=>i.node.id===leaf.id)?.body,e.scene.body(leaf.id,'design'))
  e.scene.isolate('kitchen')
  assert.deepEqual(e.scene.visible().find(i=>i.node.id===leaf.id)?.body,opened)
})
