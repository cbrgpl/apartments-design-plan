import {finish} from './blocks'
import {cell,type Furnishing,type Style} from './coordinates'

type Side='front'|'back'|'left'|'right'
type DrawFace=(s:number,t:number,S:number,T:number,color:number,style?:Style)=>void

// Локальные размеры в ячейках, после привязки граней к общей сетке квартиры.
export function furnishRoom({id,kind,bounds,color,add,light}:Furnishing & {id:number}){
  const [x,z,y,X,Z,Y]=bounds.map(n=>Math.round(n/cell))
  const w=Math.max(1,X-x),d=Math.max(1,Z-z),h=Math.max(1,Y-y)
  const u=Math.floor(w/2),v=Math.floor(d/2)
  const {wood,pale,pine,sea,mint,linen,slate,ink,clay,ochre}=finish
  const walnut=0x875437,brass=0xe5ad67,porcelain=0xf1eadb,steel=0xaab6b9
  function part(a:number,b:number,c:number,A:number,B:number,C:number,tint:number,style:Style='wood'){
    if(a>=A || b>=B || c>=C)return
    add([(x+a)*cell,(z+b)*cell,(y+c)*cell,(x+A)*cell,(z+B)*cell,(y+C)*cell],tint,style)
  }
  const body=(tint:number,style?:Style)=>part(0,0,0,w,d,h,tint,style)
  function inset(a:number,b:number,c:number,A:number,B:number,C:number,tint:number,style?:Style){
    if(A-a<3 || B-b<3)return part(a,b,c,A,B,C,tint,style)
    part(a+1,b,c,A-1,B,C,tint,style)
    part(a,b+1,c,A,B-1,C,tint,style)
  }
  function front(side:Side):DrawFace{
    if(side==='left')return (s,t,S,T,c,m)=>part(0,s,t,1,S,T,c,m)
    if(side==='right')return (s,t,S,T,c,m)=>part(w-1,s,t,w,S,T,c,m)
    if(side==='back')return (s,t,S,T,c,m)=>part(s,d-1,t,S,d,T,c,m)
    return (s,t,S,T,c,m)=>part(s,0,t,S,1,T,c,m)
  }
  function doors(side:Side,count:number,panel:number){
    const face=front(side),span=side==='left'||side==='right'?d:w
    body(walnut)
    for(let j=0;j<count;j++){
      const a=Math.round(j*span/count),b=Math.round((j+1)*span/count)
      face(a,1,b-1,h,panel)
      const grip=j%2?a:b-2,k=Math.min(18,Math.floor(h/3))
      face(grip,k,grip+1,Math.min(k+4,h-1),brass,'metal')
    }
  }
  function books(a:number,b:number,c:number,count:number){
    const spines=[sea,clay,pale,ink,ochre,mint,walnut]
    for(let i=0;i<count;i++){
      const top=c+3+(i*3+c)%4
      part(a,b+i,c,w,b+i+1,top,spines[(c+i)%spines.length])
      if(i%3===0)part(w-1,b+i,top-2,w,b+i+1,top-1,linen)
    }
  }

  switch(kind){
    case 'bed':
      if(y===0 && h>12){
        body(walnut)
        for(let i=1;i<d;i+=5)part(w-1,i,7,w,Math.min(d-1,i+4),h-1,0xa76b49,'fabric')
      }else if(y===0){
        part(2,2,0,w-2,d-2,3,walnut)
        part(0,0,3,w,d,h,wood)
        part(0,0,h-1,w,d,h,brass)
      }else if(color===linen && w<12){
        inset(0,0,0,w,d,h-1,0xe7c196,'fabric')
        inset(1,1,h-1,w-1,d-1,h,linen,'fabric')
      }else if(color===sea){
        part(0,0,0,w,d,h-1,0x2d696b,'fabric')
        part(1,1,h-1,w,d-1,h,sea,'fabric')
        part(1,1,h-1,3,d-1,h,mint,'fabric')
        for(const a of [0,d-1])part(0,a,-3,w,a+1,0,sea,'fabric')
      }else{
        body(color,'fabric')
        if(color===mint)for(let i=1;i<d;i+=3)part(0,i,0,w,i+1,1,0x789e86,'fabric')
      }
      return true
    case 'night':
      part(0,0,0,w,d,1,walnut)
      part(0,0,1,1,d,h,walnut)
      for(const a of [0,d-1])part(0,a,1,w,a+1,h,wood)
      part(0,0,h-1,w,d,h,pale)
      part(1,1,1,w-1,d-2,2,sea)
      if(z>-30){
        part(1,v-2,h,3,v+2,h+2,slate,'metal')
        part(2,v-1,h+1,3,v+1,h+2,ochre,'screen')
      }
      return true
    case 'vanity':
      if(!y)return false
      body(wood)
      part(u-2,0,0,u+2,1,1,brass,'metal')
      for(const [a,t,tint] of [[2,3,clay],[4,2,mint],[w-4,4,pine]]){
        part(a,d-4,h,a+2,d-2,h+t,tint,'stone')
        part(a,d-4,h+t,a+1,d-3,h+t+1,brass,'metal')
      }
      return true
    case 'pouf':
      inset(1,1,0,w-1,d-1,2,walnut)
      inset(0,0,2,w,d,h-1,clay,'fabric')
      inset(0,0,h-1,w,d,h,ochre,'fabric')
      return true
    case 'lamp':
      if(y>48)return false
      if(id===1){
        part(0,0,0,1,d,h,ink,'metal')
        part(1,0,h-1,w,d,h,brass,'metal')
        part(1,0,1,w,d,h-1,ochre,'light')
        light((x+w+2)*cell,(z+v)*cell,(y-1)*cell,.65)
      }else{
        part(0,0,0,w,d,1,slate,'metal')
        part(w-1,v,1,w,v+1,h-1,brass,'metal')
        part(0,0,h-3,w,d,h-1,ink,'metal')
        part(1,1,h-1,w-1,d-1,h,brass,'metal')
        part(0,1,h-4,w-1,d-1,h-3,ochre,'light')
        light(x*cell,(z+v)*cell,(y+h-5)*cell,.9)
      }
      return true
    case 'strip':
      body(ochre,'light')
      if(id===9)light((x+u)*cell,z*cell,(y-4)*cell,.95)
      if(id===1)light(x*cell,(z-2)*cell,(y+6)*cell,.42,.95,.73,.5)
      return true
    case 'glass':
    case 'leftCab':
      if(kind==='leftCab' && id===6){doors('left',2,sea);return true}
      if(kind==='leftCab' && y<20){
        doors('left',1,wood)
        const face=front('left')
        face(0,5,d,6,walnut);face(0,h-1,d,h,brass)
        return true
      }
      {
        const face=front(kind==='glass'?'front':'left')
        const span=kind==='glass'?w:d
        body(walnut)
        face(1,1,span-1,h-1,0x738e99,'metal')
        for(let i=2;i<span-1;i++)face(i,h-i-1,i+1,h-i+1,0xc5d9d9,'metal')
        if(id===7){
          face(v,1,v+1,h-1,slate,'metal')
          face(0,h-1,d,h,linen,'light')
        }
      }
      return true
    case 'linen':doors('front',2,sea);return true
    case 'loft':doors('front',4,pale);return true
    case 'coupe':doors('right',2,mint);return true
    case 'built':
      if(id===9){
        if(w>5 && d===1){doors('front',1,pale);return true}
        return false
      }
      doors(id===7 && z===0?'back':'front',w>24?4:2,id===8 && w<=24?sea:pale)
      return true
    case 'portal':
      if(w>5 && d===1){
        body(0x39495b)
        for(const b of [2,6,9]){
          const top=b===6?16:12
          for(let j=0;j<top-3;j++){
            const s=Math.min(2,Math.floor((top-j-4)/3))
            part(b-s,0,j,b+s+1,1,j+1,j%4?pine:sea)
          }
        }
        for(const a of [4,7,10])part(a,-1,6,a+1,0,8,brass,'metal')
      }else body(walnut)
      return true
    case 'shoeLoad':
      body([slate,clay,pine,ink][(x+z)%4])
      part(0,0,0,w,d,1,pale)
      return true
    case 'entryDoor':
      body(walnut)
      for(let j=0;j<d;j+=3)part(0,j,0,1,Math.min(j+2,d),h,wood)
      part(0,v,30,1,v+1,31,brass,'metal')
      return true
    case 'desk':
      if(y===0)body(slate,'metal')
      else body(pale)
      return true
    case 'chair':
      if(y<2){
        body(slate,'metal')
        part(-4,0,-y,w+4,d,1,ink,'metal')
        part(0,-4,-y,w,d+4,1,ink,'metal')
      }else if(h<=3){
        inset(0,0,0,w,d,h,sea,'fabric')
        for(const b of [0,d-1]){
          part(u,b,h,u+1,b+1,h+3,ink,'metal')
          part(2,b,h+3,w-2,b+1,h+4,slate,'metal')
        }
      }else{
        part(0,1,0,w,d-1,h-1,slate,'fabric')
        part(0,2,h-1,w,d-2,h,slate,'fabric')
        part(w-1,2,3,w,d-2,h-2,sea,'fabric')
      }
      return true
    case 'arm':
      for(const a of [1,w-2])for(const b of [1,d-2])part(a,b,0,a+1,b+1,4,walnut)
      part(0,0,4,w,d,9,clay,'fabric')
      part(0,0,9,3,d,h,clay,'fabric')
      for(const b of [0,d-2])part(3,b,9,w,b+2,13,clay,'fabric')
      inset(3,3,9,5,d-3,15,ochre,'fabric')
      return true
    case 'keyboard':
      body(ink,'metal')
      for(let i=0;i<d;i+=2)part(1,i,0,w,i+1,h,steel,'metal')
      return true
    case 'monitor':
    case 'tv':
      if(h<6 || d<6)return false
      body(ink,'metal')
      if(id===3 && z>-40){
        part(0,1,1,1,d-1,h-1,0x1b283f,'screen')
        for(let i=2;i<h-1;i++)part(0,2,i,1,d-2-i%3,i+1,[clay,sea,steel][i%3],'screen')
      }else{
        for(let j=1;j<d-1;j++){
          const ridge=Math.round(h*(.31+.16*Math.cos(8*j/d)))
          part(0,j,1,1,j+1,h-1,0x405588,'screen')
          part(0,j,1,1,j+1,Math.round(.62*h),0xd58260,'screen')
          part(0,j,1,1,j+1,ridge,0x283a53,'screen')
        }
        part(0,v,h-4,1,v+2,h-2,0xffbd6c,'screen')
      }
      light((x-3)*cell,(z+v)*cell,(y+Math.floor(h/2))*cell,.35,.24,.52,1)
      return true
    case 'pc':
      body(ink,'metal')
      for(let i=2;i<=h-2;i+=2)part(0,1,i,1,d-1,i+1,slate,'metal')
      part(0,1,h-1,1,2,h,ochre,'light')
      return true
    case 'book':
      if(y===0)return false
      part(0,0,0,1,d,h,walnut)
      for(let j=0;j<h-1;j+=7){
        part(0,0,j,w,d,j+1,wood)
        books(1,1,j+1,Math.min(d-2,13+j%4))
      }
      part(0,0,h-1,w,d,h,wood)
      return true
    case 'shelf':
      body(wood)
      if(id===2 || id===3){
        for(const b of [2,d-3])part(0,b,-2,w+1,b+1,0,slate,'metal')
        books(0,2,1,6)
        books(0,d-7,1,5)
      }
      return true
    case 'plant':
      if(color===clay){inset(0,0,0,w,d,h,clay,'stone');return true}
      if(color===mint)return true
      part(u,v,0,u+1,v+1,h,0x766135)
      for(const [a,b,t] of [[-2,0,2],[1,0,3],[0,-2,4],[0,1,2]]){
        part(u+Math.min(0,a),v+Math.min(0,b),t,u+Math.max(1,a+1),v+Math.max(1,b+1),t+1,0x4a7248,'fabric')
        part(u+a,v+b,t+1,u+a+1,v+b+1,t+2,0x80ac58,'fabric')
      }
      return true
    case 'tray':
    case 'cushion':
    case 'seat':
      body(kind==='seat'?walnut:clay,'fabric')
      part(1,1,h-1,w-1,d-1,h,kind==='tray'?pale:mint,'fabric')
      return true
    case 'rail':
      if(id===8 && x===X){
        // Правая стенка ниши тоньше ячейки и заканчивается у соседнего шкафа.
        part(-1,0,0,0,d,h,wood)
      }else if(id===7 && h>2){
        for(const a of [0,w-1]){
          part(a,0,0,a+1,d,h,steel,'metal')
          for(const i of [1,h-2])part(a,-1,i,a+1,0,i+1,slate,'metal')
        }
        for(let i=0;i<h;i+=2)part(1,0,i,w-1,d,i+1,steel,'metal')
        part(2,0,2,w-2,d,h-3,mint,'fabric')
      }else{
        body(wood)
        part(0,0,h-1,w,d,h,slate,'metal')
        if(id===10 || id===11)for(let j=1;j<d;j+=5)part(w-1,j,0,w,j+1,h-1,walnut)
      }
      return true
    case 'washerLeft':
      if(w<3)return true
      body(porcelain,'metal')
      for(let b=-4;b<=4;b++)for(let a=-4;a<=4;a++){
        const r=a*a+b*b
        if(r<=19)part(0,v+b,7+a,1,v+b+1,8+a,r>11?slate:r<6?0x497082:ink,'metal')
      }
      part(0,0,h-4,1,d,h-3,steel,'metal')
      part(0,2,h-3,1,4,h-1,slate,'metal')
      part(0,d-5,h-3,1,d-1,h-1,ink,'screen')
      return true
    case 'stickVac':
      part(0,0,0,w,d,2,ink,'metal')
      part(u,v,2,u+1,v+1,h,steel,'metal')
      part(1,1,h-10,w-1,d-1,h-4,sea,'metal')
      part(u,v,h-2,u+1,d,h-1,slate,'metal')
      return true
    case 'sphere':
    case 'sphereFront':
      for(let i=0;i<h;i++){
        const insetX=i===0||i>=h-1?3:i===1||i===h-2?2:i<4||i>=h-4?1:0
        inset(insetX,insetX,i,w-insetX,d-insetX,i+1,porcelain,'stone')
        if(i>=3&&i<=9){
          const r=i===3||i===9?2:3
          const entry=kind==='sphere'?insetX:d-insetX-1
          part(u-r,entry,i,u+r,entry+1,i+1,ink,'metal')
        }
      }
      return true
    case 'corner':
      for(const a of [0,h-1])part(0,0,a,w,d,a+1,steel,'metal')
      for(const a of [1,2]){
        const i=Math.floor((w-1)*a/2),j=Math.floor((d-1)*a/2)
        part(i,j,0,i+1,j+1,h,0x658892,'metal')
      }
      return true
    case 'shower':
      body(porcelain,'stone')
      part(2,2,0,4,4,h,slate,'metal')
      return true
    case 'basinLeft':
      body(porcelain,'stone')
      part(1,1,0,w-1,d-1,h,0xbacccc,'stone')
      part(3,v,0,4,v+1,h,slate,'metal')
      return true
    case 'tap':
      if(h<=2){body(slate,'metal');return true}
      part(w-1,0,0,w,d,h,slate,'metal')
      part(0,0,h-1,w,d,h,steel,'metal')
      return true
    case 'wc':
      for(let i=0;i<h;i++){
        const a=i<6?1:0,b=i<3?3:i<6?2:0
        inset(a,b,i,w-a,d,i+1,i===h-3?steel:porcelain,'stone')
      }
      return true
    case 'recess':
      part(w-1,0,0,w,d,h,0x4a716d,'stone')
      for(const j of [1,4,7]){
        const t=j===4?3:4
        part(0,j,0,1,j+2,t,[sea,clay,pale][(j-1)/3],'stone')
        part(0,j,t,1,j+1,t+1,ink,'metal')
      }
      return true
    case 'valve':
      part(0,0,0,w,1,h,slate,'metal')
      for(const a of [0,w-1])part(a,0,1,a+1,1,h-1,brass,'metal')
      return true
    case 'hatch':
      body(0x889b98,'stone')
      part(1,0,1,w-1,d,h-1,0xadc4bb,'stone')
      return true
    default:return false
  }
}
