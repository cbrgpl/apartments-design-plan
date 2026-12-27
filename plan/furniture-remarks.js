'use strict'

// Личные записи привязаны к пути узла. В SVG уходят только координаты и номер метки.
function furnitureRemarks(unit,catalog,sample){
  const key='plan4c.remarks.v1.'+unit.id
  let notes=[],saved=null,unavailable=sample
  if(!sample){
    try{
      saved=localStorage.getItem(key)
      if(saved!==null){
        const value=JSON.parse(saved)
        if(!Array.isArray(value)||!value.every(o=>typeof o?.target==='string'&&typeof o.text==='string'))throw Error()
        notes=value
      }
    }catch{unavailable=true}
  }
  function save(index,note){
    const next=notes.slice()
    if(note)next[index??next.length]=index==null?note:{...notes[index],text:note.text}
    else next.splice(index,1)
    if(!unavailable){
      try{
        if(localStorage.getItem(key)!==saved)return 'Замечания изменились в другой вкладке. Заново откройте чертёж перед сохранением.'
        const data=JSON.stringify(next)
        localStorage.setItem(key,data)
        saved=data
      }catch{return 'Браузер не сохранил запись. Проверьте разрешение на хранение данных.'}
    }
    notes=next
    return ''
  }
  function list(node){
    const inside=id=>id===node.id||id.startsWith(node.id+'/')
    const result=[]
    for(const part of furnitureLeaves(node)){
      if(!part.conflicts?.length)continue
      const hit=part.conflicts[0]
      result.push({node:part,text:'Возможно касание · '+hit.item.name,angle:(hit.from+hit.until)/2})
    }
    notes.forEach(({target,text},index)=>{
      const part=catalog.nodes.get(target)
      if(part&&inside(target))result.push({node:part,text,index})
    })
    return result.map((r,i)=>({...r,number:i+1}))
  }
  function panel(node,items,{highlight,draft,editing,activeRemark}){
    const target=catalog.nodes.get(editing==null?highlight:notes[editing].target)||node
    const depth=furnitureLineage(node).length
    const path=part=>furnitureLineage(part).slice(depth).map(n=>n.name).join(' › ')||node.name
    const card=({node:part,text,index,number,angle})=>{
      const check=index===undefined
      const actions=check?fButton('data-test-door="'+part.id+'" data-angle="'+angle+'"','Проверить ход','doors'):
        fButton('data-edit-note="'+index+'"','Изменить')+fButton('data-remove-note="'+index+'"','Удалить')
      return `<div class="fRemark${number===activeRemark?' current':''}" role="group" aria-label="${check?'Проверка':'Запись'} № ${number}">
        <button data-note="${number}" aria-pressed="${number===activeRemark}"><em>${number}</em><span><small>${esc(path(part))}</small><b>${esc(text)}</b></span></button>
        <div>${actions}</div></div>`
    }
    const checks=items.filter(r=>r.index===undefined),personal=items.filter(r=>r.index!==undefined)
    return `<div class="fRemarks"><div class="fRemarkForm">
      <label><b>${editing==null?'Новая запись':'Изменить запись'}</b>
      <span>${esc(path(target))}</span>
      <textarea data-draft maxlength="1200" rows="2" placeholder="Что нужно уточнить или исправить?">${esc(draft)}</textarea></label>
      <div>${editing!=null||highlight?fButton('data-cancel-note','Отмена'):''}${fButton('data-save-note'+(draft.trim()?'':' disabled'),editing==null?'Добавить':'Сохранить')}</div>
      <small role="status">${unavailable?'Записи доступны до закрытия чертежа.':'Только в этом браузере. Записи не попадут в печать и SVG.'}</small>
      </div>
      <div class="fProjectChecks"><h4>Проверки проекта</h4>${checks.map(card).join('')}
        <div class="fCheck"><b>До изготовления</b><p>${esc(furnitureGuide(node).check)}</p></div></div>
      <div class="fMyNotes"><h4>Мои записи <small>${personal.length}</small></h4>
        ${personal.map(card).join('')||'<p>Выберите деталь на схеме или добавьте запись ко всему чертежу.</p>'}
      </div></div>`
  }
  return {list,panel,save}
}
