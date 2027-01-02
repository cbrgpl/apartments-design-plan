import {Box3,Group,Vector3} from 'three'

export function checkDimensions(asset:Group,sizeMm:number[]){
  const box=new Box3().setFromObject(asset,true)
  const center=box.getCenter(new Vector3())
  const actual=box.getSize(new Vector3()).multiplyScalar(1000)
  if(!Array.isArray(sizeMm)||sizeMm.length!==3||!sizeMm.every(n=>Number.isFinite(n)&&n>0)||
    Math.max(Math.abs(center.x),Math.abs(center.z),Math.abs(box.min.y))>.0001||
    [actual.x,actual.z,actual.y].some((n,i)=>Math.abs(n-sizeMm[i])>.1))throw Error('GLB: габарит или начало координат')
}
