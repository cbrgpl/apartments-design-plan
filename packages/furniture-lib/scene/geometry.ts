import * as T from 'three'
import {center,indexScene,pose,sub,toMm,world} from '@apartments/design-engine'
import {furnitureGeometry} from './model.ts'
import { required } from './lookup.ts'
import { inspect, type FurnitureModel, type Node } from '../parametric/index.ts'
import { buildFastenings } from './fastenings.ts'

import type {Part} from './part.ts'
export type {Part} from './part.ts'
export type Assembly = ReturnType<typeof buildAssembly>
export type Branch = ReturnType<Assembly['branch']>

export function leafIds(item: Node) {
  const leaves=new Set<string>()
  function visit(n: Node) {
    if(n.children) n.children.forEach(visit)
    else leaves.add(n.id)
  }
  visit(item)
  return leaves
}

export function buildAssembly(model: FurnitureModel) {
  const nodes = inspect(model)
  const scene=indexScene(furnitureGeometry(model,nodes))
  const bodies=pose(scene),unit=required(bodies,model.root.id)
  const local=(id:string)=>required(bodies,id===model.root.id?id:model.root.id+'/'+id)
  const placement=(id:string)=>world(sub(center(local(id)),center(unit))).map(toMm)
  const [w,d,h]=unit.size.map(toMm)
  const group = new T.Group() as { children: Part[] } & T.Group
  const spread = new T.Vector3()
  const materials = new Map<number,T.MeshLambertMaterial>()
  const lines = new T.LineBasicMaterial({color:0x283c41, transparent:true, opacity:0.72})
  for (const {localId,shape,number,name,color=0xffffff,opacity=1} of scene.leaves) {
    const id=localId!
    if (!materials.has(color)) materials.set(color, new T.MeshLambertMaterial({
      color,transparent:opacity<1,opacity,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1
    }))
    const [a,b,c]=local(id).size.map(toMm)
    const geometry = shape==='cylinder'?new T.CylinderGeometry(.5,.5,1,32).scale(a,c,b):
      shape==='ellipsoid'?new T.SphereGeometry(.5,32,20).scale(a,c,b):new T.BoxGeometry(a,c,b)
    // Сечение, расчёт хода и выноски используют наружный габарит любой формы.
    if(shape)Object.assign(geometry.parameters,{width:a,height:c,depth:b})
    const mesh = new T.Mesh(geometry, required(materials,color))
    mesh.name = id
    mesh.userData.kind=required(nodes,id).kind
    mesh.userData.number=number
    const content=nodes.get(id)?.contentId
    if(content){
      mesh.userData.contentId=content
      mesh.userData.contentCenter=new T.Vector3(...placement(content))
      mesh.userData.contentNumber=required(nodes,content).number
    }
    mesh.userData.label=name
    mesh.add(new T.LineSegments(new T.EdgesGeometry(geometry), lines))
    mesh.position.fromArray(placement(id))
    mesh.userData.closed = mesh.position.clone()
    group.add(mesh)
  }
  const hardware = buildFastenings(model,nodes,group,scene)
  hardware.group.visible = false
  function branch(item: Node) {
    const size=local(item.id).size.map(toMm)
    const center=placement(item.id)
    const leaves=leafIds(item)
    const parts=group.children.filter(mesh=>leaves.has(mesh.name))
    const links=hardware.group.children.filter(link=>{
      const {partRef,supportRef}=link.userData
      return [partRef,supportRef].some(id=>id===item.id || leaves.has(id)) ||
        link.children.some(piece=>leaves.has(piece.userData.mesh?.name))
    })
    return {item,size,center,parts,links}
  }
  return {
    branch,
    group, nodes, spread, fastenings:hardware.group, size:[w,d,h],
    explode(fraction: number) {
      if (!Number.isFinite(fraction) || fraction<0 || fraction>1) throw new RangeError('Разнесение от 0 до 1')
      // Сохраняем порядок центров по каждой оси, чтобы детали не проходили друг сквозь друга.
      spread.set(.7*fraction,.5*fraction,1.8*fraction)
      const offset=new T.Vector3()
      for (const part of group.children){
        offset.copy(part.userData.contentCenter??part.userData.closed).multiply(spread)
        part.position.copy(part.userData.closed).add(offset)
      }
      hardware.update()
    },
    dispose() {
      hardware.dispose()
      group.traverse(o => { if(o instanceof T.Mesh || o instanceof T.LineSegments) o.geometry.dispose() })
      for (const material of materials.values()) material.dispose()
      lines.dispose()
    }
  }
}

