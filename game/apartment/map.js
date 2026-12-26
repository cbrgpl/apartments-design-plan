'use strict'

// План и точки подхода — в миллиметрах. Направление взгляда задаёт вектор от +Z.
function createHome(parts,radius=225){
  const {floorGrid,findPath}=typeof module!=='undefined'?require('../core/grid.js'):globalThis
  const {apartmentFixtures}=typeof module!=='undefined'?require('./fixtures.js'):globalThis
  const fixtures=apartmentFixtures(parts)
  const size=25,w=460,h=340,ox=-500,oz=-3800
  const mask=new Uint8Array(w*h)
  function mark(grid,[x,z,,X,Z],value){
    const left=Math.floor((x-ox)/size),right=Math.ceil((X-ox)/size)
    for(let j=Math.floor((z-oz)/size);j<Math.ceil((Z-oz)/size);j++)grid.fill(value,j*w+left,j*w+right)
  }
  for(const p of parts)if(p.kind==='floor')mark(mask,p.box,1)
  for(const p of parts)if(p.box[2]<1700 && p.box[5]>100)mark(mask,p.box,2)
  const open=mask.slice()
  mark(open,[3750,2750,250,4350,3350,300],2)
  const grid=m=>floorGrid(m,w,h,Math.ceil(radius/size))
  const maps=[grid(mask),grid(open)]
  function cellAt({x,z}){
    const i=Math.floor((x-ox)/size),j=Math.floor((z-oz)/size)
    return i>=0 && j>=0 && i<w && j<h?j*w+i:-1
  }
  function point(k){
    return {x:ox+(k%w+.5)*size,z:oz+(Math.floor(k/w)+.5)*size}
  }
  function near(x,z){
    let best=Infinity,target
    for(let a=-12;a<=12;a++)for(let b=-12;b<=12;b++){
      const k=cellAt({x:x+a*size,z:z+b*size})
      if(!maps[0][k] || !maps[1][k])continue
      const p=point(k),dist=Math.hypot(p.x-x,p.z-z)
      if(dist<best){best=dist;target=p}
    }
    if(!target)throw Error('Нет подхода к точке '+x+', '+z)
    return target
  }
  const targets={}
  function place(id,label,x,z,angle,room,pose){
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
  function route(floors,from,to,door=false){
    const path=findPath(floors[+door],w,cellAt(from),cellAt(to))
    if(!path)return null
    const result=path.map(point)
    // При смене команды между клетками сначала возвращаемся в центр текущей.
    if(result[0].x!==from.x || result[0].z!==from.z)result.unshift({x:from.x,z:from.z})
    return result
  }
  function navigation(obstacles){
    const floors=obstacles.length?[mask,open].map(base=>{
      const m=base.slice()
      for(const box of obstacles)mark(m,box,2)
      return grid(m)
    }):maps
    return {route:(a,b,door)=>route(floors,a,b,door),can:(p,door=false)=>!!floors[+door][cellAt(p)]}
  }
  return {targets,fixtures,navigation,...navigation([])}
}
if(typeof module!=='undefined')module.exports={createHome}
