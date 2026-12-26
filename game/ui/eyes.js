'use strict'

// Высота глаз и взгляд на рабочую поверхность. Координаты в миллиметрах плана.
const gaze={
  fridge:[1450,-3.08,-.25],stove:[1450,2.92,-.54],table:[1450,1.56,-.46],
  machine:[1450,-2.18,-.73],basin:[1450,1.54,-.48],eat:[1450,1.57,-.68],
  desk:[1250,1.37,-.18],sofa:[1250,-.24,.06],bed:[960,1.45,.25],
  entry:[1450,1.45,-.58],sink:[1450,-3.09,-.59],washer:[1450,.92,-.62],
  parcel:[1450,1.41,-1.18],bin:[1450,-2.95,-.94],coffee:[1450,-2.57,-.33],
  vacuum:[1450,1.43,-.65],balcony:[1450,-.70,-.2],loggia:[1450,-1.66,-.04],
  wc:[1300,.02,-.275],shower:[1500,1.69,-.41],bowls:[1450,-2.85,-1.06],cat:[1610,.063,-.146]
}

function eyePose(s,seat){
  let {x,z,angle}=s.person
  let y=1450,yaw=Math.PI-angle,tilt=-.12
  if(s.phase==='doing'){
    if(seat)[x,z]=seat
    if(s.place==='bed')x-=590
    let focus=gaze[s.place]
    if(s.action==='eat')focus=gaze.eat
    if(s.action==='coffee' && s.place==='floorKitchen')focus=gaze.coffee
    if(s.action==='collect' && s.place==='entry')focus=gaze.parcel
    if(s.action==='trash' && s.place==='sink')focus=gaze.bin
    if(focus)[y,yaw,tilt]=focus
    else tilt=-1.05
  }else if(s.phase==='walking'){
    // Смотрим на полшага вперёд, чтобы не дёргать камеру на коротких звеньях пути.
    let distance=520,a=s.person
    for(const b of s.path){
      const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)
      if(length>distance){
        a={x:a.x+dx*distance/length,z:a.z+dz*distance/length}
        break
      }
      distance-=length
      a=b
    }
    if(a.x!==x || a.z!==z)yaw=Math.atan2(a.x-x,z-a.z)
    tilt=s.person.carrying?-.52:-.17
  }
  return {x,z,y,yaw,tilt}
}

if(typeof module!=='undefined')module.exports={eyePose}
