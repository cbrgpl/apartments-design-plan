const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {runInNewContext}=require('node:vm')
const read=path=>readFileSync(__dirname+'/'+path,'utf8')
const context={window:{},navigator:{language:'fr-FR'},document:{documentElement:{},readyState:'loading',addEventListener(){}}}
for(const file of ['english.js','language.js','catalog.js'])runInNewContext(read(file),context)
const {english,t,locale}=context.window.apartmentLanguage
assert.equal(locale,'en')
assert.equal(t('sets',{count:1}),'1 set')
assert.equal(t('rooms',{count:10}),'10 rooms')
assert.match(t('modelError'),/Could not load the model/)
const check=value=>assert.doesNotMatch(english(value),/\p{Script=Cyrillic}/u,value)
const digits=s=>s.replace(/3D/g,'').replace(/\D/g,'').split('').sort()
for(const [source,value] of Object.entries(context.window.apartmentEnglish)){
  assert.doesNotMatch(value,/\p{Script=Cyrillic}/u)
  assert.deepEqual(digits(value),digits(source),source)
}
for(const record of runInNewContext('planCatalog',context)){
  check(record.title)
  check(record.note)
}
function visit(node){
  check(node.name)
  node.children?.forEach(visit)
}
for(const item of JSON.parse(read('products.json'))){
  for(const file of [item.file,item.unfolded].filter(Boolean))visit(JSON.parse(read('../furniture/'+file)).root)
}
for(const step of JSON.parse(read('../furniture/entry-wardrobe/assembly-r02.json')))check(step.name)
for(const method of Object.values(JSON.parse(read('../furniture-lib/parametric/catalog-v1.json')).fastenings))check(method.name)
for(const file of ['index.html','viewer.html','library.html','kitchen-draft.html','../walk/index.html','../walk/voxel.html']){
  const html=read(file).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g,'')
  for(const m of html.matchAll(/data-i18n="([^"]+)"/g))check(t(m[1]))
  for(const m of html.matchAll(/>([^<>]*[а-яё][^<>]*)<|(?:aria-label|title|placeholder|alt)="([^"]*?[а-яё][^"]*)"/gi))check((m[1]||m[2]).trim())
}

// Количество цифр не выявляет инверсию направления или потерю монтажного условия.
const source=Object.keys(context.window.apartmentEnglish)
const doors=source.find(s=>s.includes('слева передняя дверца, справа задняя'))
assert.match(english(doors),/front door is on the left and the rear door is on the right/)
const loft=source.find(s=>s.startsWith('Антресоль имеет собственные боковины, дно'))
assert.match(english(loft),/Do not support .*mirror frame.*fastening method .*substrate/)
for(const s of source){
  if(s.includes('по основанию'))assert.match(english(s),/substrate/i,s)
  if(s.includes('ограничители хода'))assert.match(english(s),/travel stops/i,s)
}
