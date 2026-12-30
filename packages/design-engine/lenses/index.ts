import type {SceneIndex} from '../scene/index.ts'
import type {View} from '../camera/index.ts'
import type {Body} from '../geometry/index.ts'

/** Дополнительный режим предметной библиотеки. Надписи и панели поставляет интерфейс. */
export interface Lens {
  /** Постоянный ключ. */
  id:string
  /** Применимость к текущему контексту. */
  accepts?:(scene:SceneIndex,root?:string)=>boolean
  /** Слои, которые останутся видимыми. */
  layers?:string[]
  /** Собственная обрезка области для линз, показывающих объекты за краем контура. */
  regionBodies?:(scene:SceneIndex,id:string,bodies:ReadonlyMap<string,Body>)=>ReadonlyMap<string,Body>
  /** Ракурс при входе с восстановлением прежнего вида при выходе. */
  initialView?:Exclude<View,'free'>
  /** Фиксированный ортографический вид с доступными масштабом и сдвигом. */
  fixedView?:Exclude<View,'free'>
  /** Временно приглушить выбор без потери ID. */
  hideSelection?:boolean
  /** Инструменты, недоступные в режиме. */
  disabled?:string[]
  /** Для панели нужен собственный участок экрана рядом с холстом. */
  separatePanel?:boolean
  /** Возвращённая функция освобождает ресурсы при переключении или выгрузке. */
  enter?:(scene:SceneIndex)=>void|(()=>void)
}
export function lensRegistry(){
  const lenses=new Map<string,Lens>()
  let current:Lens|undefined,release:void|(()=>void)
  function activate(index:SceneIndex|undefined,id?:string,root?:string){
    const next=id?lenses.get(id):undefined
    if(id&&(!next||!index||next.accepts&&!next.accepts(index,root)))throw new Error('unavailable lens '+id)
    release?.()
    current=next
    release=index?next?.enter?.(index):undefined
  }
  return {lenses,activate,get active(){return current}}
}
