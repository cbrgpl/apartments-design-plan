'use strict'

async function loadKitchen(){
  const [{inspect},{loadProduct}]=await Promise.all([import('./modules/parametric/resolve.js'),import('./product-data.js')])
  const model=await loadProduct('kitchen')
  setKitchenProduct(model,inspect(model))
}

function placeKitchen(model,nodes,draft){
  const slots=new Map(Object.entries(draft.keys).map(([slot,key])=>['kitchen__'+key,slot]))
  const types={sink:'kBase',cargo:'kGap',dish:'dish',hob:'kBase',drawers:'kBase',column:'group',fridge:'fridge',
    duct:'duct06',cooktop:'hob',bowl:'sink',tap:'tap',hood:'hood06',drinks:'workLight',prep:'workLight'}
  const units=model.root.children.map(n=>{
    const slot=slots.get(n.id)||n.role
    const kind=slot.endsWith('Upper')?'cab':types[slot]||slot
    const layer=['sink','tap'].includes(kind)?'water':kind==='workLight'?'light':
      ['fridge','hob','dish','hood06','coffee06','kettle06'].includes(kind)?'tech':'furn'
    const box=draft.world(nodes.get(n.id))
    return {name:n.name,kind,slot,layer,room:4,box,parts:[box],productId:n.id,proposed:true}
  })
  const top=units.find(o=>o.kind==='kTop')
  top.bases=units.filter(o=>['kBase','kGap','dish'].includes(o.kind))
  top.kitchen={model,draft,tree:()=>kitchenTree(model,nodes,draft,units)}
  return [...draft.surroundings,...units]
}

function kitchenTree(model,nodes,draft,units){
  const modules=[]
  const kind={facade:'door',drawer_front:'drawerFace',drawer:'drawer',box:'drawerBody',shelf:'shelf',back:'back',top:'top',rod:'rod'}
  const material={steel:'metal',graphite:'case',clear:'glass',white:'cream',linen:'cream'}
  function build(n,parent){
    const resolved=nodes.get(n.id),motion=resolved.motion
    const key=n.id.slice(n.id.startsWith(parent.id+'__')?parent.id.length+2:model.root.id.length+2).replaceAll('__','/')
    const node={key,name:n.name,productId:n.id,kind:kind[n.role]||material[resolved.texture]||'board',box:draft.world(resolved),motion}
    if(motion?.travel)node.travel=motion.travel
    if(n.id.endsWith('__cargo'))node.kind='cargo'
    if(n.children)node.children=n.children.map(c=>build(c,n))
    return node
  }
  const line=model.root.children.map((n,i)=>{
    const node=build(n,model.root),o=units[i]
    node.item=o
    node.kind=o.kind
    const tier=o.kind==='cab'||o.kind==='duct06'?'upper':o.slot==='column'||o.slot==='fridge'?o.slot:
      ['kBase','kGap','dish'].includes(o.kind)?'base':null
    if(!tier)return node
    const [x,,,X]=o.box
    const index=draft.row.findIndex(m=>m.x===x)
    const m={x,w:X-x,id:(tier==='upper'?'upper':'')+x,index:index<5?index:-1,tier,target:o,box:o.box,drawers:[],spaces:[]}
    node.module=m
    modules.push(m)
    const drawerUnit=tier==='column'?node.children.find(c=>c.children?.some(d=>d.kind==='drawer')):node
    for(const drawer of drawerUnit.children.filter(c=>c.kind==='drawer').reverse()){
      const [face,box]=drawer.children
      const [base,left,right,inner,back]=box.children
      const parts=[base,back,right,left,face,inner].map(c=>c.box)
      const clear=[right.box[3],inner.box[4],base.box[5],left.box[0],back.box[1],back.box[5]]
      drawer.load={name:drawer.name.split(' · ').at(-1),travel:drawer.travel,parts,box:clear}
      m.drawers.push(drawer.load)
      m.spaces.push(drawer.load)
    }
    const cupboard=tier==='column'?node.children.find(c=>c.children?.some(p=>p.kind==='shelf')):node
    if(cupboard?.children.some(c=>c.kind==='shelf')){
      const shelves=cupboard.children.filter(n=>n.kind==='shelf'||n.kind==='top').sort((a,b)=>a.box[2]-b.box[2])
      const back=cupboard.children.find(n=>n.kind==='back')?.box[1]??o.box[4]
      let bottom=cupboard.children.find(n=>n.key==='base')?.box[5]??cupboard.box[2]
      for(const shelf of shelves){
        const [l,y,z,r,Y,Z]=shelf.box
        m.spaces.push({box:[l,y,bottom,r,Math.min(back,Y),z],name:o.name})
        bottom=Z
      }
    }
    return node
  })
  return {line,modules}
}

if(typeof module!=='undefined')module.exports={placeKitchen}
