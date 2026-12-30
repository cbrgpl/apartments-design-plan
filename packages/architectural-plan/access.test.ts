import assert from 'node:assert/strict'
import {test} from 'node:test'
import {indexScene,pose,type SceneNode} from '@apartments/design-engine'
import {accessClearances,furnitureAccess,unfoldedAccess} from './index.ts'

function cabinet(children:SceneNode[],rotation=0){
  return indexScene({id:'plan',roots:[{
    id:'cabinet',name:'Шкаф',roomId:'room',layer:'furniture',at:[1000,2000,0],size:[1600,600,2000],rotation,children
  }]})
}

test('Выдвижение и разложенная глубина учитывают поворот и комнату, ярусы не удваивают заливку',()=>{
  const drawer:SceneNode={id:'lower',name:'Ящик',at:[20,50,0],size:[400,500,200],motion:{offset:[0,450,0]}}
  const index=cabinet([drawer,{...drawer,id:'upper',at:[20,50,400]}],90)
  assert.deepEqual(furnitureAccess(index,'elsewhere'),[])
  const zones=furnitureAccess(index,'room')
  assert.equal(zones.filter(t=>t.fill).length,1)
  assert.deepEqual(zones.find(t=>t.arrow&&t.owner==='upper')?.points,[[450,2220,400],[0,2220,400]])
  const body=pose(index).get('cabinet')!
  assert.deepEqual(unfoldedAccess(body,600),[])
  assert.deepEqual(unfoldedAccess(body,900)[0].points,[[400,2000,0],[400,3600,0],[100,3600,0],[100,2000,0],[400,2000,0]])
})

test('Купе движется вдоль дорожки, боковой выкат занимает место перед торцом',()=>{
  const index=cabinet([
    {id:'slide',name:'Купе',role:'facade',at:[800,580,0],size:[800,20,1800],motion:{offset:[-800,0,0]}},
    {id:'roll',name:'Выкат',role:'platform',at:[0,100,0],size:[400,300,500],motion:{offset:[-360,0,0]}}
  ])
  const zones=furnitureAccess(index)
  const slide=zones.filter(t=>t.owner==='slide')
  assert.equal(slide.length,1)
  assert(slide[0].arrow)
  assert.deepEqual(slide[0].points,[[2200,2590,900],[1400,2590,900]])
  assert.deepEqual(zones.find(t=>t.fill&&t.owner==='roll')?.points.slice(0,4),
    [[1000,2100,0],[1000,2400,0],[640,2400,0],[640,2100,0]])
})

test('Створки поворачиваются вокруг своей петли, откидная дверца даёт полосу по высоте',()=>{
  const index=cabinet([
    {id:'right',name:'Правая',at:[0,500,0],size:[400,20,900],motion:{pivot:[400,20,0],axis:[0,0,1],angle:-90}},
    {id:'side',name:'Боковая',at:[0,0,0],size:[20,300,900],motion:{pivot:[0,0,0],axis:[0,0,1],angle:90}},
    {id:'flap',name:'Духовка',at:[400,500,200],size:[600,20,550],motion:{pivot:[0,20,0],axis:[1,0,0],angle:-100}}
  ])
  const zones=furnitureAccess(index)
  const arc=zones.find(t=>t.owner==='right')!.points
  assert.deepEqual(arc[0],[1400,2520,0])
  assert.deepEqual(arc[1],[1000,2520,0])
  assert.deepEqual(arc.at(-2),[1400,2920,0])
  assert(arc.slice(1,-1).every(([x,y])=>Math.abs(Math.hypot(x-1400,y-2520)-400)<1e-6))
  assert.deepEqual(zones.find(t=>t.owner==='side')?.points.at(-2),[700,2000,0])
  assert.deepEqual(zones.find(t=>t.owner==='flap'&&t.arrow)?.points,[[1700,2520,200],[1700,3070,200]])
})

test('Зазор считается от контура хода до ближайшей детали разных объектов на высоте ящика',()=>{
  const drawer:SceneNode={id:'drawer',name:'Ящик',at:[0,0,0],size:[400,500,200],motion:{offset:[0,450,0]}}
  const scene=cabinet([drawer]).scene
  scene.roots.push(
    {id:'table',name:'Стол',at:[1100,3050,0],size:[600,400,300],children:[
      {id:'leg',name:'Опора',at:[0,0,0],size:[50,50,300]},
      {id:'other',name:'Опора',at:[0,300,0],size:[50,50,300]}]},
    {id:'above',name:'Полка над ящиком',at:[1050,2700,200],size:[200,200,100]},
    {id:'post',name:'Стойка',at:[1700,2800,0],rotation:90,size:[100,100,500]},
    {id:'corner',name:'Угол',at:[1700,3350,0],size:[100,100,500]},
    {id:'far',name:'Дальняя стена',at:[3200,2550,0],size:[100,200,500]})
  const index=indexScene(scene),zone=furnitureAccess(index)[0]
  const gaps=accessClearances(index,zone)
  assert.deepEqual(gaps.map(g=>[g.id,g.mm]),[['table',10],['post',20],['corner',50]])
  assert.deepEqual(gaps[2].points,[[1400,2950,0],[1700,3350,0]])
  scene.roots.push(
    {id:'through',name:'Поперёк',at:[950,2600,0],size:[500,20,100]},
    {id:'inside',name:'Внутри',at:[1100,2820,0],size:[50,40,100]},
    {id:'touch',name:'Вплотную',at:[1020,2950,0],size:[50,40,100]})
  const hits=accessClearances(indexScene(scene),zone)
  assert.deepEqual(hits.map(g=>g.mm),[0,0,0])
  assert(hits.every(g=>g.points[0].every((n,i)=>n===g.points[1][i])))
})

test('До дуги и линии купе измеряется кратчайший зазор в плане',()=>{
  const scene=cabinet([
    {id:'door',name:'Дверца',at:[0,490,0],size:[400,10,500],motion:{pivot:[0,10,0],axis:[0,0,1],angle:90}},
    {id:'slide',name:'Купе',at:[0,495,0],size:[400,10,500],role:'facade',motion:{offset:[400,0,0]}}
  ]).scene
  scene.roots.push({id:'post',name:'Стойка',at:[1400,2900,0],size:[50,50,500]})
  const index=indexScene(scene)
  const [door,slide]=furnitureAccess(index)
  assert(Math.abs(accessClearances(index,door)[0].mm-(Math.hypot(40,40)-40))<1e-6)
  assert.equal(accessClearances(index,slide)[0].mm,40)
})
