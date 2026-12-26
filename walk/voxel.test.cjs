const assert=require('node:assert/strict')
const {test}=require('node:test')
const {readFileSync}=require('node:fs')
const {compileFunction}=require('node:vm')
const read=file=>readFileSync(__dirname+'/'+file,'utf8')
const scripts=['../plan/model.js','../plan/rooms.js','../plan/proposal.js','blocks.js','voxel-world.js','vendor/three.js','voxel-light.js','plan-scene.js']
const world=compileFunction(scripts.map(read).join('\n;\n')+'\n;return {rooms,apartmentBlocks,roomFloor,voxelize,litVoxels,sceneFromPlan}')()
const parts=world.apartmentBlocks()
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
  const model=world.litVoxels(world.voxelize(parts,0,'inside'),true)
  const {index,attributes}=model.geometry
  const strips=index.count/6
  assert(strips>0 && strips<model.userData.faces/4)
  assert.equal(attributes.position.count,strips*4)
  assert(index.array.every(n=>n<attributes.position.count))
  assert(attributes.position.array.every(Number.isFinite))
  assert(model.material.uniforms.atlas.value.image.data.length>=model.userData.faces*8)
})
test('Сборка по SVG · ракурсы и переходы главной страницы',()=>{
  const scene=world.sceneFromPlan()
  assert(scene.getObjectByName('Старт').isPerspectiveCamera)
  for(const [id,name] of world.rooms)assert(scene.getObjectByName(id===4?'Кухня':name)?.isPerspectiveCamera,name)
  for(const file of ['library.html','walk/index.html','walk/voxel.html']){
    assert(read('../plan/index.html').includes('href="'+file+'"'))
  }
})
