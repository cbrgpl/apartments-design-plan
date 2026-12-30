/** Ошибка округления исходной координаты. Оба значения даны в миллиметрах. */
export interface PrecisionLoss {
  /** Путь к исходной грани или размеру. */
  path:string
  /** До округления. */
  source:number
  /** После приведения к шагу 0,1 мм. */
  result:number
}

/** Приводит размер в мм к целому числу единиц. Полушаг округляется от нуля. */
export function mm(value:number,path='length',losses?:PrecisionLoss[]){
  const units=Math.sign(value)*Math.round(Math.abs(value)*10)||0
  if(!Number.isFinite(value)||!Number.isSafeInteger(units))throw new RangeError(path+': non-finite or unsafe length')
  if(losses&&Math.abs(units/10-value)>1e-9)losses.push({path,source:value,result:units/10})
  return units
}
/** Из единиц сцены в мм. */
export const toMm=(value:number)=>value/10
/** Из единиц сцены в метры GLB. */
export const toMetres=(value:number)=>value/10000
/** Из квадратных единиц сцены в м². */
export const toSquareMetres=(area:number)=>area/100000000
