import type {createHome,Point} from './map'
import type {Fixture} from './fixtures'

export function createDemo(home:ReturnType<typeof createHome>){
  const catalog=new Map([...home.fixtures.list,...home.fixtures.surfaces].map(f=>[f.id,f]))
  const person={x:0,z:0,angle:0,distance:0}
  let nav:ReturnType<typeof home.navigation>,values:Record<string,boolean>,seat:Fixture|null
  const can=(p:Point)=>nav.can(p,values.dish)
  function inSwing(f:Fixture,p:Point){
    if(f.type!=='door' || !f.obstacle || !f.unit.face || !f.size)return false
    // Расстояние до сектора, который проходит створка от 0 до 90 градусов.
    const axis=f.unit.face.endsWith('z')?0:1
    const point=[p.x,p.z]
    const along=(point[axis]-f.box[axis+(f.right?3:0)])*(f.right?-1:1)
    const sign=f.unit.face.startsWith('-')?-1:1
    const out=sign*(point[1-axis]-f.box[1-axis+(sign>0?3:0)])
    const r=Math.max(0,Math.hypot(Math.max(0,along),Math.max(0,out))-f.size)
    return Math.hypot(Math.min(along,0),Math.min(out,0),r)<home.radius
  }
  function clearance(f:Fixture):(p:Point)=>boolean{
    if(values[f.id])return f.type==='door'?p=>can(p) && !inSwing(f,p):can
    if(!(f.obstacle || f.id==='dish'))return can
    const expanded=home.navigation(home.fixtures.list.flatMap(o=>o.obstacle && (values[o.id]||o===f)?[o.obstacle]:[]),values.showerDoor)
    return p=>can(p) && expanded.can(p,values.dish || f.id==='dish') && !inSwing(f,p)
  }
  const route=(from:Point,to:Point)=>nav.route(from,to,values.dish)
  function reset(){
    nav=home
    values=Object.fromEntries([...catalog.values()].map(f=>[f.id,f.type==='switch'||f.type==='screen']))
    seat=null
    const {x,z,angle}=home.targets.home
    Object.assign(person,{x,z,angle,distance:0})
  }
  function use(id:string):{ok:true,active:boolean}|{ok:false,reason:string}{
    const f=catalog.get(id)
    if(!f)return {ok:false,reason:'Предмет не найден'}
    if(f.pose){
      if(seat)values[seat.id]=false
      seat=seat===f?null:f
      values[id]=!!seat
      return {ok:true,active:values[id]}
    }
    if(inSwing(f,person))return {ok:false,reason:'Вы на пути створки. Отойдите на шаг.'}
    const next={...values,[id]:!values[id]}
    if(next[id] && f.type==='slide'){
      for(const other of catalog.values())if(other!==f && other.unit===f.unit)next[other.id]=false
    }
    if(next[id] && f.type==='door' && f.unit.face){
      // Встречные створки на общем ребре не должны проходить друг сквозь друга.
      for(const other of catalog.values()){
        if(other.type!=='door' || !values[other.id] || other.unit.face!==f.unit.face || f.right===other.right)continue
        const axis=f.unit.face.endsWith('z')?0:1
        const a=f.box,b=other.box
        if(a[2]<b[5] && b[2]<a[5] && a[1-axis]===b[1-axis] &&
          a[axis+(f.right?3:0)]===b[axis+(other.right?3:0)])next[other.id]=false
      }
    }
    let paths=nav
    if(f.obstacle || f.type==='partition'){
      const obstacles=home.fixtures.list.flatMap(o=>next[o.id] && o.obstacle?[o.obstacle]:[])
      paths=home.navigation(obstacles,next.showerDoor)
    }
    if(!paths.can(person,next.dish))return {ok:false,reason:'Мало места. Отойдите на шаг.'}
    nav=paths
    values=next
    return {ok:true,active:values[id]}
  }
  function locate(x:number,z:number){
    if(!can({x,z}))return false
    if(seat)use(seat.id)
    Object.assign(person,{x,z})
    return true
  }
  function move(dx:number,dz:number,angle:number){
    const length=Math.hypot(dx,dz)
    if(![dx,dz,angle].every(Number.isFinite) || length>1000)throw RangeError('Недопустимый шаг')
    if(!length)return
    if(seat)use(seat.id)
    person.angle=angle
    const steps=Math.ceil(length/10)
    for(let i=0;i<steps;i++){
      const {x,z}=person
      const nextX=x+dx/steps,nextZ=z+dz/steps
      if(can({x:nextX,z}))person.x=nextX
      if(can({x:person.x,z:nextZ}))person.z=nextZ
      person.distance+=Math.hypot(person.x-x,person.z-z)/1000
    }
  }
  function preview(ids:string[]){
    if(!Array.isArray(ids)||!ids.length)return {ok:false,reason:'Выберите точки маршрута'}
    let from:Point=person,metres=0
    const legs:{id:string,metres:number,path:Point[]}[]=[]
    for(const id of ids){
      if(typeof id!=='string' || !Object.hasOwn(home.targets,id))return {ok:false,reason:'Неизвестная точка'}
      const to=home.targets[id],path=route(from,to)
      if(!path)return {ok:false,reason:'Нет прохода к точке «'+to.label+'»'}
      const start=metres
      for(let i=1;i<path.length;i++)metres+=Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z)/1000
      legs.push({id,metres:metres-start,path})
      from=to
    }
    return {ok:true,metres,legs}
  }
  function objects(){
    return [...catalog.values()].map(({id,label,type,unit,box})=>({
      id,label,type,room:unit.room,box:box.slice(),active:values[id]
    }))
  }
  reset()
  return {use,move,locate,reset,can,route,objects,preview,catalog,person,clearance,roomAt:home.roomAt,
    get seat(){return seat},get values(){return values},
    state:()=>({person:{...person},fixtures:{...values},seat:seat?.id??null,room:seat?.unit.room??home.roomAt(person)})}
}
