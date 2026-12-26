// Общий раздел чертежей. В каждую группу добавляются действия просмотрщика
// или листы альбома (значение sheet совпадает с id секции в storage06.html).
;(()=>{
  const groups=[]
  const album=$('book')&&!$('revision').hidden
  if($('scenarios') && revision===6){
    groups.push(['Кухня и гостиная',[
      ['Кухонный гарнитур','Чертёж, ракурсы, хранение, доступ и свет','furn','face06'],
      ['Кошкин порт','Чертёж, ракурсы, уровни и маршрут','pets','cats06']
    ]])
    groups.push(['Вход в квартиру',[
      ['Прихожая','Фасад, разрезы и хранение','open','entry06']
    ]])
    if(album)groups.push(['Листы альбома',[
      ['Чертёж прихожей','Боковые разрезы и обувь · А3','furn','entry-heights'],
      ['Три ракурса прихожей','От входа, из кухни и от шкафа · А3','open','entry-views'],
      ['Прихожая · лист А3','Развёртка, точки и выезд робота','open','entry-hall'],
      ['Хранение и свет кухни','Органайзеры и подсветка · А3','light','kitchen-light'],
      ['Кухня · лист А3','Фасад и открывание на одном листе','tech','kitchen'],
      ['Зона ТВ','Диван в двух положениях','furn','lounge'],
      ['Питомцы','Домик и верхняя галерея','pets','pets'],
      ['Спальня','План, проходы и шкаф со столиком','furn','bedroom'],
      ['Постирочная','Лоток, стиральная машина и выкатная секция','tech','laundry-room'],
      ['Санузел','Душ, ниши и доступ к трубам','water','bathroom'],
      ['Хранение','Прихожая, кабинет и спальня','furn','storage']
    ]])
  }else if($('experiment')){
    const entries=[]
    if($('about').textContent.includes('Развёртки'))entries.push(['Кухня','Развёртки и размеры','furn','about'])
    else entries.push(['Планировка','Описание варианта','open','about'])
    if($('detailsSofa'))entries.push(['Диван «Турин»','Фото и размеры','furn','detailsSofa'])
    groups.push(['Материалы варианта',entries])
  }
  if(!groups.length&&!album)return

  const tabs=document.querySelector('.tabs')
  const tab=document.createElement('button')
  tab.id='schemesTab'
  tab.setAttribute('aria-controls','schemeList')
  tab.setAttribute('aria-pressed','false')
  tab.textContent='Схемы'
  tab.onclick=()=>showPage('schemes')
  tabs.insertBefore(tab,$('dismiss'))
  const menu=document.createElement('div')
  menu.id='schemeList'
  tabs.after(menu)
  for(const [group,entries] of groups){
    const heading=document.createElement('h3')
    heading.textContent=group
    menu.append(heading)
    for(const [name,caption,kind,action] of entries){
      const btn=document.createElement('button')
      btn.innerHTML=badge(kind)+'<span><b>'+esc(name)+'</b><small>'+esc(caption)+'</small></span>'
      btn.onclick=()=>{
        if($(action))return $(action).click()
        dialog(name,'<iframe class="drawingSheet" title="'+esc(name)+'" src="storage06.html?sheet='+action+'"></iframe>')
      }
      menu.append(btn)
    }
  }
  if(album){
    const link=document.createElement('a')
    link.href=$('book').href
    link.textContent='Открыть весь альбом ↗'
    link.target='_blank'
    link.rel='noopener'
    menu.append(link)
  }
  function fromHash(){
    if(location.hash!=='#schemes')return
    tab.click()
    if(mobile())main.classList.add('show')
  }
  window.addEventListener('hashchange',fromHash)
  fromHash()
})()
