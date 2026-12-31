import type {DesignScene,SceneNode} from '@apartments/viewer'

/** Единая выборка открытого документа для таблиц А3 и CSV. */
export function schedule(scene:DesignScene,scope:string|undefined,hidden:string[],text:(s:string)=>string){
  const rows:(string|number)[][]=[]
  const omitted=new Set(hidden)
  function visit(item:SceneNode,parents:string[],active:boolean){
    if(omitted.has(item.id)||item.layer==='custom')return
    const include=active||item.id===scope
    const name=text(item.name)
    if(item.children&&!item.contentId){
      for(const child of item.children)visit(child,[...parents,name],include)
    }else if(include&&!item.outline){
      rows.push([item.number??String(rows.length+1),parents.join(' / '),name,...item.size.map(n=>n/10)])
    }
  }
  for(const root of scene.roots)visit(root,[],!scope||root.roomId===scope)
  return rows
}
/** Экранирует разделители, кавычки, переводы строк и формулы в проектных названиях. */
export function csv(rows:(string|number)[][]){
  return '\uFEFF'+rows.map(row=>row.map(value=>{
    const s=String(value)
    const prefix=typeof value==='string'&&/^\s*[=+@-]/.test(s)?"'":''
    return '"'+prefix+s.replaceAll('"','""')+'"'
  }).join(';')).join('\r\n')
}
export function headings(ui:Record<string,string>){
  return [ui.positions,ui.group,ui.part,...[ui.width,ui.depth,ui.height].map(v=>v+', '+ui.units)]
}
export function download(name:string,rows:(string|number)[][]){
  const a=document.createElement('a')
  const url=URL.createObjectURL(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}))
  a.href=url;a.download=name+'.csv';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
}
