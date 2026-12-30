import assert from 'node:assert/strict'
import {test} from 'node:test'
import {floorGrid,findPath} from '../../../shared/grid'
import {planScenario,sampleScenario} from '../tour'

test('Запас по радиусу совпадает с проверкой каждого пикселя круга',()=>{
  const w=47,h=35,mask=Uint8Array.from({length:w*h},(_,i)=>i%127 && i%93 ? 1 : 3)
  for(const r of [1,2,4,9,16]){
    const grid=floorGrid(mask,w,h,r)
    for(let k=0;k<grid.length;k++){
      const x=k%w,y=Math.floor(k/w)
      let free=x>=r && x<w-r && y>=r && y<h-r
      for(let j=-r;j<=r && free;j++)for(let i=-r;i<=r;i++){
        if(i*i+j*j<=r*r && mask[k+j*w+i]!==1)free=false
      }
      assert.equal(grid[k],Number(free))
    }
  }
})

test('Нет прохода по диагонали между углами и сквозь перегородку',()=>{
  const grid=new Uint8Array(49)
  grid[8]=grid[16]=1
  assert.equal(findPath(grid,7,8,16),null)
  for(let i=1;i<6;i++)grid.fill(1,i*7+1,i*7+6)
  grid[9]=0
  assert.deepEqual(findPath(grid,7,8,16),[8,15,16])
  for(let i=1;i<6;i++)grid[i*7+3]=0
  assert.equal(findPath(grid,7,8,12),null)
  grid[38]=1
  const path=findPath(grid,7,8,12)
  assert(path)
  assert.equal(path[0],8)
  assert.equal(path.at(-1),12)
  assert(path.some(k=>k>=35))
})

test('Переход, два занятия в одной точке и возврат по часам сценария',()=>{
  const pixel=(x:number)=>2+x*10
  const scene={nav:{plan:{width:40,height:30},mask:new Uint8Array(1200).fill(1),
    scale:10,bounds:{x:0,z:0},px:pixel,pz:pixel}}
  const a={x:.55,z:.55},b={x:2.55,z:.55}
  const spec={from:a,speed:1,steps:[{to:b,action:'Вымыть руки',seconds:20},{to:b,seconds:1},{to:a}]}
  const plan=planScenario(scene,spec)
  assert('phases' in plan)
  assert.equal(plan.duration,25)
  assert(Math.abs(plan.distance-4)<1e-9)
  assert.equal(sampleScenario(plan,1).x,1.55)
  assert.equal(sampleScenario(plan,2).walking,false)
  assert.equal(sampleScenario(plan,22).index,1)
  assert.equal(sampleScenario(plan,25).distance,plan.distance)
  const blocked=planScenario(scene,{...spec,steps:[{to:{x:0,z:0}}]})
  assert('status' in blocked && blocked.status==='blocked')
  assert.throws(()=>planScenario(scene,{...spec,speed:NaN}),RangeError)
  assert.throws(()=>planScenario(scene,{...spec,steps:[{to:b,seconds:-1}]}),RangeError)
})
