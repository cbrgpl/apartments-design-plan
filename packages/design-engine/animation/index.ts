import {rotation,scale,translation,type Vec3} from '../geometry/index.ts'

/** Механизм в локальной системе с условием доступа. */
export type Movement=({offset:Vec3}|{pivot:Vec3,axis:Vec3,angle:number}) & {
  /** Указанные узлы открываются первыми и закрываются последними. */
  requires?:string[]
}
/** Доля реального хода, отдельно от времени анимации. */
export function movementFrame(motion:Movement,t:number){
  if(!Number.isFinite(t)||t<0||t>1)throw new RangeError('progress outside [0,1]')
  return 'offset' in motion?translation(scale(motion.offset,t)):rotation(motion.axis,motion.angle*t,motion.pivot)
}
export function canMove(id:string,value:number,movements:ReadonlyMap<string,Movement>,state:ReadonlyMap<string,number>,goals:ReadonlyMap<string,number>){
  const motion=movements.get(id)
  if(!motion)return false
  if(value>0&&motion.requires?.some(key=>state.get(key)!==1||(goals.get(key)??1)!==1))return false
  if(value<1)for(const [key,other] of movements){
    if(other.requires?.includes(id)&&(state.get(key)||goals.get(key)))return false
  }
  return true
}
