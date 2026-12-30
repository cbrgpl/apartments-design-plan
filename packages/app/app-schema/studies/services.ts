import type {ArchitecturalScene} from 'architectural-plan'
import type {Trace,Vec3} from '@apartments/viewer'
import type {Guides} from '../project'

/** Схематические трассы в системе плана. Никаких изменений исходного документа. */
export function pipeStudy(scene:ArchitecturalScene,g:Guides['bath'],input:{inlet?:number,offset?:number,toilet?:number,position?:number}={}){
  const {inlet=g.inlet,offset=g.offset,position=0}=input
  const root=scene.roots.find(r=>r.id===g.room)!
  const [x,y]=root.at.map(n=>n/10)
  const riser=scene.roots.find(n=>n.id===g.riser)!
  const joint=riser.at.map((n,i)=>(n+riser.size[i]/2)/10)
  const point=(id:string)=>scene.plan.connections.find(n=>n.id===id)!
  const drain=point(g.shower),sink=point(g.basin),wc=point(g.toilet)
  const toilet=input.toilet??wc.z
  const shower=scene.roots.find(r=>r.id===g.tray.split('/')[0])!
  const tray=shower.children!.find(n=>n.id===g.tray)!
  const [right,back]=shower.at.map((n,i)=>n/10-tray.at[i]/10)
  const [w,d]=tray.size.map(n=>n/10)
  const left=right-w,front=back-d
  const start=[[drain.x,drain.y],[drain.x,back-(drain.y-front)],[(left+right)/2,(front+back)/2]][position]
  const [X,Y]=joint,b=g.bend,side=x+root.size[0]/10-g.side
  const turn=([u,v]:number[])=>[[u,v],[u,Y-b],[u-b,Y],[X,Y]]
  const branches=[turn(start),[[sink.x,sink.y],[side-b,sink.y],...turn([side,sink.y+b])],turn([wc.x,wc.y])]
  const colors=['#08796c','#7457ae','#b95419']
  const pipes=branches.map((path,i)=>{
    const lengths=path.map(([p,q],k)=>k?Math.hypot(p-path[k-1][0],q-path[k-1][1]):0)
    const run=lengths.reduce((a,b)=>a+b,0),fall=run*g.slopes[i]/1000
    const outlet=[inlet+fall,sink.z,toilet+fall][i]
    let z=outlet
    const points=path.map(([u,v],j):Vec3=>{
      z-=lengths[j]*g.slopes[i]/1000
      return [u*10,v*10,z*10]
    })
    const axis=z+(x+g.cut-X)*g.slopes[i]/1000
    return {points,color:colors[i],weight:[3,5,2][i],run,fall,axis,outlet,diameter:g.diameters[i]}
  })
  const gap=(i:number,j:number)=>pipes[j].axis-pipes[i].axis-(pipes[i].diameter+pipes[j].diameter)/2
  const hot=0xc04332,cold=0x1469b4
  const supply:Trace[]=g.supplies.map((path,i)=>({color:'#'+(i<3?cold:hot).toString(16),
    points:path.map(([u,v])=>[(u+x)*10,(v+y)*10,0])}))
  return {pipes,supply,gaps:[gap(0,2),gap(2,1)],height:Math.ceil(pipes[0].outlet+offset)}
}

export function robotPath(scene:ArchitecturalScene,g:Guides['robot']){
  const robot=scene.roots.find(n=>n.id===g.unit)!
  const door=scene.roots.find(n=>n.id===g.exit)!
  const mat=scene.roots.find(n=>n.id===g.mat)!
  const radius=robot.size[0]/2,x=robot.at[0]+radius,turn=door.at[1]+door.size[1]+g.turn*10,r=g.bend*10
  const points:Vec3[]=[[x,robot.at[1]+robot.size[1]/2,0],[x,turn+r,0]]
  for(let i=1;i<=16;i++){
    const t=i/16
    points.push([x-r*t*t,turn+r*(1-t)**2,0])
  }
  points.push([g.goal*10,turn,0])
  const gap=Math.min(...points.map(p=>Math.hypot(...[0,1].map(i=>Math.max(mat.at[i]-p[i],0,p[i]-mat.at[i]-mat.size[i])))))-radius
  return {points,gap:gap/10,diameter:radius/5}
}
