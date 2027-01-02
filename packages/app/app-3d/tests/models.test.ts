import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Camera,Mesh,Vector3,type Object3D} from 'three'
import {apartmentFile,products,walkModels} from 'current-apartments'
import {checkDimensions,parseGLB} from '../tour'

async function load(url:URL,sha256:string){
  const bytes=readFileSync(url)
  assert.equal(createHash('sha256').update(bytes).digest('hex'),sha256,url.href)
  return (await parseGLB(bytes)).scene
}
function meshes(node:Object3D){
  const result:Mesh[]=[]
  node.traverse(o=>{if(o instanceof Mesh)result.push(o)})
  return result
}

test('Модели · обратная сборка всех деталей и комплектов прогулки',async t=>{
  const {instances,assemblies,assets,cameras,sourceSha256}=walkModels
  const source=await load(apartmentFile('apartment.glb'),sourceSha256)
  source.updateMatrixWorld(true)
  const all=instances.flatMap(row=>row.sourceNodes)
  for(const {index} of cameras)assert(source.children[index] instanceof Camera)
  assert.deepEqual([...all,...cameras.map(c=>c.index)].sort((a,b)=>a-b),source.children.map((_,i)=>i))
  assert.deepEqual(assemblies.map(a=>a.id).sort(),products.map(p=>p.id).sort())
  const rows=[...instances,...assemblies]
  assert.equal(new Set(rows.map(r=>r.id)).size,rows.length)
  assert.deepEqual([...new Set(rows.map(r=>r.assetRef))].sort(),assets.map(a=>a.assetRef).sort())
  const byId=new Map(instances.map(row=>[row.id,row]))
  let error=0
  const a=new Vector3(),b=new Vector3()
  for(const {assetRef,parts,...meta} of assets){
    const dir=new URL('../../../assets/'+assetRef+'/',import.meta.url)
    assert.deepEqual(JSON.parse(readFileSync(new URL('asset.json',dir),'utf8')),meta)
    const model=await load(new URL('model.glb',dir),meta.sha256)
    checkDimensions(model,meta.sizeMm)
    assert.equal(model.children.length,1)
    const children=model.children[0].children
    assert.equal(children.length,parts)
    for(const row of rows.filter(r=>r.assetRef===assetRef)){
      if(!row.position){
        assert.equal(row.members.length,1)
        assert.equal(byId.get(row.members[0])?.assetRef,assetRef)
        continue
      }
      model.position.fromArray(row.position)
      model.rotation.y=row.yaw*Math.PI/180
      model.updateMatrixWorld(true)
      const ids='sourceNodes' in row?row.sourceNodes:row.members.flatMap(id=>byId.get(id)!.sourceNodes)
      assert.equal(ids.length,parts)
      const originals=ids.map(i=>source.children[i])
      const expected=originals.flatMap(meshes)
      const actual=('sourceNodes' in row?children:originals.map(o=>children.find(c=>c.userData.name===o.userData.name)!)).flatMap(meshes)
      assert.equal(actual.length,expected.length)
      expected.forEach((before,j)=>{
        const after=actual[j]
        assert(!Array.isArray(after.material)&&!Array.isArray(before.material))
        assert.equal(after.material.name,before.material.name,row.id)
        assert.deepEqual(after.geometry.index?.array,before.geometry.index?.array,row.id)
        const attrs=before.geometry.attributes
        for(const key of Object.keys(attrs))assert.deepEqual(after.geometry.attributes[key].array,attrs[key].array,row.id)
        for(let i=0;i<attrs.position.count;i++){
          a.fromBufferAttribute(attrs.position,i).applyMatrix4(before.matrixWorld)
          b.fromBufferAttribute(after.geometry.attributes.position,i).applyMatrix4(after.matrixWorld)
          error=Math.max(error,a.distanceTo(b))
        }
        assert(error<.0001,row.id)
      })
    }
  }
  t.diagnostic(all.length+' деталей, максимальное отклонение '+(error*1000).toFixed(5)+' мм')
})
