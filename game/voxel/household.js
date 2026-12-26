'use strict'

// Подвижные предметы отделены от запечённых граней, освещение квартиры не пересчитывается на каждом шаге.
function createHousehold(scene){
  const resident=createResident()
  const daily=createDailyProps(scene)
  const kitchen=new T.Object3D(),door=new T.Object3D(),meal=new T.Object3D(),pot=new T.Object3D()
  const crumb=new T.Object3D(),plate=new T.Object3D()
  const cube=new T.BoxGeometry()
  const paint=new T.ShaderMaterial({
    uniforms:{exposure:{value:1}},
    vertexShader:`
      varying vec3 colorAt;
      void main(){
        vec3 n=normalize(normalMatrix*normal);
        colorAt=instanceColor*(.78+.22*dot(n,normalize(vec3(-.3,.75,.55))));
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform float exposure;varying vec3 colorAt;void main(){gl_FragColor=vec4(colorAt*exposure,1.);}`
  })
  function blocks(group,pieces){
    const result=new T.InstancedMesh(cube,paint,pieces.length)
    const part=new T.Object3D()
    pieces.forEach(([x,y,z,w,h,d,color],i)=>{
      part.scale.set(w,h,d);part.position.set(x,y,z)
      part.updateMatrix()
      result.setMatrixAt(i,part.matrix)
      result.setColorAt(i,new T.Color(color).convertLinearToSRGB())
    })
    group.add(result)
    return result
  }
  function place(o,x,z,y){
    o.position.set((x+500)/cell,(y+250)/cell,(z+3800)/cell)
  }
  blocks(door,[
    [0,5,.5,12,10,1,0x509389],[0,11,.5,12,2,1,0x9ca9ac],[0,10.5,-.45,8,1,1,0xf3b766]
  ])
  place(door,4050,3350,250)
  const dishes={}
  dishes.omelet=blocks(meal,[
    [0,.55,0,4,1.1,4,0xd07529],[0,1.45,0,3,.8,3,0xf6bc4d],[-.7,2,.6,1,.5,1,0x87b552],[.6,2,-.5,1,.5,1,0xd13821]
  ])
  dishes.pasta=blocks(meal,[
    [0,.48,0,4,.96,4,0xdc7a40],...[0,1,2,3].map(i=>[i-1.5,1.3,(i%2-.5)*.6,.8,.8,3.4,0xffcc60]),
    [.6,1.97,0,2.6,.6,1.4,0xb6492d],[-1,1.9,1,.75,.6,.8,0x7dbc49]
  ])
  dishes.salad=blocks(meal,[
    [0,.5,0,4.4,1,4.4,0x82bb45],[-1,1.3,.7,1.8,1.1,2,0xd5523b],[1.1,1.2,-1.1,1.6,.9,1.6,0x4a9f4a],
    [1.2,1.35,1.1,1.5,1.1,1.4,0xe5cd6a],[-.9,1.5,-1.2,1.8,1,1.3,0xc1e26b],[.3,2,.2,1.2,.8,1.2,0xe66748]
  ])
  dishes.porridge=blocks(meal,[
    [0,.7,0,4.2,1.4,4.2,0x4a9d99],[0,1.5,0,3.6,.3,3.6,0xf4dfb4],[.5,1.85,0,1.1,.45,1.1,0xffc95a]
  ])
  blocks(plate,[[0,-.5,0,6,1,4,0xffefc9],[0,-.5,0,4,1,6,0xffefc9]])
  blocks(crumb,[[.6,.12,-.7,1,.24,.8,0xa95829],[-1,.1,.4,.8,.2,.7,0x8e4228],[1.2,.1,1,.5,.2,.5,0x99794a]])
  plate.add(meal,crumb)
  blocks(pot,[
    [0,1.5,0,4,3,4,0xcf5732],[0,2,0,6,.8,1,0x3c3544],[0,3.25,0,4.3,.5,4.3,0xffaf50],[0,3.9,0,1.5,.8,1.5,0x463445]
  ])
  place(pot,3300,3550,1000)
  kitchen.add(door,plate,pot)

  const dots=new T.InstancedMesh(cube,new T.MeshBasicMaterial({color:0xffb739}),100)
  dots.renderOrder=2
  dots.frustumCulled=false
  const item=new T.Object3D()
  item.scale.set(1.25,.36,1.25)
  function route(s){
    let a=s.person,used=0
    for(const b of s.path){
      const dx=b.x-a.x,dz=b.z-a.z,dist=Math.hypot(dx,dz)
      for(let d=dist;d>0 && used<100;d-=200){
        if(Math.hypot(a.x+dx*d/dist-s.person.x,a.z+dz*d/dist-s.person.z)<240)continue
        place(item,a.x+dx*d/dist,a.z+dz*d/dist,70)
        item.updateMatrix()
        dots.setMatrixAt(used++,item.matrix)
      }
      a=b
    }
    dots.count=used
    dots.instanceMatrix.needsUpdate=true
  }
  scene.add(resident.root,kitchen,dots)
  function update(s,visible,room,inside,seconds,seat,walking){
    daily.update(s,inside,seconds)
    const {person,action,phase,items}=s
    const doing=phase==='doing'
    if(seat)place(resident.root,...seat)
    else place(resident.root,person.x,person.z,0)
    resident.root.visible=visible
    resident.root.rotation.y=person.angle
    const carrying=visible && person.carrying
    const pose=s.place==='fridge'?'fridge':s.place==='sofa'?'rest':s.place==='wc'?'work':
      s.place==='table' && action==='coffee'?'eat':action==='project'?'work':
      ['clean','laundry','hang','fold','litter','wipe','feed','plants'].includes(action)?'cook':
      ['shower','drink','handwash'].includes(action)?'wash':action
    if(visible)resident.update({phase:walking?'walking':phase,action:pose,
      distance:person.distance,elapsed:seconds,carrying,firstPerson:inside})
    kitchen.visible=inside || !room || room===4
    door.visible=!inside
    paint.uniforms.exposure.value=inside ? .69 : 1
    door.rotation.x=items.door?-Math.PI/2:0
    plate.visible=!items.cycle
    if(carrying==='dirty' || carrying==='meal'){
      plate.position.copy(resident.root.position)
      plate.position.y+=phase==='walking'?18.7:19.9
      plate.position.x+=Math.sin(person.angle)*5.8
      plate.position.z+=Math.cos(person.angle)*5.8
    }else place(plate,4500,1300,950)
    meal.visible=items.meal || carrying==='meal'
    for(const [id,mesh] of Object.entries(dishes))mesh.visible=id===(s.house.meal||s.recipe)
    pot.visible=action==='cook' && doing && s.place==='stove'
    crumb.visible=items.dirty
    dots.visible=visible && !inside && phase==='walking'
    if(dots.visible)route(s)
  }
  return {update,targets:daily.targets}
}
