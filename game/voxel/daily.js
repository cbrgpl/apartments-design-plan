'use strict'

function createDailyProps(scene){
  const root=new T.Object3D(),cube=new T.BoxGeometry(),block=new T.Object3D()
  root.position.set(500/cell,250/cell,3800/cell)
  root.scale.setScalar(1/cell)
  root.visible=false
  scene.add(root)
  const paint=new T.ShaderMaterial({
    vertexShader:`
      varying vec3 tint;
      void main(){
        vec3 n=normalize(mat3(modelMatrix)*normal);
        tint=instanceColor*(.69+.24*dot(n,normalize(vec3(-.3,.85,.4))));
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.);}`
  })
  // Привязка к плану в мм. У каждой детали задан центр основания, ширина, глубина и высота.
  function prop(x,z,y,pieces){
    const mesh=new T.InstancedMesh(cube,paint,pieces.length)
    mesh.position.set(x,y,z)
    pieces.forEach(([a,b,c,w,d,h,color],i)=>{
      block.position.set(a,c+h/2,b)
      block.scale.set(w,h,d)
      block.updateMatrix()
      mesh.setMatrixAt(i,block.matrix)
      mesh.setColorAt(i,new T.Color(color).convertLinearToSRGB())
    })
    root.add(mesh)
    return mesh
  }
  const honey=0xe4a75a,cream=0xffedc0,blue=0x579cbe,rust=0xe36245,teal=0x298e88,steel=0xb1bfce,ink=0x353446
  const bag=prop(0,0,0,[
    [0,0,0,280,195,198,0xbf7939],[0,0,198,290,205,32,honey],[0,0,230,270,185,4,0x744326],
    [0,0,55,100,197,96,cream],[0,0,82,46,199,43,teal],[13,0,125,22,199,12,0x97ab58],
    [-90,0,234,52,55,149,honey],[-90,0,383,35,38,12,cream],[-90,0,290,54,57,12,cream],[-90,0,340,54,57,12,cream],
    [90,15,234,60,74,88,cream],[90,15,290,62,76,26,blue],[90,15,322,33,74,18,blue],
    [-24,0,234,60,60,90,0x56974a],[1,8,302,63,45,50,0x9fcb52],[44,-43,234,62,53,49,rust],
    ...[-87,87].flatMap(b=>[[-55,b,226,15,14,78,honey],[55,b,226,15,14,78,honey],[0,b,304,125,14,15,honey]])
  ])
  const sack=prop(0,0,0,[
    [0,0,0,142,160,121,ink],[0,0,36,167,135,85,0x42445b],[0,0,121,118,122,45,ink],
    [0,0,166,80,74,35,0x464c69],[0,0,201,53,57,13,honey],[0,0,214,102,62,35,ink]
  ])
  const laundry=prop(6470,1440,950,[
    [0,0,0,330,404,44,teal],[0,0,44,356,426,87,0x45a59e],[0,0,131,378,442,27,cream],
    [0,0,158,310,380,56,blue],[-50,20,214,222,340,54,rust],[20,4,268,248,305,48,cream],
    [-50,0,316,212,270,45,teal],[-50,77,316,214,32,47,cream]
  ])
  const running=prop(6244,1600,735,[[0,0,0,12,93,30,0x55e3ff]])
  const washed=prop(6244,1600,735,[[0,0,0,12,93,30,0x86ff74]])
  const drying=prop(25,-2775,0,[
    [0,0,1650,22,750,20,steel],
    ...[[-226,1100,teal],[0,1260,rust],[226,1160,cream]].flatMap(([z,y,c])=>[
      [0,z,y,46,193,1670-y,c],[0,z,y+36,48,193,28,c===cream?blue:cream],
      [0,z-66,1610,52,20,84,honey],[0,z+66,1610,52,20,84,honey]
    ])
  ])
  const food=[]
  for(let i=0;i<9;i++){
    const dx=i%3*27-27,dz=Math.floor(i/3)*27-27
    for(const [x,z,y] of [[100,3700,100],[2300,250,1500]])food.push([x+dx,z+dz,y,25,25,i%2?18:29,i%3?0xb96932:honey])
  }
  const bowls=prop(0,0,0,food)
  const dust=prop(0,0,0,[
    [3120,2710,0],[6270,2720,50],[6110,520,0],[2920,-1190,0],
    [2420,1160,50],[9710,-1080,0],[6260,-780,0]
  ].flatMap(([x,z,y])=>[[x,z,y,48,37,7,0x77604d],[x-73,z+53,y,30,25,14,honey],[x+64,z-21,y,38,19,12,0x705344]]))
  const brush=prop(0,0,0,[[0,0,0,274,112,43,ink],[0,0,43,230,90,24,teal],[0,48,9,222,30,13,0xacf5ff]])
  const tube=prop(0,0,0,[[0,0,0,40,40,875,steel],[0,0,795,65,71,147,teal],[0,0,942,42,52,70,ink]])
  const drops=[]
  for(let i=0;i<8;i++)for(let j=0;j<10;j++){
    const angle=i*Math.PI/4
    drops.push([Math.cos(angle)*82,Math.sin(angle)*82,j*178+i*16,10,10,81,0xb2ecff])
  }
  const shower=prop(9650,1375,0,drops)
  const targets=[bag,sack,laundry,drying,bowls,dust]
  for(const [i,order] of ['collect','trash','washer','fold','feed','clean'].entries())targets[i].userData.order=order

  function update(s,visible,seconds){
    const {house,person}=s
    root.visible=visible && !!house
    if(!root.visible)return
    const {x,z,angle,carrying}=person
    function inFront(o,forward,side,y){
      o.position.set(x+Math.sin(angle)*forward+Math.cos(angle)*side,y,z+Math.cos(angle)*forward-Math.sin(angle)*side)
      o.rotation.set(0,angle,0,'YXZ')
    }
    bag.visible=carrying==='groceries' || house.delivery?.remaining===0
    if(carrying==='groceries')inFront(bag,315,0,690)
    else{bag.position.set(6640,50,2680);bag.rotation.y=Math.PI/2}
    sack.visible=carrying==='trash' || house.trash>0
    if(carrying==='trash')inFront(sack,290,0,790)
    else sack.position.set(4525,350,3600)
    sack.scale.setScalar(carrying==='trash'?1.4:.4+.6*house.trash/100)
    laundry.visible=house.laundry>=5
    laundry.count=3+Math.ceil(house.laundry/25)+(house.laundry>75?1:0)
    running.visible=house.washer>0
    running.scale.z=.72+.28*Math.sin(seconds*5)
    washed.visible=house.washed
    drying.visible=house.drying>0 || house.dry
    bowls.count=2*Math.ceil(house.petFood*9/100)
    dust.count=3*Math.floor((100-house.cleanliness)*7/100)
    brush.visible=tube.visible=s.action==='clean' && s.phase==='doing' && s.place.startsWith('floor')
    if(brush.visible){
      const rug=s.place==='floorLiving'
      const reach=(rug?750:615)+(rug?80:115)*Math.sin(seconds*4)
      const floor=s.place==='floorHall' || rug?50:0
      inFront(brush,reach,-105,floor)
      inFront(tube,reach,-105,floor+55)
      tube.rotation.x=-Math.atan2(reach-290,910-floor)
      tube.rotation.z=-.24
    }
    shower.visible=s.action==='shower' && s.phase==='doing'
    shower.position.y=245-seconds*920%178
    root.updateMatrixWorld()
  }
  return {update,targets}
}
