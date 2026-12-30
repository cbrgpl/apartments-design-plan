import * as T from 'three'

interface Item {id:string,matrix:T.Matrix4}
interface Faces {items:Item[],mesh?:T.InstancedMesh}
interface Lines {items:T.Matrix4[],mesh?:T.LineSegments<T.BufferGeometry,T.Material>}

/** Общие буферы граней и рёбер. ID экземпляров сохраняются в порядке матриц для raycast. */
export function boxBatches(group:T.Group,geometry:T.BoxGeometry){
  const outlines=new T.EdgesGeometry(geometry)
  const corners=outlines.getAttribute('position')
  const vector=new T.Vector3()
  const skins=new Map<T.Material,Faces>(),edges=new Map<T.Material,Lines>()
  const ids=new Map<T.Object3D,Item[]>()
  function add(id:string,matrix:T.Matrix4,skin:T.Material,line:T.Material){
    if(!skins.has(skin))skins.set(skin,{items:[]})
    if(!edges.has(line))edges.set(line,{items:[]})
    skins.get(skin)!.items.push({id,matrix})
    edges.get(line)!.items.push(matrix)
  }
  function start(){
    for(const batch of [...skins.values(),...edges.values()]){
      batch.items.length=0
      if(batch.mesh)batch.mesh.visible=false
    }
  }
  function flush(){
    for(const [material,batch] of skins){
      const count=batch.items.length
      if(!count)continue
      let mesh=batch.mesh
      if(!mesh||mesh.instanceMatrix.count<count){
        if(mesh){ids.delete(mesh);group.remove(mesh);mesh.dispose()}
        mesh=batch.mesh=new T.InstancedMesh(geometry,material,count)
        ids.set(mesh,batch.items)
        group.add(mesh)
      }
      mesh.visible=true
      mesh.count=count
      batch.items.forEach(({matrix},i)=>mesh.setMatrixAt(i,matrix))
      mesh.instanceMatrix.needsUpdate=true
      mesh.boundingSphere=null
    }
    for(const [material,batch] of edges){
      const count=batch.items.length*corners.count
      if(!count)continue
      let mesh=batch.mesh
      if(!mesh||mesh.geometry.getAttribute('position').count<count){
        if(mesh){group.remove(mesh);mesh.geometry.dispose()}
        const lines=new T.BufferGeometry()
        lines.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3))
        mesh=batch.mesh=new T.LineSegments(lines,material)
        mesh.frustumCulled=false
        group.add(mesh)
      }
      const buffer=mesh.geometry.getAttribute('position')
      let i=0
      for(const matrix of batch.items)for(let j=0;j<corners.count;j++){
        vector.fromBufferAttribute(corners,j).applyMatrix4(matrix)
        buffer.setXYZ(i++,vector.x,vector.y,vector.z)
      }
      mesh.visible=true
      mesh.geometry.setDrawRange(0,count)
      buffer.needsUpdate=true
    }
  }
  function reset(){
    for(const batch of skins.values())batch.mesh?.dispose()
    for(const batch of edges.values())batch.mesh?.geometry.dispose()
    skins.clear();edges.clear();ids.clear()
  }
  return {add,start,flush,reset,
    pick(hit:T.Intersection){return hit.instanceId===undefined?hit.object.name:ids.get(hit.object)?.[hit.instanceId].id},
    dispose(){reset();outlines.dispose()}}
}
