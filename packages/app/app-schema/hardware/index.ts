import {buildFurnitureScene,catalog,furnitureTools,type Component,type Point,type Size,type FasteningMethod,type FurnitureModel} from '@apartments/furniture-lib'

function part(id:string,name:string,at:Point,size:Size,opening?:Component['opening']):Component{
  return {id,name,at,size,kind:'component',role:'other',textureRef:'white',opening}
}

// Фрагменты стыка в миллиметрах, с одной связью и собственным механизмом.
function teachingModel(methodRef:FasteningMethod):FurnitureModel{
  const side=part('side','Боковина',[0,0,0],[18,200,200])
  const shelf=part('shelf','Полка',[18,0,92],[200,200,16])
  let target=shelf,support:Component|'@wall'|'@floor'=side
  switch(methodRef){
    case 'screw':case 'woodScrew':case 'confirmat':case 'barrelTie':
      target=side
      support=shelf
      break
    case 'sectionTie':
      target=part('panel','Соседняя боковина',[18,0,0],[18,200,200])
      break
    case 'splicePlate':
      target=part('panel','Плита',[0,0,0],[110,200,18])
      support=part('next','Соседняя плита',[110,0,0],[110,200,18])
      break
    case 'rodHolder':
      target=part('rod','Штанга',[18,86,86],[200,28,28])
      break
    case 'panelClip':
      target=part('panel','Съёмная панель',[0,0,0],[200,16,200])
      support=part('side','Боковина',[0,16,0],[18,184,200])
      break
    case 'wallMount':
      target=part('panel','Задняя стенка',[0,180,0],[220,20,200])
      support='@wall'
      break
    case 'runner':
      target=part('drawer','Боковина ящика',[33,0,40],[16,180,110],{methodRef:'pullOut',travel:150})
      break
    case 'track':
      target=part('door','Створка',[14,8,35],[90,16,165],{methodRef:'slide',travel:102})
      support=part('rail','Основание',[0,0,0],[220,32,18])
      break
    case 'hinge':
      target=part('door','Створка',[18,0,0],[200,16,200],{methodRef:'swing',pivot:[0,16,100],angleDeg:-90})
      support=part('side','Боковина',[0,16,0],[18,184,200])
      break
    case 'roller':
      target=part('panel','Платформа',[0,0,40],[220,200,16],{methodRef:'rollOut',travel:150})
      support='@floor'
      break
  }
  return {
    format:'furniture-4c',version:'2',catalogVersion:catalog.version,
    project:{units:'mm',revision:'r01',name:'Учебный узел',source:'Справочник',assumptions:[]},parameters:{},formulas:{},materials:{},
    root:{id:'unit',kind:'module',role:'assembly',name:'Учебный узел',at:[0,0,0],size:[220,200,200],
      children:typeof support==='string'?[target]:[support,target]},
    fastenings:[{id:'joint',partRef:target.id,methodRef,supportRef:typeof support==='string'?support:support.id,qty:1}]
  }
}

/** Учебные примеры справочника не зависят от проекта и его ведомости. */
export function examples(){
  return (Object.keys(catalog.fastenings) as FasteningMethod[]).map(key=>{
    const model=teachingModel(key)
    return {key,...catalog.fastenings[key],model,fastening:model.fastenings[0],moving:model.root.children.some(n=>n.opening)}
  }).sort((a,b)=>Number(a.number.slice(1))-Number(b.number.slice(1)))
}

/** Геометрия для карточки, увеличенного вида и примера с окружающими деталями. */
export function openFastening(model:FurnitureModel,id:string){
  const scene=buildFurnitureScene(model)
  const tools=furnitureTools(model)
  try{
    const detail=tools.open(id)
    return {scene,detail,dispose(){detail.dispose();tools.dispose()}}
  }catch(error){
    tools.dispose()
    throw error
  }
}
