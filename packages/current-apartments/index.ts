import type {ArchitecturalPlan} from 'architectural-plan'
import plan from './plan.json' with {type:'json'}
import registry from './products.json' with {type:'json'}
import roomData from './rooms.json' with {type:'json'}
import steps from './furniture/entry-wardrobe/assembly-r02.json' with {type:'json'}
import sample from './lesson.json' with {type:'json'}
import sheets from './sheets.json' with {type:'json'}
import details from './details.json' with {type:'json'}
import {guides,schemaSettings} from './presentation.ts'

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

/** Исходные файлы для сборки сайта, локального сервера и проверок. */
export function apartmentFile(path: 'apartment.glb' | 'products.json' | `furniture/${string}`) {
  return new URL(path, import.meta.url)
}
export {default as revisions} from './revisions.json' with {type:'json'}
/** Независимый учебный проект для проверки привязок. */
export const lesson=sample as unknown as ArchitecturalPlan
export {steps,sheets,details,guides,schemaSettings}
export const schemaProject={plan:apartmentPlan,registry:products,guides,recipes:{entry:steps},sheets,details,...schemaSettings}
export const lessonProject={plan:lesson,registry:products.filter(p=>lesson.furniture.some(i=>i.modelRef===p.id)),
  recipes:{},sheets:[],details:{},storage:'lesson'}
export {walkProject,walkModels,walkActions,kitchenActions,walkProfile,devices,kitchenStorage,station,catalogRooms,modelLinks,studio} from './walk.ts'
