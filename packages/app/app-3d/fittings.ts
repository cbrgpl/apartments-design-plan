import type {Layout} from '../../shared/walk'
import * as T from 'three'
import {register,forward,type Control} from './interaction'
import {hinge} from './kitchen-state'

type Models=Map<string,T.Group>
const V=T.Vector3
function box(parent:T.Object3D,w:number,h:number,d:number,x:number,y:number,z:number,color=0xe4d5bf,glass=false){
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({
    color,roughness:glass?.16:.67,transparent:glass,opacity:glass?.14:1,depthWrite:!glass
  }))
  mesh.position.set(x,y,z)
  mesh.castShadow=!glass
  mesh.receiveShadow=true
  parent.add(mesh)
  return mesh
}

function sash(group:T.Object3D,w:number,h:number,x:number,y:number){
  const pane=new T.Group()
  group.add(pane)
  pane.position.set(x,y,0)
  for(const side of [-1,1]){
    box(pane,.026,h,.034,side*(w-.026)/2,0,0,0xeee9df)
    box(pane,w-.052,.026,.034,0,side*(h-.026)/2,0,0xeee9df)
  }
  box(pane,w-.052,h-.052,.005,0,0,0,0xbde1ec,true)
  return pane
}
export function addDoors(controls:Control[],layout:Layout){
  // Полотна добавляются после построения статической сетки проходов.
  const doors=new T.Group()
  const leaves:T.Group[]=[]
  function door(id:string,name:string,room:number,x:number,z:number,yaw:number,w:number,dir:number,glass=false){
    const frame=new T.Group()
    doors.add(frame)
    frame.position.set(x,0,z)
    frame.rotation.y=yaw*Math.PI/180
    const leaf=new T.Group()
    frame.add(leaf)
    leaves.push(leaf)
    const h=glass?1.978:2.079,y=glass?1.05:1.052
    if(glass)sash(leaf,w,h,w*dir/2,y)
    else{
      box(leaf,w,h,.036,w*dir/2,y,0)
      for(const s of [-1,1]){
        box(leaf,w-.12,.009,.003,w*dir/2,1.65,s*.019,0xab8e6c)
        box(leaf,.038,.116,.025,(w-.07)*dir,1,s*.029,0x524b40)
        box(leaf,.126,.02,.025,(w-.12)*dir,1.025,s*.049,0x373432)
      }
    }
    if(glass)box(leaf,.026,.14,.072,(w-.06)*dir,1,.014,0x574c3e)
    register(controls,id,name,room,leaf,forward(frame),n=>{leaf.rotation.y=-dir*n*Math.PI/2},'door')
  }
  for(const args of layout.doors??[])door(...args)
  return {doors,leaves}
}

export function addWindows(models:Models,controls:Control[],layout:Layout,rows:Rows){
  for(const {model,key,width:w,height,y,gap,handle,angle} of layout.windows??[]){
    const window=models.get(model)!,{name,room}=rows.get(model)!
    for(const sign of [-1,1]){
      const pane=sash(window,w,height,sign*(w/2+gap),y)
      const handles=window.children[0].children.filter(o=>o.userData.name?.startsWith(handle)&&Math.sign(o.position.x)===sign)
      const joint=hinge(window,[pane,...handles],new V(sign*(w+gap),y,0))
      register(controls,key+'-'+sign,name,room,joint,forward(window),n=>{joint.rotation.y=sign*n*angle})
    }
  }
  for(const {model,key,pivot,axis,stretch} of layout.shades??[]){
    const shade=models.get(model)!,{name,room}=rows.get(model)!
    const anchor=new V()
    anchor[axis]=pivot??new T.Box3().setFromObject(shade,true).max.y-shade.position.y
    const joint=hinge(shade,[shade.children[0]],anchor)
    register(controls,key,name,room,joint,forward(shade),n=>{joint.scale[axis]=1+stretch*n},'shade')
  }
  const sliding=layout.glazing
  if(!sliding)return
  const glazing=models.get(sliding.model)!,{name,room}=rows.get(sliding.model)!
  glazing.children[0].children[0].removeFromParent()
  for(const [i,{x,key}] of sliding.panes.entries()){
    const pane=sash(glazing,sliding.width,sliding.height,x,sliding.y)
    pane.position.z=i*sliding.spacing
    if(key)register(controls,key,name,room,pane,forward(glazing),n=>{pane.position.x=x*(1-n)})
  }
}

type Rows=Map<string,{name:string,room:number}>
export function addFittings(models:Models,rows:Rows,list:Control[],layout:Layout){
  for(const change of layout.replacements??[]){
    const group=models.get(change.model)!.children[0]
    for(const child of group.children.slice(change.keep))child.removeFromParent()
    for(const args of change.boxes)box(group,...args)
    for(const part of change.groups){
      const leaf=new T.Group()
      leaf.userData.name=part.name
      group.add(leaf)
      for(const args of part.boxes)box(leaf,...args)
    }
  }
  const lamps=(layout.lamps??[]).map(({model:id,offset,materials})=>{
    const model=models.get(id)!,{room,name}=rows.get(id)!
    const lamp={node:model,on:false,offset}
    register(list,id,name,room,model,forward(model),n=>{
      lamp.on=n>.5
      model.traverse(o=>{
        if(o instanceof T.Mesh&&materials.includes(o.material.name)){
          o.material.emissive.set(0xffdfac)
          o.material.emissiveIntensity=lamp.on?2:0
        }
      })
    },'toggle')
    return lamp
  })
  for(const {model:id,panel,color} of layout.screens??[]){
    const model=models.get(id)!,{room,name}=rows.get(id)!
    const screen=model.children[0].children.find(o=>o.userData.name===panel)
    if(!(screen instanceof T.Mesh))throw Error(id+' · '+panel)
    register(list,id,name,room,model,forward(model),n=>{
      screen.material.emissive.set(color)
      screen.material.emissiveIntensity=n*.85
    },'toggle')
  }
  for(const {model,key,name,travel,boxes} of layout.extensions??[]){
    const node=models.get(model)!,extend=new T.Group()
    node.add(extend)
    for(const args of boxes)box(extend,...args)
    register(list,key,name,rows.get(model)!.room,node,forward(node),n=>{
      extend.visible=n>0
      extend.scale.z=Math.max(.0001,n)
      extend.position.z=travel*(1-n)
    },'extension')
    extend.visible=false
  }
  return lamps
}
