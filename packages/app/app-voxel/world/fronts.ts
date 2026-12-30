import * as T from 'three'
import type {VoxelProject} from './project'
import {finish} from './blocks'
import {cell,width,plane,ix,iy,iz} from './coordinates'
import {fixturePoint,type apartmentFixtures,type Fixture,type Front} from './fixtures'
import {furnishRoom} from './rooms'
import type {litVoxels} from './lighting'
import type {voxelize} from './world'


// Все подвижные детали собраны в одну сетку. Петля, короб и ручка движутся вместе.
export function createFronts(scene:T.Scene,fixtures:ReturnType<typeof apartmentFixtures>,{board06,runner06,basketInset06}:VoxelProject['voxelPlan']){
  const panels:{
    f:Front,root:T.Object3D,joint:T.Object3D,side?:T.Object3D,slot?:T.Mesh,
    sign:number,h:number,start:number,end:number,value?:number,target?:number,from:number,at:number
  }[]=[]
  const pieces:{part:T.Object3D,color:number}[]=[],byPiece:Fixture[]=[],glass:T.Mesh[]=[]
  const slotGeometry=new T.BoxGeometry()
  const slotMaterial=new T.MeshBasicMaterial()
  const brass=0xdba75d,iron=0x444450,ink=0x202333,wood=0xd7ad78
  const axes={'-z':[0,1],'+z':[Math.PI,-1],'-x':[Math.PI/2,-1],'+x':[-Math.PI/2,1]}
  for(const f of fixtures.list){
    const {unit,type,right,box}=f
    const [rotation,sign]=axes[unit.face]
    const root=new T.Object3D(),joint=new T.Object3D()
    const w=f.size??(unit.face.endsWith('z')?box[3]-box[0]:box[4]-box[1])
    const h=box[5]-box[2]
    const pivot=type==='door' && right?w:0
    const hinge=type==='switch'?h/2:type==='oven'?100:0
    const [x,z,y]=fixturePoint({face:unit.face,box:unit.box??box},(f.u||0)+pivot,box[2]+hinge,0)
    root.position.set((x+500)/cell,(y+250)/cell,(z+3800)/cell)
    root.rotation.y=rotation
    root.scale.setScalar(1/cell)
    root.add(joint)
    let side:T.Object3D|undefined
    const start=pieces.length
    function block(a:number,b:number,c:number,A:number,B:number,C:number,color:number,fixed:boolean|T.Object3D=false){
      if(A<=a || B<=b || C<=c)return
      const part=new T.Object3D()
      part.position.set(sign*((a+A)/2-pivot),(b+B)/2-hinge,(c+C)/2)
      part.scale.set(A-a,B-b,C-c)
      const parent=fixed===true?root:fixed||joint
      parent.add(part)
      pieces.push({part,color})
      byPiece.push(f)
    }
    if(f.pieces){
      for(const {box:[a,b,c,A,B,C],color} of f.pieces)block(a-x,c-y,b-z,A-x,C-y,B-z,color)
    }else if(type==='rollout'){
      const depth=box[4]-box[1]
      block(0,14,0,w,30,depth,iron)
      for(const a of [30,w-60])for(const b of [30,depth-70])block(a,0,b,a+30,14,b+40,ink)
      furnishRoom({id:8,kind:'sphere',bounds:f.tray.box,color:f.tray.color,light:()=>{},add:([a,b,c,A,B,C],tint)=>{
        // Вход должен оставаться перед оболочкой, без совпадающих граней.
        block(a-x,c,b-z-(tint===finish.ink?3:0),A-x,C,B-z,tint)
      }})
    }else if(type==='partition'){
      side=new T.Object3D()
      root.add(side)
      const pane=(parent:T.Object3D,x:number,z:number,w:number,d:number)=>{
        const panel=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({
          color:0x9acde4,transparent:true,opacity:.13,depthWrite:false
        }))
        panel.position.set(x,h/2,z)
        panel.userData={id:f.id}
        parent.add(panel)
        glass.push(panel)
      }
      pane(joint,200,12,400,24)
      pane(side,-12,225,24,400)
      for(const a of [0,380]){
        block(a,0,0,a+20,h,25,iron)
        block(-25,0,25+a,0,h,45+a,iron,side)
      }
      block(100,750,-30,150,1100,0,brass)
      block(-55,750,125,-25,1100,175,brass,side)
      scene.add(root)
    }else if(type==='switch'){
      block(0,0,4,w,h,40,iron,true)
      block(8,8,0,w-8,h-8,12,0xe6d3aa,true)
      block(21,22,-15,w-21,h-22,5,0xfff1c9)
      block(w/2-18,h-48,-21,w/2+18,h-36,-15,0xe89744)
    }else if(type==='dish'){
      block(0,0,0,w,500,50,0x509389)
      block(0,500,0,w,600,50,0x9ca9ac)
      block(100,500,-42,w-100,550,0,brass)
    }else if(type==='oven'||unit.id==='microwave'){
      const oven=type==='oven',top=oven?hinge+f.travel:h
      if(oven){
        block(4,4,0,w-4,hinge,45,ink,true)
        block(4,top,0,w-4,h-4,45,iron,true)
      }
      block(4,hinge+4,0,w-4,top-4,45,iron)
      block(34,hinge+46,-10,w-34,top-132,0,ink)
      block(65,hinge+70,-15,w-65,top-165,-10,0x4b404b)
      block(72,top-131,-42,w-72,top-95,0,0xb8b7b3)
      block(w/2-48,h-78,-7,w/2+48,h-47,0,0xffc966,oven)
      for(const u of [55,w-105])block(u,h-80,-25,u+50,h-35,0,0x949198,oven)
    }else if(type==='drawer' || type==='slide' || type==='door'){
      const {unit}=f
      const slide=type==='slide' && right?-41:0
      block(2,2,slide+6,w-2,h-2,slide+40,0x4a3935)
      block(7,8,slide,w-7,h-8,slide+6,unit.color)
      const vertical=type!=='drawer' && (h>1100 || unit.room!==4)
      if(vertical){
        const a=right?38:w-76,b=Math.max(56,Math.min(h-175,980-f.base))
        block(a,b,slide-36,a+38,b+135,slide,brass)
      }else{
        const b=type==='drawer'||unit.id==='fridge'?h-55:40
        block(w*.17,b-8,-15,w*.83,b+36,0,iron)
        block(w*.19,b,-39,w*.81,b+28,-15,brass)
      }
      if(unit.id==='fridge' && f.base>0){
        for(const [a,b,color] of [[100,850,0xf1c560],[190,725,0x80a9ae],[120,610,0xd46846]])
          block(a,b,-18,a+85,b+85,0,color)
      }
      if(unit.id==='mirror')block(15,16,-6,w-15,h-16,0,0x99bfd4)
      if(unit.id==='cargo'){
        for(const base of [140,560]){
          block(basketInset06,base,40,w-basketInset06,base+40,480,iron)
          for(let i=0;i<3;i++)block(100,base+40,80+i*110,200,base+210,160+i*110,i===1?iron:0x89b8c3)
        }
      }else if(type==='drawer'){
        const d=unit.depth-50
        const low=unit.box[2]===f.base && unit.box[5]-f.base>150?52:6
        const top=h-(unit.box[5]===f.top?52:7)
        const rim=Math.min(top-4,low+110)
        const inset=unit.id==='vacuum'?52:unit.id==='shoes'?runner06:
          (unit.room===4?18:unit.id==='vanity'?20:board06)+runner06
        block(inset,low,40,w-inset,low+board06,d,wood)
        for(const a of [inset,w-inset-board06])block(a,low+board06,40,a+board06,rim,d,wood)
        block(inset+board06,low+board06,d-board06,w-inset-board06,rim,d,wood)
        if(unit.id==='vacuum'){
          block(74,low+15,80,w-74,low+105,d,iron)
          block(115,low+105,130,w-115,top-120,185,0xadb3b5)
          block(85,top-420,90,w-85,top-200,210,0x38857e)
        }else if(f.id==='cookware-3-1'){
          for(let x=105;x<w-70;x+=80){
            block(x+22,low+15,55,x+32,low+60,d-40,wood)
            block(x-12,low+15,85,x+12,low+38,225,ink)
            block(x-8,low+15,225,x+8,low+30,295,0xc6d4db)
            block(x-21,low+15,295,x+21,low+34,d-90,0xa7bac7)
          }
        }else if(unit.id==='cookware'){
          for(const x of [185,405]){
            const y=low+15,b=y+(f.base?115:55)
            block(x-92,y,110,x+92,b,285,iron)
            block(x-74,b,128,x+74,b+10,267,ink)
            block(x-17,b-26,280,x+17,b,d-25,0x8b5941)
          }
        }else{
          const count=Math.max(1,Math.floor((w-140)/105))
          const step=(w-140)/count
          for(let i=0;i<count;i++){
            const a=75+i*step
            const height=Math.min(top-2,low+38+i%3*23)
            block(a,low+15,65,a+step-10,height,d-35,[0x478480,0xd0744e,0xeee1c4,iron][i%4])
            block(a+7,height,82,a+step-16,Math.min(height+10,top),d-60,0xe6c182)
          }
        }
      }
    }
    // Когда ящик выдвинут, одно нажатие в освободившемся проёме задвигает его.
    let slot
    if(type==='drawer'){
      slot=new T.Mesh(slotGeometry,slotMaterial)
      slot.scale.set((box[3]-box[0])/cell,h/cell,(box[4]-box[1])/cell)
      slot.position.set((box[0]+box[3]+1000)/(2*cell),(box[2]+box[5]+500)/(2*cell),(box[1]+box[4]+7600)/(2*cell))
      slot.userData={id:f.id}
      slot.updateMatrixWorld()
    }
    panels.push({f,root,joint,side,slot,sign,h,start,end:pieces.length,from:0,at:0})
  }

  const shader=new T.ShaderMaterial({
    uniforms:{highlight:{value:[-1,-1]},dark:{value:new Float32Array(12)},room:{value:0},cut:{value:100}},
    vertexShader:`
      varying vec3 tint,world;
      uniform vec2 highlight;
      uniform float dark[12];
      uniform float room;
      attribute float zone;
      void main(){
        vec4 pos=instanceMatrix*vec4(position,1.);
        if(room>0. && room!=zone){gl_Position=vec4(2.,2.,2.,1.);return;}
        world=pos.xyz;
        vec3 n=normalize(mat3(instanceMatrix)*normal);
        float key=max(0.,dot(n,normalize(vec3(.38,.8,-.52))));
        float fill=max(0.,dot(n,normalize(vec3(-.5,.75,.48))));
        vec3 light=vec3(.39,.34,.46)+vec3(.48,.36,.28)*key+vec3(.2,.25,.39)*fill;
        light*=1.-.54*dark[int(zone)];
        if(zone==4. && pos.y<34.)light+=vec3(.17,.09,.04)*(1.-dark[5]);
        float index=float(gl_InstanceID);
        tint=instanceColor*light;
        if(index>=highlight.x && index<highlight.y)tint+=vec3(.15,.09,.035);
        gl_Position=projectionMatrix*modelViewMatrix*pos;
      }`,
    fragmentShader:`
      varying vec3 tint,world;
      uniform float cut;
      void main(){
        if(world.y>cut)discard;
        vec3 p=floor(world+.001);
        float noise=fract(dot(p,vec3(.17,.31,.43))+p.x*p.z*.037);
        float grain=fract(dot(floor(world*4.),vec3(.17,.39,.61)));
        vec3 rgb=tint*(.91+.14*noise+.05*grain);
        // Не даём светлой керамике и дереву светиться в проходе ореолов.
        vec3 bright=max(vec3(0.),rgb-.55);
        gl_FragColor=vec4(rgb-bright+bright/(1.+3.*bright),1.);
      }`
  })
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),shader,pieces.length+fixtures.fixedPanels.length)
  mesh.frustumCulled=false
  pieces.forEach(({color},i)=>mesh.setColorAt(i,new T.Color(color).convertLinearToSRGB()))
  const zones=byPiece.map(f=>f.unit.room),matrix=mesh.matrix.clone()
  for(const {box:[x,z,y,X,Z,Y],color,room} of fixtures.fixedPanels){
    const i=zones.length
    mesh.setMatrixAt(i,matrix.makeScale((X-x)/cell,(Y-y)/cell,(Z-z)/cell)
      .setPosition(((X+x)/2+500)/cell,((Y+y)/2+250)/cell,((Z+z)/2+3800)/cell))
    mesh.setColorAt(i,new T.Color(color).convertLinearToSRGB())
    zones.push(room)
  }
  mesh.geometry.setAttribute('zone',new T.InstancedBufferAttribute(Float32Array.from(zones),1))
  scene.add(mesh)
  function update(now:number,state:Record<string,boolean>,model:ReturnType<typeof litVoxels>,layer='inside',room=0){
    shader.uniforms.dark.value=model.material.uniforms.off.value
    shader.uniforms.room.value=layer==='inside'?0:room
    shader.uniforms.cut.value=layer==='cut'?iy(1280):100
    for(const panel of glass)panel.visible=layer==='inside'
    for(let i=1;i<=4;i++)model.material.uniforms.screens.value[i]=state['screen-'+i]?0:1
    let changed=false,moving=false
    for(const p of panels){
      const {f,joint,sign}=p
      const next=Number(state[f.id])
      if(f.type==='switch')model.userData.setLight(f.id,!!next)
      if(p.value===next && p.target===next)continue
      if(p.value===undefined || f.type==='switch')p.value=next
      if(p.target!==next){p.target=next;p.from=p.value;p.at=now}
      const t=Math.min(1,(now-p.at)/260)
      p.value=p.from+(next-p.from)*t*t*(3-2*t)
      const k=p.value
      if(t<1 && k!==next)moving=true
      if(f.type==='drawer'||f.type==='rollout')joint.position.z=-k*f.travel
      if(f.type==='partition' && p.side){joint.position.x=k*400;p.side.position.z=k*400}
      if(f.type==='slide')joint.position.x=(f.right?-1:1)*sign*k*(f.pieces?f.travel:f.size-65)
      if(f.type==='door')joint.rotation.y=(f.right?-1:1)*sign*k*Math.PI/2
      if(f.type==='oven'||f.type==='dish')joint.rotation.x=-k*Math.PI/2
      if(f.type==='switch')joint.rotation.x=(k-.5)*.29
      p.root.updateMatrixWorld()
      for(let i=p.start;i<p.end;i++)mesh.setMatrixAt(i,pieces[i].part.matrixWorld)
      changed=true
    }
    if(changed){mesh.instanceMatrix.needsUpdate=true;mesh.boundingSphere=null}
    return moving
  }
  const ray=new T.Raycaster()
  ray.far=3100/cell
  function pick(eye:T.Camera,grid:Uint32Array,x:number,y:number,targets:ReturnType<typeof voxelize>['targets']=[]){
    ray.setFromCamera(new T.Vector2(x,y),eye)
    const shapes=[mesh,...glass]
    for(const p of panels)if(p.slot && p.value && p.value>0)shapes.push(p.slot)
    const hit=ray.intersectObjects(shapes,false)[0]
    // Останавливаем луч на первом непрозрачном вокселе, в том числе на стенах.
    const {origin:a,direction:b}=ray.ray
    const end=hit?hit.distance-.05:ray.far
    for(let t=0;t<end;t+=.2){
      const i=Math.floor(a.x+t*b.x),j=Math.floor(a.y+t*b.y),k=Math.floor(a.z+t*b.z)
      if(grid[j*plane+k*width+i]){
        return targets.find(({box:[x,z,y,X,Z,Y]})=>i>=x && i<X && k>=z && k<Z && j>=y && j<Y)
      }
    }
    if(!hit)return
    if(hit.object===mesh)return hit.instanceId===undefined?undefined:byPiece[hit.instanceId]
    const {id}=hit.object.userData
    if(typeof id==='string')return {id}
  }
  function highlight(f:Fixture|undefined,model:ReturnType<typeof litVoxels>){
    const p=panels.find(p=>p.f.id===f?.id)
    shader.uniforms.highlight.value=p?[p.start,p.end]:[-1,-1]
    const {low,high}=model.material.uniforms
    if(!f || p){high.value.copy(low.value);return}
    const [x,z,y,X,Z,Y]=f.box
    low.value.set(ix(x)-1,iy(y)-1,iz(z)-1)
    high.value.set(ix(X)+1,iy(Y)+1,iz(Z)+1)
  }
  function anchors(f:Fixture){
    const panel=panels.find(p=>p.f.id===f?.id)
    if(!panel)return []
    const points=pieces.slice(panel.start,panel.end).sort((a,b)=>b.part.scale.lengthSq()-a.part.scale.lengthSq())
      .map(({part})=>part.getWorldPosition(new T.Vector3()))
    if(f.type==='slide' && panel.value && !f.right){
      points.unshift(panel.joint.localToWorld(new T.Vector3(30*panel.sign,panel.h/2,0)))
    }
    return points
  }
  return {update,pick,highlight,anchors}
}
