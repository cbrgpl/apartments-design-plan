import type {SceneNode,Vec3} from '@apartments/design-engine'

/** Внутренний объём прямоугольного короба и два независимых резерва для направляющих. */
export function drawerSpace(drawer:SceneNode){
  const box=drawer.children?.find(n=>n.role==='box')
  if(!box?.children)return
  const sides=box.children.filter(n=>n.role==='drawer_side').sort((a,b)=>a.at[0]-b.at[0])
  const bottom=box.children.find(n=>n.role==='drawer_bottom')
  const ends=box.children.filter(n=>n.role==='back'||n.role==='drawer_inner').sort((a,b)=>a.at[1]-b.at[1])
  if(!bottom||sides.length!==2||ends.length!==2)return
  const low:Vec3=[sides[0].at[0]+sides[0].size[0],ends[0].at[1]+ends[0].size[1],bottom.at[2]+bottom.size[2]]
  const size:Vec3=[sides[1].at[0]-low[0],ends[1].at[1]-low[1],box.size[2]-low[2]]
  const gaps=[box.at[0],drawer.size[0]-box.size[0]-box.at[0]]
  if(size.some(n=>n<=0)||gaps.some(n=>n<0))throw new RangeError(drawer.id+': invalid storage')
  return {box,low,size,gaps}
}

/** Полезные объёмы между дном, горизонтальными полками и крышкой в локальных осях шкафа. */
export function shelfSpaces(cabinet:SceneNode){
  const parts=cabinet.children??[]
  if(cabinet.role!=='cabinet'||!parts.some(n=>n.role==='shelf'))return []
  const base=parts.find(n=>n.role==='bottom'),back=parts.find(n=>n.role==='back')
  const rear=back?back.at[1]+back.size[1]:0
  let floor=base?base.at[2]+base.size[2]:0
  return parts.filter(n=>n.role==='shelf'||n.role==='top').sort((a,b)=>a.at[2]-b.at[2]).map(n=>{
    const [x,y,z]=n.at
    const low:Vec3=[x,Math.max(rear,y),floor]
    const size:Vec3=[n.size[0],y+n.size[1]-low[1],z-floor]
    if(size.some(v=>v<=0))throw new RangeError(n.id+': invalid shelf space')
    floor=z+n.size[2]
    return {low,size}
  })
}
