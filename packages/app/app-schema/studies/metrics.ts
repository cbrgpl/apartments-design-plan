import type {ArchitecturalScene} from 'architectural-plan'
import type {DesignEngine} from '@apartments/viewer'
import type {Guides} from '../project'
import {pipeStudy} from './services.ts'

/** Проект выбирает измерения. Исполнитель читает фактические грани и ходы сцены. */
export function sheetMetrics(engine:DesignEngine,scene:ArchitecturalScene,g:Guides,sheet:string,en:boolean){
  return g.presentation.metrics({
    bounds:id=>engine.scene.bounds(id),
    dims:id=>engine.scene.body(id,'design').size.map(n=>n/10),
    travel(id){
      const move=engine.scene.index!.movements.get(id)
      return move&&'offset' in move?Math.hypot(...move.offset)/10:undefined
    },
    plumbing:position=>pipeStudy(scene,g.bath,{position})
  },sheet,en)
}
