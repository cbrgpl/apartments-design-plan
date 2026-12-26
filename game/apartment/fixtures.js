'use strict'

// u идёт вдоль фасада, y вверх, t от фасада в глубину корпуса. Все размеры в мм.
function fixturePoint(unit,u,y,t){
  const [x,z,,X,Z]=unit.box
  switch(unit.face){
    case '-z':return [x+u,z+t,y]
    case '+z':return [x+u,Z-t,y]
    case '-x':return [x+t,z+u,y]
    case '+x':return [X-t,z+u,y]
  }
}

function fixtureBox(unit,[u,y,t,U,Y,T]){
  const a=fixturePoint(unit,u,y,t),b=fixturePoint(unit,U,Y,T)
  return [...a.map((v,i)=>Math.min(v,b[i])),...a.map((v,i)=>Math.max(v,b[i]))]
}

function apartmentFixtures(parts){
  const {storageUnits}=typeof module!=='undefined'?require('./storage.js'):globalThis
  const {lightSwitches}=typeof module!=='undefined'?require('./switches.js'):globalThis
  const {units,skip}=storageUnits(parts)
  const list=[]
  const snap=n=>Math.round(n/50)*50
  for(const unit of units){
    unit.box=unit.box.map(snap)
    const [x,z,y,X,Z]=unit.box
    const across=unit.face.endsWith('z')
    unit.span=across?X-x:Z-z
    unit.depth=across?Z-z:X-x
    let base=y
    for(const [i,row] of unit.rows.entries()){
      row.to=snap(row.to)
      const size=unit.span/row.count
      for(let j=0;j<row.count;j++){
        const u=j*size,top=row.to
        const id=unit.id+'-'+(i+1)+'-'+(j+1)
        const label=row.label+(row.count>1?' · '+(j+1):'')
        const right=row.hinge?row.hinge==='right':!!(j%2)
        const pivot=right?u+size:u
        const box=fixtureBox(unit,[u,base,0,u+size,top,45])
        let obstacle
        if(base<1700){
          if(row.type==='drawer')obstacle=fixtureBox(unit,[u,base,-row.travel,u+size,top,0])
          if(row.type==='oven')obstacle=fixtureBox(unit,[u,base+100,-row.travel,u+size,base+150,0])
          if(row.type==='door')obstacle=fixtureBox(unit,[pivot-25,base,-size,pivot+25,top,0])
        }
        list.push({id,label,unit,type:row.type,u,base,top,size,pivot,right,travel:row.travel,box,obstacle})
      }
      base=row.to
    }
  }
  for(const unit of lightSwitches()){
    list.push({id:unit.id,label:unit.label,unit,type:'switch',box:unit.box})
  }
  list.push({id:'dish',label:'Посудомойка',type:'dish',unit:{room:4,face:'-z'},box:[3750,3350,250,4350,3400,850]})
  return {units,skip,list}
}

if(typeof module!=='undefined')module.exports={apartmentFixtures,fixturePoint,fixtureBox}
