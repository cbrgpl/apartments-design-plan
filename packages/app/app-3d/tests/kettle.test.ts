import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {walkModels} from 'current-apartments'
import {checkDimensions,parseGLB} from '../tour'

test('Чайник · габарит, оси и шесть деталей для взаимодействия',async()=>{
  const row=walkModels.instances.find(i=>i.id==='appliances/kettle')!
  const file=new URL('../../../assets/'+row.assetRef+'/model.glb',import.meta.url)
  const {scene}=await parseGLB(readFileSync(file))
  checkDimensions(scene,[260,220,280])
  assert.throws(()=>checkDimensions(scene,[260,280,220]))
  assert.deepEqual(scene.getObjectByName('Kettle')!.children.map(o=>o.name).sort(),
    ['Base','Body','Handle','HandleLower','HandleUpper','Lid'])
})
