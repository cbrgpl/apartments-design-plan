import type {Furnishing} from './coordinates'
import type {Cabinet} from './storage'

// Локальные оси в мм: вдоль фасада, вверх от пола, от фасада в глубину шкафа.
export function furnishCabinet({id,span:w,depth:d,box,rows}:Cabinet,add:Furnishing['add']){
  const bottom=box[2],top=box[5],back=d-50,right=w-50
  const metal=0x77777c,iron=0x383741,cream=0xe7dbbf,oak=0xbc906a
  const colors=[0x647f83,0xa5593e,0xd1ac6a,0x61745b,0x474961,0x9e6d57]
  const cold=id==='fridge',hot=id==='oven'||id==='microwave'
  const frame=cold?0xbeced1:hot?iron:oak
  const style=cold||hot?'metal':'wood'
  const shelf=(y:number,tint=frame)=>add([50,y,50,right,y+50,back],tint,style)
  add([0,bottom,back,w,top,d],cold?0xa1b8be:hot?0x252432:0x815e49,style)
  for(const x of [0,right])add([x,bottom,50,x+50,top,back],frame,style)
  if(top-bottom>150)shelf(bottom)
  shelf(top-50)
  if(rows.every(r=>r.type==='drawer'))return

  function jars(y:number,tint:number){
    const step=w<400?100:150
    for(let x=100,i=0;x+step<=w;x+=step,i++){
      const color=colors[(i+y/50)%colors.length]
      const h=y+(i%2?150:100)
      add([x,y,50,x+step-50,h,Math.min(back,150)],color,'stone')
      add([x,h,50,x+step-50,h+50,Math.min(back,150)],tint,'metal')
    }
  }
  if(cold){
    const divide=rows[0].to
    for(const y of [bottom+300,divide,divide+300,divide+600,divide+950])shelf(y)
    for(const y of [bottom+50,bottom+350,divide+50]){
      add([100,y,100,500,y+150,500],0x7798aa,'metal')
      add([200,y+100,100,400,y+150,150],cream,'metal')
      for(let i=0;i<3;i++)add([100+i*150,y+150,150,200+i*150,y+200,300],colors[(i+y/50)%colors.length],'fabric')
    }
    jars(divide+350,cream)
    jars(divide+650,0xa44937)
    for(const x of [100,250,400]){
      add([x,divide+1000,100,x+100,divide+1200,200],cream,'stone')
      add([x,divide+1200,100,x+50,divide+1250,200],0x398598,'metal')
    }
    add([150,top-100,back-50,450,top-50,back],0xfdf0c9,'light')
    return
  }
  if(hot){
    if(id==='oven'){
      for(const y of [bottom+250,bottom+500]){
        for(const z of [100,450])add([50,y,z,right,y+50,z+50],metal,'metal')
        for(let x=100;x<right;x+=100)add([x,y,150,x+50,y+50,450],metal,'metal')
      }
      for(let x=100;x<right;x+=100)add([x,top-100,150,x+50,top-50,450],0x865144,'metal')
    }else{
      add([150,bottom+50,150,450,bottom+100,450],metal,'metal')
      add([100,bottom+50,200,500,bottom+100,400],metal,'metal')
    }
    add([50,top-150,200,100,top-100,350],0xffd593,'light')
    return
  }
  if(id==='hood'){
    add([200,bottom+50,100,400,top-50,250],metal,'metal')
    for(const y of [bottom+100,top-150])add([150,y,50,450,y+50,300],iron,'metal')
    return
  }
  if(id==='sink'){
    add([100,top-200,150,500,top-50,450],metal,'metal')
    add([250,top-450,300,350,top-200,400],cream,'metal')
    add([250,top-450,400,350,top-350,back],cream,'metal')
    for(const x of [100,350]){
      add([x,bottom+50,100,x+150,bottom+300,300],0x48515a,'metal')
      add([x,bottom+300,100,x+150,bottom+350,300],metal,'metal')
    }
    return
  }
  if(['corridor-clothes','office'].includes(id)){
    const rail=id==='office'?1950:top-150
    const z=Math.round(d/100)*50
    add([50,rail,z,right,rail+50,z+50],metal,'metal')
    for(let x=100,i=0;x+100<=right;x+=150,i++){
      const color=colors[i%colors.length]
      add([x,rail-100,z,x+50,rail,z+50],metal,'metal')
      add([x,rail-150,z-150,x+50,rail-100,z+200],color,'fabric')
      add([x,rail-950+i%3*100,z-200,x+100,rail-150,z+250],color,'fabric')
    }
    if(id==='office'){
      shelf(2150)
      for(const x of [100,500,900]){
        add([x,2200,100,x+300,2400,450],0xa37c58)
        add([x+100,2300,100,x+200,2350,150],cream)
      }
    }
    if(id==='corridor-clothes'){shelf(300);shelf(600)}
    return
  }

  const levels=id==='corridor-linen'?5:Math.max(1,Math.round((top-bottom)/350))
  const columns=id==='linen'?2:id.endsWith('-loft')?rows[0].count:1
  const edge=(i:number)=>Math.round(i*w/columns/50)*50
  for(let i=1;i<columns;i++)add([edge(i),bottom+50,50,edge(i)+50,top-50,back],oak)
  for(let level=0;level<levels;level++){
    const y=bottom+50+Math.round((top-bottom-50)*level/levels/50)*50
    if(level)shelf(y-50)
    if(id==='cups'){
      for(const x of [100,350]){
        add([x,y,100,x+100,y+100,200],colors[level+(x-100)/250],'stone')
        add([x+100,y+50,100,x+150,y+100,150],cream,'stone')
      }
    }else if(id==='drying'){
      add([50,y,100,right,y+50,250],metal,'metal')
      for(let x=100;x<right;x+=100){
        add([x,y+50,100,x+50,y+200,250],cream,'stone')
        add([x,y+200,150,x+50,y+250,200],cream,'stone')
      }
    }else if(id==='plates'){
      for(const x of [100,350]){
        for(let n=0;n<3;n++)add([x,y+50*n,100,x+150,y+50*(n+1),250],n%2?0xb5c4be:cream,'stone')
      }
    }else if(id==='study'){
      for(let x=100;x<right-50;x+=50){
        const i=x/50+level
        if(i%9>6)continue
        add([x,y,100,x+50,y+150+i%3*50,300],colors[i%colors.length])
        add([x,y+50,100,x+50,y+100,150],cream)
      }
    }else if(id==='linen'||id==='corridor-linen'||id==='towels'||id.endsWith('-loft')){
      for(let i=0;i<columns;i++){
        const x=edge(i)+100
        for(let n=0;n<3;n++){
          add([x,y+n*50,100,edge(i+1)-100,y+(n+1)*50,Math.min(350,back)],colors[(i+level+n)%colors.length],'fabric')
        }
      }
    }else jars(y,cream)
  }
}
