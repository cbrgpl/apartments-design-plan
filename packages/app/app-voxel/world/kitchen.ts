import {finish} from './blocks'
import {cell,type Furnishing,type Style} from './coordinates'

// Совмещённые детали привязаны к одной и той же грани сетки, включая опоры и ручки.
export function furnishKitchen({kind,bounds,color,add,light}:Furnishing,cuts?:number[]){
  const [x,z,y,X,Z,Y]=bounds.map(v=>Math.round(v/cell)*cell)
  const brass=0xd89b58,iron=0x3b3944,ink=0x1b1b29,cream=0xffe6bb
  const metal=(b:number[],tint=iron)=>add(b,tint,'metal')
  const fabric=(b:number[],tint=color)=>add(b,tint,'fabric')
  const stone=(b:number[],tint=cream)=>add(b,tint,'stone')
  const glow=(b:number[])=>add(b,0xffb551,'light')
  // Ступенчатая фаска в одну ячейку.
  function rounded([a,b,h,A,B,H]:number[],tint:number,type:Style){
    add([a+50,b,h,A-50,B,H],tint,type)
    add([a,b+50,h,A,B-50,H],tint,type)
  }
  switch(kind){
    case 'lamp':{
      if(y>2400)return false
      if(X-x<100){metal(bounds,brass);break}
      const cx=(x+X)/2,cz=(z+Z)/2
      for(let i=0;i<3;i++){
        const r=200-i*50,h=y+100+i*50
        rounded([cx-r,cz-r,h,cx+r,cz+r,h+50],i===0?brass:iron,'metal')
      }
      rounded([cx-100,cz-100,y-50,cx+100,cz+100,y+100],cream,'light')
      break
    }
    case 'kBase':
    case 'kGap':
    case 'cab':
    case 'duct06':{
      const upper=kind==='duct06'||kind==='cab'&&y>0
      const start=upper?y:100
      if(!upper)metal([x,z+100,0,X,Z,100],ink)
      add([x,z+50,start,X,Z,Y],0x724530)
      add([x,z,start,X,z+50,Y],color)
      const pulls=cuts?cuts.slice(1):[upper?start+100:Y]
      for(const h of pulls){
        metal([x,z,h-50,X,z+50,h],0x382d2d)
        metal([x+100,z-50,h-50,X-100,z,h],brass)
      }
      if(upper)for(const a of [x,X-50])add([a,z,start,a+50,z+50,Y],0x9d7046)
      break
    }
    case 'dish':
      metal([x,z+50,0,X,Z,250],0x51535b)
      add([x,z,100,X,z+50,250],0x20554d)
      metal([x,Z-50,250,X,Z,Y],0x667078)
      for(const a of [x,X-50])metal([a,z+50,250,a+50,Z,Y],0x889398)
      for(const h of [300,600]){
        metal([x+50,z+100,h,X-50,Z-50,h+50],0x6f8585)
        for(let a=x+100;a<X-50;a+=100)metal([a,z+100,h+50,a+50,z+150,h+100],0xb1bcbc)
      }
      break
    case 'oven':
    case 'micro06':{
      if(Z-z<300)break
      const oven=kind==='oven'
      const h=oven?100:y
      metal([x,z,y,X,Z,Y])
      metal([x+50,z-50,h+50,X-50,z,Y-150],ink)
      metal([x+100,z-50,h+100,X-100,z,h+150],0x60444b)
      metal([x+50,z-50,Y-150,X-50,z,Y-100],0xbba383)
      for(const a of [x+50,X-100])metal([a,z-50,Y-100,a+50,z,Y-50],ink)
      glow([x+250,z-50,Y-100,x+350,z,Y-50])
      break
    }
    case 'fridge':
      if(y!==0)break
      metal(bounds,0x627075)
      metal([x,z,650,X,z+50,700],ink)
      metal([X-100,z-50,800,X-50,z,1400],brass)
      metal([X-100,z-50,200,X-50,z,600],brass)
      for(const [a,h,tint] of [[100,1500,0xffbe49],[200,1400,0x80a9ae],[150,1250,0xd46846]]){
        metal([x+a,z-50,h,x+a+100,z,h+100],tint)
      }
      break
    case 'hood06':
      metal(bounds)
      metal([x,z-50,y,X,z,y+100],ink)
      for(let a=x+50;a<X-50;a+=100)metal([a,z-50,y,a+50,z,y+50],0x74747b)
      glow([x+50,z,y-50,X-50,z+50,y])
      break
    case 'workLight':
      glow([x,3600,1450,X,3650,1500])
      for(let a=x+300;a<X;a+=600)light(a,3500,1360,.68,1,.49,.18)
      break
    case 'kTop':
      add(bounds,color)
      add([x,z,850,X,z+50,900],0xc0895b)
      for(let h=900;h<1500;h+=100){
        for(let a=x;a<X;a+=50){
          const brick=Math.floor((a-x+(h%200?100:0))/250)
          const tint=[0xb36d57,0x864435,0x995443,0xb97551][(brick+h/100)%4]
          stone([a,Z-50,h,a+50,Z,h+100],tint)
        }
      }
      for(let i=0;i<5;i++){
        const a=3650+i*100,h=1050+(i%3)*50
        stone([a,3750,900,a+100,3850,h],[0x679452,0xa13e27,0xd4944b][i%3])
        metal([a,3750,h,a+100,3850,h+50],brass)
      }
      break
    case 'hob':
      metal([x,z,900,X,Z,950],ink)
      for(const a of [3000,3300])for(const b of [3550,3800]){
        rounded([a-100,b-100,950,a+100,b+100,1000],0x84616a,'metal')
        metal([a-50,b-50,950,a+50,b+50,1000],0x262232)
      }
      break
    case 'sink':
      metal([x,z,900,X,Z,950],0xb2bdc0)
      metal([x+50,z+50,900,X-50,Z-50,950],0x495d68)
      metal([x+250,z+150,900,x+300,z+200,950],ink)
      break
    case 'tap':
      metal([x,Z-50,900,x+50,Z,1250],brass)
      metal([x,z,1200,x+50,Z,1250],brass)
      metal([x,z,1150,x+50,z+50,1200],brass)
      metal([x+50,Z-50,950,x+100,Z,1050],brass)
      break
    case 'kettle06':
      rounded([x,z,900,X,Z,950],ink,'metal')
      rounded([x,z,950,X-50,Z,1150],color,'metal')
      metal([x+50,z+50,1150,X-100,Z-50,1200],iron)
      metal([x-50,z+50,1050,x+50,z+100,1100],brass)
      metal([x-50,z+50,1100,x,z+100,1150],ink)
      for(const h of [950,1100])metal([X-50,z+50,h,X+50,z+100,h+50],iron)
      metal([X,z+50,1000,X+50,z+100,1100],iron)
      break
    case 'coffee06':
      metal([x,z+150,y,X,Z,Y],ink)
      metal([x,z,y,X,Z,y+50])
      metal([x,z,Y-150,X,Z,Y])
      metal([x+50,z+50,Y-200,X-50,z+150,Y-150],brass)
      glow([x+100,z,Y-100,X-100,z+50,Y-50])
      stone([x+100,z+50,y+50,X-100,z+150,y+150])
      stone([X-100,z+50,y+100,X-50,z+100,y+150])
      break
    case 'table':
      if(y===900)break
      add(bounds,color)
      if(y!==850)break
      add([x,z,y,x+50,Z,Y],0x9c582e)
      for(const a of [1300,1900]){
        rounded([4350,a-150,900,4650,a+150,950],cream,'stone')
        metal([4300,a-100,900,4350,a+100,950],0xc7bab1)
        stone([4700,a-50,900,4800,a+50,1000],0xc44d31)
        stone([4700,a-50,1000,4800,a+50,1050],0x603229)
        stone([4800,a-50,950,4850,a,1000],0xc44d31)
      }
      stone([4650,1500,900,4850,1700,1050],0x955338)
      stone([4650,1500,1050,4850,1700,1100],0x543527)
      for(const [a,b,h] of [[4600,1600,1200],[4750,1650,1250],[4750,1500,1300],[4700,1550,1350]]){
        fabric([4700,1550,1100,4800,1650,h],0x436631)
        fabric([a,b,h-100,a+100,b+100,h],0x8eb048)
      }
      break
    case 'round':
      if(y<550)metal(bounds)
      else{
        rounded([x,z,y,X,Z,y+50],0x945636,'wood')
        rounded([x,z,y+50,X,Z,Y],color,'fabric')
      }
      break
    case 'pairSeat':
    case 'endSeat':
      if(y===0){
        for(const a of [x+50,X-150])for(const b of [z+50,Z-150])add([a,b,0,a+100,b+100,100],0x6c4733)
        rounded([x,z,100,X,Z,300],0x215d58,'fabric')
        rounded([x,z,300,X,Z,350],0x194b44,'fabric')
        const arm=x===650?x:X-100
        fabric([arm,z+50,350,arm+100,Z-100,600],0x255e59)
        fabric([arm,z+100,600,arm+100,Z-100,650],0x3f8175)
      }else if(y===500){
        const tone=color===finish.ochre?0xdb7a46:cream
        fabric([x+50,z,y,X-50,Z,Y],tone)
        fabric([x,z,y+50,X,Z,Y-50],tone)
        fabric([x+100,z,y+100,x+150,z+50,y+150],color)
      }else if(Y===850){
        for(let a=x;a<X;a+=700){
          fabric([a,z,350,a+700,Z,750],0x255e59)
          fabric([a+50,z,750,a+650,Z,850],color)
          fabric([a+50,z-50,500,a+650,z,800],color)
        }
      }else{
        rounded([x,z,y,X,Z,Y-50],color,'fabric')
        rounded([x+50,z+50,Y-50,X-50,Z,Y],0x569a8b,'fabric')
      }
      break
    case 'rug':
      if(X-x<200)break
      fabric(bounds,0x75a19b)
      for(const b of [z,Z-50])fabric([x,b,0,X,b+50,50],0xf6cb86)
      for(let a=x+100;a<X-100;a+=200)fabric([a,z+200,0,a+100,z+300,50],0x4a8884)
      break
    case 'radiator':
      metal([x,z,y,x+50,Z,Y],0x938e8f)
      for(let a=z;a<Z;a+=100)metal([x+50,a,y,X,a+50,Y],0xece2d7)
      break
    case 'shelf':
      add(bounds,color)
      if(Z>=150)for(let a=x;a<X;a+=100)add([a,Z-50,y,a+50,Z,Y],0x9e6840)
      break
    case 'tv':
      if(Z===z)break
      metal([x,200,y,X,300,Y],ink)
      // Пиксельный пейзаж с луной на телевизоре.
      for(let a=x+50;a<X-50;a+=50){
        const i=(a-x)/50
        const peak=Math.max(10-Math.abs(i-7),6-Math.abs(i-16),9-Math.abs(i-30))
        const ridge=Math.max(5-Math.abs(i-3),7-Math.abs(i-12),5-Math.abs(i-26))
        add([a,250,950,a+50,300,1750],0x1f2244,'screen')
        add([a,250,950,a+50,300,1050+peak*50],0xa95154,'screen')
        add([a,250,950,a+50,300,1050+ridge*50],0x2a344f,'screen')
      }
      add([1450,250,1450,1600,300,1700],0xffc46c,'screen')
      add([1400,250,1500,1650,300,1650],0xffc46c,'screen')
      for(const [a,h] of [[700,1650],[1000,1550],[1250,1650],[1800,1500],[1950,1600]])
        add([a,250,h,a+50,300,h+50],0xafa0ad,'screen')
      light(1450,540,1280,1.12,.28,.49,1)
      break
    case 'kennel':
      add([x,z,y,X,z+50,Y],0x312736)
      fabric([x,z,0,X,Z,50],0xc57943)
      for(const a of [x,X-50])add([a,z,0,a+50,Z,Y],color)
      for(let i=1;i<=3;i++){
        const edge=50*i
        add([x+edge,Z-50,100+edge,x+edge+50,Z,Y],color)
        add([X-edge-50,Z-50,100+edge,X-edge,Z,Y],color)
      }
      add([x,z,Y-50,X,Z,Y],color)
      break
    case 'scratchPost':
      add(bounds,0xd3a973)
      for(let b=y;b<Y;b+=150)add([x,z,b,X,Z,b+50],0xb88b55)
      break
    case 'hammock':
      add([x,z,Y-100,X,Z,Y],0x925130)
      rounded([x+50,z+50,y,X-50,Z-50,Y],0x388574,'fabric')
      break
    case 'catStep':
      add(bounds,color)
      for(const a of [x,X-50])metal([a,z,y-50,a+50,Z-50,y],brass)
      break
    case 'landing':
    case 'mealDeck':
    case 'catwalk':
    case 'bridge':
      add(bounds,kind==='bridge'?0xb38358:0xc69967)
      if(kind==='bridge'){
        const along=X-x>Z-z
        for(let a=along?x:z;a<(along?X:Z);a+=100){
          add(along?[a,z,y,a+50,Z,y+50]:[x,a,y,X,a+50,y+50],0x8d5c38)
        }
      }
      break
    case 'wave':
      add([x,z,y,X,Z,y+50],0x9c5a37)
      add([x,z,Y-50,X,Z,Y],0x9c5a37)
      for(let a=x;a<X;a+=350){
        add([a,z,y,a+50,Z,Y],0x9c5a37)
        if(Y-y>=300)for(const h of [y+50,Y-100])add([Math.max(x,a-50),z,h,Math.min(X,a+100),Z,h+50],0x9c5a37)
      }
      add([X-50,z,y,X,Z,Y],0x9c5a37)
      break
    case 'catBowl':
    case 'bowl':
      stone(bounds,color)
      if(X-x>=150&&Z-z>=150)metal([x+50,z+50,Y-50,X-50,Z-50,Y],0x44616d)
      break
    default:return false
  }
  return true
}
