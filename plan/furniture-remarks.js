'use strict'

// У личных заметок могут остаться идентификаторы деталей из прежних редакций.
function remarkTarget(catalog,id){
  if(id==='entry/box')return catalog.nodes.get('entry/loft/panelEntry-5080-3360-2110')
  if(id==='entry/box/panelEntry-5080-3360-2110/p5'||id==='entry/loft/built-5780-3360-2110/p4')
    return catalog.nodes.get('entry/loft/loftSlide-5096-3360-2126/'+(id.endsWith('p5')?'face1':'face0'))
  if(id?.startsWith('entry/box/'))id=id.replace('entry/box/','entry/loft/')
  if(/^corridor\/built-6910-1250-2110\/face[23]$/.test(id))id='corridor/built-6910-1250-2110/face1'
  const kitchen=catalog.nodes.get('kitchen')
  if(kitchen?.productId&&id?.startsWith('kitchen/')){
    id=id.replace('kitchen/m2260/cab-2260-3600-1480','kitchen/m1660/cab-1660-3600-1480')
      .replace('kitchen/m2260/kBase-2260-3400-0/drawer2','kitchen/m1660/kBase-1660-3400-0/drawer2')
    if(/^kitchen\/m[0-9]+$/.test(id))return kitchen.children.find(n=>n.id===id||n.id.startsWith(id+'/'))
  }
  return catalog.nodes.get(id)||kitchen?.children.find(n=>n.module&&id==='kitchen/m'+n.module.id)
}

// Показываем сохранённые ранее записи. Новые замечания из чертежа не создаются.
function furnitureRemarks(unit,catalog,sample){
  const key='plan4c.remarks.v1.'+unit.id
  let notes=[],saved=null
  if(!sample){
    try{
      saved=localStorage.getItem(key)
      if(saved!==null){
        const value=JSON.parse(saved)
        if(!Array.isArray(value)||!value.every(o=>typeof o?.target==='string'&&typeof o.text==='string'))throw Error()
        notes=value
      }
    }catch{notes=[]}
  }
  function save(index,text){
    if(!Number.isInteger(index)||!notes[index])return 'Запись не найдена.'
    const next=notes.slice()
    if(text==null)next.splice(index,1)
    else next[index]={...notes[index],text}
    try{
      if(localStorage.getItem(key)!==saved)return 'Замечания изменились в другой вкладке. Заново откройте чертёж перед сохранением.'
      const data=JSON.stringify(next)
      localStorage.setItem(key,data)
      saved=data
    }catch{return 'Браузер не сохранил запись. Проверьте разрешение на хранение данных.'}
    notes=next
    return ''
  }
  function list(node){
    const result=[]
    for(const part of furnitureLeaves(node)){
      if(!part.conflicts?.length)continue
      const hit=part.conflicts[0]
      result.push({node:part,text:'Возможно касание · '+hit.item.name,angle:(hit.from+hit.until)/2})
    }
    notes.forEach(({target,text},index)=>{
      const part=remarkTarget(catalog,target)
      if(part&&furnitureLineage(part).includes(node))result.push({node:part,text,index})
    })
    return result.map((r,i)=>({...r,number:i+1}))
  }
  function panel(node,items,{draft,editing,activeRemark}){
    const depth=furnitureLineage(node).length
    const path=part=>furnitureLineage(part).slice(depth).map(n=>n.name).join(' › ')||node.name
    const card=({node:part,text,index,number,angle})=>{
      const check=index===undefined
      const actions=check?fButton('data-test-door="'+part.id+'" data-angle="'+angle+'"','Проверить ход','doors'):
        fButton('data-edit-note="'+index+'"','Изменить')+fButton('data-remove-note="'+index+'"','Удалить')
      return `<div class="fRemark${number===activeRemark?' current':''}" role="group" aria-label="${check?'Проверка':'Запись'} № ${number}">
        <button data-note="${number}" aria-pressed="${number===activeRemark}"><em>${number}</em><span><small>${esc(path(part))}</small><b translate="${check?'yes':'no'}">${esc(text)}</b></span></button>
        <div>${actions}</div></div>`
    }
    const checks=items.filter(r=>r.index===undefined),personal=items.filter(r=>r.index!==undefined)
    const edited=personal.find(r=>r.index===editing)
    const editor=edited?`<div class="fRemarkForm">
      <label><b>Изменить запись</b><span>${esc(path(edited.node))}</span>
      <textarea data-draft maxlength="1200" rows="2">${esc(draft)}</textarea></label>
      <div>${fButton('data-cancel-note','Отмена')}${fButton('data-save-note'+(draft.trim()?'':' disabled'),'Сохранить')}</div>
      </div>`:''
    return `<div class="fRemarks">${editor}<small role="status"></small>
      <div class="fProjectChecks"><h4>Проверки проекта</h4>${checks.map(card).join('')}
        <div class="fCheck"><b>До изготовления</b><p>${esc(furnitureGuide(node).check)}</p></div></div>
      ${personal.length?`<div class="fMyNotes"><h4>Мои записи <small>${personal.length}</small></h4>
        ${personal.map(card).join('')}</div>`:''}</div>`
  }
  return {list,panel,save}
}
