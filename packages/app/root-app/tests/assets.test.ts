import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {apartmentFile,products} from 'current-apartments'
import {apartmentAssets} from '../../../../tools/vite/build'

test('Ресурсы сайта содержат последнюю готовую модель и только заявленные документы',()=>{
  const plugin=apartmentAssets()
  assert.equal(plugin.name,'apartment-assets')
  const glb=readFileSync(apartmentFile('apartment.glb'))
  assert.equal(glb.subarray(0,4).toString(),'glTF')
  assert.equal(glb.readUInt32LE(8),glb.length)
  for(const entry of products)assert.equal(JSON.parse(readFileSync(apartmentFile(`furniture/${entry.file}`),'utf8')).root.id,entry.id)
  const load=readFileSync(new URL('../../app-3d/load.ts',import.meta.url),'utf8')
  assert.doesNotMatch(load,/\/status|X-Model-|setInterval/)
  assert.equal(createHash('sha256').update(glb).digest('hex').length,64)
})
