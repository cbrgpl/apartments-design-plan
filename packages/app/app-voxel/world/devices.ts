import * as T from 'three'
import {cell} from './coordinates'

export function createDevices(scene:T.Scene){
  const cube=new T.BoxGeometry(),part=new T.Object3D(),color=new T.Color()
  // Для всех приборов две группы кубиков: непрозрачные детали и вода с паром.
  function batch(count:number,alpha:number){
    const paint=new T.ShaderMaterial({
      transparent:alpha<1,depthWrite:alpha===1,uniforms:{alpha:{value:alpha}},
      vertexShader:`
        varying vec3 tint;
        void main(){
          vec3 n=normalize(mat3(instanceMatrix)*normal);
          tint=instanceColor*(.85+.15*dot(n,normalize(vec3(-.5,.8,-.3))));
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`uniform float alpha;varying vec3 tint;void main(){gl_FragColor=vec4(tint,alpha);}`
    })
    const mesh=new T.InstancedMesh(cube,paint,count)
    mesh.frustumCulled=false
    mesh.position.set(500/cell,250/cell,3800/cell)
    mesh.scale.setScalar(1/cell)
    mesh.visible=false
    scene.add(mesh)
    return mesh
  }
  const solid=batch(64,1),mist=batch(160,.65)
  // Центр и размеры в миллиметрах схемы, Y направлен вверх.
  function box(mesh:T.InstancedMesh,x:number,z:number,y:number,w:number,d:number,h:number,rgb:number){
    part.position.set(x,y,z)
    part.scale.set(w,h,d)
    part.updateMatrix()
    mesh.setMatrixAt(mesh.count,part.matrix)
    mesh.setColorAt(mesh.count++,color.setHex(rgb).convertLinearToSRGB())
  }
  const water=0x6ac7ee,foam=0xdaf8ff
  const fabric=[0x326589,0x5686ab,0x7cb8c4,0x84a2ac,0x7f514d,0x935f56,0xc99076,0x356788]
  function stream(x:number,z:number,base:number,top:number,time:number){
    const h=top-base
    box(mist,x,z,base+h/2,18,18,h,water)
    for(let i=0;i<5;i++){
      const t=(time*2+i/5)%1
      box(mist,x-7,z,top-10-(h-20)*t,9,10,19,foam)
      const r=14+44*t
      box(mist,x+r*Math.sin(i*2.5),z+r*Math.cos(i*2.5),base+5+90*t*(1-t),10,10,9,foam)
    }
  }
  function update(devices:Record<string,boolean>,inside:boolean,seconds:number){
    solid.count=mist.count=0
    if(inside){
      if(devices.kitchenTap)stream(4575,3725,1050,1300,seconds)
      if(devices.bathTap)stream(9925,575,900,1050,seconds)
      if(devices.shower)for(let i=0;i<15;i++){
        const a=i*2.4,r=16*Math.sqrt(i)
        for(let j=0;j<8;j++){
          const t=(seconds*1.36+j/8+i*.618)%1
          const spread=r*(1+2*t),fall=t*(.43+.57*t)
          box(mist,9650+spread*Math.sin(a),1375+spread*Math.cos(a),2070-fall*1945,10,10,51+96*t,j%3?water:foam)
        }
      }
      if(devices.hob)for(const x of [2700,3000])for(const z of [3550,3800]){
        for(const side of [-1,1]){
          box(solid,x+side*66,z,1103,27,100,6,0xff5524)
          box(solid,x,z+side*66,1103,100,27,6,0xff7124)
        }
        box(solid,x,z,1103,58,58,6,0xf72a10)
      }
      if(devices.coffee){
        box(solid,1875,3550,1152,130,84,4,0x643224)
        box(solid,1875,3530,1177,16,16,46,0xe69043)
        box(solid,1875,3530,1157,34+9*Math.sin(seconds*12),26,6,0xffcf80)
        box(solid,1875,3447,1325,116,6,26,0x60e1ac)
      }
      if(devices.kettle)for(let i=0;i<5;i++){
        const t=(seconds*.91+i/5)%1,size=17+25*Math.sin(Math.PI*t)
        box(mist,2125-63*t+18*Math.sin(9*t),3475+14*Math.sin(15*t),1260+245*t,size,size,19,foam)
      }
      if(devices.washer){
        box(solid,6247,1600,750,6,144,26,0x55e3ff)
        for(let i=0;i<fabric.length;i++){
          const a=seconds*3.2+i*.51
          box(solid,6246,1475+92*Math.cos(a),375+92*Math.sin(a),6,64,57,fabric[i])
        }
        box(solid,6241,1400,456,4,65,16,0xb9d9df)
        box(solid,6241,1363,430,4,16,37,0x8cb7cb)
      }
    }
    for(const mesh of [solid,mist]){
      mesh.visible=mesh.count>0
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor!.needsUpdate=true
    }
    return inside && !!(mist.count || devices.coffee || devices.washer)
  }
  return {update}
}
