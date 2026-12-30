// Сколько подряд свободных пикселей доступно в обе стороны от центра строки.
export function floorGrid(mask:ArrayLike<number>,w:number,h:number,radius:number) {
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
export function clearLine(grid:ArrayLike<number>,w:number,a:number,b:number) {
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

export function findPath(grid:ArrayLike<number>,w:number,start:number,end:number) {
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
  const cells:number[]=[]
  for(let k=end;k!==start;k=parent[k])cells.push(k)
  // Срезаем ступени сетки только в пределах видимости по свободному полу.
  const path=[start]
  for(let i=cells.length-1;i>=0;){
    let j=0
    while(j<i && !clearLine(grid,w,path[path.length-1],cells[j]))j++
    path.push(cells[j])
    i=j-1
  }
  return path
}
