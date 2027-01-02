import type {ArchitecturalScene} from 'architectural-plan'
import type {DesignEngine,Trace,Vec3,View} from '@apartments/viewer'
import type {Context,Guides,Sheet} from '../project'
import {cabinetLoads,lightStudy,storageExamples} from './layout.ts'
import {pipeStudy,robotPath} from './services.ts'

/** Ориентиры камеры в порядке номеров на изображении. */
export function figureLegend(g:Guides,{markers,camera,preset=0}:Sheet['figures'][number]){
  if(!markers||!camera)return []
  const labels=g.cameras[camera][preset].description.split(' · ')
  if(labels.length!==markers.length)throw new Error(camera+'.markers.'+preset)
  return labels
}

/** Одна конфигурация интерактивной иллюстрации и её кадра на бумаге. */
export function configureFigure(e:DesignEngine,scene:ArchitecturalScene,g:Guides,sheet:Sheet,index:number,language?:Context['language']){
  const {study='',target,view,preset=0,camera,include,markers,labels=[],dimensions=[],arrows=[],openRef}=sheet.figures[index]
  const config=g.presentation
  const text=(s:string)=>language?.text(s)??s
  const codes=language?.locale==='en'?['A','B','C','D']:['А','Б','В','Г']
  const traces:Trace[]=[]
  const tree=e.scene.index!
  const node=tree.nodes.get(target)
  const color='#09746b'
  const tag=(at:Vec3,label:string,ink=color)=>traces.push({points:[at],label,color:ink})
  e.scene.hide(include?scene.roots.filter(n=>!include.includes(n.id)).map(n=>n.id):[])
  if(include)e.scene.region()
  e.scene.offsets(new Map())
  e.scene.layers()
  e.camera.setProjection('orthographic')
  e.camera.setView(view as View)
  e.renderer.setStyle(target&&view!=='top'?'materials':'diagram')
  e.clipping.set(!target&&study!=='pose'?{axis:'z',min:0,max:13500}:undefined)
  e.camera.fit(target||sheet.room,1.22)
  if(openRef)e.motion.move(openRef,1)
  if(!study&&!dimensions.length&&!arrows.length&&!labels.length)return traces
  const box=(id:string)=>e.scene.bounds(id)
  function line(points:Vec3[],ink=color,dashed=true){traces.push({points,color:ink,dashed,weight:2})}
  function rectangle(id:string){
    const {min:[x,y,z],max:[X,Y]}=box(id)
    line([[x,y,z],[X,y,z],[X,Y,z],[x,Y,z],[x,y,z]],'#b45a20',false)
  }
  if(study==='pose'){
    const cam=g.cameras[camera??target][preset]
    e.camera.setView('front')
    const angle=camera?(tree.nodes.get(camera)?.rotation??0)-cam.a:cam.a
    e.camera.orbit(angle*Math.PI/180,cam.b)
    if(include){
      const boxes=include.map(box)
      const edge=(i:number)=>[Math.min(...boxes.map(b=>b.min[i])),Math.max(...boxes.map(b=>b.max[i]))]
      const [x,X]=edge(0),[y,Y]=edge(1),[z,Z]=edge(2)
      e.camera.frame({min:[x,y,z],max:[X,Y,Z]},1.15)
    }else e.camera.fit(target||sheet.room,1.25)
    markers?.forEach((id,i)=>{
      const {min,max}=e.scene.bounds(id,'physical')
      tag([(min[0]+max[0])/2,(min[1]+max[1])/2,(min[2]+max[2])/2],String(i+1))
    })
  }
  if(study==='roll'){
    const platform=g.portal.platform,closed=box(platform)
    const cx=(closed.min[0]+closed.max[0])/2
    e.motion.move(platform,1)
    const actual=e.scene.bounds(platform,'physical').min[1]
    traces.push({points:[[cx,closed.min[1],0],[cx,actual,0]],arrow:true,dashed:true,color,label:text('Выкат')+' '+(closed.min[1]-actual)/10})
    const door=box(g.portal.door)
    const [x,y,z]=door.min,r=door.max[1]-y
    line(Array.from({length:21},(_,j)=>[x-r*Math.sin(j*Math.PI/40),y+r*Math.cos(j*Math.PI/40),z]),'#b4592a')
  }
  if(study==='appliances'){
    const {min,max}=box(sheet.room)
    const end:Vec3=[...min]
    end[1]=box(g.kitchen.table).min[1]-1000
    for(const id of g.appliances){
      const part=tree.nodes.get(id)!
      const {min:[x,y,z],max:[X]}=box(id)
      const motion=part.motion!
      if('offset' in motion||motion.axis[0]){
        const reach='offset' in motion?Math.hypot(...motion.offset):part.size[2]
        line([[x,y,z],[x,y-reach,z],[X,y-reach,z],[X,y,z]],'#a4512d')
        tag([x+(X-x)*('offset' in motion ? .75 : .25),y-reach/2,z],String(reach/10),'#a4512d')
        end[1]=Math.min(end[1],y-reach)
      }else{
        const pivot=motion.pivot[0]===0?X:x,r=pivot===x?X-x:x-X
        const points=Array.from({length:25},(_,j):Vec3=>[pivot+r*Math.cos(j*Math.PI/48),y-Math.abs(r)*Math.sin(j*Math.PI/48),z])
        line([...points,[pivot,y,z]],'#a4512d')
        end[1]=Math.min(end[1],y-Math.abs(r))
      }
    }
    e.camera.frame({min:end,max},1.15)
  }
  if(study==='washer'){
    const {min:[x,y],max:[,Y]}=box(g.washer.unit)
    const r=g.washer.reach*10
    const z=y+config.washerAxis*10
    traces.push({points:[[box(sheet.room).min[0],z,0],[x-r,z,0]],color,dimension:true,weight:1})
    line(Array.from({length:21},(_,i)=>[x-r*Math.sin(i*Math.PI/40),y+(Y-y)/2+r*(Math.cos(i*Math.PI/40)-.5),0]))
    const id=g.washer.vacuum,part=tree.nodes.get(id)!
    if(part.motion&&'offset' in part.motion){
      const [a,b]=box(id).min
      traces.push({points:[[a,b,0],[a+part.motion.offset[0],b,0]],arrow:true,color:'#be662e',label:String(Math.abs(part.motion.offset[0])/10)})
    }
  }
  if(study==='inside'||study==='bins'||study==='organizers'){
    const hidden=[...tree.nodes.values()].filter(n=>n.instanceId===target&&
      (n.role==='facade'||n.role==='drawer_front'||n.role==='door'&&study!=='organizers')).map(n=>n.id)
    e.scene.hide(hidden)
    if(study==='organizers')for(const load of cabinetLoads(e,target,g))traces.push(...load.traces)
    if(study==='bins'&&node)traces.push(...storageExamples(e,g,node))
  }
  if(study==='light')traces.push(...lightStudy(e,g,g.lightRefs.map(()=>100)))
  if(study==='upper'){
    const z=Number(g.slices[config.upperSlice][1])*10
    e.clipping.set({axis:'z',min:z,max:z})
    const room=box(sheet.room)
    room.min[1]=box(g.kitchen.table).min[1]-1000
    const outline=(x:number,y:number,X:number,Y:number,fill?:string)=>traces.push({
      points:[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z],[x,y,z]],color:'#577174',fill,weight:1
    })
    outline(room.min[0],room.min[1],room.max[0],room.max[1])
    for(const id of sheet.figures[index].outlines??[]){
      const node=tree.nodes.get(id)!
      for(const part of node.modelId&&node.modelId===node.localId&&node.children?node.children:[node]){
        const {min:[x,y],max:[X,Y]}=box(part.id)
        if(Y>room.min[1])outline(x,Math.max(y,room.min[1]),X,Y,'#dce9e6ad')
      }
    }
    e.camera.frame(room,1.1)
  }
  if(study==='shoes'){
    e.clipping.set({axis:'z',min:0,max:1800})
    if(node)traces.push(...storageExamples(e,g,node).slice(g.entryLoftBins06.length*6))
  }
  if(Object.hasOwn(g.sectionsAt,study)){
    const section=g.sectionsAt[study],{min,max}=box(section),x=(min[0]+max[0])/2
    e.clipping.set({axis:'x',min:x,max:x})
    e.renderer.setStyle('drawing')
    if(study===config.section){
      e.camera.fit(config.storageUnit,1.3)
      const {min:[a,b,c],max:[A,B,C]}=box(config.dock)
      line([[a,b,c],[a,B,c],[a,B,C],[a,b,C],[a,b,c]],'#73808b')
      for(const id of g.sequences.upper){
        const shelf=box(id)
        tag([A,(shelf.min[1]+shelf.max[1])/2,shelf.max[2]+650],String(shelf.max[2]/10))
      }
    }
  }
  if(study===config.unfolded.study){
    const {min,max}=box(config.unfolded.model)
    const face=box(config.unfolded.screen).max[1]
    for(const s of config.unfolded.centers){
      const x=min[0]+s*(max[0]-min[0])
      traces.push({points:[[x,config.unfolded.line*10,0],[x,face,0]],color:'#176b5f',dashed:true,arrow:true,label:String((max[0]-min[0])/30),weight:1.5})
    }
  }
  if(study==='meal')traces.push(...mealGuide(e,g))
  if(study==='tower'){
    const path=tree.parents.get(g.deck.at(-1)!)
    if(path)e.scene.hide([path])
    const visible=[...g.cat.flatMap(level=>level.members),g.meal.support].map(box)
    const left=Math.min(...visible.map(v=>v.min[0]))
    const front=Math.min(...visible.map(v=>v.min[1]))
    const back=Math.max(...visible.map(v=>v.max[1]))
    const high=Math.max(...visible.map(v=>v.max[2]))
    const heights=[...new Set(visible.flatMap(b=>[b.min[2],b.max[2]]))].sort((a,b)=>b-a)
    const step=1280
    let target=high+step
    for(const z of heights){
      target=Math.min(target-step,z)
      line([[left,front,z],[left,front-350,z],[left,front-1000,target],[left,front-1400,target]],'#31575a',false)
      traces.push({points:[[left,front-2310,target]],label:String(z/10),color:'#244b51'})
    }
    traces.push({points:[[left,front,target-600],[left,back,target-600]],color,dimension:true,weight:1})
    e.camera.frame({min:[left,front-3350,target-1150],max:[left+10800,back+500,high+400]},1.08)
  }
  if(study==='cat-route'){
    const area=box(target)
    for(const id of sheet.figures[index].outlines??[]){
      rectangle(id)
      const {min,max}=box(id)
      for(const k of [0,1]){
        area.min[k]=Math.min(area.min[k],min[k])
        area.max[k]=Math.max(area.max[k],max[k])
      }
    }
    e.camera.frame(area,1.22)
    for(const path of g.catPath)line(path.map(([x,y])=>[x*10,y*10,g.routeHeight*10]),'#a04e33')
    for(const ref of g.sequences.luminaires){
      const {min:[x,y,z],max:[X,Y]}=box(ref)
      const points=Array.from({length:33},(_,i):Vec3=>[(x+X+(X-x)*Math.cos(i*Math.PI/16))/2,(y+Y+(Y-y)*Math.sin(i*Math.PI/16))/2,z])
      traces.push({points,color:'#b8850f',fill:'#ffcf54',weight:1})
    }
  }
  if(study==='room-access'){
    const {min,max}=box(sheet.room)
    for(const guide of scene.annotations??[]){
      if(!guide.owner||tree.nodes.get(guide.owner)?.role!=='door')continue
      if(guide.points.some(([x,y])=>x>=min[0]&&x<=max[0]&&y>=min[1]&&y<=max[1]))traces.push(guide)
    }
  }
  if(study==='robot'){
    e.scene.region()
    const path=robotPath(scene,g.robot)
    traces.push({points:path.points,color,dashed:true,arrow:true})
    const [u,v]=path.points[0]
    tag([u,v,0],'Ø'+path.diameter)
  }
  if(study==='connections'){
    e.scene.layers(['connections','walls','openings','rooms','furniture'])
    for(const [i,mark] of g.entryPoints.entries()){
      const {min:[x,y,z],max:[X,Y,Z]}=box(mark.id)
      const h=mark.edge==='max'?Z:mark.edge==='min'?z:(z+Z)/2
      const at:Vec3=[(x+X)/2,(y+Y)/2,h]
      traces.push({points:[at],color:'#0c605a',label:String(i+1)})
    }
  }
  if(study==='both-balconies'){
    e.scene.region()
    const allowed=new Set([...g.terrace.walls,...g.terrace.context])
    e.scene.hide(scene.roots.filter(n=>!allowed.has(n.id)&&!g.terrace.rooms.includes(n.roomId??'')).map(n=>n.id))
  }
  if(study==='loggia'){
    e.clipping.set()
    e.scene.region()
    e.scene.layers(['walls','openings','furniture'])
    e.scene.hide(scene.roots.filter(n=>!g.terrace.walls.includes(n.id)&&n.roomId!==sheet.room).map(n=>n.id))
    const {min,max}=box(sheet.room)
    e.clipping.set({axis:'x',min:min[0]-1500,max:max[0]})
  }
  if(study==='rear-wall'||study==='side-wall'||study==='panels'){
    const {min,max}=box(g.bath.room)
    const rear=study!=='side-wall'
    const edge=rear?min[1]:min[0],side=rear?max[1]:max[0]
    e.clipping.set({axis:rear?'y':'x',min:(edge+side)/2,max:side})
    e.scene.layers(['rooms','walls','openings','water','furniture'])
  }
  if(study==='access'){
    e.clipping.set({axis:'z',min:0,max:20000})
    for(const id of g.bath.access){
      rectangle(id)
      const {min,max}=box(id)
      const x=(min[0]+max[0])/2,y=(min[1]+max[1])/2
      line([[x,y,0],[x-(id===g.bath.access[2]?3000:0),y-(id===g.bath.access[2]?0:3000),0]])
    }
  }
  if(study==='panels'){
    for(const [i,id] of g.bath.access.slice(0,2).entries()){
      const {min:[x,y,z],max:[X,,Z]}=box(id)
      line([[x,y,z],[X,y,z],[X,y,Z],[x,y,Z],[x,y,z]],'#a4512d',false)
      tag([(x+X)/2,y,(z+Z)/2],codes[i]+' · '+(X-x)/10+'×'+(Z-z)/10)
    }
  }
  if(['pipes','supply','slope','pipe-section'].includes(study)){
    const {pipes,supply,height}=pipeStudy(scene,g.bath)
    if(study==='pipes')traces.push(...pipes.map(p=>({...p,arrow:true})))
    if(study==='supply'){
      traces.push(...supply)
      for(const [i,id] of [g.bath.riser,g.bath.toilet,g.bath.water,g.bath.basin].entries()){
        const b=box(id)
        tag([(b.min[0]+b.max[0])/2,(b.min[1]+b.max[1])/2,0],i?codes[i]:codes[i]+' · '+text(config.riserName))
      }
    }
    if(study==='pipes')for(const [i,pipe] of pipes.entries()){
      const [x,y,z]=pipe.points[0]
      tag([x,y-800,z],text(config.plumbingSources[i])+' Ø'+pipe.diameter,pipe.color)
    }
    if(study==='slope'||study==='pipe-section'){
      const [X,Y]=pipes[0].points.at(-1)!
      const x=box(g.bath.room).min[0]+g.bath.cut*10
      e.renderer.setStyle('xray')
      if(study==='slope'){
        e.camera.frame({min:[X,Y,0],max:[X+pipes[0].run*10,Y,4000]},1.25)
        e.clipping.set({axis:'y',min:Y-100,max:Y+100})
        const end=X+pipes[0].run*10,top=height*10
        traces.push({points:[[end,Y,pipes[0].outlet*10],[X,Y,g.bath.inlet*10]],color:pipes[0].color,arrow:true,weight:2})
        line([[X,Y,0],[end,Y,0]],'#52706e',false)
        line([[end-5000,Y,top],[end+800,Y,top]],'#95642d',false)
        tag([X+1800,Y,g.bath.inlet*10+380],'Z '+g.bath.inlet)
        tag([end-1500,Y,pipes[0].outlet*10+345],'Z '+Math.round(pipes[0].outlet))
        tag([end-1300,Y,top+380],'Z '+top/10)
        tag([(X+end)/2,Y,-420],String(Math.round(pipes[0].run)))
        tag([(X+end)/2,Y,1650],g.bath.slopes[0]+' ‰')
        tag([X,Y,-420],text(config.riserName))
        tag([end,Y,-420],text(config.drainLabel))
        traces.push({points:[[end+1600,Y,top-g.bath.offset*10],[end+1600,Y,top]],dimension:true,color,weight:1})
        tag([(X+end)/2,Y,3300],g.bath.inlet+' + '+Math.ceil(pipes[0].fall)+' + '+g.bath.offset+' ≈ '+height)
      }else{
        e.camera.frame({min:[x,Y-1700,0],max:[x,Y+1700,5100]},1.25)
        e.clipping.set({axis:'x',min:x,max:x})
        const {min:[,front],max:[,back]}=box(g.bath.chase)
        const inner=front+g.bath.lining*10
        line([[x,front,0],[x,front,4550],[x,inner,4550],[x,inner,0],[x,front,0]],'#ae7a46',false)
        for(const [u,v,z] of [[front,back,4980],[front,inner,4520],[inner,back,4520]]){
          traces.push({points:[[x,u,z],[x,v,z]],dimension:true,color,weight:1})
        }
        tag([x,front-580,4180],text('В комнату'))
        tag([x,back+520,4180],text('Стена'))
        for(const [i,pipe] of pipes.entries()){
          const name=text(config.plumbingSources[i])
          tag([x,Y+2540,pipe.axis*10],name+' Ø'+pipe.diameter+' · Z '+Math.round(pipe.axis*10)/10,pipe.color)
          line(Array.from({length:49},(_,j)=>{
          const a=j*Math.PI/24
          return [x,Y+Math.cos(a)*pipe.diameter*5,pipe.axis*10+Math.sin(a)*pipe.diameter*5]
        }),pipe.color,false)
        }
      }
    }
  }
  const vacuum=g.washer.vacuum
  const shift=study==='vacuum'?g.washer.shift*10:0
  if(shift){
    const moved=tree.leaves.filter(p=>tree.path(p.id).includes(vacuum))
    e.scene.offsets(new Map(moved.map(p=>[p.id,[shift,0,0] as Vec3])))
  }
  const extent=box(target||sheet.room)
  if(study==='both-balconies'){
    extent.max[0]=Math.max(extent.max[0],box(config.terraceDoor).max[0]+10000)
    extent.min[1]=Math.min(extent.min[1],box(config.balcony).min[1])
  }
  if(study==='meal'){
    extent.max[0]+=1800
    extent.min[0]-=1000
    extent.min[1]-=650
    extent.max[1]+=890
    e.camera.frame(extent,1.12)
  }
  for(const {axis,from,to,at} of dimensions){
    const k=['x','y','z'].indexOf(axis)
    if(k<0||at.length!==2||!at.every(Number.isFinite))throw new Error(sheet.id+'.dimensions.'+axis)
    function point({id,edge}:typeof from):Vec3{
      const b=e.scene.bounds(id,'physical')
      const n=edge==='mid'?(b.min[k]+b.max[k])/2:edge==='min'?b.min[k]:edge==='max'?b.max[k]:NaN
      if(!Number.isFinite(n))throw new Error(sheet.id+'.dimensions.'+id)
      const v=at.map(x=>x*10)
      v.splice(k,0,n+(k===0&&id===vacuum?shift:0))
      return [v[0],v[1],v[2]]
    }
    const points=[point(from),point(to)]
    traces.push({points,color:'#265b53',weight:1.05,dimension:true})
    for(const p of points)for(let i=0;i<3;i++){
      extent.min[i]=Math.min(extent.min[i],p[i])
      extent.max[i]=Math.max(extent.max[i],p[i])
    }
  }
  if(study==='both-balconies'||study==='loggia'){
    const balcony=config.balcony
    for(const room of [sheet.room,balcony]){
      const {min,max}=box(room)
      const name=study==='loggia'?' · '+text(tree.nodes.get(room)!.name):''
      tag([(min[0]+max[0])/2,(min[1]+max[1])/2,study==='loggia'?14500:0],room+name)
    }
  }
  if(dimensions.length)e.camera.frame(extent,1.18)
  for(const arrow of arrows)traces.push({...arrow,arrow:true,weight:2,
    points:arrow.points.map(([x,y,z])=>[x*10,y*10,z*10])})
  for(const mark of labels){
    const {min,max}=e.scene.bounds(mark.ref,'physical')
    const anchor=min.map((v,i)=>(v+max[i])/2) as Vec3
    if(mark.ref===vacuum)anchor[0]+=shift
    const at=anchor.map((v,i)=>v+(mark.offset?.[i]??0)*10) as Vec3
    const ink=mark.color??'#214954'
    const values:Record<string,number>={x:max[0]-min[0],y:max[1]-min[1],z:max[2]-min[2],bottom:min[2],top:max[2]}
    const label=text(mark.text).replace(/\{(\w+)\}/g,(_,key)=>{
      if(!Object.hasOwn(values,key))throw new Error(sheet.id+'.labels.'+key)
      return String(values[key]/10)
    })
    traces.push({points:[at],label,color:ink,leader:mark.leader?anchor:undefined})
  }
  return traces
}

/** Контрольный контур разворота на площадке, общий для яруса и альбома. */
export function mealGuide(e:DesignEngine,g:Guides){
  const {min:[x,y],max:[X,Y,z]}=e.scene.bounds(g.cat[3].members[0])
  const {min:[a,b],max:[A,B]}=e.scene.bounds(g.cat[2].members[0])
  const color='#185748'
  const traces:Trace[]=[]
  function circle(u:number,v:number,r:number,label:string,dashed=false){
    const points=Array.from({length:65},(_,i):Vec3=>[u+r*Math.cos(i*Math.PI/32),v+r*Math.sin(i*Math.PI/32),z])
    traces.push({points,dashed,color,weight:1.4},{points:[[u,v,z]],color,label})
  }
  circle(x+g.meal.offset[0]*10,y+g.meal.offset[1]*10,g.meal.diameter*5,'Ø'+g.meal.diameter,true)
  circle((a+A)/2,(b+B)/2,(A-a)/2,'Ø'+(A-a)/10)
  const radius=g.meal.radius*10
  const edge=Array.from({length:17},(_,i):Vec3=>[(a+A)/2-radius*Math.cos(i*Math.PI/32),(b+B)/2-radius*Math.sin(i*Math.PI/32),z])
  traces.push({points:edge,color:'#a44a26',dashed:true,weight:1.4},{points:[[X-1980,Y-900,z]],label:'R'+g.meal.radius,color:'#a44a26'})
  traces.push({points:[[x,Y+540,z],[X,Y+540,z]],dimension:true,color,weight:1.1},
    {points:[[X,Y+540,z],[e.scene.bounds(g.cat[1].members[0]).max[0],Y+540,z]],dimension:true,color,weight:1.1},
    {points:[[x-640,y,z],[x-640,Y,z]],dimension:true,color,weight:1.1})
  return traces
}
