import * as T from 'three'
import type {SceneIndex,SceneNode} from '@apartments/design-engine'
import { catalog, type FurnitureModel, type FasteningMethod, type ResolvedNode, type Motion } from '../parametric/index.ts'
import { required } from './lookup.ts'
import type { Part } from './part.ts'

const descriptions = {
  runner:'Наружная шина, телескопическая вставка, внутренняя шина и монтажные отверстия',
  track:'Профиль показан с местным разрезом у каретки. В пазу видны колесо и ось',
  hinge:'Монтажная планка, рычаг, шарнир и чашка',
  shelfPin:'Штифт и площадка под полкой',
  screw:'Стержень, резьба и головка со шлицем',
  dowel:'Рифлёный шкант в стыке деталей',
  tie:'Шток и эксцентрик со шлицем',
  wallMount:'Навесная планка, крюк и монтажные отверстия',
  roller:'Опорная пластина, вилка, ось и колесо',
  confirmat:'Широкая головка, шестигранное гнездо и крупная резьба',
  woodScrew:'Головка с крестообразным шлицем, резьба и остриё',
  angleBracket:'Две полки уголка и точки фиксации',
  sectionTie:'Две головки, резьбовая втулка и винт',
  barrelTie:'Винт и поперечная цилиндрическая гайка',
  shelfLock:'Опорный шток, корпус и эксцентрик',
  panelClip:'Приёмная колодка и ответный фиксатор',
  rodHolder:'Фланец, опорное кольцо и крепёж',
  splicePlate:'Плоская накладка и крепёж по обе стороны шва'
}

// Локальная Y направлена в опору, X идёт вдоль длинной стороны стыка.
function matingFace(target:Part,base:Part|undefined,method:FasteningMethod) {
  if(!base) return
  const first=new T.Box3().setFromObject(target)
  const second=new T.Box3().setFromObject(base)
  const common=first.intersect(second)
  if(common.isEmpty()) return
  const lengths=common.getSize(new T.Vector3()).toArray()
  if(lengths.filter(n=>n>0).length!==2) return
  const axis=lengths.indexOf(0)
  const long=lengths.indexOf(Math.max(...lengths))
  const transverse=3-axis-long
  const normal=new T.Vector3().setComponent(axis,Math.sign(base.position.getComponent(axis)-target.position.getComponent(axis)))
  const outward=new T.Vector3().setComponent(transverse,transverse===1 && method!=='splicePlate'?-1:1)
  const tangent=new T.Vector3().crossVectors(normal,outward)
  return {center:common.getCenter(new T.Vector3()),length:lengths[long],thickness:lengths[transverse],
    reach:[target.geometry.parameters.width,target.geometry.parameters.height,target.geometry.parameters.depth][axis],
    rotation:new T.Matrix4().makeBasis(tangent,normal,outward)}
}

/** Детали крепления в закрытой сборке. Выбор общий для линзы и геометрии механизма. */
export function fasteningParts(scene:SceneIndex,part:SceneNode,support:SceneNode|undefined,method:string){
  function leaves(n:SceneNode):SceneNode[]{return n.children?n.children.flatMap(leaves):[n]}
  function across(n:SceneNode){
    // Координата по фасаду, без поворота и смещения экземпляра на плане.
    let x=n.size[0]/2
    for(const id of scene.path(n.id).slice(1))x+=scene.nodes.get(id)!.at[0]
    return x
  }
  const targets=leaves(part),bases=support?leaves(support):[]
  const fixed=method==='runner'||method==='track'?bases[0]:undefined
  let moving=targets[0]
  if(method==='runner'){
    const lateral=part.motion&&'offset' in part.motion&&part.motion.offset[0]!==0
    const side=!lateral&&fixed&&across(fixed)<across(part)?-1:1
    const walls=targets.filter(n=>n.role==='drawer_side')
    moving=walls.length?walls.reduce((p,q)=>side*across(p)>side*across(q)?p:q):
      targets.reduce((p,q)=>p.size[1]>q.size[1]?p:q)
  }
  return {targets,bases,moving,fixed}
}

export function buildFastenings(model: FurnitureModel, nodes: Map<string, ResolvedNode>, parts: T.Group & { children: Part[] },scene:SceneIndex) {
  const group = new T.Group()
  const [w,d,h] = required(nodes,model.root.id).size
  const meshes = new Map<string, Part>(parts.children.map((p: Part)=>[p.name,p] as const))
  const items=new Map([...scene.nodes.values()].map(n=>[n.localId!,n]))
  const mesh=(n:SceneNode)=>required(meshes,n.localId!)
  const [fixed,moving,steel,ink] = [0x037c83,0xf58927,0x9aacb7,0x233946].map(color=>new T.MeshLambertMaterial({color}))
  const cube = new T.BoxGeometry()
  const round = new T.CylinderGeometry(.5,.5,1,24)
  const hex = new T.CylinderGeometry(.5,.5,1,6)
  const point = new T.ConeGeometry(.5,1,16)
  const collar = new T.TorusGeometry(16,2,8,32)
  const half = Math.PI/2
  function shape(parent:T.Group, material:T.Material, geometry:T.BufferGeometry, x:number,y:number,z:number,a:number,b:number,c:number) {
    const mesh = new T.Mesh(geometry,material)
    mesh.scale.set(a,b,c)
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  }
  function block(parent:T.Group,mat:T.Material,x:number,y:number,z:number,a:number,b:number,c:number) {
    return shape(parent,mat,cube,x,y,z,a,b,c)
  }
  function pin(parent:T.Group,mat:T.Material,x:number,y:number,z:number,diameter:number,length:number,axis='y') {
    const mesh = shape(parent,mat,round,x,y,z,diameter,length,diameter)
    if (axis==='x') mesh.rotation.z=half
    if (axis==='z') mesh.rotation.x=half
    return mesh
  }
  function anchor(link:T.Group,mesh:Part|undefined,x:number,y:number,z:number) {
    const piece=new T.Group()
    piece.position.set(x,y,z)
    piece.userData={mesh,closed:piece.position.clone()}
    link.add(piece)
    return piece
  }

  for (const {id,partRef,supportRef,methodRef,qty} of model.fastenings) {
    const part=required(items,partRef), support=items.get(supportRef)
    const mounts=fasteningParts(scene,part,support,methodRef)
    const targets=mounts.targets.map(mesh),bases=mounts.bases.map(mesh)
    const link=new T.Group()
    const external=supportRef==='@wall'?'Стена':'Пол'
    const {number,name}=catalog.fastenings[methodRef]
    link.name=name+' · '+part.name+' → '+(support?support.name:external)
    link.userData={id,number,methodRef,partRef,supportRef,qty,description:descriptions[methodRef],targets,bases}
    group.add(link)

    // В JSON нет присадок. Схема привязана к обращённым друг к другу граням.
    const {origin:[u,v,z],size:[a,b,c],motion}=required(nodes,partRef)
    const center=new T.Vector3(u+(a-w)/2,z+(c-h)/2,(d-b)/2-v)
    if(motion && catalog.openings[motion.methodRef].fasteningRef===methodRef) {
      link.userData.motion=motion
      if(motion.pivot){
        const [px,py,pz]=motion.pivot
        link.userData.pivot=new T.Vector3(u+px-w/2,z+pz-h/2,d/2-v-py)
      }
    }
    const base=bases[0]
    const lateral=motion?.front==='-u'
    const side=lateral ? ((motion.angleDeg??0)<0?-1:1) : base && base.position.x<center.x ? -1 : 1
    const {x,y}=center, depth=center.z
    if (methodRef==='runner') {
      link.userData.viewSide=-side
      const wall=mesh(mounts.moving)
      const length=Math.min(wall.geometry.parameters.depth,base?.geometry.parameters.depth??b)*.92
      const height=Math.min(42,c*.35)
      const face=base?base.position.x-side*base.geometry.parameters.width/2:x+side*a/2
      const inner=wall.position.x+side*wall.geometry.parameters.width/2
      const outerRail=anchor(link,base,face,y,wall.position.z)
      const innerRail=anchor(link,wall,inner,y,wall.position.z)
      block(outerRail,fixed,-side*2,0,0,4,height,length)
      for(const sign of [-1,1]){
        block(outerRail,fixed,-side*5,sign*(height/2-2),0,10,4,length)
        block(innerRail,steel,side*7,sign*height*.26,0,6,4,length*.92).name='middle'
      }
      block(innerRail,steel,side*8,0,0,2,height*.58,length*.92).name='middle'
      block(innerRail,moving,side*3,0,0,6,height*.46,length*.88)
      for(const f of [-.39,-.18,.18,.39]){
        pin(innerRail,ink,side*3,0,length*f,7,6.5,'x')
        pin(outerRail,ink,-side*2,0,length*f,8,4.5,'x')
      }
    } else if(methodRef==='track'){
      const up=base && base.position.y>y?1:-1
      const edge=y+up*c/2
      const span=base?.geometry.parameters.width??a
      const rail=anchor(link,base,base?.position.x??x,edge,depth)
      block(rail,fixed,0,up*15,0,span,4,24)
      block(rail,fixed,0,up*7,-10,span,14,3)
      // Местный разрез передней стенки открывает колесо в собранном виде.
      const mid=x-rail.position.x
      for (const sign of [-1,1]) {
        const length=span/2-sign*mid-26
        if(length>0)block(rail,fixed,mid+sign*(26+length/2),up*7,10,length,14,3).name='cover'
      }
      link.userData.up=up
      const cart=anchor(link,targets[0],x,edge,depth)
      block(cart,moving,0,-up*13,0,56,14,18)
      block(cart,moving,0,-up*3,-7,24,22,3)
      for(const dx of [-19,19]){
        pin(cart,steel,dx,-up*13,9,8,2,'z')
        block(cart,ink,dx,-up*13,10,5,1,1)
      }
      pin(cart,ink,0,up*4,0,18,12,'z').name='wheel'
      pin(cart,steel,0,up*4,0,12,14,'z').name='wheel'
      pin(cart,moving,0,up*4,0,6,17,'z').name='wheel'
    } else {
      const face=matingFace(targets[0],base,methodRef)
      const joint=anchor(link,targets[0],x,y,depth)
      const count=qty??1
      // Ограничиваем число условных знаков в большом комплекте, количество выводим полностью.
      const samples=Math.min(count,24)
      for(let i=0;i<samples;i++){
        const f=(i+.5)/samples-.5
        const unit=new T.Group()
        joint.add(unit)
        if(methodRef==='hinge'){
          if(motion?.methodRef==='flap'){
            unit.position.set(f*a,motion.pivot[2]-c/2,b/2-motion.pivot[1])
            unit.rotation.z=side*(motion.pivot[2]>c/2?1:-1)*half
          } else if(lateral){
            unit.rotation.y=-half
            unit.position.set(a/2,f*c,side*b/2)
          } else unit.position.set(side*a/2,f*c,-b/2)
          block(unit,fixed,side*2,0,-28,6,54,34).name='plate'
          block(unit,moving,-side*14,0,-14,28,12,36)
          pin(unit,ink,0,0,-4,10,32)
          pin(unit,steel,-side*25,0,0,35,9,'z')
        } else if(methodRef==='shelfPin'){
          unit.position.set(side*a/2,-c/2-5,f*b)
          pin(unit,fixed,0,0,0,9,28,'x')
          block(unit,moving,-side*8,3,0,16,4,15)
        } else if(methodRef==='wallMount'){
          unit.position.set(f*a,c/2-32,-b/2)
          block(unit,fixed,0,0,-6,78,34,5)
          block(unit,moving,0,8,0,20,38,10)
          block(unit,moving,0,25,-5,20,5,20)
          for(const dx of [-27,27])pin(unit,ink,dx,0,-6,7,6,'z')
        } else if(methodRef==='roller'){
          if(lateral){
            unit.rotation.y=-half
            unit.position.set(0,-c/2,f*b)
          }else unit.position.set(f*a,-c/2,0)
          block(unit,fixed,0,-3,0,45,6,32)
          for(const dx of [-11,11])block(unit,steel,dx,-13,0,4,24,15)
          pin(unit,moving,0,-24,0,32,17,'x').name='wheel'
          pin(unit,ink,0,-24,0,8,29,'x')
        } else {
          if(face){
            unit.setRotationFromMatrix(face.rotation)
            unit.position.copy(face.center).sub(center)
            unit.translateX(f*face.length)
          } else {
            const delta=(base?.position.clone()??new T.Vector3(x,supportRef==='@floor'?-h:y,-d)).sub(center)
            const normal=new T.Vector3()
            const spans=[a,c,b]
            const ratio=spans.map((n,j)=>Math.abs(delta.getComponent(j))/n)
            const axis=ratio.indexOf(Math.max(...ratio))
            normal.setComponent(axis,Math.sign(delta.getComponent(axis))||1)
            unit.position.copy(normal).multiplyScalar(spans[axis]/2)
            unit.position.setComponent((axis+1)%3,f*spans[(axis+1)%3])
            unit.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),normal)
          }
          const edge=(face?.thickness??16)/2
          if(methodRef==='rodHolder'){
            pin(unit,fixed,0,-1,0,44,2)
            const ring=shape(unit,steel,collar,0,-4,0,1,1,1)
            ring.rotation.x=half
            for(const dx of [-19,19]) pin(unit,ink,dx,-2,0,4,2)
          } else if(methodRef==='panelClip'){
            block(unit,fixed,0,4,0,28,7,12)
            block(unit,steel,0,-5,0,24,6,10)
            pin(unit,moving,0,0,0,5,10)
            pin(unit,moving,0,3,0,9,3)
            for(const dx of [-9,9]) pin(unit,ink,dx,4,0,4,13,'z')
          } else if(methodRef==='angleBracket'){
            block(unit,fixed,0,-14,edge+1,24,28,2)
            block(unit,fixed,0,-1,edge+14,24,2,28)
            pin(unit,steel,0,-19,edge+2,9,3,'z')
            pin(unit,steel,0,-3,edge+19,9,3)
          } else if(methodRef==='splicePlate'){
            block(unit,steel,0,0,edge+1,14,64,2)
            for(const dy of [-23,-10,10,23]) pin(unit,ink,0,dy,edge+2,6,2,'z')
          } else if(methodRef==='shelfLock'){
            pin(unit,fixed,0,0,0,6,28)
            pin(unit,moving,0,-12,0,22,13,'z')
            pin(unit,steel,0,-12,0,15,15,'z')
            block(unit,ink,0,-12,7.6,10,2,1)
            block(unit,fixed,0,-10,edge+1,20,20,2)
          } else if(methodRef==='sectionTie' || methodRef==='barrelTie'){
            pin(unit,steel,0,0,0,6,32)
            pin(unit,fixed,0,-17,0,13,3)
            block(unit,ink,0,-19,0,8,1,2)
            if(methodRef==='sectionTie'){
              pin(unit,moving,0,6,0,9,20)
              pin(unit,moving,0,17,0,13,3)
            } else {
              pin(unit,moving,0,12,0,12,16,'z')
              block(unit,ink,0,12,8,8,2,1)
            }
          } else if(methodRef==='confirmat' || methodRef==='woodScrew'){
            const euro=methodRef==='confirmat'
            const diameter=euro?7:4
            const end=euro?27:10
            const head=Math.min(face?.reach??16,30)-1.5
            pin(unit,steel,0,(end-head)/2,0,diameter*.74,end+head)
            for(let y=euro?1:-13;y<end;y+=euro?3:2)pin(unit,fixed,0,y,0,diameter,1)
            pin(unit,moving,0,-head,0,euro?12:8,3)
            if(euro)shape(unit,ink,hex,0,-head-1.4,0,6,1,6)
            else {
              shape(unit,steel,point,0,end+2,0,3,4,3)
              block(unit,ink,0,-head-1.4,0,5,1,1)
              block(unit,ink,0,-head-1.4,0,1,1,5)
            }
          } else {
            const dowel=methodRef==='dowel'
            pin(unit,dowel?moving:steel,0,0,0,dowel?9:6,26)
            for(let j=-12;j<=12;j+=4)pin(unit,dowel?steel:ink,0,j,0,dowel?10:8,1)
            if(!dowel){
              const tie=methodRef==='tie'
              pin(unit,moving,0,-14,0,tie?19:13,tie?12:5,tie?'z':'y')
              block(unit,ink,0,tie?-14:-17,tie?6:0,10,2,2)
            }
          }
        }
      }
    }
  }
  return {
    group,
    update(){
      for(const link of group.children)for(const piece of link.children){
        const {mesh,closed}=piece.userData
        piece.position.copy(closed)
        if(mesh)piece.position.add(mesh.position).sub(mesh.userData.closed)
      }
    },
    dispose(){
      cube.dispose()
      round.dispose()
      hex.dispose()
      point.dispose()
      collar.dispose()
      for(const mat of [fixed,moving,steel,ink])mat.dispose()
    }
  }
}

const principles = {
  runner:'Бирюзовая шина закреплена на стойке. Средняя секция проходит половину хода, оранжевая движется вместе с ящиком.',
  track:'Колесо каретки катится по неподвижному профилю. Передняя стенка паза условно снята.',
  hinge:'Планка закреплена на корпусе. Рычаг поворачивает чашку вместе со створкой вокруг условной оси.',
  roller:'Вилка закреплена на платформе. При выкате колесо вращается вокруг поперечной оси.',
  screw:'Резьба удерживает винт в опоре, а головка прижимает деталь к опоре.',
  dowel:'Шкант входит в отверстия обеих деталей и удерживает их от поперечного смещения.',
  tie:'При повороте эксцентрик захватывает головку штока и стягивает детали.',
  confirmat:'Евровинт проходит через одну плиту и вкручивается в торец другой. Головка прижимает плиты друг к другу.',
  woodScrew:'Головка прижимает деталь, резьба удерживает саморез в основании. Длину подбирают по обеим деталям.',
  angleBracket:'Две полки уголка крепятся к взаимно перпендикулярным поверхностям. Для снятия полки нужен доступ к винтам.',
  sectionTie:'Винт входит в резьбовую втулку. Две головки стягивают соседние боковины корпусов.',
  barrelTie:'Винт входит в резьбу поперечной гайки-бочонка. Прорезь помогает повернуть гайку к винту.',
  shelfLock:'Полка опирается на шток в боковине. Поворот эксцентрика фиксирует полку на штоке.',
  panelClip:'Ответная часть защёлкивается в основании. Для ревизии панель снимают после освобождения фиксаторов.',
  rodHolder:'Торец штанги удерживает гнездо на боковине. Длину трубы уточняют с учётом посадки в оба держателя.',
  splicePlate:'Накладка перекрывает шов и удерживает детали в одной плоскости. Опирание стыка проверяют отдельно.',
  shelfPin:'Штифт вставлен в боковину. Полка лежит на выступающей площадке.',
  wallMount:'Крюк навески зацепляется за планку на стене и передаёт на неё нагрузку.'
}

// Каждая сцена использует геометрию сборки, но имеет собственные трансформации.
export function mechanismScene(link: T.Object3D) {
  const {pivot,targets,bases,up}=link.userData
  const methodRef: FasteningMethod=link.userData.methodRef
  const motion: Motion | undefined=link.userData.motion
  const scene=new T.Scene()
  const root=new T.Group(), moving=new T.Group(), middle=new T.Group()
  const hardware=new T.Group(), support=new T.Group(), load=new T.Group()
  scene.add(root)
  root.add(hardware,support)
  hardware.add(moving,middle)
  moving.name='moving'
  middle.name='middleStage'
  load.name='load'
  support.name='support'
  const wheels:T.Object3D[]=[]
  const fixedBody=new T.MeshLambertMaterial({color:0x60a9ab,transparent:true,opacity:.18,depthWrite:false})
  const movingBody=new T.MeshLambertMaterial({color:0xf3bb78,transparent:true,opacity:.24,depthWrite:false})
  const outline=new T.LineBasicMaterial({color:0x344c53,transparent:true,opacity:.65})
  function context(parts:Part[],parent:T.Group,material:T.Material) {
    for(const part of parts) {
      const body=new T.Mesh(part.geometry,material)
      body.position.copy(part.userData.closed)
      body.add(new T.LineSegments(part.children[0].geometry,outline))
      parent.add(body)
    }
  }
  context(targets,load,movingBody)
  context(bases,support,fixedBody)

  const pieces=link.children.map(piece=>{
    const copy=new T.Group()
    copy.position.copy(piece.userData.closed)
    for(const item of piece.children) if(item.name!=='cover' && item.name!=='locator') copy.add(item.clone())
    hardware.add(copy)
    return copy
  })
  const [fixed,carriage]=pieces
  fixed.name='anchor'
  if(carriage) {
    moving.add(carriage)
    for(const mesh of [...carriage.children]) if(mesh.name==='middle'){
      mesh.position.add(carriage.position)
      middle.add(mesh)
    }
  }
  if(methodRef==='track'){
    const wheel=new T.Group()
    wheel.name='wheelAxis'
    wheel.position.y=up*4
    carriage.add(wheel)
    for(const mesh of [...carriage.children]) if(mesh.name==='wheel'){
      mesh.position.y=0
      wheel.add(mesh)
    }
    const mark=new T.Mesh((fixed.children[0] as T.Mesh).geometry,(carriage.children[0] as T.Mesh).material)
    mark.scale.set(5,1.5,1)
    mark.position.set(5,0,7.5)
    wheel.add(mark)
    wheels.push(wheel)
    // Риски на неподвижной дорожке дают ориентир при слежении за колесом.
    const rail=fixed.children[0] as T.Mesh
    for(let x=-rail.scale.x/2+10;x<rail.scale.x/2;x+=25){
      const tick=new T.Mesh(rail.geometry,(wheel.children[0] as T.Mesh).material)
      tick.position.set(x,up*15,12)
      tick.scale.set(2,4,1)
      fixed.add(tick)
    }
  }
  if(methodRef==='roller'){
    moving.add(fixed)
    for(const unit of [...fixed.children]){
      const wheel=unit.getObjectByName('wheel')
      if(!wheel) throw new Error('Не найдено колесо ролика')
      const stripe=new T.Mesh((unit.children[0] as T.Mesh).geometry,(unit.children[1] as T.Mesh).material)
      stripe.scale.set(.35,1.06,.07)
      stripe.position.x=.28
      wheel.rotation.order='ZXY'
      wheel.add(stripe)
      wheels.push(wheel)
    }
  }
  if(pivot){
    moving.position.copy(pivot)
    for(const unit of [...fixed.children]){
      const plate=unit.getObjectByName('plate')
      if(!plate) throw new Error('Не найдена монтажная планка петли')
      fixed.attach(plate)
      moving.attach(unit)
    }
  }
  const motionAxis=motion?.methodRef==='flap'?'x':'y'
  moving.add(load)
  if(pivot) load.position.copy(pivot).negate()
  function pose(fraction:number) {
    const distance=(motion?.travel??0)*fraction
    if(pivot && motion?.pivot) moving.rotation[motionAxis]=T.MathUtils.degToRad(motion.angleDeg*fraction)
    else if(methodRef==='track') {
      moving.position.x=distance
      wheels[0].rotation.z=up*distance/9
    } else {
      if(motion?.front==='-u')moving.position.x=-distance
      else moving.position.z=distance
      middle.position.z=distance/2
      for(const wheel of wheels) wheel.rotation.y=-distance/16
    }
  }
  // Для примера установки держим один масштаб на всём ходе.
  function frame(example:boolean) {
    const box=new T.Box3()
    for(const fraction of [0,.25,.5,.75,1]) {
      pose(fraction)
      root.updateMatrixWorld(true)
      box.expandByObject(example?root:hardware)
    }
    const size=box.getSize(new T.Vector3())
    return {center:box.getCenter(new T.Vector3()),size}
  }
  const exampleFrame=frame(true)
  moving.remove(load)
  const closeFrame=frame(false)
  moving.add(load)
  function update(fraction: number,example=false){
    if(!Number.isFinite(fraction)||fraction<0||fraction>1) throw new RangeError('Ход от 0 до 1')
    support.visible=load.visible=example
    pose(fraction)
    const frame=example?exampleFrame:closeFrame
    root.position.copy(frame.center).negate()
    if(methodRef==='track' && !example){
      root.position.copy(carriage.position).negate()
      root.position.x-=moving.position.x
      return [145,110]
    }
    if(methodRef==='runner' && !example) {
      // Следим за серединой телескопа, чтобы приближение сохраняло узел в кадре.
      root.position.set(0,0,0)
      root.updateMatrixWorld(true)
      const bounds=new T.Box3().setFromObject(fixed).expandByObject(carriage).expandByObject(middle)
      bounds.getCenter(root.position).negate()
      bounds.getSize(frame.size)
    }
    const {x,y,z}=frame.size
    const width=Math.hypot(x,z)
    return [width*1.05, Math.hypot(y,width*.52)*1.08]
  }
  update(0)
  return {scene,motion,principle:principles[methodRef],update,dispose(){
    fixedBody.dispose()
    movingBody.dispose()
    outline.dispose()
    scene.clear()
  }}
}
