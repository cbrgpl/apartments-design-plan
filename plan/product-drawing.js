import {mountViewer} from './modules/viewer.js?v=06cq8'
import {inspect} from './modules/parametric/resolve.js'
import {loadProduct} from './product-data.js'
import steps from './modules/steps.json' with {type:'json'}
import products from './products.json' with {type:'json'}

const aliases=Object.assign({},...products.map(p=>p.aliases))
const partKey=id=>aliases[id]||id.replaceAll('/','__')

// Для отдельных отметок плана и пользовательских примеров вне каталога известны только габариты.
function standalone(n){
  const frame=furnitureFrame(n.box,n.side)
  function convert(item,parent){
    const b=frame.local(item.box)
    const at=b.slice(0,3).map((v,i)=>v-parent[i])
    const size=b.slice(3).map((v,i)=>v-b[i])
    const node={id:partKey(item.id),name:item.name,at,size}
    if(item.children?.length)return {...node,kind:'module',role:'assembly',children:item.children.map(child=>convert(child,b))}
    return {...node,kind:'component',role:'other',textureRef:'white'}
  }
  let root=convert(n,[0,0,0])
  if(!root.children)root={...root,id:'group',kind:'module',role:'assembly',children:[root]}
  return {format:'furniture-4c',version:'1',catalogVersion:'1',parameters:{},formulas:{},materials:{},
    project:{name:n.name,revision:'06cp',units:'mm',source:'План',assumptions:[]},root,fastenings:[]}
}

// Копия выборки в локальных координатах. Не меняем общий JSON и удаляем связи с исключёнными опорами.
function subset(model,nodes,parts,name){
  const keep=new Set(parts.map(n=>partKey(n.id)))
  const box=bounds([...keep].filter(k=>nodes.has(k)).map(k=>{
    const {origin,size}=nodes.get(k)
    return [...origin,...origin.map((x,i)=>x+size[i])]
  }))
  function branch(node,inside=false){
    if(inside)keep.add(node.id)
    if(!node.children)return keep.has(node.id)?{...node}:null
    const children=node.children.map(child=>branch(child,keep.has(node.id))).filter(Boolean)
    if(!children.length)return null
    keep.add(node.id)
    return {...node,children}
  }
  const root=branch(model.root)
  const fastenings=model.fastenings.filter(f=>keep.has(f.partRef)&&(keep.has(f.supportRef)||f.supportRef.startsWith('@')))
  function trim(node,parent){
    const {origin,size}=nodes.get(node.id)
    if(node.opening&&!fastenings.some(f=>f.partRef===node.id))delete node.opening
    if(!node.children){
      node.at=origin.map((v,i)=>v-parent[i])
      return
    }
    const start=origin.map((v,i)=>Math.max(v,box[i]))
    node.at=start.map((v,i)=>v-parent[i])
    node.size=size.map((s,i)=>Math.min(origin[i]+s,box[i+3])-start[i])
    node.children.forEach(c=>trim(c,start))
  }
  trim(root,box)
  root.name=name
  return {...model,root,fastenings}
}

export async function productDrawing(unit,state,shown,sample){
  const node=state.node
  const item=!sample&&products.find(p=>p.id===unit.id)
  let model=unit.productModel??(item?await loadProduct(item.unfolded&&state.unfolded?item.id+'-open':item.id):standalone(unit))
  let floorOffset=unit.box[2]
  const original=model
  const nodes=inspect(model)
  let partId=nodes.has(state.modelPart)?state.modelPart:partKey(node.id)
  const partial=shown.length!==(node.children?.length||1)
  if(partial||!nodes.has(partId)){
    // Выборка и отдельная модель получают новый локальный ноль.
    floorOffset=Math.min(...shown.map(n=>n.box[2]))
    const leaves=shown.flatMap(furnitureLeaves)
    if(leaves.every(n=>nodes.has(partKey(n.id))))model=subset(model,nodes,leaves,node.name)
    else if(partial){
      const group=furnitureGroup(node.key,node.name,shown,{side:node.side,id:node.id})
      model=standalone(group)
    }else model=standalone(node)
    partId=model.root.id
  }
  return host=>{
    const viewer=mountViewer(host,model,{
      drawing:true,partId,floorOffset,steps:item?.id==='entry'&&model===original?steps:undefined
    })
    return {dispose:()=>viewer.dispose(),select:id=>viewer.selectPart(id?partKey(id):null)}
  }
}
