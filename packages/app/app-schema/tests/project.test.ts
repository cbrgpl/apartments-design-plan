import assert from 'node:assert/strict'
import {test} from 'node:test'
import {loadProject,resolveRemark,records,route,sheetHash,validNote,validRemark,validLevel,type Context} from '../project'
import {csv,schedule} from '../output'
import {buildFurnitureScene,sampleBase} from '@apartments/furniture-lib'
import {lesson,schemaSettings} from 'current-apartments'

test('Адрес иллюстрации и ключ листа однозначны, совпадение имён блокирует загрузку',async()=>{
  const sheet={id:'test',slug:'outside',room:'room',name:'Лист',figures:[{title:'Вид',target:'',view:'top'}],notes:[]}
  const context:Context={base:'https://example.test/sub/',revision:'1',navigation:{},
    language:{locale:'ru',text:s=>s,t:s=>s},project:{page:'viewer',plan:lesson,registry:[],recipes:{},sheets:[sheet],details:{},storage:'sample'}}
  assert.equal(sheetHash(sheet,0),'sheet-outside~0')
  for(const key of ['outside','test']){
    const result=route(new URL('#sheet-'+key+'~0',context.base),context.project,new Map())
    assert.deepEqual([result.sheet,result.figure,result.focus],['test',0,'room'])
  }
  context.project.sheets.push({...sheet,id:'outside',slug:'second'})
  await assert.rejects(loadProject(context),/sheets: outside/)
  context.project.sheets=[{...sheet,slug:'a~1'}]
  await assert.rejects(loadProject(context),/sheets: a~1/)
})

test('Две вкладки не перезаписывают пометки друг друга, повреждённый JSON сохраняется',t=>{
  const store=new Map<string,string>()
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v)
  }})
  t.after(()=>{if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor);else Reflect.deleteProperty(globalThis,'localStorage')})
  const first=records('plan4c.notes.v1',validNote),second=records('plan4c.notes.v1',validNote)
  assert(first.save([{name:'Личное',box:[-1,0,0,20,30,40]}]))
  assert.equal(second.save([]),false)
  assert.equal(records('plan4c.notes.v1',validNote).items[0].name,'Личное')
  store.set('plan4c.remarks.v1.entry','{')
  assert.equal(records('plan4c.remarks.v1.entry',validRemark).save([]),false)
  assert.equal(store.get('plan4c.remarks.v1.entry'),'{')
  assert(!validNote({name:'broken',box:[0,0,0,0,0,0]}))
  assert(!validLevel({name:'broken',lo:1,hi:0}))
})
test('Ведомость содержит только выбранные детали и экранирует пользовательский текст',()=>{
  const scene=buildFurnitureScene(sampleBase)
  scene.roots.push({id:'personal',layer:'custom',at:[0,0,0],name:'private',size:[10,10,10]})
  assert(!csv(schedule(scene,undefined,[],s=>s)).includes('private'))
  const rows=schedule(scene,'base/drawer',['base/box'],s=>s)
  assert.equal(rows.length,1)
  assert.equal(rows[0][2],'Вкладной фасад')
  assert.equal(csv([['=SUM(1;1)','a"b',-2]]),'\uFEFF"\'=SUM(1;1)";"a""b";"-2"')
})

test('Пути замечаний и начальные страницы принадлежат выбранному проекту',()=>{
  const path='entry/loft/panelEntry-5080-3360-2110/p5'
  const project={page:'demo/index',plan:lesson,registry:[],recipes:{},sheets:[],details:{},storage:'other'}
  const node=buildFurnitureScene(sampleBase).roots[0]
  const nodes=new Map([path,'entry/rearLeaf'].map(id=>[id,{...node,id}]))
  assert.equal(resolveRemark(path,project,nodes),path)
  assert.equal(resolveRemark(path,{...project,...schemaSettings},nodes),'entry/rearLeaf')
  const url=new URL('https://example.test/demo/index.html')
  assert.equal(route(url,project,nodes).root,undefined)
  assert.equal(route(url,{...project,...schemaSettings},nodes).root,'entry')
})
