import {local,transform,type Body,type SceneIndex} from '@apartments/design-engine'

/** Включаем толщину примыкающих стен, обрезая их по длине каждой стороны комнаты. */
export function roomShell(index:SceneIndex,id:string,bodies:ReadonlyMap<string,Body>){
  const floor=bodies.get(id)!
  const result=new Map([[id,floor]])
  const outline=index.nodes.get(id)!.outline!.map(([x,y])=>transform(floor,[x,y,0]))
  const corners=outline.map(p=>[p])
  const segments=new Map<string,[number,number]>()
  // Координаты контура и стен округляются независимо до 0,1 мм.
  const tolerance=1
  for(const node of index.leaves){
    if(node.layer!=='walls'&&node.layer!=='openings')continue
    const body=bodies.get(node.id)!
    const [width,depth]=body.size
    const points=outline.map(p=>local(body,p))
    for(const [i,[x,y]] of points.entries()){
      const j=(i+1)%points.length
      const [u,v]=points[j]
      if(Math.abs(y-v)>tolerance||Math.min(Math.abs(y),Math.abs(y-depth))>tolerance)continue
      const from=Math.max(0,Math.min(x,u)),to=Math.min(width,Math.max(x,u))
      if(to-from<=tolerance)continue
      if(node.layer==='openings')result.set(node.id,body)
      else{
        segments.set(node.id,[i,j])
        // На стыке сохраняем наружную грань соседней стены в пределах исходного тела.
        const outer=Math.abs(y)<=tolerance?depth:0
        if(x>=-tolerance&&x<=width+tolerance)corners[i].push(transform(body,[x,outer,0]))
        if(u>=-tolerance&&u<=width+tolerance)corners[j].push(transform(body,[u,outer,0]))
      }
      break
    }
  }
  const walls:Body[]=[]
  for(const [key,[i,j]] of segments){
    const body=bodies.get(key)!
    const [width,depth,height]=body.size
    const range=[...corners[i],...corners[j]].map(p=>local(body,p)[0])
    const from=Math.max(0,Math.min(...range)),to=Math.min(width,Math.max(...range))
    const part:Body={...body,origin:transform(body,[from,0,0]),size:[to-from,depth,height]}
    result.set(key,part)
    walls.push(part)
  }
  // Остекление над парапетом может быть утоплено относительно внутренней грани.
  for(const node of index.leaves){
    if(node.role!=='window'||result.has(node.id))continue
    const body=bodies.get(node.id)!
    const ends=[0,body.size[0]].map(x=>transform(body,[x,body.size[1]/2,0]))
    if(walls.some(wall=>ends.every(p=>{
      const [x,y,z]=local(wall,p)
      return Math.abs(z-wall.size[2])<=tolerance&&x>=-tolerance&&x<=wall.size[0]+tolerance&&y>=0&&y<=wall.size[1]
    })))result.set(node.id,body)
  }
  return result
}
