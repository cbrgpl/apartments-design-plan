import type {TourProfile} from '../../../shared/walk'
import { BoxGeometry, Mesh, type Group } from 'three'

export function fitWindows(group:Group,meshes:Mesh[],config:NonNullable<TourProfile['calibration']>){
  const byName=new Map(meshes.map(o=>[o.userData.name||o.name,o]))
  const frame=byName.get(config.frame),panel=byName.get(config.panel)
  if(!frame||!panel)return
  const near=(a:number,b:number)=>Math.abs(a-b)<.006
  const hasLevel=(o:Mesh,y:number)=>o.geometry.attributes.position.array.some((v,i)=>i%3===1 && near(v,y))
  for(const [name,y] of config.levels){
    const mesh=byName.get(name)
    if(!mesh||!hasLevel(mesh,y))return
  }
  const bar=(x:number,y:number,z:number,w:number,h:number,d:number,material=frame.material)=>{
    const m=new Mesh(new BoxGeometry(w,h,d),material)
    m.name='Фото • Профиль'
    m.position.set(x,y,z)
    group.add(m)
    meshes.push(m)
  }
  function shift(o:Mesh,level:number,delta:number) {
    const g=o.geometry, v=g.attributes.position
    for(let i=0;i<v.count;i++)if(near(v.getY(i),level))v.setY(i,v.getY(i)+delta)
    v.needsUpdate=true
    g.computeBoundingBox()
    g.computeBoundingSphere()
  }
  for(const [name,y,delta] of config.levels)if(delta)shift(byName.get(name)!,y,delta)
  for(const o of meshes)config.adjust(o.userData.name||o.name,o.position,o.scale)
  for(const args of config.bars)bar(...args)
  const glass=byName.get(config.glass),post=byName.get(config.post)
  if(glass&&post&&near(post.position.z,config.postZ)){
    post.position.z=config.newPostZ
    panel.material=glass.material
    for(const args of config.rails)bar(...args)
  }
  group.updateMatrixWorld(true)
}
