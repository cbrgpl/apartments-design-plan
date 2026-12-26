'use strict'

// Координаты схемы в мм. X вправо, Z в глубину листа, Y по высоте в WebGL.
const cell=50, width=228, depth=166, plane=width*depth, height=62
const ix=x=>Math.round((x+500)/cell), iz=z=>Math.round((z+3800)/cell), iy=y=>Math.round((y+250)/cell)
const kindId={floor:1,wood:2,sky:3,light:4,stone:5,screen:6,fabric:7,metal:8,wall:9}

function voxelize(parts,room,layer){
  const inside=layer==='inside',cut=layer==='cut'
  const grid=new Uint32Array(plane*height),lights=[]
  const floors=parts.filter(p=>p.room===room && p.kind==='floor').map(p=>p.box)
  const nearby=(x,z)=>floors.some(([a,b,,A,B])=>x>=a-310&&x<A+310&&z>=b-310&&z<B+310)
  const box=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]
  const light=(x,z,y,power,r=1,g=.55,b=.24)=>lights.push([ix(x),iy(y),iz(z),power,r,g,b])
  function fill(id,[x,z,y,X,Z,Y],color,type='wood'){
    if(!inside && room && id && room!==id)return
    const top=cut?Math.min(Y,id?1280:700):Y
    if(top<=y)return
    const a=ix(x),b=iz(z),c=iy(y)
    const A=Math.max(a+1,ix(X)),B=Math.max(b+1,iz(Z)),C=Math.max(c+1,iy(top))
    if(a<1||b<1||c<1||A>=width||B>=depth||C>=height)throw RangeError('Габарит вне сетки вокселей')
    const paint=color+(kindId[type]<<24)
    for(let j=b;j<B;j++)for(let i=a;i<A;i++){
      if(!inside && room && !id && !nearby((i+.5)*cell-500,(j+.5)*cell-3800))continue
      for(let k=c;k<C;k++)grid[k*plane+j*width+i]=paint
      box[0]=Math.min(box[0],i);box[1]=Math.min(box[1],c);box[2]=Math.min(box[2],j)
      box[3]=Math.max(box[3],i+1);box[4]=Math.max(box[4],C);box[5]=Math.max(box[5],j+1)
    }
  }
  for(const {box:bounds,color,room:id,kind} of parts){
    const [x,z,y,X,Z,Y]=bounds
    const cx=(x+X)/2,cz=(z+Z)/2
    const add=(b,tint,style)=>fill(id,b,tint,style)
    if(kind==='lamp' && X-x>100){
      if(y>2400)light(cx,cz,2200,id===4 ? .75 : 1.4,1,.66,.45)
      else light(cx,cz,y-100,1.35)
    }
    if(kind==='window'){
      if(!id)light(cx,cz,1550,4.8,.38,.55,1.12)
      if(layer==='open')continue
      const along=X-x>Z-z
      const frame=(lo,hi,v,V,tint,style)=>add(along?[lo,cz,v,hi,cz+50,V]:[cx,lo,v,cx+50,hi,V],tint,style)
      const l=along?x:z,r=along?X:Z
      frame(l,r,y,Y,0x8ba7c7,inside?'sky':'metal')
      for(const u of [l,(l+r)/2,r-50])frame(u,u+50,y,Y,0x5d5352,'metal')
      for(const v of [y,Y-350,Y-50])frame(l,r,v,v+50,0x5d5352,'metal')
      add([x,z,y-75,X,Z,y],0xead5b9)
      continue
    }
    if(kind==='floor'){
      add([x,z,y,X,Z,-50],0x342b38,'stone')
      add([x,z,-50,X,Z,0],color,color===finish.tile?'stone':'floor')
      if(inside && id!==11)add([x,z,2550,X,Z,2650],0xd2bdaf,'wall')
      continue
    }
    if(layer==='open' && (!id || kind==='lamp' && y>1500))continue
    if(kind==='lamp'){
      if(y>2400)add(bounds,0xffdfa4,'light')
      else if(id===4 && X-x>100){
        for(let i=0;i<4;i++){
          const r=190-i*40
          add([cx-r,cz-r,y+70+i*50,cx+r,cz+r,y+120+i*50],i===0?0xb27037:0x393142,'metal')
        }
        add([cx-100,cz-100,y-55,cx+100,cz+100,y+90],0xffba51,'light')
      }else add(bounds,color,X-x>100?'light':'metal')
      continue
    }
    if(kind==='workLight'){
      add(bounds,0xffb844,'light')
      continue
    }
    if(kind==='wall' || kind==='sill' || kind==='lintel' || kind==='pipe'){
      add(bounds,color,'wall')
      if(y===0)add([x-13,z-13,0,X+13,Z+13,100],0x6c4840)
      continue
    }
    if(kind==='corner' || kind==='glass'){
      add(bounds,0x627888,'metal')
      continue
    }
    const style=['bed','pouf','rug','mat','pairSeat','endSeat','cushion','doormat','hammock'].includes(kind)?'fabric':
      ['tv','monitor'].includes(kind)?'screen':
      ['fridge','sink','oven','tap','hob','micro06','washerLeft','pc','kettle06','coffee06','rail'].includes(kind)?'metal':
      ['chase','shower','basinLeft','wc','kTop'].includes(kind)?'stone':'wood'
    add(bounds,color,style)
    if(kind==='kBase'||kind==='kGap'||kind==='dish'||kind==='cab' && id===4){
      for(const a of [x,X-50])add([a,z-45,y,a+50,z,Y],0x765440)
      if(y===0)for(const h of [260,580])add([x+50,z-35,h,X-50,z,h+32],0x2a3437,'metal')
      add([x+100,z-55,y<100?Y-100:y+70,X-100,z,y<100?Y-50:y+110],0xd5a055,'metal')
    }
    if(kind==='kTop')add([x,z-48,Y-56,X,z,Y],0xb28c64)
    if(kind==='plant'){
      for(let i=0;i<6;i++){
        const a=i*2.4,u=cx+Math.cos(a)*115,v=cz+Math.sin(a)*115
        add([u-60,v-60,Y+90,u+75,v+75,Y+170+i*28],i%2?0x88975a:0x446649,'fabric')
      }
    }
  }
  // Свет и декоративные детали в пределах рабочих поверхностей 4С.
  const kitchen=(b,color,type)=>fill(4,b,color,type)
  if(inside){
    fill(11,[-400,-3450,-100,-350,-2110,2750],0x7788ac,'sky')
    fill(11,[-350,-3510,-100,940,-3460,2750],0x7788ac,'sky')
    light(0,-2520,1450,1.66,.4,.64,1.2)
    light(220,-1320,1780,1.3,.5,.66,1.18)
    light(9420,550,1700,1.18,1,.77,.52)
    light(5720,1930,1570,.95,1,.64,.38)
    fill(7,[9570,290,1870,9640,850,1930],0xffce82,'light')
    for(let x=0;x<8;x++)fill(9,[5580+x*130,3340,760,5620+x*130,3360,2010],0x795643)
  }
  for(const x of [1860,2450,3100,3770,4420]){
    light(x,3490,1350,.61,1,.48,.17)
  }
  kitchen([1670,3580,1420,4950,3620,1470],0xffb035,'light')
  // Кирпичный фартук и посуда — детали стилизации.
  for(let h=900;h<1500;h+=100)for(let x=1650+(h%200?100:0);x<4850;x+=250){
    const hue=[0xad634c,0x804636,0x8f5440,0x9d6b50][(x/50+h/100)%4]
    kitchen([x,3890,h,Math.min(x+225,4950),3950,h+95],hue,'stone')
  }
  for(const z of [1300,1900]){
    kitchen([4680,z-60,900,4800,z+60,1040],0xbc4526,'stone')
    kitchen([4700,z-40,1030,4780,z+40,1060],0x442333)
    kitchen([4800,z-20,950,4850,z+30,1020],0xdc6435,'stone')
    kitchen([4460,z-60,950,4620,z+60,990],0xc8813e)
    kitchen([4500,z-45,1000,4590,z+45,1035],0xffcb66)
    kitchen([4330,z+150,900,4520,z+180,930],0x918c86,'metal')
  }
  kitchen([4690,1500,900,4850,1700,1060],0x7c4434,'stone')
  kitchen([4750,1580,1050,4800,1630,1240],0x435432,'fabric')
  for(let i=0;i<9;i++){
    const a=i*2.37,x=4770+Math.sin(a)*115,z=1600+Math.cos(a)*110
    kitchen([x-55,z-55,1060+i*20,x+65,z+70,1200+i*20],i%2?0x75a245:0x436631,'fabric')
  }
  for(const [x,z] of [[3010,3530],[3320,3530],[3010,3780],[3320,3780]]){
    kitchen([x-92,z-84,938,x+92,z+85,963],0x68515c,'metal')
    kitchen([x-52,z-45,971,x+52,z+45,985],0x201d27,'metal')
  }
  kitchen([2910,3300,640,3410,3360,682],0xc4783d,'metal')
  kitchen([3050,3310,714,3200,3340,759],0xff843a,'light')
  kitchen([1740,3380,1000,2010,3450,1180],0x181822,'metal')
  kitchen([1800,3370,1200,1930,3400,1250],0x65c9d2,'light')
  kitchen([1830,3350,970,1930,3430,1060],0xffdfbd,'stone')
  kitchen([2160,3430,1160,2330,3600,1210],0x271c24,'metal')
  kitchen([1740,3500,1780,1960,3620,2040],0x152531,'metal')
  kitchen([1110,3340,1310,1590,3390,1490],0x282631,'metal')
  for(let i=0;i<6;i++){
    const a=3650+i*64
    kitchen([a,3720,900,a+53,3810,1040+i%3*50],[0x4f6943,0xa3351d,0xcc8e49][i%3],'stone')
  }
  light(1450,540,1280,1.12,.28,.49,1)
  return {grid,lights,box}
}
