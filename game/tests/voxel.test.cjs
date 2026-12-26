const assert=require('node:assert/strict')
const {test}=require('node:test')
const {readFileSync}=require('node:fs')
const {compileFunction}=require('node:vm')
const {planSource,apartment,newGame}=require('..')
const {apartmentFixtures,fixturePoint,fixtureBox}=require('../apartment/fixtures.js')
const {eyePose}=require('../ui/eyes.js')
const read=file=>readFileSync(__dirname+'/../../'+file,'utf8')
const scripts=['game/voxel/kitchen.js','game/voxel/rooms.js','game/voxel/world.js',
  'walk/vendor/three.js','game/voxel/lighting.js','game/voxel/resident.js',
  'game/voxel/cabinets.js','game/voxel/fronts.js','walk/plan-scene.js']
const world=compileFunction([planSource,...scripts.map(read)].join('\n;\n')+
  '\n;return {T,rooms,apartmentBlocks,roomFloor,voxelize,litVoxels,sceneFromPlan,createResident,createFronts,ix,iy,iz,width,plane,finish}',
  ['fixturePoint','fixtureBox'])(fixturePoint,fixtureBox)
const parts=world.apartmentBlocks()
const fixtures=apartmentFixtures(parts)
const inside=world.voxelize(parts,0,'inside',fixtures)
test('Воксели · десять комнат, непрерывные полы и три вида макета',()=>{
  assert.equal(world.rooms.length,10)
  assert(parts.every(({box,color})=>color && box.slice(0,3).every((v,i)=>v<box[i+3])))
  for(const [room,,,,polygon] of world.rooms){
    const floor=world.roomFloor(polygon)
    const area=floor.reduce((sum,[x,z,,X,Z])=>sum+(X-x)*(Z-z),0)
    const points=polygon.split(' ').map(p=>p.split(',').map(Number))
    const twice=points.reduce((sum,[x,y],i)=>{
      const [u,v]=points[(i+1)%points.length]
      return sum+x*v-y*u
    },0)
    assert.equal(area,Math.abs(twice)/2)
    for(const mode of ['full','cut','open']){
      const {box,grid}=world.voxelize(parts,room,mode)
      assert(box.every(Number.isFinite))
      assert(grid.some(Boolean))
    }
  }
})
test('Вечерняя сцена · оптимизация граней и корректные индексы полос',()=>{
  const model=world.litVoxels(inside,true)
  const {index,attributes}=model.geometry
  const strips=index.count/6
  assert(strips>0 && strips<model.userData.faces/4)
  assert.equal(attributes.position.count,strips*4)
  assert(index.array.every(n=>n<attributes.position.count))
  assert(attributes.position.array.every(Number.isFinite))
  assert(model.material.uniforms.atlas.value.image.data.length>=model.userData.faces*12)
})
test('Первое лицо · над комнатами есть потолок, глаза свободны во всех позах',()=>{
  const home=apartment(),{ix,iy,iz,width,plane}=world
  const at=(x,z,y)=>inside.grid[ix(x)+iz(z)*width+iy(y)*plane]
  for(const {x,z,room} of Object.values(home.targets))assert.equal(!!at(x,z,2550),room!==11)
  assert(at(2000,3900,2400))
  for(const [place,target] of Object.entries(home.targets)){
    const view=eyePose({person:target,phase:place==='home'?'idle':'doing',place},target.pose)
    assert(Object.values(view).every(Number.isFinite))
    assert(!at(view.x,view.z,view.y),place)
  }
})
test('Лоток открыт в коридор, над ним пять полок и две створки',()=>{
  const {ix,iy,iz,width,plane,finish}=world
  const at=(x,z,y)=>inside.grid[ix(x)+iz(z)*width+iy(y)*plane]
  const doors=fixtures.list.filter(f=>f.unit.id==='corridor-linen')
  assert.deepEqual(doors.map(f=>[f.type,f.base]),[['door',950],['door',950]])
  assert.equal(at(5400,1440,350),0)
  assert.equal(at(7250,1250,350),0)
  assert.equal(at(7250,1300,350)&0xffffff,finish.ink)
  assert(at(7550,1250,350) && !at(7600,1250,350))
  const shelves=[]
  for(let y=700;y<2050;y+=50)if(at(7250,1700,y))shelves.push(y)
  assert.equal(shelves[0],950)
  assert.equal(shelves.length,5)
})
test('Каждый интерактивный фасад и выключатель можно выбрать с доступного пола',()=>{
  const {T}=world,scene=new T.Scene(),camera=new T.PerspectiveCamera(70,1,2.2,450)
  const fronts=world.createFronts(scene,fixtures),home=apartment()
  const model=world.litVoxels(inside,true)
  fronts.update(0,newGame().state().fixtures,model)
  scene.updateMatrixWorld()
  for(const f of fixtures.list){
    const {unit,box}=f
    const axis=unit.face.endsWith('x')?0:1,sign=unit.face.startsWith('-')?-1:1
    const goal=box.slice(0,3).map((n,i)=>(n+box[i+3])/2)
    goal[axis]=box[axis+(sign>0?3:0)]
    const open=f.obstacle?home.navigation([f.obstacle]):home
    function reachable(distance,shift){
      const origin=goal.slice()
      origin[axis]+=distance*sign
      origin[1-axis]+=shift
      const p={x:origin[0],z:origin[1]}
      if(!open.can(p,f.id==='dish') || !home.can(p))return false
      camera.position.set((p.x+500)/50,34,(p.z+3800)/50)
      camera.lookAt((goal[0]+500)/50,(goal[2]+250)/50,(goal[1]+3800)/50)
      camera.updateMatrixWorld()
      return fronts.pick(camera,inside.grid,0,0)===f && !!home.route(home.targets.home,p)
    }
    assert([1050,810,1450,630,450,340,1700,2130].some(d=>
      [0,200,-200,400,-400,650,-650,860,-860,1120,-1120].some(s=>reachable(d,s))),f.id)
  }
})
test('Сборка по SVG · ракурсы и переходы главной страницы',()=>{
  const scene=world.sceneFromPlan()
  assert(scene.getObjectByName('Старт').isPerspectiveCamera)
  for(const [id,name] of world.rooms)assert(scene.getObjectByName(id===4?'Кухня':name)?.isPerspectiveCamera,name)
  for(const file of ['library.html','walk/index.html','walk/voxel.html?play=1']){
    assert(read('plan/index.html').includes('href="'+file+'"'))
  }
})
test('Срез и полный макет · опоры мебели и место для дверцы, еды и кастрюли',()=>{
  const {ix,iy,iz,width,plane}=world
  const at=(x,z,y)=>ix(x)+iz(z)*width+iy(y)*plane
  for(const layer of ['cut','full']){
    const {grid}=world.voxelize(parts,0,layer)
    for(let x=3750;x<4350;x+=50)for(let z=2750;z<3400;z+=50)for(let y=250;y<850;y+=50){
      assert.equal(grid[at(x,z,y)],0)
    }
    for(const [x,z,h] of [[4500,1300,900],[4500,1900,950],[3300,3550,1000]]){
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
test('Поза Миры · все части видимы при ходьбе и бытовых действиях',()=>{
  const resident=world.createResident()
  const mesh=resident.root.children.find(c=>c.isInstancedMesh)
  for(const action of ['fridge','cook','eat','dishes','rest','work','sleep','wash']){
    for(const phase of ['walking','doing']){
      resident.update({action,phase,distance:.26,elapsed:2})
      assert(mesh.instanceMatrix.array.every(Number.isFinite))
    }
  }
})
