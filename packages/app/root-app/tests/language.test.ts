import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {dictionary,english,t} from '../localization'
import {apartmentFile, products,steps} from 'current-apartments'
import {catalog} from '@apartments/furniture-lib'
const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8')
assert.equal(t('historyUnavailable'),'History is temporarily unavailable')
assert.equal(t('sets',{count:1}),'1 set')
assert.equal(t('rooms',{count:10}),'10 rooms')
assert.match(t('modelError'),/Could not load the model/)
const check=(value:string)=>assert.doesNotMatch(english(value),/\p{Script=Cyrillic}/u,value)
const digits=(s:string)=>s.replace(/3D/g,'').replace(/\D/g,'').split('').sort()
for(const [source,value] of Object.entries(dictionary)){
  assert.doesNotMatch(value,/\p{Script=Cyrillic}/u)
  assert.deepEqual(digits(value),digits(source),source)
}
function visit(node:import('@apartments/furniture-lib').Node){
  check(node.name)
  node.children?.forEach(visit)
}
for(const item of products){
  for(const file of [item.file,item.unfolded].filter(Boolean))visit(JSON.parse(readFileSync(apartmentFile(`furniture/${file}`),'utf8')).root)
}
for(const step of steps)check(step.name)
for(const method of Object.values(catalog.fastenings))check(method.name)
for(const file of ['../../app-3d/Walk.vue','../../app-voxel/VoxelViewer.vue']){
  const html=read(file).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g,'')
  for(const m of html.matchAll(/\$label\('([^']+)'\)/g))check(m[1])
}

// Количество цифр не выявляет инверсию направления или потерю монтажного условия.
const source=Object.keys(dictionary)
const doors=source.find(s=>s.includes('слева передняя дверца, справа задняя'))
assert.match(english(doors??''),/front door is on the left and the rear door is on the right/)
const loft=source.find(s=>s.startsWith('Антресоль имеет собственные боковины, дно'))
assert.match(english(loft??''),/Do not support .*mirror frame.*fastening method .*substrate/)
for(const s of source){
  if(s.includes('по основанию'))assert.match(english(s),/substrate/i,s)
  if(s.includes('ограничители хода'))assert.match(english(s),/travel stops/i,s)
}
