// Координаты схемы в мм. X вправо, Z в глубину листа, Y по высоте в WebGL.
export const cell=50, width=228, depth=166, plane=width*depth, height=62
export const ix=(x:number)=>Math.round((x+500)/cell), iz=(z:number)=>Math.round((z+3800)/cell), iy=(y:number)=>Math.round((y+250)/cell)
export type Style = keyof typeof kindId
export interface Furnishing {
  kind:string
  bounds:number[]
  color:number
  add:(box:number[],tint:number,style?:Style)=>void
  light:(x:number,z:number,y:number,power:number,r?:number,g?:number,b?:number)=>void
}
export const kindId={floor:1,wood:2,sky:3,light:4,stone:5,screen:6,fabric:7,metal:8,wall:9}
