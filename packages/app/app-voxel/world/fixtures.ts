import type {Part} from './blocks'
import {storageUnits,type Unit,type Cabinet,type Motion} from './storage'
import {lightSwitches} from './switches'

export interface Fixture {
  id: string
  label: string
  type: string
  unit: Unit
  box: number[]
  u?: number
  base?: number
  top?: number
  size?: number
  pivot?: number
  right?: boolean
  travel?: number
  obstacle?: number[]
  pieces?: Part[]
  tray?: Part
  pose?: number[]
}

type Mounted=Fixture & {unit:Unit & {face:Cabinet['face']}}
export type Front=Mounted & (
  | (Motion & {unit:Cabinet,base:number,top:number,size:number,pieces?:never})
  | {type:'slide',pieces:Part[],travel:number}
  | {type:'rollout',tray:Part,travel:number}
  | {type:'dish'|'partition'|'switch'}
)
type Placement=Pick<Cabinet,'box'|'face'>

// u идёт вдоль фасада, y вверх, t от фасада в глубину корпуса. Все размеры в мм.
export function fixturePoint(unit:Placement,u:number,y:number,t:number){
  const [x,z,,X,Z]=unit.box
  switch(unit.face){
    case '-z':return [x+u,z+t,y]
    case '+z':return [x+u,Z-t,y]
    case '-x':return [x+t,z+u,y]
    case '+x':return [X-t,z+u,y]
  }
}

export function fixtureBox(unit:Placement,[u,y,t,U,Y,T]:number[]){
  const a=fixturePoint(unit,u,y,t),b=fixturePoint(unit,U,Y,T)
  return [...a.map((v,i)=>Math.min(v,b[i])),...a.map((v,i)=>Math.max(v,b[i]))]
}

export function apartmentFixtures(parts:Part[]){
  const {units:raw,skip}=storageUnits(parts)
  const units:Cabinet[]=[],list:Front[]=[]
  const snap=(n:number)=>Math.round(n/50)*50
  for(const source of raw){
    const exact=source.rows.every(row=>row.type==='drawer')&&source.id!=='vacuum'||source.id==='oven'
    const box=exact?source.box:source.box.map(snap)
    const [x,z,y,X,Z]=box
    const across=source.face.endsWith('z')
    const unit={...source,box,span:across?X-x:Z-z,depth:across?Z-z:X-x}
    units.push(unit)
    let base=y
    for(const [i,row] of unit.rows.entries()){
      if(!exact)row.to=snap(row.to)
      const {count,to:top,label:name,hinge,...motion}=row
      const size=unit.span/count
      for(let j=0;j<count;j++){
        const u=j*size
        const id=unit.id+'-'+(i+1)+'-'+(j+1)
        const label=name+(count>1?' · '+(j+1):'')
        const right=hinge?hinge==='right':!!(j%2)
        const pivot=right?u+size:u
        const box=fixtureBox(unit,[u,base,0,u+size,top,45])
        let obstacle
        if(base<1700){
          if(row.type==='drawer')obstacle=fixtureBox(unit,[u,base,-row.travel,u+size,top,0])
          if(row.type==='oven')obstacle=fixtureBox(unit,[u,base,-row.travel,u+size,base+50,0])
          if(row.type==='door')obstacle=fixtureBox(unit,[pivot-25,base,-size,pivot+25,top,0])
        }
        list.push({id,label,unit,...motion,u,base,top,size,pivot,right,box,obstacle})
      }
      base=row.to
    }
  }
  // На сетке 50 мм стойки перекрыли бы утопленный захват задней створки.
  const fixedPanels:Part[]=[]
  const hobBase=units.find(u=>u.id==='cookware')
  if(hobBase){
    const [x,z,,X,,top]=hobBase.box
    fixedPanels.push({room:4,kind:'panel',color:hobBase.color,box:[x+18,z,hobBase.rows.at(-1)!.to,X-18,z+16,top]})
  }
  for(const p of parts){
    if(p.room===9&&['coatBay','coatMat','coat','rail'].includes(p.kind)||
       p.room===8&&p.kind==='rail'&&p.box[2]===772){
      skip.add(p)
      fixedPanels.push(p)
    }
  }
  for(const [room,id,label] of [[8,'corridor-loft','Антресоль в коридоре'],[9,'entry-loft','Антресоль прихожей']] as const){
    const unit={room,id,face:'-z'} as const
    const panels=new Map<NonNullable<Part['leaf']>,Part[]>()
    for(const p of parts){
      if(p.room!==room||p.kind!=='loftSlide')continue
      skip.add(p)
      if(!p.leaf){fixedPanels.push(p);continue}
      const panel=panels.get(p.leaf)
      if(panel)panel.push(p)
      else panels.set(p.leaf,[p])
    }
    for(const [{box,shift},pieces] of panels){
      const front=shift<0
      list.push({id:id+(front?'-1-1':'-1-2'),label:label+(front?' · левая':' · правая'),
        type:'slide',unit,box,pieces,right:front,travel:Math.abs(shift)})
    }
  }
  for(const unit of lightSwitches()){
    list.push({id:unit.id,label:unit.label,unit,type:'switch',box:unit.box})
  }
  list.push({id:'dish',label:'Посудомойка',type:'dish',unit:{room:4,face:'-z'},box:[3150,3350,300,3750,3400,900]})
  list.push({id:'showerDoor',label:'Створки душевой',type:'partition',unit:{room:7,face:'-z'},box:[9250,875,100,9650,900,2000]})
  const platform=parts.find(p=>p.room===8 && p.kind==='mat')
  const tray=parts.find(p=>p.room===8 && p.kind==='sphere')
  if(platform && tray){
    skip.add(platform)
    skip.add(tray)
    const [x,z,y,X,Z]=platform.box,top=tray.box[5],travel=655
    list.push({id:'litter',label:'Платформа лотка',type:'rollout',unit:{room:8,face:'-z'},
      box:[x,z,y,X,Z,top],obstacle:[x,z-travel,y,X,Z,top],travel,tray})
  }
  const surfaces:Fixture[]=[],partIds=new Map<Part,string>()
  // Точки для посадки задают положение глаз и направление взгляда.
  function item(id:string,room:number,label:string,kind:string[]|((p:Part)=>boolean),type='device',pose?:number[]){
    const matches=parts.filter(p=>p.room===room && (typeof kind==='function'?kind(p):kind.includes(p.kind)))
    if(!matches.length)return
    const box=[0,1,2,3,4,5].map(i=>(i<3?Math.min:Math.max)(...matches.map(p=>p.box[i])))
    surfaces.push({id,label,type,unit:{room},box,pose})
    for(const part of matches)partIds.set(part,id)
  }
  item('hob',4,'Варочная панель',['hob'])
  item('coffee',4,'Кофемашина',['coffee06'])
  item('kettle',4,'Чайник',['kettle06'])
  item('kitchenTap',4,'Кран на кухне',['tap','sink'],'water')
  item('bathTap',7,'Кран у раковины',p=>p.kind==='basinLeft'||p.kind==='tap' && p.box[2]<1500,'water')
  item('shower',7,'Душ',p=>p.kind==='shower'||p.kind==='tap' && p.box[2]>1500,'water')
  item('washer',6,'Стиральная машина',['washerLeft'])
  for(const room of [1,2,3,4]){
    item('screen-'+room,room,room===3?'Мониторы':room===2?'Монитор':'Телевизор',['monitor','tv'],'screen')
  }
  item('sofa',4,'Диван',['pairSeat','endSeat'],'seat',[1730,1870,1250,-.24,.06])
  item('stool1',4,'Стул у стола · 1',p=>p.kind==='round' && p.box[1]<1500,'seat',[4000,1300,1430,1.57,-.48])
  item('stool2',4,'Стул у стола · 2',p=>p.kind==='round' && p.box[1]>=1500,'seat',[4000,1900,1430,1.57,-.48])
  item('bed',1,'Кровать',['bed'],'bed',[7660,-1550,960,1.45,.25])
  item('pouf',1,'Пуф',['pouf'],'seat',[9750,-380,1160,0,-.18])
  item('desk',3,'Рабочее кресло',['chair'],'seat',[3010,-1990,1250,1.37,-.18])
  item('officeChair',2,'Рабочее кресло',['chair'],'seat',[6030,-2220,1250,1.57,-.15])
  item('armchair',2,'Кресло',['arm'],'seat',[4830,-2370,1190,1.92,-.1])
  item('bench',10,'Скамья',['seat'],'seat',[400,-520,1180,0,-.04])
  for(const part of parts){
    if(part.kind==='lamp')partIds.set(part,'light-'+part.room)
    if(part.kind==='workLight')partIds.set(part,'light-work')
  }
  return {units,skip,list,surfaces,partIds,fixedPanels}
}
