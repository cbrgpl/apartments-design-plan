import dictionary from './en.json' with {type:'json'}
export {dictionary}

// Названия в JSON и подписи чертежей служат ключами gettext. ID в расчётах не переводятся.
const normalize=(s:string)=>s.trim().replace(/\s+/g,' ').toLowerCase()
const dict=new Map<string,string>()
for(const [source,value] of Object.entries(dictionary))dict.set(normalize(source),value)
const translateWord=(s:string)=>dict.get(normalize(s))??s
export function english(text:string):string{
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
  return out
}
