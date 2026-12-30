import * as T from 'three'
import {boxBatches} from './boxes.ts'
import {center,dot,radius,scale,add,world,contains,type Body,type Vec2,type Vec3} from '../geometry/index.ts'
import {cutNormal,section,type Cut} from '../clipping/index.ts'
import type {Camera} from '../camera/index.ts'
import type {SceneNode} from '../scene/index.ts'

/** Оформление не влияет на размеры и позицию камеры. */
export type Style='materials'|'diagram'|'drawing'|'wireframe'|'xray'
/** Отображение одного тела. */
export interface Instance {
  /** Исходная деталь. */
  node:SceneNode
  /** Положение с учётом разнесения. */
  body:Body
  /** Подсветка выбранной ветви. */
  active:boolean
  /** Приглушение остальной сцены. */
  muted:boolean
}
/** Вспомогательная сцена предметной линзы. Освобождение ресурсов принадлежит поставщику. */
export interface Preview {
  /** Группа Three.js в координатах поставщика. */
  object:T.Object3D
  /** Число единиц сцены на единицу модели. */
  scale:number
}
/** Интерактивная геометрия линзы в мировых единицах Three.js. Владельцем ресурсов остаётся линза. */
export interface SceneOverlay {
  object:T.Object3D
  /** Синхронизирует геометрию с текущим кадром до отрисовки. */
  update:()=>void
  /** Идентификатор задаётся в userData.pickId на объекте или его предке. */
  pick:(id:string)=>void
  hover?:(id?:string)=>void
}
const vector=(p:Vec3)=>new T.Vector3(...world(p))
const plane=(n:Vec3,offset:number)=>new T.Plane(vector(n),-offset)
function polygon(points:Vec3[],flat:Vec2[]){
  const face=new T.BufferGeometry().setFromPoints(points.map(vector))
  face.setIndex(T.ShapeUtils.triangulateShape(flat.map(p=>new T.Vector2(...p)),[]).flat())
  face.computeVertexNormals()
  return face
}
function hatch(){
  const data=new Uint8Array(16*16*4)
  for(let i=0;i<256;i++){
    const dark=(i%16+Math.floor(i/16))%16<2
    data.set(dark?[54,83,94,255]:[217,230,226,255],i*4)
  }
  const tex=new T.DataTexture(data,16,16)
  tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}

/** Единственный WebGL-рендерер для планов, деталей, превью и печати. */
export function createRenderer(canvas:HTMLCanvasElement,context:(lost:boolean)=>void){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})
  renderer.setClearColor(0xffffff,0)
  const scene=new T.Scene(),group=new T.Group(),extra=new T.Group(),overlay=new T.Group()
  const light=new T.DirectionalLight(0xfff4de,1.7)
  light.position.set(-4,9,5)
  scene.add(group,extra,overlay,light,new T.HemisphereLight(0xffffff,0xbacbda,2.1))
  const ortho=new T.OrthographicCamera(),perspective=new T.PerspectiveCamera(40)
  let camera:T.Camera=ortho
  const ray=new T.Raycaster()
  const shapes={
    box:new T.BoxGeometry(),
    cylinder:new T.CylinderGeometry(.5,.5,1,32),
    ellipsoid:new T.SphereGeometry(.5,24,16)
  }
  const batches=boxBatches(group,shapes.box)
  let previous:Instance[]|undefined
  const edges=new Map<T.BufferGeometry,T.EdgesGeometry>()
  const materials=new Map<string,T.Material>()
  const objects=new Map<string,T.Mesh>()
  const caps=new Map<string,T.Mesh>()
  const pattern=hatch()
  const grid=new T.MeshBasicMaterial({map:pattern,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  let width=1,height=1,lost=false
  let region:Vec2[]|undefined
  const boundary={value:[] as T.Vector2[]}
  // Один контур отделяет комнату на произвольной высоте и в перспективе, включая вогнутые углы.
  function crop(mat:T.Material){
    mat.customProgramCacheKey=()=>'region-'+boundary.value.length
    mat.onBeforeCompile=shader=>{
      const count=boundary.value.length
      if(!count)return
      shader.uniforms.boundary=boundary
      shader.vertexShader='varying vec2 planPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
        `#include <project_vertex>
         vec4 localPoint=vec4(transformed,1.);
         #ifdef USE_INSTANCING
           localPoint=instanceMatrix*localPoint;
         #endif
         planPoint=(modelMatrix*localPoint).xz;`)
      shader.fragmentShader='varying vec2 planPoint; uniform vec2 boundary['+count+'];\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
        bool outsideRoom=true;
        vec2 a=boundary[${count-1}];
        for(int i=0;i<${count};i++){
          vec2 b=boundary[i];
          if((a.y>planPoint.y)!=(b.y>planPoint.y) && planPoint.x<(b.x-a.x)*(planPoint.y-a.y)/(b.y-a.y)+a.x)outsideRoom=!outsideRoom;
          a=b;
        }
        if(outsideRoom)discard;
      `)
    }
  }
  crop(grid)
  function setRegion(next?:Vec2[]){
    if(region===next)return
    const previous=boundary.value.length
    region=next
    boundary.value=next?.map(p=>new T.Vector2(...p))??[]
    if(previous!==boundary.value.length)for(const mat of [...materials.values(),grid])mat.needsUpdate=true
  }
  function material(key:string,create:()=>T.Material){
    let value=materials.get(key)
    if(!value){value=create();crop(value);materials.set(key,value)}
    return value
  }
  function outline(geometry:T.BufferGeometry){
    let edge=edges.get(geometry)
    if(!edge){edge=new T.EdgesGeometry(geometry,28);edges.set(geometry,edge)}
    return edge
  }
  function paint({node,body,active,muted}:Instance,style:Style){
    const color=active?0xfbb86c:style==='drawing'?0xfbfdfc:node.color??0xc1d7d1
    const opacity=(node.opacity??1)*(muted?.35:1)*(style==='xray'?.24:1)
    const skin=material([style,color,opacity].join('/'),()=>{
      const options={color,side:T.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity>=.5,
        polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1,visible:style!=='wireframe'}
      return style==='materials'?new T.MeshLambertMaterial(options):new T.MeshBasicMaterial(options)
    })
    const ink=active?0xb54d13:muted?0x9aa8aa:style==='materials'?0x465452:0x263f44
    const line=material('line'+ink,()=>new T.LineBasicMaterial({color:ink,transparent:true,opacity:active?1:muted?.27:.76}))
    const [u,v,z]=body.axes
    const matrix=new T.Matrix4().makeBasis(vector(u),vector(z),vector(v))
    if(!node.outline)matrix.scale(vector(body.size))
    matrix.setPosition(vector(node.outline?body.origin:center(body)))
    if(!node.outline&&(!node.shape||node.shape==='box')&&opacity===1&&matrix.determinant()>0){
      batches.add(node.id,matrix,skin,line)
      return
    }
    let mesh=objects.get(node.id)
    if(!mesh){
      const geometry=node.outline?polygon(node.outline.map(([x,y])=>[x,y,0]),node.outline):shapes[node.shape??'box']
      mesh=new T.Mesh(geometry,skin)
      mesh.add(new T.LineSegments(outline(geometry),line))
      mesh.name=node.id
      mesh.matrixAutoUpdate=false
      objects.set(node.id,mesh)
      group.add(mesh)
    }
    mesh.material=skin
    ;(mesh.children[0] as T.LineSegments).material=line
    mesh.matrix.copy(matrix)
    mesh.matrixWorldNeedsUpdate=true
    mesh.visible=true
  }
  function cap({body,node,active}:Instance,normal:Vec3,offset:number,key:string,span:number,style:Style,flatCut=false){
    if(node.outline||node.reference)return
    const points=section(body,normal,offset)
    if(points.length<3)return
    const drop=normal.map(Math.abs).indexOf(Math.max(...normal.map(Math.abs)))
    const flat:Vec2[]=points.map(p=>[p[(drop+1)%3],p[(drop+2)%3]])
    const geometry=polygon(points,flat)
    geometry.setAttribute('uv',new T.Float32BufferAttribute(flat.flat().map(n=>n*height/(span*11)),2))
    const color=active?0xf3a560:node.color??0xb4c8c8
    const surface=style==='drawing'&&!active?grid:material('cap'+color,()=>new T.MeshBasicMaterial({color,side:T.DoubleSide}))
    const mesh=new T.Mesh(geometry,surface)
    mesh.name=node.id
    if(flatCut){
      const stroke=material('section-edge',()=>new T.LineBasicMaterial({color:0x25454a,depthTest:false}))
      const line=new T.LineLoop(new T.BufferGeometry().setFromPoints(points.map(vector)),stroke)
      line.renderOrder=1
      mesh.add(line)
    }
    group.add(mesh)
    caps.set(key+node.id,mesh)
  }
  function clearCaps(){
    for(const mesh of caps.values()){
      for(const line of mesh.children)if(line instanceof T.LineLoop)line.geometry.dispose()
      mesh.geometry.dispose()
      group.remove(mesh)
    }
    caps.clear()
  }
  function reset(){
    previous=undefined
    batches.reset()
    setRegion()
    clearCaps()
    extra.clear()
    overlay.clear()
    group.clear()
    for(const mesh of objects.values())if(!Object.values(shapes).some(shape=>shape===mesh.geometry))mesh.geometry.dispose()
    for(const geometry of edges.values())geometry.dispose()
    for(const mat of materials.values())mat.dispose()
    edges.clear();materials.clear();objects.clear()
  }
  function resize(w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(globalThis.devicePixelRatio||1,2)){
    width=Math.max(1,w);height=Math.max(1,h)
    if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio)
    renderer.setSize(width,height,false)
  }
  function position(view:Camera,depth:number){
    const {span,eye,up,target}=view,aspect=width/height
    const distance=view.projection==='perspective'?span/(2*Math.tan(Math.PI/9)):depth+span
    const near=view.projection==='perspective'?Math.max(.1,distance/10000):.1,far=distance+2*depth+span
    if(view.projection==='orthographic'){
      Object.assign(ortho,{left:-span*aspect/2,right:span*aspect/2,bottom:-span/2,top:span/2,near,far})
      ortho.updateProjectionMatrix()
      camera=ortho
    }else{
      Object.assign(perspective,{aspect,near,far})
      perspective.updateProjectionMatrix()
      camera=perspective
    }
    camera.up.copy(vector(up))
    camera.position.copy(vector(add(target,scale(eye,distance))))
    camera.lookAt(vector(target))
    camera.updateMatrixWorld()
  }
  function draw(items:Instance[],view:Camera,style:Style,depth:number,cut?:Cut,preview?:Preview){
    if(lost)return
    position(view,depth)
    group.visible=!preview
    overlay.visible=!preview
    extra.visible=!!preview
    if(preview&&extra.children[0]!==preview.object){
      extra.clear()
      extra.add(preview.object)
      extra.scale.setScalar(preview.scale)
    }else if(!preview&&extra.children.length)extra.clear()
    if(previous!==items){
      previous=items
      clearCaps()
      batches.start()
      const normal=cut&&!preview?cutNormal(cut):undefined
      if(normal&&cut){
        // Компенсация погрешности float32 после переноса плоскости в систему камеры.
        const delta=Math.max(.05,(depth+view.span)*2**-21)
        renderer.clippingPlanes=[plane(normal,cut.min-delta),plane(scale(normal,-1),-cut.max-delta)]
      }else renderer.clippingPlanes=[]
      for(const mesh of objects.values())mesh.visible=false
      if(!preview)for(const item of items){
        const {body,node}=item
        if(normal&&cut&&cut.min<cut.max&&style!=='drawing'&&!node.outline&&!node.reference&&(!node.shape||node.shape==='box')){
          const i=body.axes.findIndex(a=>Math.abs(dot(a,normal))===1)
          if(i>=0){
            const sign=dot(body.axes[i],normal)
            const start=dot(body.origin,normal)
            const lo=Math.max(0,(sign>0?cut.min-start:start-cut.max)),hi=Math.min(body.size[i],sign>0?cut.max-start:start-cut.min)
            const size:Vec3=[...body.size]
            size[i]=hi-lo
            paint({...item,body:{...body,origin:add(body.origin,scale(body.axes[i],lo)),size}},style)
            continue
          }
        }
        paint(item,style)
        if(!normal||!cut||style==='wireframe')continue
        const c=dot(center(body),normal)
        const r=radius(body,normal)
        if(c-r<cut.max&&c+r>cut.max)cap(item,normal,cut.max,'+',view.span,style,cut.min===cut.max)
        if(c-r<cut.min&&c+r>cut.min&&cut.min!==cut.max)cap(item,normal,cut.min,'-',view.span,style)
      }
      batches.flush()
    }
    renderer.render(scene,camera)
  }
  function project(point:Vec3):Vec2{
    const p=vector(point).project(camera)
    return [(p.x+1)*width/2,(1-p.y)*height/2]
  }
  function cast(x:number,y:number){
    ray.setFromCamera(new T.Vector2(2*x/width-1,1-2*y/height),camera)
    return ray
  }
  function pickOverlay(x:number,y:number,radius=0){
    if(!overlay.children.length||!overlay.visible)return
    const meshes:T.Mesh[]=[]
    overlay.traverseVisible(item=>{if(item instanceof T.Mesh)meshes.push(item)})
    function hit(u:number,v:number){
      const found=cast(u,v).intersectObjects(meshes,false)
        .find(h=>renderer.clippingPlanes.every(p=>p.distanceToPoint(h.point)>=-1e-5))
      for(let obj=found?.object;obj&&obj!==overlay;obj=obj.parent??undefined){
        if(typeof obj.userData.pickId==='string')return obj.userData.pickId as string
      }
    }
    const direct=hit(x,y)
    if(direct||!radius)return direct
    for(const r of [radius/2,radius])for(const [dx,dy] of [[r,0],[-r,0],[0,r],[0,-r]]){
      const candidate=hit(x+dx,y+dy)
      if(candidate)return candidate
    }
  }
  function setOverlay(value?:SceneOverlay){
    overlay.clear()
    if(value)overlay.add(value.object)
  }
  function pick(x:number,y:number){
    if(!group.visible)return
    const hit=cast(x,y).intersectObjects(group.children.filter(o=>o.visible&&o instanceof T.Mesh),false)
      .find(h=>h.object.visible&&(!region||contains(region,[h.point.x,h.point.z]))&&renderer.clippingPlanes.every(p=>p.distanceToPoint(h.point)>=-1e-5))
    if(hit){
      const id=batches.pick(hit)
      if(id)return {id,point:world(hit.point.toArray())}
    }
  }
  function unproject(x:number,y:number,z=0){
    const p=cast(x,y).ray.intersectPlane(plane([0,0,1],z),new T.Vector3())
    if(p)return world(p.toArray())
  }
  function onLost(event:Event){event.preventDefault();lost=true;context(true)}
  function onRestored(){lost=false;context(false)}
  canvas.addEventListener('webglcontextlost',onLost)
  canvas.addEventListener('webglcontextrestored',onRestored)
  resize()
  return {draw,reset,resize,project,pick,pickOverlay,setOverlay,unproject,setRegion,get width(){return width},get height(){return height},
    dispose(releaseContext=false){
      canvas.removeEventListener('webglcontextlost',onLost)
      canvas.removeEventListener('webglcontextrestored',onRestored)
      reset()
      for(const geometry of Object.values(shapes))geometry.dispose()
      batches.dispose();pattern.dispose();grid.dispose();renderer.dispose()
      if(releaseContext&&!lost)renderer.forceContextLoss()
    }}
}
