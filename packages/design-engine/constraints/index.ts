import {cross,dot,epsilon,length,sub,unit,type Vec3} from '../geometry/index.ts'

/** Нарушение геометрии с привязкой к участникам и месту измерения. */
export interface Diagnostic {
  /** Машиночитаемая причина. */
  code:string
  /** Участники в текущей сцене. */
  ids:string[]
  /** Место проверки в мировых координатах. */
  point:Vec3
  /** Требуемое значение. */
  expected:number
  /** Измеренное значение. */
  actual:number
  /** Доля хода для динамической проверки. */
  progress?:number
}
/** Ограничение на точки или направления. */
export interface Constraint {
  /** Пара участников. */
  ids:[string,string]
  /** Координаты точек или векторы направлений для parallel. */
  points:[Vec3,Vec3]
  /** Проверяемое отношение. */
  kind:'distance'|'coincident'|'parallel'
  /** Расстояние в единицах движка. */
  distance?:number
}
/** Только диагностирует. Не двигает исходные точки при конфликте. */
export function checkConstraints(constraints:Constraint[]){
  const errors:Diagnostic[]=[],targets=new Map<string,number>()
  for(const {ids,points:[a,b],kind,distance} of constraints){
    const key=JSON.stringify([kind==='parallel',...ids.slice().sort()])
    const expected=kind==='distance'?distance:0
    if(expected===undefined||expected<0||!Number.isFinite(expected)||![...a,...b].every(Number.isFinite))throw new RangeError('invalid constraint '+ids)
    const actual=kind==='parallel'?length(cross(unit(a),unit(b))):length(sub(a,b))
    const previous=targets.get(key)
    if(previous!==undefined&&Math.abs(previous-expected)>epsilon)
      errors.push({ids,code:'conflict',point:a,expected:previous,actual:expected})
    if(Math.abs(actual-expected)>epsilon)errors.push({ids,code:kind,point:a,expected,actual})
    targets.set(key,expected)
  }
  return errors
}
/** Минимальная длина отрезка от точки до плоскости через опору. */
export function planeDistance(point:Vec3,anchor:Vec3,normal:Vec3){
  return Math.abs(dot(sub(point,anchor),unit(normal)))
}
