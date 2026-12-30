import {finish,type Part} from './blocks'
import {furnishCabinet} from './cabinets'
import {cell,width,depth,plane,height,ix,iy,iz,kindId,type Style} from './coordinates'
import {fixtureBox,type apartmentFixtures} from './fixtures'
import {furnishKitchen} from './kitchen'
import {furnishRoom} from './rooms'

export function voxelize(parts:Part[],room:number,layer:string,fixtures?:ReturnType<typeof apartmentFixtures>){
  const inside=layer==='inside',cut=layer==='cut'
  const grid=new Uint32Array(plane*height),lights:number[][]=[],targets:{id:string,box:number[]}[]=[]
  const floors=parts.filter(p=>p.room===room && p.kind==='floor').map(p=>p.box)
  const nearby=(x:number,z:number)=>floors.some(([a,b,,A,B])=>x>=a-310&&x<A+310&&z>=b-310&&z<B+310)
  const box=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]
  const light=(x:number,z:number,y:number,power:number,r=1,g=.55,b=.24)=>lights.push([ix(x),iy(y),iz(z),power,r,g,b])
  function fill(id:number,[x,z,y,X,Z,Y]:number[],color:number,type:Style='wood',object?:string){
    if(!inside && room && id && room!==id)return
    const top=cut?Math.min(Y,id?1280:700):Y
    if(top<=y)return
    const a=ix(x),b=iz(z),c=iy(y)
    const A=Math.max(a+1,ix(X)),B=Math.max(b+1,iz(Z)),C=Math.max(c+1,iy(top))
    if(a<1||b<1||c<1||A>=width||B>=depth||C>=height)throw RangeError('Габарит вне сетки вокселей')
    const paint=color+(kindId[type]<<24)
    if(inside && object)targets.push({id:object,box:[a,b,c,A,B,C]})
    for(let j=b;j<B;j++)for(let i=a;i<A;i++){
      if(!inside && room && !id && !nearby((i+.5)*cell-500,(j+.5)*cell-3800))continue
      for(let k=c;k<C;k++)grid[k*plane+j*width+i]=paint
      box[0]=Math.min(box[0],i);box[1]=Math.min(box[1],c);box[2]=Math.min(box[2],j)
      box[3]=Math.max(box[3],i+1);box[4]=Math.max(box[4],C);box[5]=Math.max(box[5],j+1)
    }
  }
  if(fixtures){
    for(const unit of fixtures.units){
      if(cut && unit.id==='pets')continue
      furnishCabinet(unit,(local,tint,style)=>fill(unit.room,fixtureBox(unit,local),tint,style))
    }
  }
  for(const part of parts){
    if(fixtures?.skip.has(part))continue
    const {box:bounds,color,room:id,kind}=part
    const [x,z,y,X,Z,Y]=bounds
    const cx=(x+X)/2,cz=(z+Z)/2
    const object=fixtures?.partIds.get(part)
    const add=(b:number[],tint:number,style?:Style)=>fill(id,b,tint,style,object)
    if(kind==='lamp' && X-x>100){
      if(y>2400)light(cx,cz,2200,id===4 ? .75 : 1.4,1,.66,.45)
      else if(id===4)light(cx,cz,y-100,1.35)
    }
    if(kind==='window'){
      if(!id)light(cx,cz,1550,4.8,.38,.55,1.12)
      if(layer==='open')continue
      const along=X-x>Z-z
      const frame=(lo:number,hi:number,v:number,V:number,tint:number,style:Style,offset=0)=>{
        const edge=(along?cz:cx)+offset
        add(along?[lo,edge,v,hi,edge+cell,V]:[edge,lo,v,edge+cell,hi,V],tint,style)
      }
      const l=along?x:z,r=along?X:Z
      frame(l,r,y,Y,0x8ba7c7,inside?'sky':'metal')
      const mid=(l+r)/2
      for(const u of [l,mid,r-50])frame(u,u+50,y,Y,0x594a48,'metal')
      for(const v of [y,Y-350,Y-50])frame(l,r,v,v+50,0x5d5352,'metal')
      if(!id){
        for(const u of [l,mid,r-50])frame(u,u+50,y,Y,0xdcc5a1,'wood',cell)
        for(const h of [y,Y-50])frame(l,r,h,h+50,0xdcc5a1,'wood',cell)
        frame(mid,mid+50,y+450,y+600,0xb3865b,'metal',2*cell)
        add([x,z,y-50,X+(along?0:100),Z+(along?100:0),y],0xead5b9)
      }
      continue
    }
    if(kind==='floor'){
      add([x,z,y,X,Z,-50],0x342b38,'stone')
      add([x,z,-50,X,Z,0],color,color===finish.tile?'stone':'floor')
      if(inside && id!==11)add([x,z,2550,X,Z,2650],0xd2bdaf,'wall')
      if(!id && layer!=='open'){
        // Обрамление идёт по внешнему краю проёма, проход остаётся свободным.
        const along=X-x>Z-z
        for(const a of along?[x-cell,X]:[z-cell,Z])
          add(along?[a,z-cell,0,a+cell,Z+cell,2100]:[x-cell,a,0,X+cell,a+cell,2100],0xb88c64)
        add([x-cell,z-cell,2100,X+cell,Z+cell,2200],0xb88c64)
      }
      continue
    }
    if(layer==='open' && !id)continue
    // В макетах потолок снят. Оставляем рассеянный свет без висящих в воздухе плафонов.
    if(!inside && kind==='lamp' && y>1500)continue
    // При ручном срезе макета убираем настенные предметы выше опорной стены.
    if(cut && (['glass','strip','petCab'].includes(kind) || id===1 && ['lamp','tv'].includes(kind)
      || kind==='coat'||kind==='rail' && y>700))continue
    if(id===4 && furnishKitchen({kind,bounds,color,add,light},part.cuts))continue
    if(id>0 && id!==4 && furnishRoom({id,kind,bounds,color,add,light}))continue
    if(kind==='lamp'){
      if(y>2400)add(bounds,0xffdfa4,'light')
      else add(bounds,color,X-x>100?'light':'metal')
      continue
    }
    if(kind==='wall' || kind==='sill' || kind==='lintel' || kind==='pipe'){
      add(bounds,color,'wall')
      if(y===0 && kind!=='pipe')add([x-cell,z-cell,0,X+cell,Z+cell,100],0x6c4840)
      continue
    }
    const style=['rug','mat','doormat'].includes(kind)?'fabric':
      kind==='monitor'?'screen':kind==='chase'?'stone':'wood'
    add(bounds,color,style)
  }
  // Фон за панорамным остеклением и рассеянный свет из соседних зон.
  if(inside){
    fill(11,[-400,-3450,-100,-350,-2110,2750],0x7788ac,'sky')
    fill(11,[-350,-3510,-100,940,-3460,2750],0x7788ac,'sky')
    light(0,-2520,1450,1.66,.4,.64,1.2)
    light(220,-1320,1780,1.3,.5,.66,1.18)
    light(9420,550,1700,1.18,1,.77,.52)
    light(5720,1930,1570,.95,1,.64,.38)
  }
  return {grid,lights,box,targets}
}
