import {floorGrid,findPath} from '../../../shared/grid'
import {apartmentFixtures} from './fixtures'
import type {Part} from './blocks'

export interface Point {x:number,z:number}
interface Target extends Point {label:string,angle:number,room:number,pose?:number[]}

// План и точки подхода — в миллиметрах. Направление взгляда задаёт вектор от +Z.
export function createHome(parts:Part[],radius=225){
  const fixtures=apartmentFixtures(parts)
  const size=25,w=460,h=340,ox=-500,oz=-3800
  const mask=new Uint8Array(w*h)
  function mark(grid:Uint8Array,[x,z,,X,Z]:number[],value:number){
    const left=Math.floor((x-ox)/size),right=Math.ceil((X-ox)/size)
    for(let j=Math.floor((z-oz)/size);j<Math.ceil((Z-oz)/size);j++)grid.fill(value,j*w+left,j*w+right)
  }
  const zones=new Uint8Array(w*h)
  for(const p of parts)if(p.kind==='floor'){
    mark(mask,p.box,1)
    mark(zones,p.box,p.room)
  }
  for(const p of parts)if(p.kind!=='corner' && p.box[2]<1700 && p.box[5]>100)mark(mask,p.box,2)
  // Угловой вход в душевую. Неподвижные половины и сдвижные полотна.
  mark(mask,[9250,1300,50,9300,1750],2)
  mark(mask,[9650,900,50,10100,950],2)
  function showerPanels(opened:boolean){
    const d=opened?400:0
    return [[9225,900+d,100,9250,1300+d],[9250+d,875,100,9650+d,900]]
  }
  const open=mask.slice()
  mark(open,[3750,2750,250,4350,3350,300],2)
  const grid=(m:Uint8Array)=>floorGrid(m,w,h,Math.ceil(radius/size))
  const maps=[grid(mask),grid(open)]
  function cellAt({x,z}:Point){
    const i=Math.floor((x-ox)/size),j=Math.floor((z-oz)/size)
    return i>=0 && j>=0 && i<w && j<h?j*w+i:-1
  }
  function point(k:number){
    return {x:ox+(k%w+.5)*size,z:oz+(Math.floor(k/w)+.5)*size}
  }
  function near(x:number,z:number){
    let best=Infinity,target:Point|undefined
    for(let a=-12;a<=12;a++)for(let b=-12;b<=12;b++){
      const k=cellAt({x:x+a*size,z:z+b*size})
      if(!maps[0][k] || !maps[1][k])continue
      const p=point(k),dist=Math.hypot(p.x-x,p.z-z)
      if(dist<best){best=dist;target=p}
    }
    if(!target)throw Error('Нет подхода к точке '+x+', '+z)
    return target
  }
  const targets:Record<string,Target>={}
  function place(id:string,label:string,x:number,z:number,angle:number,room:number,pose?:number[]){
    targets[id]={...near(x,z),label,angle,room,pose}
  }
  place('home','Кухня-гостиная',3300,2040,-.58,4)
  place('fridge','Холодильник',790,2740,0,4)
  place('stove','Плита',3150,2980,0,4)
  place('table','Обеденный стол',3530,1310,Math.PI/2,4,[3940,1300,700])
  place('machine','Посудомойка',4620,3020,-1,4)
  place('basin','Раковина в санузле',9100,560,Math.PI/2,7)
  place('desk','Кабинет',2470,-1950,Math.PI/2,3,[3010,-1990,500])
  place('sofa','Диван',1780,1190,Math.PI,4,[1730,1870,500])
  place('bed','Спальня',7975,-775,Math.PI/2,1,[8250,-1550,650])
  place('entry','Входная дверь',6287.5,2737.5,1.69,9)
  place('sink','Мойка на кухне',4687.5,2862.5,-.052,4)
  place('vacuum','Пылесос',5437.5,2012.5,1.71,6)
  place('washer','Стиральная машина',5540,1970,2.37,6)
  place('balcony','Балкон',412.5,-2412.5,-2.44,11)
  place('loggia','Лоджия',362.5,-1637.5,-1.48,10)
  place('shower','Душ',8912.5,737.5,.87,7,[9575,1310,50])
  place('wc','Туалет',8762.5,637.5,Math.PI,7,[8825,1340,550])
  place('bowls','Миски шпица',462.5,2962.5,-.29,4)
  place('cat','Кошачья галерея',2262.5,987.5,3.08,4)
  const hallway=parts.some(p=>p.kind==='sphere' && p.room===8)
  if(hallway)place('litter','Лоток',7262.5,712.5,-.021,8)
  else place('litter','Лоток',5512.5,2012.5,-2.73,6)
  place('floorHall','Прихожая',5712.5,2662.5,1.47,9)
  place('floorKitchen','Кухня',2287.5,2887.5,1.78,4)
  place('floorLiving','Ковёр в гостиной',3187.5,1187.5,-1.69,4)
  place('floorStudy','Кабинет',2237.5,-1312.5,1.39,3)
  place('floorBedroom','Спальня',9637.5,-1812.5,.05,1)
  place('floorOffice','Офис',5812.5,-1112.5,.92,2)
  place('floorCorridor','Коридор',6987.5,587.5,-1.65,8)
  function route(floors:Uint8Array[],from:Point,to:Point,door=false){
    const path=findPath(floors[+door],w,cellAt(from),cellAt(to))
    if(!path)return null
    const result=path.map(point)
    // При смене команды между клетками сначала возвращаемся в центр текущей.
    if(result[0].x!==from.x || result[0].z!==from.z)result.unshift({x:from.x,z:from.z})
    return result
  }
  function navigation(obstacles:number[][],showerOpen=false){
    const panels=showerPanels(showerOpen)
    const shapes=obstacles.concat(panels)
    const floors=[mask,open].map(base=>{
      const m=base.slice()
      for(const box of shapes)mark(m,box,2)
      return grid(m)
    })
    return {route:(a:Point,b:Point,door=false)=>route(floors,a,b,door),can:(p:Point,door=false)=>!!floors[+door][cellAt(p)]}
  }
  return {targets,fixtures,navigation,radius,roomAt:(p:Point)=>zones[cellAt(p)]||0,...navigation([])}
}
