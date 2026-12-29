import {loadProduct} from './product-data.js'
import {inspect} from './modules/parametric/resolve.js'
import * as Three from 'three'
import {buildAssembly,mountViewer} from './modules/viewer.js'
import {mechanismScene} from './modules/fastenings.js'
import catalog from './modules/parametric/catalog-v1.json' with {type:'json'}
import entry from './modules/products/entry.json' with {type:'json'}
import sample from './modules/parametric/examples/wardrobe.json' with {type:'json'}

// Учебные узлы не добавляются в спецификацию квартиры.
function teachingModel(methodRef){
  const part=(id,name,at,size)=>({id,name,at,size,kind:'component',role:'other',textureRef:'white'})
  const side=part('side','Боковина',[0,0,0],[18,200,200])
  const children={
    sectionTie:[side,part('panel','Соседняя боковина',[18,0,0],[18,200,200])],
    barrelTie:[side,part('panel','Поперечная полка',[18,0,92],[200,200,16])],
    wallMount:[part('panel','Задняя стенка',[0,180,0],[220,20,200])],
    roller:[{...part('panel','Платформа',[0,0,40],[220,200,16]),opening:{methodRef:'rollOut',travel:150}}]
  }[methodRef]
  const supportRef=methodRef==='roller'?'@floor':methodRef==='wallMount'?'@wall':'side'
  return {
    format:'furniture-4c',version:'1',catalogVersion:catalog.version,
    project:{units:'mm',revision:'r01',name:'Учебный узел'},parameters:{},formulas:{},materials:{},
    root:{id:'unit',kind:'module',role:'assembly',name:'Учебный узел',at:[0,0,0],size:[220,200,200],children},
    fastenings:[{id:'joint',partRef:'panel',methodRef,supportRef,qty:1}]
  }
}
const methods=Object.entries(catalog.fastenings).map(([key,{name,number}])=>{
  const uses=entry.fastenings.filter(f=>f.methodRef===key)
  const model=uses.length?entry:sample.fastenings.some(f=>f.methodRef===key)?sample:teachingModel(key)
  const fasteningId=model.fastenings.find(f=>f.methodRef===key).id
  return {key,name,number,model,fasteningId,used:!!uses.length}
}).sort((a,b)=>Number(a.number.slice(1))-Number(b.number.slice(1)))

function thumbnails(cards,items){
  const renderer=new Three.WebGLRenderer({antialias:true,alpha:true})
  renderer.setSize(480,300,false)
  const camera=new Three.OrthographicCamera(-1,1,1,-1,.1,40000)
  const light=new Three.DirectionalLight(0xfff8ed,2.05)
  light.position.set(-4,7,4)
  const ambient=new Three.HemisphereLight(0xf7ffff,0xd6dfeb,1.85)
  const assemblies=new Map()
  try{
    for(const {model,fasteningId,key} of items){
      if(!assemblies.has(model))assemblies.set(model,buildAssembly(model))
      const assembly=assemblies.get(model)
      const link=fasteningId&&assembly.fastenings.children.find(n=>n.userData.id===fasteningId)
      const demo=link&&mechanismScene(link)
      const scene=demo?.scene||new Three.Scene()
      const [w,d,h]=assembly.size
      if(!demo)scene.add(assembly.group)
      const [wide,tall]=demo?demo.update(key==='runner' ? .24 : 0):[w*.91+d*.42,h*.94+(d*.91+w*.42)*.34]
      const span=Math.max(wide/1.6,tall)*1.14
      camera.top=span/2
      camera.bottom=-camera.top
      camera.right=camera.top*1.6
      camera.left=-camera.right
      camera.position.set(...(key==='runner'?[link.userData.viewSide,.35,.46]:demo?[.6,.45,1]:[.46,.39,1])).setLength(14000)
      camera.lookAt(0,0,0)
      camera.updateProjectionMatrix()
      scene.add(light,ambient)
      renderer.render(scene,camera)
      const card=cards.querySelector('[data-model="'+key+'"]')
      card.querySelector('canvas').getContext('2d').drawImage(renderer.domElement,0,0)
      demo?.dispose()
    }
  }finally{
    for(const a of assemblies.values())a.dispose()
    renderer.dispose()
  }
}

export function directory(cards,filters,link,mark,filter){
  const moves=m=>Object.values(catalog.openings).some(o=>o.fasteningRef===m.key)
  const groups=[
    ['','Все крепления','layers',()=>true],
    ['opening','Открывание','door',moves],
    ['fixed','Неподвижные','ruler',m=>!moves(m)],
    ['entry','В шкафу прихожей','chair',m=>m.used]
  ]
  const key=new URLSearchParams(location.search).get('group')
  filters.innerHTML=groups.map(([id,name,glyph,test])=>link('?page=hardware&group='+id,name,methods.filter(test).length,id,glyph)).join('')
  cards.innerHTML=methods.map(m=>'<article class="card" data-code="'+m.number+'"><button data-model="'+m.key+'">'+
    '<div class="preview"><canvas width="480" height="300" aria-hidden="true"></canvas></div>'+
    '<small>'+(m.used?'Шкаф в прихожей':'Учебный пример')+'</small><h3>'+m.name+'</h3><p>Открыть модель →</p></button></article>').join('')
  const items=[...cards.children]
  function select(id){
    const group=groups.find(g=>g[0]===id)||groups[0]
    mark(group[0])
    cards.replaceChildren(...items.filter((_,i)=>group[3](methods[i])))
    filter()
  }
  filters.onclick=e=>{
    const a=e.target.closest('a')
    if(!a||e.ctrlKey||e.metaKey)return
    e.preventDefault()
    history.replaceState(null,'',a.href)
    select(a.dataset.filter)
  }
  previews(cards,methods)
  select(key)
  function showMethod(id){
    const method=methods.find(m=>m.key===id)
    if(!method)return
    const url=new URL(location.href)
    url.searchParams.set('model',id)
    history.replaceState(null,'',url)
    dialog(method.name,'<div id="widget"></div>')
    let instance
    modal.onclose=()=>{
      instance?.dispose()
      $('content').replaceChildren()
      url.searchParams.delete('model')
      history.replaceState(null,'',url)
    }
    try{
      instance=mountViewer($('widget'),method.model,{fasteningId:method.fasteningId,onBack:()=>modal.close()})
    }catch(error){
      $('widget').textContent=window.apartmentLanguage.t('modelUnavailable')
      console.error(error)
    }
  }
  cards.onclick=e=>{
    const button=e.target.closest('[data-model]')
    if(button)showMethod(button.dataset.model)
  }
  showMethod(new URLSearchParams(location.search).get('model'))
}

function previews(cards,items){
  // Индексируем обе локали до перевода видимых подписей.
  for(const card of cards.children){
    const fields=[...card.querySelectorAll('small,h3,p')].map(el=>el.textContent)
    card.dataset.search=[...fields,...fields.map(window.apartmentLanguage.english)].join(' ').toLowerCase()
  }
  try{thumbnails(cards,items)}catch(error){
    console.error(error)
    cards.querySelectorAll('canvas').forEach(c=>c.replaceWith('Нужен WebGL 2'))
  }
}

export async function furniture(cards,products){
  const items=await Promise.all(products.map(async({id,room})=>({key:id,room,model:await loadProduct(id)})))
  cards.innerHTML=items.map(({key,room,model})=>{
    const size=inspect(model).get(model.root.id).size
    const url=new URL(location.href)
    url.searchParams.delete('part')
    url.searchParams.delete('drawing')
    url.searchParams.set('model',key)
    return '<article class="card"><a href="'+esc(url.href)+'" data-model="'+key+'" aria-haspopup="dialog">'+
      '<div class="preview"><canvas width="480" height="300" aria-hidden="true"></canvas></div>'+
      '<small>'+roomName(room)+'</small><h3>'+esc(model.root.name)+'</h3><p>'+size.map(mm).join(' × ')+' мм</p>'+
      '<span data-drawing="'+key+'">Чертёж</span></a><a class="onPlan" href="?room='+room+'">На плане</a></article>'
  }).join('')
  previews(cards,items)
}
