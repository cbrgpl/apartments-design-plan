export const clamp = (value:number, min:number, max:number) => Math.max(min, Math.min(max,value))
export function $<T extends Element = HTMLElement>(id:string):T
export function $(id:string):Element {
  const element=document.getElementById(id)
  if(!element)throw Error('Отсутствует элемент #'+id)
  return element
}
