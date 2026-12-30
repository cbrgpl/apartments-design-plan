import {ref} from 'vue'

const key='4c.language'
const browser=/^ru(?:-|$)/i.test(globalThis.navigator?.language)?'ru':'en'
let initial:'ru'|'en'=browser
try{
  const saved=localStorage.getItem(key)
  if(saved==='en'||saved==='ru')initial=saved
}catch{}
// Новый интерфейс использует ключи и именованные параметры. Базовая локаль — английская.
const locale=ref(initial as 'ru'|'en')
type Message = string | {other:string;[form:string]:string}
const messages:Record<'ru'|'en',Record<string,Message>>={
  en:{
    plan:'Floor plan',furniture:'Furniture',hardware:'Hardware',project:'Apartment 4C',
    walkthrough:'Walkthrough',voxels:'Voxels',versions:'Versions',layers:'Layers and measurements',
    historyUnavailable:'History is temporarily unavailable',
    album:'Drawing set',zones:'Zones',dimensions:'Dimensions',
    modelUnavailable:'Could not open the model. Check WebGL 2 support.',
    projectUnavailable:'Could not load the project. Open the site through a local server.',
    fittings:'Fittings',library:'Library',draft:'Draft',methods:'Fastening methods',
    sets:{one:'{count} set',other:'{count} sets'},rooms:{one:'{count} room',other:'{count} rooms'},
    results:'Results · {count}',empty:'No results',loading:'Loading model…',opening:'Opening {name}…',
    modelError:'Could not load the model. Reload the page.',
    webgl:'WebGL is unavailable. Check hardware acceleration in your browser.',
    fileError:'Could not read the file.',restoring:'Waiting for 3D graphics to recover…',
    action:'{action} · {target}',language:'Language'
  },
  ru:{
    plan:'Планировка',furniture:'Мебель',hardware:'Справочник',project:'Квартира 4С',
    walkthrough:'Прогулка',voxels:'Воксели',versions:'Версии',layers:'Слои и измерения',
    historyUnavailable:'История временно недоступна',
    album:'Альбом чертежей',zones:'Зоны',dimensions:'Размеры',
    modelUnavailable:'Не удалось открыть модель. Проверьте поддержку WebGL 2.',
    projectUnavailable:'Не удалось загрузить данные проекта. Откройте сайт через локальный сервер.',
    fittings:'Фурнитура',library:'Библиотека',draft:'Эскиз',methods:'Способы крепления',
    sets:{one:'{count} комплект',few:'{count} комплекта',many:'{count} комплектов',other:'{count} комплекта'},
    rooms:{one:'{count} помещение',few:'{count} помещения',many:'{count} помещений',other:'{count} помещения'},
    results:'Найдено · {count}',empty:'Ничего не найдено',loading:'Загрузка модели…',opening:'Открываю {name}…',
    modelError:'Не удалось загрузить модель. Обновите страницу.',
    webgl:'Нет доступа к WebGL. Проверьте аппаратное ускорение браузера.',
    fileError:'Не удалось прочитать файл.',restoring:'Ожидаю восстановления 3D…',
    action:'{action} · {target}',language:'Язык'
  }
}
const rules={en:new Intl.PluralRules('en'),ru:new Intl.PluralRules('ru')}
export function t(id:string,values:Record<string,unknown>={}){
  let message=messages[locale.value][id]??messages.en[id]
  if(!message)throw Error('Unknown message: '+id)
  if(typeof message==='object')message=message[rules[locale.value].select(Number(values.count))]??message.other
  return message.replace(/\{(\w+)\}/g,(_,key:string)=>String(values[key]))
}
export let dictionary:Record<string,string>={}
export let english=(value:string)=>value
async function loadEnglish(){
  const translator=await import('./english.ts')
  dictionary=translator.dictionary
  english=translator.english
}
if(locale.value==='en')await loadEnglish()
export const text=(s:string)=>locale.value==='en'?english(s):s

export const language={t,text,get locale(){return locale.value}}
let requested=locale.value
export async function setLanguage(next:'ru'|'en'){
  requested=next
  try{localStorage.setItem(key,next)}catch{}
  if(next==='en')await loadEnglish()
  if(requested!==next)return
  locale.value=next
  document.documentElement.lang=next
  window.dispatchEvent(new Event('languagechange'))
}
