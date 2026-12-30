import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {apartmentFile,rooms,voxelPlan} from 'current-apartments'
import {apartment,apartmentFixtures,newDemo} from '../world'
import * as world from '../world'

const parts=world.apartmentBlocks({rooms,voxelPlan})
const fixtures=apartmentFixtures(parts)
const inside=world.voxelize(parts,0,'inside',fixtures)
test('06cp · открытая штанга, коврик, полка лотка и ящики кухни 06cq',()=>{
  assert(!fixtures.list.some(f=>f.unit.id==='entry-coats'))
  for(const box of [[5787,3367,696,6747,3917,701],[5780,3635,1965,6754,3665,1995],[6927,1250,772,7583,1550,788]]){
    assert(fixtures.fixedPanels.some(p=>p.box.every((v,i)=>v===box[i])))
  }
  for(const [id,levels] of [['boards',[100,473,765,965]],['cookware',[100,473,865]],['pantry',[100,280,560]]] as const){
    const drawers=fixtures.list.filter(f=>f.unit.id===id)
    assert.deepEqual(drawers.map(f=>[f.base,f.top]),levels.slice(1).map((top,i)=>[levels[i],top]))
  }
  assert.deepEqual(fixtures.units.find(u=>u.id==='oven')?.box,[1063,3360,580,1657,3910,1175])
  assert.deepEqual(parts.find(p=>p.kind==='kTop')?.box,[1660,3360,965,4960,3960,1000])
})
test('Воксели · десять комнат, непрерывные полы и три вида макета',()=>{
  assert.equal(rooms.length,10)
  assert(parts.every(({box,color})=>color && box.slice(0,3).every((v,i)=>v<box[i+3])))
  for(const [room,,,,polygon] of rooms){
    const floor=world.roomFloor(polygon)
    const area=floor.reduce((sum,[x,z,,X,Z])=>sum+(X-x)*(Z-z),0)
    const points=polygon.split(' ').map(p=>p.split(',').map(Number))
    const twice=points.reduce((sum,[x,y],i)=>{
      const [u,v]=points[(i+1)%points.length]
      return sum+x*v-y*u
    },0)
    assert.equal(area,Math.abs(twice)/2)
    for(const mode of ['full','cut','open']){
      const {box,grid}=world.voxelize(parts,room,mode,fixtures)
      assert(box.every(Number.isFinite))
      assert(grid.some(Boolean))
    }
  }
})
test('Вечерняя сцена · оптимизация граней и корректные индексы полос',()=>{
  const model=world.litVoxels(inside,true,rooms)
  const {index,attributes}=model.geometry
  assert(index)
  const strips=index.count/6
  assert(strips>0 && strips<model.userData.faces/4)
  assert.equal(attributes.position.count,strips*4)
  assert(index.array.every(n=>n<attributes.position.count))
  assert(attributes.position.array.every(Number.isFinite))
  assert(model.material.uniforms.atlas.value.image.data.length>=model.userData.faces*12)
})
test('Первое лицо · над комнатами есть потолок, глаза свободны во всех позах',()=>{
  const home=apartment({rooms,voxelPlan}),{ix,iy,iz,width,plane}=world
  const at=(x:number,z:number,y:number)=>inside.grid[ix(x)+iz(z)*width+iy(y)*plane]
  for(const {x,z,room} of Object.values(home.targets))assert.equal(!!at(x,z,2550),room!==11)
  assert(at(2000,3900,2400))
  for(const {pose} of fixtures.surfaces){
    if(!pose)continue
    assert(pose.every(Number.isFinite))
    assert(!at(pose[0],pose[1],pose[2]))
  }
})
test('Лоток открыт в коридор, над ним пять полок и две створки',()=>{
  const {ix,iy,iz,width,plane}=world
  const at=(x:number,z:number,y:number)=>inside.grid[ix(x)+iz(z)*width+iy(y)*plane]
  const doors=fixtures.list.filter(f=>f.unit.id==='corridor-linen')
  assert.deepEqual(doors.map(f=>[f.type,f.base]),[['door',950],['door',950]])
  assert.equal(at(5400,1440,350),0)
  assert.equal(at(7250,1250,350),0)
  const tray=fixtures.list.find(f=>f.id==='litter')
  assert(tray?.obstacle)
  assert.equal(tray.travel,655)
  assert.equal(tray.obstacle[1],630)
  assert.equal(at(7250,1300,350),0)
  assert(at(7550,1250,350) && !at(7600,1250,350))
  const shelves=[]
  for(let y=700;y<2050;y+=50)if(at(7250,1700,y))shelves.push(y)
  assert.equal(shelves[0],950)
  assert.equal(shelves.length,5)
})
test('Вкладное купе · утопленные захваты и ход по двум дорожкам без вылета',()=>{
  const demo=newDemo({rooms,voxelPlan}),scene=new T.Scene(),fronts=world.createFronts(scene,fixtures,voxelPlan)
  const model=world.litVoxels(inside,true,rooms)
  let time=0
  function place(){
    fronts.update(time+=300,demo.values,model)
    fronts.update(time+=300,demo.values,model)
  }
  assert(!demo.catalog.has('entry-box-1-1'))
  for(const [id,widths,travel,openings] of [
    ['corridor-loft',[679,699],[-674,624],[654,624]],['entry-loft',[829,854],[-829,779],[804,779]]
  ] as const){
    const leaves=fixtures.list.filter(f=>f.unit.id===id)
    assert.deepEqual(leaves.map(f=>f.type),['slide','slide'])
    const [front,rear]=leaves.map(f=>f.box)
    assert.equal(rear[3]-front[0],25)
    assert.equal(rear[1]-front[1],50)
    for(const [index,f] of leaves.entries()){
      const [x,y,z,X,Y,Z]=f.box
      assert.equal(X-x,widths[index])
      const grip=f.pieces?.find(p=>p.color===world.finish.ink)?.box
      assert(grip)
      assert(grip[1]>y&&grip[4]<=Y&&grip[2]>z&&grip[5]<Z)
      demo.reset()
      place()
      const start=fronts.anchors(f).at(-1)
      assert(demo.use(f.id).ok)
      place()
      const end=fronts.anchors(f).at(-1)
      assert(start && end)
      const delta=end.sub(start).multiplyScalar(50)
      assert(Math.abs(delta.x-travel[index])<1e-5&&delta.y===0&&delta.z===0)
      const opening=index===0?front[3]-Math.max(rear[3],X+delta.x):Math.min(front[0],x+delta.x)-rear[0]
      assert.equal(Math.round(opening),openings[index])
      assert(x+delta.x>=rear[0]-.001&&X+delta.x<=front[3]+.001)
      assert(demo.use(leaves[1-index].id).ok)
      assert(!demo.values[f.id])
    }
  }
})
test('Прицел достаёт до каждого предмета до и после взаимодействия',()=>{
  const scene=new T.Scene(),demo=newDemo({rooms,voxelPlan})
  const fronts=world.createFronts(scene,fixtures,voxelPlan),model=world.litVoxels(inside,true,rooms)
  let time=0
  function show(){
    fronts.update(time+=300,demo.values,model)
    fronts.update(time+=300,demo.values,model)
    scene.updateMatrixWorld()
  }
  for(const item of demo.catalog.values()){
    demo.reset()
    if(item.id==='shower')demo.use('showerDoor')
    show()
    const view=world.objectView(item,demo,fronts,inside.grid,inside.targets)
    assert(view,item.id)
    assert(demo.locate(view.x,view.z))
    assert(demo.use(item.id).ok,item.id)
    show()
    assert(world.objectView(item,demo,fronts,inside.grid,inside.targets),item.id)
    if(item.type==='drawer'){
      const camera=new T.PerspectiveCamera(70,1,1,450)
      camera.position.set((view.x+500)/50,34,(view.z+3800)/50)
      camera.rotation.set(view.tilt,-view.yaw,0,'YXZ')
      camera.updateMatrixWorld()
      assert.equal(fronts.pick(camera,inside.grid,0,0,inside.targets)?.id,item.id)
    }
  }
})
test('Прогулка GLB · ракурсы и створки антресолей',()=>{
  const bytes=readFileSync(apartmentFile('apartment.glb'))
  assert.equal(bytes.toString('ascii',0,4),'glTF')
  assert.equal(bytes.readUInt32LE(4),2)
  assert.equal(bytes.readUInt32LE(8),bytes.length)
  assert.equal(bytes.toString('ascii',16,20),'JSON')
  const glb=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
  const ids=new Set<number>(glb.scenes[glb.scene].nodes)
  for(const id of ids)for(const child of glb.nodes[id].children||[])ids.add(child)
  const nodes=Array.from(ids,id=>glb.nodes[id])
  const cameras=new Set(nodes.filter(n=>glb.cameras[n.camera]?.type==='perspective')
    .map(n=>n.name.replace(/^\d+[_\s]+/,'').replaceAll('_',' ')))
  assert(cameras.has('Старт'))
  for(const [room,id] of [['коридоре','Corridor'],['прихожей','Entry']]){
    assert(cameras.has('Антресоль в '+room))
    for(const side of ['Front','Rear']){
      const name='Loft'+id+side
      const door=nodes.find(n=>n.name===name)
      assert(glb.meshes[door?.mesh]?.primitives.length,name)
    }
  }
  for(const [id,name] of rooms){
    // Ракурс балкона добавляет просмотрщик при открытии ?room=11.
    if(id!==11)assert(cameras.has(({4:'Кухня',8:'Коридор и вход'})[id]||name),name)
  }
})
test('Срез и полный макет · опоры мебели, место для дверцы и варочной панели',()=>{
  const {ix,iy,iz,width,plane}=world
  const at=(x:number,z:number,y:number)=>ix(x)+iz(z)*width+iy(y)*plane
  for(const layer of ['cut','full']){
    const {grid}=world.voxelize(parts,0,layer)
    for(let x=3150;x<3750;x+=50)for(let z=2750;z<3400;z+=50)for(let y=300;y<900;y+=50){
      assert.equal(grid[at(x,z,y)],0)
    }
    for(const [x,z,h] of [[4500,1300,950],[4500,1900,950],[3000,3550,1100]]){
      assert(grid[at(x,z,h-50)])
      assert.equal(grid[at(x,z,h)],0)
    }
    // От первого кубика пола по общим граням должна быть достижима вся обстановка.
    const queue=new Int32Array(grid.length),sides=[-1,1,-width,width,-plane,plane]
    queue[0]=grid.findIndex(Boolean)
    grid[queue[0]]=0
    for(let head=0,tail=1;head<tail;head++){
      for(const d of sides){
        const i=queue[head]+d
        if(grid[i]){queue[tail++]=i;grid[i]=0}
      }
    }
    assert.equal(grid.findIndex(Boolean),-1,layer)
  }
})
test('Вода и техника · анимация только в режиме осмотра и пока прибор работает',()=>{
  const scene=new T.Scene(),devices=world.createDevices(scene)
  const on={hob:true,washer:true,shower:true,kitchenTap:true,bathTap:true,coffee:true,kettle:true}
  assert(!devices.update({hob:true},true,0))
  for(let n=0;n<10;n++){
    assert(devices.update(on,true,n*.17))
    for(const mesh of scene.children){
      assert(mesh instanceof T.InstancedMesh)
      assert(mesh.count<=mesh.instanceMatrix.count)
      assert(mesh.instanceMatrix.array.every(Number.isFinite))
    }
  }
  assert(!devices.update(on,false,3))
  assert(!devices.update({},true,3))
  assert(scene.children.every(mesh=>!mesh.visible))
})
