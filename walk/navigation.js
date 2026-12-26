'use strict'

// Самая большая горизонтальная поверхность вблизи нуля задаёт этаж.
function buildPlan(meshes) {
  const levels = new Map(), surfaces = []
  const a = new V(), b = new V(), c = new V()
  let count = 0
  for (const mesh of meshes) {
    const v=mesh.geometry.attributes.position
    if(!v)continue
    const ids=mesh.geometry.index?.array || Uint32Array.from({length:v.count},(_,i)=>i)
    if ((count += ids.length / 3) > 3000000) throw Error('В модели больше 3 млн треугольников. Упростите её перед экспортом.')
    const coords=new Float32Array(v.count*3)
    let top=-Infinity,bottom=Infinity
    for(let i=0;i<v.count;i++) {
      a.fromBufferAttribute(v,i).applyMatrix4(mesh.matrixWorld)
      a.toArray(coords,3*i)
      top=Math.max(top,a.y)
      bottom=Math.min(bottom,a.y)
    }
    surfaces.push({coords,ids,top,bottom,mesh})
    for (let i = 0; i < ids.length; i += 3) {
      a.fromArray(coords,ids[i]*3)
      b.fromArray(coords,ids[i+1]*3)
      c.fromArray(coords,ids[i+2]*3)
      if (Math.max(a.y,b.y,c.y) - Math.min(a.y,b.y,c.y) > .01) continue
      const area = Math.abs((b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z))
      if (area < .00001) continue
      const y = Math.round(a.y*100)/100
      const l = levels.get(y) || {y,area:0,x:Infinity,z:Infinity,X:-Infinity,Z:-Infinity}
      l.area += area
      l.x = Math.min(l.x,a.x,b.x,c.x); l.X = Math.max(l.X,a.x,b.x,c.x)
      l.z = Math.min(l.z,a.z,b.z,c.z); l.Z = Math.max(l.Z,a.z,b.z,c.z)
      levels.set(y,l)
    }
  }
  const score = l => l.area/(1 + Math.abs(l.y))
  const floor = [...levels.values()].sort((u,v) => score(v)-score(u))[0]
  if (!floor || floor.area < 1) throw Error('Не удалось определить пол. Проверьте масштаб модели в метрах.')
  const {x,z,X,Z,y} = floor
  const scale = Math.min(64, 900/Math.max(X-x,Z-z))
  const plan = document.createElement('canvas')
  plan.width = Math.ceil((X-x)*scale)+4
  plan.height = Math.ceil((Z-z)*scale)+4
  const ctx = plan.getContext('2d',{willReadFrequently:true})
  const px = n => (n-x)*scale+2, pz = n => (n-z)*scale+2
  // Проекция горизонтального пола, предметов и стен. Потолок остаётся над сечением.
  const {width:w,height:h} = plan
  const mask = new Uint8Array(w*h)
  function triangle(ax,az,bx,bz,cx,cz,layer) {
    if(az>bz) { [ax,bx]=[bx,ax]; [az,bz]=[bz,az] }
    if(bz>cz) { [cx,bx]=[bx,cx]; [cz,bz]=[bz,cz] }
    if(az>bz) { [ax,bx]=[bx,ax]; [az,bz]=[bz,az] }
    const start=Math.max(0,Math.floor(az)), end=Math.min(h-1,Math.floor(cz))
    for(let j=start;j<=end;j++){
      const y=clamp(j+.5,az,cz)
      const u=az===cz?ax:ax+(cx-ax)*(y-az)/(cz-az)
      const v=y<bz?ax+(bx-ax)*(y-az)/(bz-az):bz===cz?bx:bx+(cx-bx)*(y-bz)/(cz-bz)
      const first=Math.max(0, Math.floor(az===cz?Math.min(ax,bx,cx):Math.min(u,v)))
      const last=Math.min(w-1,Math.floor(az===cz?Math.max(ax,bx,cx):Math.max(u,v)))
      for(let k=j*w+first;k<=j*w+last;k++)if(mask[k]<layer)mask[k]=layer
    }
  }
  for (const {coords:v,ids,top,bottom,mesh} of surfaces) {
    // Потолок и подвесы видны только в режиме прогулки.
    if(bottom>y+2.5 || /^(Шнур|Подвес|Опал|Накладной|Рассеиватель)/.test(mesh.name))mesh.layers.set(1)
    for (let i=0; i<ids.length; i+=3) {
      const A=ids[i]*3, D=ids[i+1]*3, C=ids[i+2]*3
      const low=Math.min(v[A+1],v[D+1],v[C+1])-y
      const high=Math.max(v[A+1],v[D+1],v[C+1])-y
      let layer=-1
      if(low>=-.06 && high<=.06) {
        const down=(v[D+2]-v[A+2])*(v[C]-v[A]) < (v[D]-v[A])*(v[C+2]-v[A+2])
        layer=down && top-y>.12 ? (top-y>1.71?2:1) : 0
      } else if(low<1.71 && high>.12) layer=high>1.71?2:1
      if (layer<0) continue
      triangle(px(v[A]),pz(v[A+2]),px(v[D]),pz(v[D+2]),px(v[C]),pz(v[C+2]),layer+1)
    }
  }
  const pixels=ctx.createImageData(w,h)
  const colors=[0,0xfff5fdff,0xffa3afa5,0xff4e5236]
  const rgba=new Uint32Array(pixels.data.buffer)
  for(let i=0;i<mask.length;i++)rgba[i]=colors[mask[i]]
  ctx.putImageData(pixels,0,0)
  const grid=floorGrid(mask,w,h,Math.max(1,Math.round(.145*scale)))
  const can = (xx,zz) => {
    const i=Math.floor(px(xx)),j=Math.floor(pz(zz))
    if(i<0 || i>=w || j<0 || j>=h)return false
    const k=j*w+i
    return grid[k]===1
  }
  function near(u,v,cells=grid) {
    let best=Infinity, index=-1
    for(let k=0;k<cells.length;k++) if(cells[k]) {
      const dx=k%w+.5-u,dz=Math.floor(k/w)+.5-v
      const d=dx*dx+dz*dz
      if(d<best){best=d;index=k}
    }
    if(index>=0)return new V(x+(index%w-1.5)/scale,y+1.58,z+(Math.floor(index/w)-1.5)/scale)
  }
  const center=near(w/2,h/2)
  if (!center) throw Error('Не найдено свободное место для прогулки. Нужна модель с полом.')
  return {plan,can,near,px,pz,center,y,bounds:floor,mask,scale}
}

// Сколько подряд свободных пикселей доступно в обе стороны от центра строки.
function floorGrid(mask,w,h,radius) {
  const span=new Uint16Array(mask.length), grid=new Uint8Array(mask.length)
  for(let row=0;row<mask.length;row+=w){
    let n=0
    for(let k=row;k<row+w;k++)span[k]=mask[k]===1?++n:(n=0)
    n=0
    for(let k=row+w-1;k>=row;k--)span[k]=Math.min(span[k],mask[k]===1?++n:(n=0))
  }
  const widths=Array.from({length:radius+1},(_,j)=>Math.floor(Math.sqrt(radius*radius-j*j)))
  for(let k=radius*w;k<grid.length-radius*w;k++){
    if(span[k]<=radius)continue
    let j=1
    while(j<=radius && span[k-j*w]>widths[j] && span[k+j*w]>widths[j])j++
    if(j>radius)grid[k]=1
  }
  return grid
}

// Проверяем все пересекаемые клетки, у вершины — обе соседние стороны.
function clearLine(grid,w,a,b) {
  const x=b%w-a%w,z=Math.floor(b/w)-Math.floor(a/w)
  const dx=Math.sign(x),dz=Math.sign(z)*w
  let i=1,j=1
  while(a!==b){
    const d=i*Math.abs(z)-j*Math.abs(x)
    if(!d && (!grid[a+dx] || !grid[a+dz]))return false
    if(d<=0){a+=dx;i+=2}
    if(d>=0){a+=dz;j+=2}
    if(!grid[a])return false
  }
  return true
}

function findPath(grid,w,start,end) {
  if(!grid[start] || !grid[end])return null
  if(start===end)return [start]
  if(clearLine(grid,w,start,end))return [start,end]
  const parent=new Int32Array(grid.length).fill(-1),queue=new Int32Array(grid.length)
  parent[start]=start
  queue[0]=start
  const offsets=[-w,1,w,-1]
  for(let head=0,tail=1;head<tail && parent[end]===-1;head++){
    const k=queue[head]
    for(const d of offsets){
      const next=k+d
      if(grid[next] && parent[next]===-1){
        parent[next]=k
        queue[tail++]=next
      }
    }
  }
  if(parent[end]===-1)return null
  const cells=[]
  for(let k=end;k!==start;k=parent[k])cells.push(k)
  // Срезаем ступени сетки только в пределах видимости по свободному полу.
  const path=[start]
  for(let i=cells.length-1;i>=0;){
    let j=0
    while(j<i && !clearLine(grid,w,path.at(-1),cells[j]))j++
    path.push(cells[j])
    i=j-1
  }
  return path
}

function residentMap({nav,spots},radius=.25) {
  if(!Number.isFinite(radius) || radius<.1 || radius>.6)throw RangeError('Радиус от 0,1 до 0,6 м')
  const {mask,scale,plan:{width:w,height:h},px,pz,bounds}=nav
  const grid=floorGrid(mask,w,h,Math.ceil(radius*scale))
  function cell({x,z}){
    const i=Math.floor(px(x)),j=Math.floor(pz(z))
    return i>=0 && j>=0 && i<w && j<h ? j*w+i : -1
  }
  function position(k){
    return {x:bounds.x+(k%w-1.5)/scale,z:bounds.z+(Math.floor(k/w)-1.5)/scale}
  }
  function resolve(place) {
    if(typeof place==='string'){
      const spot=spots.find(s=>s.name===place)
      if(!spot)throw RangeError('Нет такого вида в модели: '+place)
      const {x,z}=spot.p
      const p=nav.near(px(x),pz(z),grid)
      if(!p || Math.hypot(x-p.x,z-p.z)>.75)return null
      return {name:place,x:p.x,z:p.z,yaw:spot.yaw,pitch:spot.pitch}
    }
    if(!Number.isFinite(place?.x) || !Number.isFinite(place.z))throw TypeError('Нужны имя вида или координаты {x,z}')
    const k=cell(place)
    if(!grid[k])return null
    return {name:place.x.toFixed(2)+' / '+place.z.toFixed(2),...position(k)}
  }
  function route(a,b){
    return findPath(grid,w,cell(a),cell(b))?.map(position)
  }
  return {resolve,route}
}

function planScenario(scene,{from,steps,radius=.25,speed=1.1,minute=480}) {
  if(!Array.isArray(steps) || !steps.length || steps.length>64)throw RangeError('Нужно от 1 до 64 действий')
  if(!Number.isFinite(speed) || speed<.1 || speed>3)throw RangeError('Скорость от 0,1 до 3 м/с')
  if(!Number.isInteger(minute) || minute<0 || minute>=1440)throw RangeError('Начальная минута от 0 до 1439')
  const {resolve,route}=residentMap(scene,radius)
  const blocked=(index,to,reason)=>({status:'blocked',index,to,reason,radius})
  let current=resolve(from)
  if(!current)return blocked(-1,from,'Нет места для старта')
  const phases=[]
  let duration=0,distance=0
  for(const [index,{to,action='Остановка',seconds=0}] of steps.entries()){
    if(typeof action!=='string' || !action.trim() || action.length>100)throw TypeError('Укажите действие до 100 знаков')
    if(!Number.isFinite(seconds) || seconds<0 || seconds>86400)throw RangeError('Длительность от 0 до 86400 секунд')
    const target=resolve(to)
    if(!target)return blocked(index,to,'Место занято или вне пола')
    const path=route(current,target)
    if(!path)return blocked(index,to,'Нет прохода от точки «'+current.name+'»')
    const start=duration
    const before=distance
    for(const [i,p] of path.entries()){
      const prev=path[i-1]
      if(prev)distance+=Math.hypot(p.x-prev.x,p.z-prev.z)
      p.at=start+(distance-before)/speed
    }
    const arrival=path.at(-1).at
    duration=arrival+seconds
    phases.push({index,from:current.name,target,action,path,start,arrival,end:duration,before,distance})
    current=target
  }
  return {phases,radius,speed,minute,duration,distance}
}

function sampleScenario(plan,elapsed) {
  const phase=plan.phases.find(p=>p.end>elapsed) || plan.phases.at(-1)
  const {index,from,target,action,path,start,arrival,end,before,distance}=phase
  const walking=elapsed<arrival
  let {x,z,yaw=0,pitch=-.1}=target
  if(walking){
    const i=path.findIndex(p=>p.at>elapsed)
    const a=path[i-1],b=path[i],t=(elapsed-a.at)/(b.at-a.at)
    x=a.x+(b.x-a.x)*t
    z=a.z+(b.z-a.z)*t
    const ahead=path.find(p=>p.at>=elapsed+.35) || path.at(-1)
    yaw=Math.atan2(ahead.x-x,z-ahead.z)
    pitch=-.14
  }
  return {index,from,to:target.name,action,walking,x,z,yaw,pitch,elapsed,
    distance:walking?before+(elapsed-start)*plan.speed:distance,arrival,end,path}
}

if(typeof module!=='undefined')module.exports={floorGrid,findPath,planScenario,sampleScenario}
