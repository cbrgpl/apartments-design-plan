'use strict'
;(()=>{
  const key='4c.language'
  const browser=/^ru(?:-|$)/i.test(navigator.language)?'ru':'en'
  let lang=browser
  try{
    const saved=localStorage.getItem(key)
    if(saved==='en'||saved==='ru')lang=saved
  }catch{}
  // Новый интерфейс использует ключи и именованные параметры. Базовая локаль — английская.
  const messages={
    en:{
      plan:'Floor plan',furniture:'Furniture',hardware:'Hardware',project:'Apartment 4C',
      walkthrough:'Walkthrough',voxels:'Voxels',versions:'Versions',layers:'Layers and measurements',
      album:'Drawing set',zones:'Zones',dimensions:'Dimensions',study:'Parts and diagrams ↗',
      modelUnavailable:'Could not open the model. Check WebGL 2 support.',
      projectUnavailable:'Could not load the project. Open the site through a local server.',
      fittings:'Fittings',library:'Library',draft:'Draft',methods:'Fastening methods',
      sets:{one:'{count} set',other:'{count} sets'},rooms:{one:'{count} room',other:'{count} rooms'},
      results:'Results · {count}',empty:'No results',loading:'Loading model…',opening:'Opening {name}…',
      modelError:'Could not load the model. Reload the page.',
      invalidSnapshot:'Invalid project snapshot. Check model.js or open a GLB file.',
      noSnapshot:'Project snapshot unavailable. Open a GLB file or run walk/start.py.',
      webgl:'WebGL is unavailable. Check hardware acceleration in your browser.',
      fileError:'Could not read the file.',restoring:'Waiting for 3D graphics to recover…',
      action:'{action} · {target}',language:'Language'
    },
    ru:{
      plan:'Планировка',furniture:'Мебель',hardware:'Справочник',project:'Квартира 4С',
      walkthrough:'Прогулка',voxels:'Воксели',versions:'Версии',layers:'Слои и измерения',
      album:'Альбом чертежей',zones:'Зоны',dimensions:'Размеры',study:'Состав и схемы ↗',
      modelUnavailable:'Не удалось открыть модель. Проверьте поддержку WebGL 2.',
      projectUnavailable:'Не удалось загрузить данные проекта. Откройте сайт через локальный сервер.',
      fittings:'Фурнитура',library:'Библиотека',draft:'Эскиз',methods:'Способы крепления',
      sets:{one:'{count} комплект',few:'{count} комплекта',many:'{count} комплектов',other:'{count} комплекта'},
      rooms:{one:'{count} помещение',few:'{count} помещения',many:'{count} помещений',other:'{count} помещения'},
      results:'Найдено · {count}',empty:'Ничего не найдено',loading:'Загрузка модели…',opening:'Открываю {name}…',
      modelError:'Не удалось загрузить модель. Обновите страницу.',
      invalidSnapshot:'Снимок проекта повреждён. Проверьте model.js или откройте GLB.',
      noSnapshot:'Нет снимка проекта. Откройте GLB или запустите walk/start.py.',
      webgl:'Нет доступа к WebGL. Проверьте аппаратное ускорение браузера.',
      fileError:'Не удалось прочитать файл.',restoring:'Ожидаю восстановления 3D…',
      action:'{action} · {target}',language:'Язык'
    }
  }
  const rules={en:new Intl.PluralRules('en'),ru:new Intl.PluralRules('ru')}
  function t(id,values={}){
    let message=messages[lang][id]??messages.en[id]
    if(!message)throw Error('Unknown message: '+id)
    if(typeof message==='object')message=message[rules[lang].select(values.count)]??message.other
    return message.replace(/\{(\w+)\}/g,(_,key)=>values[key])
  }
  // Названия в JSON и подписи чертежей служат ключами gettext. ID в расчётах не переводятся.
  const normalize=s=>s.trim().replace(/\s+/g,' ').toLowerCase()
  const dict=new Map(Object.entries(window.apartmentEnglish).map(([s,v])=>[normalize(s),v]))
  const missing=new Set()
  const translateWord=s=>dict.get(normalize(s))??s
  function english(text){
    if(!/[а-яё]/i.test(text))return text
    const exact=dict.get(normalize(text))
    if(exact)return text.replace(text.trim(),()=>exact)
    const prefix=text.match(/^(Показать|Раскрыть|Свернуть|Выделить|Открыть|Скрыть) (.+)$/)
    if(prefix)return translateWord(prefix[1])+' '+english(prefix[2])
    const pieces=text.split(/( · | › | → | — |\s*\n\s*)/)
    if(pieces.length>1)return pieces.map((part,i)=>i%2?part:english(part)).join('')
    const out=text.replaceAll('4С','4C').replaceAll('А3','A3').replace(/С([123])/g,'C$1').replace(/(\d),(\d+)(?=\s*(?:мм|м²|°))/g,'$1.$2')
      .replace(/(?:4С|А3|С[123]|Л[12]|[а-яё]+(?:[ -][а-яё]+)*)/gi,part=>{
        const hit=dict.get(normalize(part))
        if(hit)return hit
        return part.replace(/[а-яё]+/gi,word=>dict.get(normalize(word))??word)
      })
    if(/[а-яё]/i.test(out))missing.add(text.trim())
    return out
  }
  const text=s=>lang==='en'?english(s):s
  const bindings=new WeakMap()
  function bind(el,id,values={}){
    if(id===null){
      bindings.delete(el)
      el.textContent=values
    }else{
      bindings.set(el,{id,values})
      el.textContent=t(id,values)
    }
  }
  document.documentElement.lang=lang
  // Храним исходные подписи отдельно от модели, включая динамические меню и Shadow DOM.
  const originals=new WeakMap()
  const roots=new Set()
  const attrs=['title','aria-label','placeholder','alt','label','data-compact']
  function render(el,attr){
    const current=attr?el.getAttribute(attr):el.data
    if(!current||(!/[а-яё]/i.test(current)&&!originals.has(el)))return
    let fields=originals.get(el)
    const pair=fields?.get(attr)
    const source=pair?.output===current?pair.source:current
    const output=lang==='en'?english(source):source
    if(output===current)return
    if(!fields)originals.set(el,fields=new Map())
    fields.set(attr,{source,output})
    if(attr)el.setAttribute(attr,output)
    else el.data=output
  }
  function scan(node){
    if(node.nodeType===3){
      if(!bindings.has(node.parentElement)&&!node.parentElement?.closest('script,style,textarea,[translate=no]'))render(node)
      return
    }
    if(node.nodeType===1){
      if(node.matches('script,style,textarea,[translate=no]'))return
      const binding=bindings.get(node)
      if(binding)node.textContent=t(binding.id,binding.values)
      for(const attr of attrs)if(node.hasAttribute(attr))render(node,attr)
    }
    for(const child of node.childNodes)scan(child)
  }
  function observe(root){
    roots.add(root)
    const observer=new MutationObserver(records=>{
      for(const r of records){
        if(r.type==='attributes')render(r.target,r.attributeName)
        else if(r.type==='characterData')scan(r.target)
        else for(const child of r.addedNodes)scan(child)
      }
    })
    observer.observe(root,{subtree:true,childList:true,characterData:true,attributeFilter:attrs})
    scan(root)
    return ()=>{roots.delete(root);observer.disconnect()}
  }
  window.apartmentLanguage={t,bind,text,english,observe,localize:scan,missing,get locale(){return lang}}
  function init(){
    for(const label of document.querySelectorAll('[data-i18n]'))bind(label,label.dataset.i18n)
    const parent=document.querySelector('#sections,header .actions,header .wrap,#bookNav')||document.querySelector('header')
    if(parent){
      const select=document.createElement('select')
      select.id='language'
      select.setAttribute('aria-label',t('language'))
      select.translate=false
      select.title=t('language')
      for(const id of ['ru','en'])select.add(new Option(id.toUpperCase(),id))
      select.value=lang
      select.onchange=()=>{
        lang=select.value
        document.documentElement.lang=lang
        select.title=t('language')
        select.setAttribute('aria-label',select.title)
        try{localStorage.setItem(key,lang)}catch{}
        for(const root of roots)scan(root)
        window.dispatchEvent(new Event('languagechange'))
      }
      parent.append(select)
    }
    observe(document.documentElement)
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init)
  else init()
})()
