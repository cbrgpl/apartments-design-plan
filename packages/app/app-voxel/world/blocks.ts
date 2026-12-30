import type {VoxelProject} from './project'

// Согласованный SVG 06cp, снимок 269e0d06d3d5, сценарий c9f02784018f. Габариты читаем без запуска просмотрщика из истории.


export interface Part {
  box: number[]
  color: number
  room: number
  kind: string
  cuts?: number[]
  leaf?: {box:number[],shift:number}
}

// Исходные габариты — миллиметры, начало координат и оси как в SVG 06.
export const finish={
  wall:0xf0e7d6, sill:0xebdfca, lintel:0xf0e7d6, pipe:0xb8b5a6, window:0xa3d7dd,
  wood:0xc28752, pale:0xedd3a4, pine:0x225d54, sea:0x488982, mint:0xa2cbb3,
  linen:0xfaf3db, slate:0x384653, ink:0x273543, ochre:0xeab362, clay:0xcc714f,
  tile:0xa2bcb9, floor:0xdfb785
}
const defaults:Partial<Record<string,keyof typeof finish>>={tech:'slate',water:'linen',pets:'clay',light:'ochre'}
const materials:Partial<Record<string,keyof typeof finish>>={
  wall:'wall',sill:'sill',lintel:'lintel',pipe:'pipe',window:'window',cab:'pale',built:'pale',
  kBase:'pine',kGap:'pine',kTop:'pale',dish:'sea',oven:'ink',hob:'ink',hood06:'slate',
  sink:'slate',fridge:'slate',monitor:'ink',tv:'ink',coffee06:'slate',kettle06:'clay',
  glass:'window',corner:'window',chair:'slate',round:'clay',seat:'sea',pouf:'clay',coupe:'mint',linen:'sea',
  rug:'mint',mat:'clay',lamp:'ochre',chase:'tile',shower:'linen',plant:'clay',bowl:'ochre',
  sisal:'ochre',scratchPost:'ochre',hammock:'clay',catStep:'sea',kennel:'sea',pc:'ink'
}

// Делим прямоугольный контур комнаты с уступами на непересекающиеся полосы.
export function roomFloor(points:string){
  const path=points.split(' ').map(pair=>pair.split(',').map(Number))
  const ys=[...new Set(path.map(p=>p[1]))].sort((a,b)=>a-b)
  const strips:number[][]=[]
  for(let i=1;i<ys.length;i++){
    const y=ys[i-1],Y=ys[i],xs=[]
    for(let j=0;j<path.length;j++){
      const [x,a]=path[j],b=path[(j+1)%path.length][1]
      if(Math.min(a,b)<=y && Math.max(a,b)>=Y)xs.push(x)
    }
    xs.sort((a,b)=>a-b)
    for(let j=0;j<xs.length;j+=2)strips.push([xs[j],y,-160,xs[j+1],Y,0])
  }
  return strips
}

// Одна геометрия купе для статической прогулки и подвижных деталей воксельного вида.
function loftBlocks(result:Part[],room:number,slide:VoxelProject['voxelPlan']['corridorSlide06']){
  const add=(box:number[],color:number,leaf?:Part['leaf'])=>result.push({box,color,room,kind:'loftSlide',leaf})
  const {front,rear,bottom,top,frontShift,rearShift}=slide
  for(const rail of [bottom,top])add(rail,finish.slate)
  for(const leaf of [{box:front,shift:-frontShift},{box:rear,shift:rearShift}]){
    const [x,y,z,X,Y,Z]=leaf.box
    const grip=leaf.box===front?X-35:x+15
    const color=leaf.box===front?finish.mint:finish.sea
    // Утопленный захват 20 × 76 мм у внешней кромки.
    add([x,y,z,grip,Y,Z],color,leaf)
    add([grip+20,y,z,X,Y,Z],color,leaf)
    add([grip,y,z,grip+20,Y,z+22],color,leaf)
    add([grip,y,z+98,grip+20,Y,Z],color,leaf)
    add([grip,y+5,z+22,grip+20,Y,z+98],finish.ink,leaf)
  }
  const [x,,z,X,y]=bottom
  const bin=(a:number,b:number,w:number,d:number,h:number)=>{
    add([a,b,z,a+w,b+d,z+h],finish.ochre)
    add([a+w/2-40,b-2,z+h-90,a+w/2+40,b,z+h-55],finish.linen)
  }
  if(room===8){
    for(const a of [x+8,x+316,X-636,X-318])bin(a,y+24,300,510,285)
  }else{
    for(const a of [X-378,X-756])bin(a,y+37,330,390,220)
    bin(x+44,y+20,580,240,165)
  }
}
export function apartmentBlocks({rooms,voxelPlan}:VoxelProject){
  const {items,baseDrawerCuts06,entrySlide06,corridorSlide06,board06}=voxelPlan
  const result:Part[]=[]
  const add=(box:number[],material:keyof typeof finish,room:number,kind:string)=>result.push({box,color:finish[material],room,kind})
  for(const [room,,,,polygon] of rooms){
    for(const box of roomFloor(polygon))add(box,[6,7,10,11].includes(room)?'tile':'floor',room,'floor')
  }
  for(const {room,layer,kind,parts,name,sliding} of items){
    if(kind==='coatBay'){
      for(const panel of parts)add(panel,'wood',room,kind)
      // Плечики и одежда из примера наполнения entryFace, центр на штанге.
      for(const [u,mat,length] of [[150,'sea',980],[290,'clay',850],[430,'slate',980],[570,'pale',760],[710,'pine',885],[860,'ochre',980]] as const){
        const x=6790-u
        add([x-5,3645,1920,x+5,3655,1965],'slate',room,'coat')
        add([x-55,3430,1920-length,x+55,3870,1920],mat,room,'coat')
      }
      continue
    }
    if(kind==='coatMat'){
      add(parts[0],'pine',room,kind)
      continue
    }
    if(kind==='kBase'&&parts[0][0]<2860){
      result.push({box:parts[0],room,kind,color:finish.pine,cuts:baseDrawerCuts06})
      continue
    }
    if(sliding||kind==='loftSlide'){
      loftBlocks(result,room,sliding?corridorSlide06:entrySlide06)
      if(!sliding)continue
      const [x,,z,X,Y,Z]=parts[0],t=board06
      const [a,b,c,A]=corridorSlide06.bottom
      for(const board of [
        [x,b,z,a,Y,Z],[A,b,z,X,Y,Z],[a,b,z,A,Y,c],
        [a,b,Z-t,A,Y,Z],[a,Y-t,c,A,Y,Z-t]
      ])add(board,'pale',room,'loftSlide')
      continue
    }
    if(name==='Антресоль · прихожая'||name==='С3 · большой ящик для мелочей'){
      for(const board of parts)add(board,'pale',room,'loftSlide')
      continue
    }
    for(const [i,box] of parts.entries()){
      const [x,y,z,X,Y,Z]=box
      const put=(material:keyof typeof finish,b=box)=>add(b,material,room,kind)
      if(kind==='door'||kind==='passage'){
        add([x,y,-160,X,Y,0],'floor',room,'floor')
        if(name==='Проём · Вход в квартиру'){
          add([x+55,y,0,x+135,Y,Z],'wood',9,'entryDoor')
          add([x,y+60,960,x+55,y+250,1010],'ochre',9,'handle')
        }
        continue
      }
      if(kind==='pairSeat'||kind==='endSeat'){
        put('pine',[x,y,z,X,Y,330])
        put('sea',[x,Y-195,330,X,Y,Z])
        for(let a=x;a<X;a+=700){
          put('sea',[a+16,y,330,a+684,Y-195,492])
          put(a===x?'ochre':'linen',[a+145,Y-350,492,a+530,Y-195,754])
        }
      }else if(kind==='bed'&&i===1){
        put('wood',[x,y,z,X,Y,280])
        put('linen',[x,y,280,X,Y,Z])
        put('sea',[x+620,y,Z,X,Y,Z+110])
        put('mint',[X-380,y,Z+110,X-80,Y,Z+145])
        for(const a of [y+80,y+850])put('linen',[x+60,a,Z,x+470,a+665,Z+145])
      }else if(kind==='chair' && i===0){
        put('slate',[x,y,z,X,Y,z+100])
        put('slate',[x,y,z,x+100,Y,Z])
      }else if(kind==='round'){
        put('slate',[x+40,y+40,z,X-40,Y-40,z+65])
        put('slate',[x+145,y+145,z,X-145,Y-145,Z-85])
        put('clay',[x,y,Z-85,X,Y,Z])
      }else if(kind==='oven' || kind==='micro06' && i===0){
        put('slate')
        put('ink',[x+65,y-12,z+75,X-65,y+30,Z-115])
        put('pale',[x+80,y-28,Z-108,X-80,y,Z-75])
      }else if(kind==='fridge'){
        put('slate')
        put('ink',[x,y-12,z+630,X,y+15,z+675])
        put('pale',[X-76,y-22,z+840,X-41,y,z+1340])
      }else if(kind==='washerLeft'){
        put('linen')
        put('ink',[x-14,y+115,z+155,x+15,Y-115,z+570])
        put('window',[x-25,y+180,z+215,x-14,Y-180,z+515])
      }else if(kind==='rug'){
        put('mint')
        for(const u of [x+80,X-160])put('linen',[u,y,Z,u+80,Y,Z+6])
      }else if(kind==='plant'){
        put('clay')
        put('pine',[x,y,Z,X,Y,Z+300])
        put('mint',[x-65,y-65,Z+80,X+65,Y+65,Z+190])
      }else if(kind==='table' && i===0){
        put('wood')
        for(const a of [y+300,y+840])put('linen',[x+160,a-110,Z,x+395,a+110,Z+25])
      }else{
        put(materials[kind] ?? defaults[layer] ?? 'wood')
      }
    }
  }
  return result
}
