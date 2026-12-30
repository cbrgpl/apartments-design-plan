import type {Lens} from '@apartments/design-engine'
import {roomShell} from './room-shell.ts'
export {accessClearances} from './clearance.ts'
export {furnitureAccess,unfoldedAccess} from './access.ts'

/** Слои выбираются по наличию данных, мебельные команды работают и в контексте этажа. */
const plan:Lens['accepts']=(scene,root)=>!root&&scene.leaves.some(n=>n.outline)
export const architecturalLenses:Lens[]=[
  {id:'architecture',accepts:plan,layers:['walls','openings','rooms'],regionBodies:roomShell},
  {id:'rooms',accepts:plan,layers:['walls','openings','rooms','furniture','light','water','decor','pets','tech']},
  {id:'furniture',accepts:plan,layers:['rooms','walls','openings','furniture']},
  {id:'access',accepts:plan,initialView:'top',layers:['walls','openings','rooms','furniture','light','water','decor','pets','tech']},
  {id:'connections',layers:['rooms','walls','openings','connections','water'],accepts:(index,root)=>!root&&index.leaves.some(n=>n.layer==='connections')}
]
