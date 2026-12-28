'use strict'
;(()=>{
  const key='4c.language'
  const browser=/^ru(?:-|$)/i.test(navigator.language)?'ru':'en'
  let lang=browser
  try{
    const saved=localStorage.getItem(key)
    if(saved==='en'||saved==='ru')lang=saved
  }catch{}
  const dict=new Map(Object.entries(window.apartmentEnglish).map(([s,t])=>[s.toLowerCase(),t]))
  const translate=s=>dict.get(s.toLowerCase())??s
  function english(text){
    if(!/[а-яё]/i.test(text))return text
    const exact=dict.get(text.trim().toLowerCase())
    if(exact)return text.replace(text.trim(),exact)
    const pieces=text.split(/( · | › | → | — )/)
    if(pieces.length>1)return pieces.map((part,i)=>i%2?part:english(part)).join('')
    if(/[.!?]\s/.test(text)&&!text.includes(' · '))return text
    return text.replaceAll('4С','4C').replaceAll('А3','A3').replaceAll('С3','C3').replaceAll('С2','C2')
      .replace(/[а-яё]+(?:[ .,–—-]+[а-яё]+)*/gi,part=>{
      if(part==='С')return 'C'
      const value=translate(part)
      return value===part?part.replace(/[а-яё]+(?:[ -][а-яё]+)*/gi,translate):value
    }).replace(/(\d),(\d+)(?=\s*(?:mm|m²|°))/g,'$1.$2')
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
      if(!node.parentElement?.closest('script,style,textarea,[translate=no],.commitCard p,.commitCard b,.projectNote'))render(node)
      return
    }
    if(node.nodeType===1){
      if(node.matches('script,style,textarea,[translate=no]'))return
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
  window.apartmentLanguage={observe,text:s=>lang==='en'?english(s):s,english}
  function init(){
    const parent=document.querySelector('#sections,header .actions,header .wrap,#bookNav')||document.querySelector('header')
    if(parent){
      const select=document.createElement('select')
      select.id='language'
      select.setAttribute('aria-label','Language / Язык')
      select.translate=false
      select.title='English / Русский'
      for(const id of ['ru','en'])select.add(new Option(id.toUpperCase(),id))
      select.value=lang
      select.onchange=()=>{
        lang=select.value
        document.documentElement.lang=lang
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
