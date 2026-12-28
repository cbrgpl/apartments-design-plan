'use strict'
// Автономная копия прогулки остаётся самостоятельным документом.
{
  const home=document.getElementById('home')
  if(document.getElementById('snapshot'))home.hidden=true
  else{
    const voxel=!!document.getElementById('scene')
    const current=voxel?'Воксели':'Прогулка'
    const base=new URL(home.href)
    if(location.protocol==='file:')base.pathname=new URL('../plan/index.html',location.href).pathname
    else if(location.port==='8765' && ['localhost','127.0.0.1'].includes(location.hostname)){
      const from=document.referrer && new URL(document.referrer)
      if(from && from.hostname===location.hostname && from.port==='8766')base.port='8766'
    }
    const menu=document.createElement('div')
    menu.id='sections'
    menu.popover='auto'
    menu.setAttribute('role','navigation')
    menu.setAttribute('aria-label','Разделы проекта')
    const button=document.createElement('button')
    button.id='home'
    button.className=home.className
    button.title='Разделы проекта'
    button.setAttribute('aria-label',button.title)
    button.popoverTargetElement=menu
    button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18M3 12h18M3 19h18"/></svg><b>'+current+'</b>'
    home.replaceWith(button)
    document.body.append(menu)
    const room=new URLSearchParams(location.search).get('room')
    for(const [label,path] of [['Планировка',''],['Мебель','?page=furniture'],['Справочник','?page=hardware'],['Прогулка','index.html'],['Воксели','voxel.html']]){
      const target=new URL(path,path.endsWith('.html')?location.href:base)
      if(room&&label!=='Справочник')target.searchParams.set('room',room)
      const a=document.createElement('a')
      a.textContent=label
      a.href=target
      if(label===current){
        a.setAttribute('aria-current','page')
        a.onclick=e=>{e.preventDefault();menu.hidePopover()}
      }
      menu.append(a)
    }
  }
}
