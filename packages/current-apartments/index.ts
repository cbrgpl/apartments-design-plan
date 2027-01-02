import type {ArchitecturalPlan} from 'architectural-plan'
import plan from './plan.json' with {type:'json'}
import registry from './products.json' with {type:'json'}
import roomData from './rooms.json' with {type:'json'}

export type Room = [id:number, name:string, x:number, y:number, polygon:string]
export interface Product {
  id: string
  file: string
  unfolded?: string
  aliases?: Record<string,string>
}
/** Текущий эскиз этажа с привязками к реестру изделий. */
// JSON-импорт теряет длину кортежей. Файл проверяется по planSchema в тестах.
export const apartmentPlan = plan as unknown as ArchitecturalPlan
export const rooms = roomData as Room[]
export const products: Product[] = registry
export {default as steps} from './furniture/entry-wardrobe/assembly-r02.json' with {type:'json'}

/** Исходные файлы для сборки сайта, локального сервера и проверок. */
export function apartmentFile(path: 'apartment.glb' | 'products.json' | `furniture/${string}`) {
  return new URL(path, import.meta.url)
}
export {default as revisions} from './revisions.json' with {type:'json'}
import sample from './lesson.json' with {type:'json'}
/** Независимый учебный проект для проверки привязок. */
export const lesson=sample as unknown as ArchitecturalPlan
export {default as sheets} from './sheets.json' with {type:'json'}
export {default as details} from './details.json' with {type:'json'}
export {default as guides} from './guides.json' with {type:'json'}
export {default as walkModels} from './walk-models.json' with {type:'json'}
