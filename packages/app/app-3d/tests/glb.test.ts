import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {apartmentFile,rooms} from 'current-apartments'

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
