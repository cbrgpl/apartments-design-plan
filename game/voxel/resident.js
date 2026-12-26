'use strict'

// Локальный +Z направлен вперёд. Все части тела измеряются в шагах сетки 50 мм.
function createResident(){
  const root=new T.Object3D(),rig=new T.Object3D(),pieces=[]
  function joint(parent,x,y,z){
    const node=new T.Object3D()
    node.position.set(x,y,z)
    parent.add(node)
    return node
  }
  function part(parent,x,y,z,w,h,d,tint){
    const piece=joint(parent,x,y,z)
    piece.scale.set(w,h,d)
    piece.updateMatrix()
    piece.matrixAutoUpdate=false
    pieces.push({piece,tint})
  }

  const hair=0x402436,lock=0x713638,copper=0x9e503a,skin=0xe9a174,blush=0xba6953
  const cloth=0xdc6238,trim=0x9c3728,gold=0xfbb945,cream=0xffdda1
  const denim=0x28435b,blue=0x395e72,sole=0x251f30,ink=0x271924
  const body=joint(rig,0,0,0),head=joint(body,0,11.9,0)
  part(body,0,.5,0,5.1,2.4,3.4,denim)
  part(body,0,5.8,0,5.1,8.5,3.3,cloth)
  part(body,0,1.7,0,5.3,.9,3.5,trim)
  part(body,0,6.4,1.66,1.6,7.9,.3,cream)
  part(body,0,10.6,0,2.6,2.3,2.5,skin)
  part(body,0,10,-.45,5.4,1.1,3.7,trim)
  part(body,0,9.6,-1.95,4.8,2.2,1.1,cloth)
  part(body,0,9.2,-2.52,3.5,.4,.12,trim)
  part(body,-1.62,7.2,1.88,1.22,1.15,.24,trim)
  part(body,-1.62,7.68,2,.5,.31,.18,gold)
  part(head,0,1.82,0,4.8,4.6,4.5,skin)
  part(head,0,-.46,.32,3.55,.64,3.7,skin)
  part(head,0,1.12,2.36,.62,.65,.52,skin)
  part(head,0,.36,2.27,1.06,.23,.13,blush)
  part(head,0,3.8,-.25,5.4,2.65,5.2,hair)
  part(head,0,1.16,-1.99,5.08,3.77,1.65,hair)
  part(head,0,5.22,-.43,4.6,.87,4.52,lock)
  part(head,0,5.1,-2.64,2.88,2.1,2.65,hair)
  part(head,-.23,6.18,-2.72,2.2,.63,2.1,lock)
  part(head,0,5.6,-1.57,2.5,.48,.54,gold)
  part(head,-.69,3.84,2.31,3.82,1.24,.62,lock)
  part(head,-1.34,3.09,2.32,2.32,.63,.52,lock)
  part(head,-1.91,2.55,2.32,1.12,.57,.41,lock)
  part(head,-1.45,4.87,1.69,1.26,.65,.98,copper)
  part(head,1.91,3.72,2.31,1.2,1.08,.46,lock)
  const eyes=joint(head,0,1.81,0)
  const legs=[],arms=[]
  const length=6.75,ankle=1.35
  for(const side of [-1,1]){
    part(head,2.42*side,2.78,.85,.6,2.19,2.62,hair)
    part(head,2.45*side,1.47,.25,.76,1.22,1.04,skin)
    part(head,2.64*side,.76,.56,.49,.55,.54,gold)
    part(eyes,side,0,2.29,.53,.7,.14,ink)
    part(head,side,2.43,2.29,.96,.23,.16,hair)
    part(body,side*1.05,6.05,1.78,.25,7.9,.21,trim)
    part(body,side*1.75,3.88,1.74,1.23,1.8,.24,trim)
    part(body,side*1.78,4.65,1.89,1.31,.29,.17,cloth)

    const arm=joint(body,3.30*side,9.32,0),elbow=joint(arm,0,-4.46,0)
    part(arm,0,-1.81,0,1.92,5.4,2.84,cloth)
    part(arm,0,-3.91,0,2.02,.48,2.91,trim)
    part(elbow,0,-1.43,0,1.8,3.52,2.39,cloth)
    part(elbow,0,-3.19,0,1.85,.91,2.4,trim)
    part(elbow,0,-4.56,.16,1.56,2.17,1.94,skin)
    if(side===1){
      part(elbow,0,-3.85,0,1.65,.54,2.05,denim)
      part(elbow,.85,-3.85,0,.25,.74,.83,gold)
    }
    arms.push({arm,elbow,side})

    const thigh=joint(rig,1.35*side,0,0),knee=joint(thigh,0,-length,0),foot=joint(knee,0,-length,0)
    part(thigh,0,-3.14,0,2.45,7.62,3.06,denim)
    part(thigh,1.12*side,-1.51,-.2,.32,2.43,2.18,blue)
    part(knee,0,-3.18,0,2.14,6.97,2.58,denim)
    part(knee,0,-5.75,0,2.22,.92,2.68,blue)
    part(foot,0,-.53,.76,2.36,.94,4.35,cream)
    part(foot,0,-1.13,.76,2.41,.44,4.41,sole)
    part(foot,0,.11,.11,2.36,.68,3.1,trim)
    legs.push({thigh,knee,foot,side})
  }

  // В комнате свет запечён в поверхностях. Жильцу задаём тёплый верхний и холодный боковой свет.
  const material=new T.ShaderMaterial({
    vertexShader:`
      varying vec3 tint,block;
      void main(){
        vec3 n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
        vec3 light=vec3(.72,.67,.72)+vec3(.4,.31,.21)*max(0.,dot(n,normalize(vec3(.4,.9,.25))));
        light+=vec3(.05,.13,.22)*max(0.,-n.x);
        tint=instanceColor*light;
        block=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 tint,block;
      void main(){
        float grain=fract(dot(floor(block*2.),vec3(.17,.39,.61)));
        gl_FragColor=vec4(tint*(.95+.10*grain),1.);
      }`
  })
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),material,pieces.length)
  mesh.frustumCulled=false
  // В первом лице оставляем тело и руки, но не рисуем голову вокруг камеры.
  const face=({piece})=>piece.parent===head || piece.parent===eyes || piece.parent===body
  pieces.sort((a,b)=>Number(face(a))-Number(face(b)))
  const bodyCount=pieces.findIndex(face)
  pieces.forEach(({tint},i)=>mesh.setColorAt(i,new T.Color(tint).convertLinearToSRGB()))
  const shadow=new T.Mesh(new T.PlaneGeometry(12,9),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;void main(){gl_FragColor=vec4(.08,.03,.10,.44*(1.-smoothstep(.1,1.,length(2.*v-1.))));}`
  }))
  shadow.rotation.x=-Math.PI/2
  shadow.position.y=.03
  root.add(mesh,shadow)
  function update({phase,action,distance=0,elapsed=0,carrying,firstPerson=false}){
    mesh.count=firstPerson?bodyCount:pieces.length
    const walking=phase==='walking',task=phase==='doing'?action:null
    const sleeping=task==='sleep',seated=task==='rest'||task==='work'||task==='eat'
    const period=1.12,cycle=distance/period%1,beat=cycle*2*Math.PI
    const swing=walking?Math.cos(beat):0
    const motion=Math.sin(elapsed*3.1)
    const hip=seated ? 1.6 : walking ? 13.55+.94*Math.sin(beat)**2 : 14.76
    rig.rotation.x=sleeping ? -Math.PI/2 : 0
    rig.position.set(0,sleeping ? 2.63 : 0,sleeping ? 16.75 : 0)
    shadow.visible=!sleeping&&!seated
    // На опорной половине цикла стопа компенсирует смещение корня в метрах.
    for(const {thigh,knee,foot,side} of legs){
      const stride=(cycle+(side===1?0:.5))%1
      const lift=stride<=.5?0:1.84*Math.sin(beat)**2
      const z=walking?period*5*(stride<=.5?1-4*stride:Math.cos(stride*2*Math.PI)):0
      const h=hip-ankle-lift
      const flex=sleeping ? 0 : Math.acos(Math.min(1,Math.hypot(h,z)/(2*length)))
      const bend=seated ? 1.39 : Math.atan2(z,h)+flex
      thigh.position.y=hip
      thigh.rotation.x=-bend
      knee.rotation.x=seated ? bend : 2*flex
      foot.rotation.x=bend-knee.rotation.x
    }
    const slow=sleeping||task==='rest'
    const busy=task==='cook'||task==='dishes'||task==='work'
    body.position.y=hip+.07*Math.sin(elapsed*1.65)
    body.rotation.set(busy ? .12 : walking ? .045 : task==='rest' ? -.11 : 0,swing*.105,walking ? .035*Math.sin(beat) : 0)
    head.position.z=sleeping ? 1.48 : 0
    head.rotation.set(sleeping ? 0 : task ? .19+.04*motion : 0,-body.rotation.y*.72+.06*Math.sin(elapsed),slow ? .14 : 0)
    eyes.scale.y=sleeping || elapsed%4.4>4.26 ? .22 : 1
    for(const {arm,elbow,side} of arms){
      let upper=.07+side*swing*.46,lower=-.18,inward=0
      if(carrying){
        upper=-.18
        lower=-1.35
        inward=.32
      }else if(busy){
        upper=-.2+side*motion*(task==='work' ? .04 : .18)
        lower=-1.1+motion*.12
        inward=.28
      }else if(task==='fridge'&&side===-1){
        upper=-1.07+.13*motion
        lower=-.59
        inward=.12
      }else if(task==='wash'||(task==='eat'&&side===-1)){
        upper=(firstPerson?-.52:-.88)+.16*motion
        lower=(firstPerson?-1.56:-1.94)+.28*motion
        inward=.41
      }else if(task==='eat'){
        upper=-.25
        lower=-1.03
        inward=.21
      }else if(sleeping && firstPerson){
        upper=0
        lower=-.2
      }else if(slow){
        upper=-.31
        lower=-1.22
        inward=.55
      }
      arm.rotation.x=upper
      elbow.rotation.set(lower,-side*inward,0,'YXZ')
    }
    rig.updateMatrixWorld()
    for(let i=0;i<mesh.count;i++)mesh.setMatrixAt(i,pieces[i].piece.matrixWorld)
    mesh.instanceMatrix.needsUpdate=true
  }
  update({phase:'idle'})
  return {root,update}
}
