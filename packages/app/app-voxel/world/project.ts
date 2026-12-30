/** Данные ранее согласованного снимка. Все размеры даны в миллиметрах. */
export interface VoxelProject {
  /** Номер, название, положение подписи и контур комнаты. */
  rooms:[number,string,number,number,string][]
  /** Привязки деталей независимой воксельной модели. */
  voxelPlan:{
    items:{room:number,kind:string,layer:string,name:string,parts:number[][],sliding?:boolean}[]
    board06:number
    runner06:number
    basketInset06:number
    baseDrawerCuts06:number[]
    entrySlide06:Slide
    corridorSlide06:Slide
  }
}
interface Slide {
  front:number[]
  rear:number[]
  bottom:number[]
  top:number[]
  frontShift:number
  rearShift:number
}
