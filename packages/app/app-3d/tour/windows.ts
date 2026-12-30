import { BoxGeometry, Mesh, type Group } from 'three'

// Эскизные поправки только к типовым проёмам веб-модели 4С по sun-01…03.
// shortcut: высоты оценены по фото, после обмера заменить их в исходной модели.
export function fitWindows(group: Group,meshes: Mesh[]) {
  const byName=new Map(meshes.map(o=>[o.userData.name||o.name,o]))
  const west=byName.get('04–05 • Стена с двумя окнами')
  const office=byName.get('03 • Окно кабинета')
  const door=byName.get('03 • К лоджии')
  const panel=byName.get('10 • Лоджия • Ограждение')
  const frame=byName.get('Рама')
  if(!west || !office || !door || !panel || !frame)return
  const near=(a:number,b:number)=>Math.abs(a-b)<.006
  const hasLevel=(o:Mesh,y:number)=>o.geometry.attributes.position.array.some((v,i)=>i%3===1 && near(v,y))
  if(!hasLevel(west,.85) || !hasLevel(office,.85) || !hasLevel(door,2.1) || !hasLevel(panel,1.1))return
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
  // Горизонтальные привязки и ширины проёмов остаются по 02.
  for(const o of [office,west])shift(o,.85,-.225)
  for(const [name,o] of byName){
    const p=o.position
    if(name.startsWith('Подоконник') && (p.x<0 || near(p.x,2.645)) && near(p.y,.865))p.y-=.225
    if(!name.startsWith('Рама'))continue
    if(p.x<0 || near(p.z,-3.178)){
      if(near(p.y,1.6)){
        p.y-=.1125
        o.scale.y*=1.725/1.5
      }else if(near(p.y,.877))p.y-=.225
      if(near(p.x,2.645) && near(p.y,1.4875))p.x=2.26
      if(p.x<0 && (near(p.z,1.2)||near(p.z,2.89)) && near(p.y,1.4875)){
        p.y=1.66
        if(p.z<2)p.z-=.24
        o.scale.y=1.1/1.5
        o.scale.z=2.6
      }
    }
  }
  for(const z of [1.2,2.89]){
    bar(-.112,1.085,z,.085,.108,1.21)
    bar(-.112,2.256,z,.085,.096,1.21)
  }
  bar(3.03,1.49,-3.178,.075,1.65,.085)
  for(const x of [2,3.295])bar(x,1.102,-3.178,.51,.095,.085)

  // Свет у пола требует прозрачной нижней секции и порога на выходе.
  shift(door,2.1,.25)
  for(const [name,o] of byName){
    if(!name.startsWith('Рама') || !near(o.position.x,1.053))continue
    if(near(o.position.y,1.05)){
      o.position.y=1.175
      o.scale.y=2.35/2.1
    }else if(near(o.position.y,2.072))o.position.y=2.32
  }
  bar(1.15,1.175,-1.54,.09,2.35,.096)
  bar(1.055,.06,-1.14,.09,.12,.91)
  bar(1.055,2.035,-1.14,.09,.083,.91)
  const glass=byName.get('Остекление лоджии')
  const post=byName.get('Профиль лоджии.002')
  if(glass && post && near(post.position.z,-.98)){
    post.position.z=-.56
    panel.material=glass.material
    bar(-.116,.55,-1.91,.115,1.1,.70)
    bar(-.116,1.35,-.44,.115,2.7,.24)
    bar(-.116,1.102,-1.06,.06,.087,1)
    bar(-.116,.05,-1.06,.06,.1,1)
  }
  group.updateMatrixWorld(true)
}
