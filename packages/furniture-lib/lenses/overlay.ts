import * as T from 'three'
import {center,world,type Body,type DesignEngine} from '@apartments/design-engine'
import type {Assembly,Part} from '../scene/index.ts'

/** Геометрия общая с образцом. Положения, фильтр и подсветка принадлежат только линзе. */
export function fasteningOverlay(assembly:Assembly){
  const object=new T.Group()
  object.scale.setScalar(10)
  const sphere=new T.SphereGeometry(1,10,6)
  const marker=new T.MeshBasicMaterial({color:0xbc5416,transparent:true,depthTest:false,depthWrite:false})
  const accent=new T.MeshBasicMaterial({color:0xd12256,transparent:true,depthTest:false,depthWrite:false})
  const links=assembly.fastenings.children.map(source=>{
    const {id,methodRef,partRef,motion,bases,targets}=source.userData
    const link=new T.Group()
    link.name=link.userData.pickId=id
    object.add(link)
    const parts:{node:T.Group,origin:T.Vector3,part?:Part,other?:Part}[]=[]
    const dots:T.Mesh[]=[]
    const middle:{node:T.Object3D,z:number}[]=[]
    function dot(parent:T.Group,point?:T.Vector3){
      const locator=new T.Mesh(sphere,marker)
      locator.name='locator'
      locator.renderOrder=5
      if(point)locator.position.copy(point)
      parent.add(locator)
      dots.push(locator)
    }
    for(const piece of source.children){
      const node=new T.Group(),origin=piece.userData.closed
      const other=source.children.length===1&&!motion?bases[0]:undefined
      parts.push({node,origin,part:piece.userData.mesh,other})
      const plate=methodRef==='hinge'?new T.Group():undefined
      for(const item of piece.children){
        const unit=item.clone()
        node.add(unit)
        if(unit.name==='middle')middle.push({node:unit,z:unit.position.z})
        if(unit instanceof T.Group)dot(node,unit.position)
        const fixed=plate&&unit.getObjectByName('plate')
        if(fixed)plate.attach(fixed)
      }
      if(plate)parts.push({node:plate,origin,part:bases[0]})
    }
    for(const {node} of parts){
      node.matrixAutoUpdate=false
      link.add(node)
      if(!node.getObjectByName('locator')){
        if(methodRef==='hinge')for(const plate of [...node.children])dot(node,plate.position)
        else dot(node)
      }
    }
    const colors=new Map<T.Mesh,T.Material|T.Material[]>()
    link.traverse(n=>{if(n instanceof T.Mesh)colors.set(n,n.material)})
    let active=false
    return {link,id,parts,targets:targets as Part[],dots,partRef,middle,travel:motion?.travel??0,
      select(value:boolean){
        if(active===value)return
        active=value
        for(const [mesh,original] of colors)mesh.material=active?accent:original
      }}
  })
  const x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3(),offset=new T.Vector3(),zero=new T.Vector3()
  function update(engine:DesignEngine,instance:string,ids:ReadonlySet<string>,highlight?:string){
    const shown=new Map<string,Body>()
    for(const {node,body} of engine.scene.visible()){
      if(node.instanceId===instance&&node.localId)shown.set(node.localId,body)
    }
    const radius=Math.min(36,3.8*engine.camera.snapshot().span/(10*engine.renderer.height))
    for(const {link,id,parts,targets,dots,select,partRef,middle,travel} of links){
      link.visible=false
      if(!ids.has(id))continue
      for(const {node,origin,part,other} of parts){
        let anchor=part
        // На изолированной опоре неподвижный стык остаётся виден со стороны опоры.
        if(part&&other&&!shown.has(part.name)&&engine.scene.root&&
          !engine.scene.index?.path(instance+'/'+part.name).includes(engine.scene.root))anchor=other
        let body=anchor&&shown.get(anchor.name)
        if(!part&&targets.some(p=>shown.has(p.name)))body=engine.scene.body(instance,'design')
        node.visible=!!body
        if(!body)continue
        link.visible=true
        // Смещение от центра исходной детали в мм переносится в её текущие оси, включая отражения.
        const [u,v,w]=body.axes
        node.matrix.makeBasis(x.fromArray(world(u)),y.fromArray(world(w)),z.fromArray(world(v)))
        offset.copy(origin).sub(anchor?.userData.closed??zero).applyMatrix4(node.matrix)
        node.matrix.setPosition(offset.add(x.fromArray(world(center(body))).multiplyScalar(.1)))
        node.matrixWorldNeedsUpdate=true
      }
      if(!link.visible)continue
      select(id===highlight)
      for(const dot of dots)dot.scale.setScalar(radius*(id===highlight?1.45:1))
      for(const rail of middle)rail.node.position.z=rail.z-travel*engine.motion.progress(instance+'/'+partRef)/2
    }
  }
  function dispose(){
    object.clear()
    sphere.dispose()
    marker.dispose()
    accent.dispose()
  }
  return {object,update,dispose}
}
