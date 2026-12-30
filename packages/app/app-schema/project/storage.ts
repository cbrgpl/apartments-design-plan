/** Сохранённый пользователем прямоугольный объём в миллиметрах. */
export interface Note {name:string,box:number[]}
/** Диапазон отметок для повторного использования. */
export interface Level {name:string,lo:number,hi:number}
/** Запись привязана к пути из той редакции, в которой пользователь её создал. */
export interface Remark {target:string,text:string}
const named=(o:unknown):o is {name:string}=>!!o&&typeof o==='object'&&'name' in o&&typeof o.name==='string'
export function validLevel(value:unknown):value is Level{
  if(!named(value)||!('lo' in value&&'hi' in value))return false
  const {lo,hi}=value
  return typeof lo==='number'&&typeof hi==='number'&&Number.isInteger(lo)&&Number.isInteger(hi)&&lo>=0&&hi>=lo
}
export function validNote(value:unknown):value is Note{
  if(!named(value)||!value.name.trim()||!('box' in value))return false
  const box=value.box
  return Array.isArray(box)&&box.length===6&&box.every(n=>Number.isFinite(n)&&Number.isSafeInteger(Math.round(n*10)))&&
    box.slice(0,3).every((v,i)=>Math.round(v*10)<Math.round(box[i+3]*10))
}
export function validRemark(value:unknown):value is Remark{
  return !!value&&typeof value==='object'&&'target' in value&&'text' in value&&typeof value.target==='string'&&typeof value.text==='string'
}
/** Защищает изменения в соседней вкладке и не перезаписывает повреждённые данные. */
export function records<T>(key:string,valid:(v:unknown)=>v is T){
  let raw:string|null=null,items:T[]=[],readable=false
  try{
    raw=localStorage.getItem(key)
    const data:unknown=JSON.parse(raw??'[]')
    if(Array.isArray(data)){
      items=data.filter(valid)
      readable=items.length===data.length
    }
  }catch{readable=false}
  return {
    get items(){return items},
    get readable(){return readable},
    save(next:T[]){
      try{
        if(!readable||!next.every(valid)||localStorage.getItem(key)!==raw)return false
        const data=JSON.stringify(next)
        localStorage.setItem(key,data)
        raw=data;items=next
        return true
      }catch{return false}
    }
  }
}
