'use strict'

// Для статического сайта без локального снимка собираем объём по тем же габаритам, что и воксели.
function sceneFromPlan(){
  const scene=new T.Scene(),cube=new T.BoxGeometry(),materials=new Map()
  const blocks=apartmentBlocks()
  for(const {box:[x,z,,X],cuts} of blocks){
    if(cuts)for(const y of cuts.slice(1))
      blocks.push({box:[x+18,z-1,y-19,X-18,z,y-2],kind:'grip',color:finish.ink})
  }
  for(const [room,,,,polygon] of rooms){
    if(room===11)continue
    for(const [x,y,,X,Y] of roomFloor(polygon)){
      blocks.push({box:[x,y,2550,X,Y,2700],kind:'Потолок • полотно',color:finish.linen})
    }
  }
  const doors=new Map()
  for(const {box:[x,z,y,X,Z,Y],kind,color,leaf,room} of blocks){
    if(kind==='window')continue
    const diffuser=kind==='lamp' && Math.max(X-x,Z-z)>40
    const key=diffuser?'Опал':kind==='strip' || kind==='workLight'?'Лента 3000 К':color
    if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({name:String(key),color,roughness:.9}))
    const mesh=new T.Mesh(cube,materials.get(key))
    mesh.scale.set((X-x)/1000,(Y-y)/1000,(Z-z)/1000)
    mesh.position.set((x+X)/2000,(y+Y)/2000,(z+Z)/2000)
    mesh.name=kind==='lamp'?(diffuser?'Плафон':'Шнур'):kind
    if(leaf&&!doors.has(leaf)){
      const group=new T.Object3D()
      group.name=(room===8?'LoftCorridor':'LoftEntry')+(leaf.shift<0?'Front':'Rear')
      doors.set(leaf,group)
      scene.add(group)
    }
    if(leaf)doors.get(leaf).add(mesh)
    else scene.add(mesh)
  }
  // Камеры на свободных участках пола, X и Z в метрах.
  const views=[
    ['Старт',3.92,.56,-2.54,-.13],['Кухня',2.84,.8,Math.PI,-.24],
    ['Гостиная',3.94,2.63,-1.21,-.21],['Стол у постирочной',1.95,1.39,1.77,-.21],
    ['Спальня',9.84,-.76,-1.02,-.31],['Кабинет',1.56,-.84,.94,-.22],
    ['Офис',5.1,-.86,.73,-.19],['Санузел',8.55,.416,2.11,-.28],
    ['Постирочная',5.6,2.67,.12,-.35],['Прихожая',4.87,2.64,2.04,-.18],
    ['Лоджия',.4,-1.82,-2.55,-.19],['Балкон',.64,-2.55,-1.1,-.24],['Коридор',5.56,.58,1.57,-.12],
    ['Стол с ПК',1.96,-2.2,1.55,-.24],
    ['Антресоль в коридоре',7.60,.18,Math.PI,.332,1.84],
    ['Антресоль в прихожей',5.81,2.24,3.041,.321,1.84]
  ]
  for(const [name,x,z,yaw,pitch,height=1.5] of views){
    const camera=new T.PerspectiveCamera()
    camera.position.set(x,height,z)
    camera.rotation.set(pitch,-yaw,0,'YXZ')
    camera.name=name
    scene.add(camera)
  }
  return scene
}
