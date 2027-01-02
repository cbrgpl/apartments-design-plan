import assert from 'node:assert/strict'
import {apartmentFile} from 'current-apartments'
import {test} from 'node:test'
import {fileURLToPath} from 'node:url'
import {chromium,firefox,type Page} from 'playwright'
import type {Mesh,Object3D} from 'three'
import type {WalkDiagnostics} from '../index'

declare const tools:WalkDiagnostics
type Walk=WalkDiagnostics['walk']
declare const walk:Walk & {[K in 'active'|'post'|'engine']: NonNullable<Walk[K]>}
declare global {
  interface Window {rawRequests:number}
  interface DocumentEventMap {'walk-ready':CustomEvent<WalkDiagnostics>}
}

async function openWalk(page:Page,url:string){
  // tsx добавляет этот вызов к вложенным функциям в page.evaluate.
  await page.addInitScript('window.__name = fn => fn')
  await page.addInitScript(()=>{
    document.addEventListener('walk-ready',event=>{
      Object.assign(window,{tools:event.detail, walk:event.detail.walk})
    })
  })
  await page.goto(url)
  await page.waitForFunction(()=>typeof tools!=='undefined' && tools.walk.active && tools.walk.post && tools.walk.engine && !tools.walk.fetching && !tools.walk.redraw)
}

const url = new URL('walk/?tools',process.env.SITE_URL||'http://127.0.0.1:8766/').href

async function openRoom(p:Page,name:string){
  await p.click('#roomToggle')
  await p.locator('#roomList').getByRole('button',{name,exact:true}).click()
}

test('Полёт · группы быстрых поворотов и обратный ход у вертикального упора',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const p=await browser.newPage({locale:'ru-RU',viewport:{width:760,height:480}})
    await openWalk(p,url)
    await p.keyboard.press('Shift+Backquote')
    await p.waitForFunction(()=>tools.locked())
    const result=await p.evaluate(()=>{
      const unit=.003*walk.active.cam.fov/65
      const startX=walk.yaw,startY=walk.pitch
      const mouse=(movementX:number,movementY:number)=>tools.canvas.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX,movementY}))
      function raw(movementX:number,movementY:number,samples?:PointerEvent[]){
        const event=new PointerEvent('pointerrawupdate',{bubbles:true,pointerType:'mouse',movementX,movementY})
        if(samples)event.getCoalescedEvents=()=>samples
        tools.canvas.dispatchEvent(event)
      }
      // Chrome может отложить несколько совместимых mousemove до конца пачки raw.
      const offsets=[]
      raw(0,0,[new PointerEvent("pointerrawupdate",{movementX:0,movementY:0})])
      mouse(71,-7)
      for(const [dx,dy] of [[24,0],[0,24],[-24,24],[24,-24]]){
        raw(dx,dy)
        raw(-dx,-dy)
        mouse(dx,dy)
        mouse(-dx,-dy)
        offsets.push([Math.round((walk.yaw-startX)/unit),Math.round((walk.pitch-startY)/unit)])
      }
      const limit=Math.PI/2-.001
      walk.pitch=limit-2*unit
      raw(0,0,[new PointerEvent("pointerrawupdate",{movementX:0,movementY:-24}),new PointerEvent("pointerrawupdate",{movementX:0,movementY:24})])
      mouse(0,0)
      return {offsets,reverse:Math.round((limit-walk.pitch)/unit),locked:tools.locked() && !!walk.flight}
    })
    assert.deepEqual(result,{offsets:[[0,0],[0,0],[0,0],[0,0]],reverse:24,locked:true})
  }finally{await browser.close()}
})

test('Firefox · повороты в полёте при скрытом курсоре',async()=>{
  const browser=await firefox.launch({
    executablePath:process.env.FIREFOX_EXECUTABLE_PATH,
    firefoxUserPrefs:{'webgl.force-enabled':true,'webgl.disabled':false}
  })
  try{
    const p=await browser.newPage({locale:'ru-RU',viewport:{width:800,height:540}})
    await openWalk(p,url)
    const pose=()=>p.evaluate(()=>[...walk.active.cam.position.toArray(),walk.yaw,walk.pitch])
    await p.click('#fly')
    await p.waitForFunction(()=>tools.locked())
    const angles=await p.evaluate(()=>{
      const start=walk.yaw,unit=.003*walk.active.cam.fov/65
      const report:[number,number][]=[]
      function frame(dx:number,dt:number){
        if(dx)tools.canvas.dispatchEvent(new PointerEvent('pointerrawupdate',{bubbles:true,pointerType:'mouse',movementX:dx}))
        tools.step(dt)
        const matrix=walk.post.uniforms.eyeWorld.value
        if(!matrix)throw Error('Нет матрицы камеры')
        const m=matrix.elements
        const view=Math.atan2(-m[8],m[10])
        report.push([Math.round((walk.yaw-start)/unit),Math.round((view-start)/unit)])
      }
      frame(180,.064)
      frame(0,.016)
      frame(-180,.016)
      frame(-12,.055)
      frame(12,.016)
      return report
    })
    assert(angles[0][1]>0 && angles[0][1]<180,JSON.stringify(angles))
    assert.deepEqual(angles.slice(1),[[180,180],[0,0],[-12,-12],[0,0]])
    await p.keyboard.down('w')
    await p.waitForFunction(()=>walk.flight && walk.active.cam.position.distanceTo(walk.flight.p)>.03)
    await p.keyboard.up('w')
    const interrupted=await p.evaluate(()=>{
      tools.canvas.dispatchEvent(new PointerEvent('pointerrawupdate',{bubbles:true,pointerType:'mouse',movementX:48}))
      tools.step(.016)
      document.exitPointerLock()
      return [...walk.active.cam.position.toArray(),walk.yaw,walk.pitch]
    })
    await p.waitForFunction(()=>!walk.flight && !tools.locked() && !tools.$('resumeFlight').hidden)
    assert.deepEqual(await pose(),interrupted)
    await p.click('#resumeFlight')
    await p.waitForFunction(()=>walk.flight && tools.locked() && tools.$('resumeFlight').hidden)
    assert.deepEqual(await pose(),interrupted)
    await p.keyboard.press('Escape')
    await p.waitForFunction(()=>!walk.flight && !tools.locked())
    assert.deepEqual(await pose(),interrupted)
    for(const raw of [true,false]){
      await p.click('#fly')
      await p.waitForFunction(()=>tools.locked())
      const frames=await p.evaluate(async raw=>{
        const checks=[]
        const frame=()=>new Promise<number>(requestAnimationFrame)
        const move=(x:number,y:number)=>tools.canvas.dispatchEvent(new PointerEvent('pointerrawupdate',{
          bubbles:true,pointerType:'mouse',movementX:x,movementY:y
        }))
        // Сначала раздельные смещения, затем их совместимое mousemove.
        for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]]){
          const unit=.003*walk.active.cam.fov/65
          const x=walk.yaw+dx*24*unit,y=walk.pitch-dy*24*unit
          if(raw)for(let i=0;i<24;i++)move(dx,dy)
          else move(0,0)
          tools.canvas.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:dx*24,movementY:dy*24}))
          await frame()
          const matrix=walk.post.uniforms.eyeWorld.value
          if(!matrix)throw Error('Нет матрицы камеры')
          const m=matrix.elements
          checks.push(Math.hypot(m[8]+Math.sin(x)*Math.cos(y),m[9]+Math.sin(y),m[10]-Math.cos(x)*Math.cos(y)))
        }
        return checks
      },raw)
      assert(frames.every(error=>error<1e-6),JSON.stringify(frames))
      await p.evaluate(up=>{walk.pitch=up?1.4:-1.4;tools.orient()},raw)
      for(const [key,sign] of [['r',1],['f',-1]] as const){
        const pose=()=>p.evaluate(()=>[walk.active.cam.position.y,walk.active.cam.position.x,walk.active.cam.position.z,walk.yaw,walk.pitch])
        const start=await pose()
        await p.keyboard.down(key)
        await p.waitForFunction(([y,s])=>(walk.active.cam.position.y-y)*s>0,[start[0],sign])
        await p.keyboard.up(key)
        assert.deepEqual((await pose()).slice(1),start.slice(1))
      }
      await p.waitForFunction(()=>!walk.post.preview && walk.post.uniforms.image.value===walk.post.target.texture)
      const end=await pose()
      await p.keyboard.press('Escape')
      await p.waitForFunction(()=>!walk.flight&&!tools.locked())
      assert.deepEqual(await pose(),end)
    }
  }finally{await browser.close()}
})

test('Орбита, панорама, свободный полёт, карта и свайп', async () => {
  const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try {
    const p = await browser.newPage({locale:'ru-RU',hasTouch:true, viewport:{width:900,height:620}})
    p.setDefaultTimeout(20000)
    await openWalk(p,url)
    const pose=()=>p.evaluate(()=>[...walk.active.cam.position.toArray(),walk.yaw,walk.pitch,walk.active.cam.fov])
    const start=await pose()
    await p.click('#overview')
    assert.equal(await p.evaluate(()=>walk.fittedMap),false)
    await p.click('#yard')
    const yardScale=await p.evaluate(()=>walk.metres)
    await p.click('#flat')
    assert(await p.evaluate(yard=>walk.overhead && walk.metres<yard/2,yardScale))
    await p.click('#lighting')
    for(const [name,day] of [['Весна','05-15'],['Лето','06-21'],['Осень','09-22'],['Зима','12-21']]){
      await p.getByRole('button',{name,exact:true}).click()
      assert(await p.evaluate(d=>tools.date.value.endsWith(d) && tools.minutes.value==='840',day))
    }
    await p.keyboard.press('Escape')
    await p.click('#yard')
    const center=await p.evaluate(()=>tools.aerial.position.x)
    await p.mouse.move(405,312)
    await p.mouse.down()
    await p.mouse.move(482,355)
    await p.mouse.up()
    assert(await p.evaluate(x=>tools.aerial.position.x!==x && !tools.locked(),center))
    await p.click('#plus')
    const mapState=()=>p.evaluate(()=>[walk.metres,...tools.aerial.position.toArray()])
    const moved=await mapState()
    await p.keyboard.press('Escape')
    assert.deepEqual(await pose(),start)
    await p.keyboard.press('m')
    assert.deepEqual(await mapState(),moved)
    await p.keyboard.press('Space')
    assert(await p.evaluate(()=>walk.overhead && !walk.flight))
    await p.click('#back')
    assert(await p.evaluate(()=>!walk.active.scene.getObjectByName('Персонаж') && walk.active.ceiling<2.56))
    await openRoom(p,'Офис')
    const original=await pose()
    await p.keyboard.press('w')
    assert.deepEqual(await pose(),original)
    await p.mouse.dblclick(425,320)
    const pivot=()=>p.evaluate(()=>walk.active.cam.position.clone().addScaledVector(tools.forward(),walk.radius).toArray())
    const fixed=await pivot()
    assert(await p.evaluate(()=>walk.radius>0))
    const pull=async (button:'middle'|'right'|'left')=>{
      await p.mouse.move(407,306)
      await p.mouse.down({button})
      await p.mouse.move(456,351)
      await p.mouse.up({button})
    }
    await pull('middle')
    assert.notDeepEqual((await pose()).slice(0,3),original.slice(0,3))
    const around=await pivot()
    assert(around.every((v,i)=>Math.abs(v-fixed[i])<1e-5))
    const angles=(await pose()).slice(3)
    await p.keyboard.down('Shift')
    await pull('middle')
    await p.keyboard.up('Shift')
    assert.deepEqual((await pose()).slice(3),angles)
    assert.notDeepEqual(await pivot(),around)
    const distance=await p.evaluate(()=>walk.radius)
    await p.mouse.wheel(0,-145)
    await p.waitForFunction(d=>walk.radius<d,distance)
    assert.equal((await pose())[5],original[5])
    await p.keyboard.press('Home')
    assert.deepEqual(await pose(),original)
    await p.click('#fly')
    await p.waitForFunction(()=>tools.locked())
    await p.keyboard.down('w')
    await p.mouse.move(550,400)
    await p.waitForFunction(([x,angle])=>walk.active.cam.position.x!==x && walk.pitch<angle,[original[0],original[4]])
    await p.keyboard.up('w')
    const flying=await pose()
    assert(flying[4]<original[4])
    await p.keyboard.down('e')
    await p.waitForFunction(y=>walk.active.cam.position.y>y,flying[1])
    await p.keyboard.up('e')
    await p.mouse.wheel(0,-120)
    await p.waitForFunction(()=>walk.speed>1.5)
    const end=await pose()
    await p.keyboard.press('Escape')
    await p.waitForFunction(()=>!walk.flight&&!tools.locked())
    assert.deepEqual(await pose(),end)
    assert.equal(await p.textContent('#counter'),'Свободный вид')
    await p.keyboard.press('Shift+Backquote')
    await p.waitForFunction(()=>walk.flight&&tools.locked())
    await p.keyboard.press('Space')
    const jumpTo=await pose()
    assert.notDeepEqual(jumpTo.slice(0,3),end.slice(0,3))
    await p.mouse.click(450,310)
    await p.waitForFunction(()=>!walk.flight&&!tools.locked())
    assert.deepEqual((await pose()).slice(0,3),jumpTo.slice(0,3))
    await p.evaluate(()=>{tools.canvas.requestPointerLock=()=>Promise.reject(Error('Unavailable'))})
    await p.click('#fly')
    const from=await pose()
    await pull('left')
    assert.notDeepEqual((await pose()).slice(3),from.slice(3))
    await p.click('#cancel')
    assert.deepEqual(await pose(),from)
    await p.click('#fly')
    await pull('left')
    const unlocked=await pose()
    assert.notDeepEqual(unlocked,from)
    await p.keyboard.press('Escape')
    assert.deepEqual(await pose(),unlocked)
    await p.evaluate(()=>{Reflect.deleteProperty(tools.canvas,'requestPointerLock')})
    for(const label of ['Окно на 9Б','Окно на 5Б']) {
      await p.click('#lighting')
      await p.click('#sunDetails summary')
      await p.getByRole('button',{name:label}).click()
      await p.waitForFunction(()=>!walk.redraw)
      const [x,z,angle,day] = await p.evaluate(()=>[walk.active.cam.position.x,walk.active.cam.position.z,walk.yaw,tools.date.value])
      assert(day.endsWith('-06-21'))
      if(label.endsWith('9Б'))assert(z < -2 && Math.abs(angle)<.2)
      else assert(x < 1 && Math.abs(angle+Math.PI/2)<.2)
    }
    const before = await p.evaluate(()=>walk.yaw)
    const session = await p.context().newCDPSession(p)
    for(const [type,x] of [['touchStart',430],['touchMove',500],['touchEnd',null]] as const) {
      await session.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:300}]:[]})
    }
    assert(await p.evaluate(y=>walk.yaw>y && !tools.locked(),before))
  } finally { await browser.close() }
})

test('4С · подсветка фартука остаётся на месте при переходе через гостиную',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const p=await browser.newPage({locale:'ru-RU',viewport:{width:480,height:320}})
    await openWalk(p,url)
    const samples=await p.evaluate(()=>{
      tools.date.value='2026-12-27'
      tools.minutes.valueAsNumber=1140
      tools.illuminate()
      const {cam}=walk.active,gl=walk.engine.getContext(),pixel=new Uint8Array(4)
      function backsplash(z:number,moving=false){
        cam.position.set(2.56,1.25,z)
        cam.lookAt(2.56,1.25,3.94)
        walk.post.preview=moving
        tools.drawTour()
        gl.readPixels(tools.canvas.width/2,tools.canvas.height/2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
        return [...pixel]
      }
      return [backsplash(3.1),backsplash(.32),backsplash(.32,true)]
    })
    for(const [r,g,b] of samples){
      assert(r>175 && r>b+20 && g>120,JSON.stringify(samples))
      assert(Math.abs(r-samples[0][0])<20,JSON.stringify(samples))
    }
  }finally{await browser.close()}
})

test('4С · июньский свет и полосы сентября в гостиной и кабинете', async () => {
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try {
    const p=await browser.newPage({locale:'ru-RU',viewport:{width:840,height:600}})
    await openWalk(p,url)
    const june=[[4.55,1.51,-1.93],[4.9,1.02,2.07]]
    const floor=[[2.5,.015,-1.65],[2.5,.015,-2.13]]
    const tv=[[2.2,.6,.3],[2.2,.82,.3]]
    for(const [label,points,expected] of [
      ['06:00 · Офис',june,[true,false]],['20:30 · Гостиная',june,[false,true]],['День',june,[false,false]],
      ['18:38 · Кабинет',floor,[true,false]],['18:38 · Гостиная',tv,[true,false]]
    ] as const){
      await p.click('#lighting')
      if(label!=='День')await p.click('#sunDetails summary')
      await p.getByRole('button',{name:label,exact:true}).click()
      if(label==='День')await p.keyboard.press('Escape')
      if(points!==june)assert(await p.evaluate(()=>tools.date.value==='2026-09-23' && tools.minutes.value==='1118' && tools.bearing.value==='11'))
      for(const top of [false,true]){
        if(top)await p.click('#overview')
        await p.waitForFunction(()=>!walk.redraw)
        const result=await p.evaluate(points=>{
          const {matrix,map}=walk.active.key.shadow
          // В RGBA-карте Three.js r180 ближайшая к солнцу поверхность задаёт глубину тени.
          function inSun(x:number,y:number,z:number) {
            if(!map)throw Error('Нет карты теней')
            const q=new tools.V(x,y,z).applyMatrix4(matrix)
            const pixel=new Uint8Array(4)
            walk.engine.readRenderTargetPixels(map,Math.floor(q.x*map.width),Math.floor(q.y*map.height),1,1,pixel)
            return pixel.reduceRight((depth,n)=>(depth+n)/256,0)>q.z
          }
          return {lit:points.map(([x,y,z])=>inSun(x,y,z)),beams:walk.post.uniforms.direct.value.r>0}
        },points)
        assert.deepEqual(result,{lit:expected,beams:!top},label+' / '+(top?'карта':'прогулка'))
        if(top)await p.click('#back')
      }
    }
  } finally { await browser.close() }
})

test('Сценарий 4С · препятствия, ручные шаги, смена даты и возврат',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const p=await browser.newPage({locale:'ru-RU',viewport:{width:480,height:320}})
    const errors:string[]=[]
    p.on('pageerror',e=>errors.push(e.message))
    await openWalk(p,url)
    const pose=()=>p.evaluate(()=>[...walk.active.cam.position.toArray(),walk.yaw,walk.pitch,tools.minutes.value,tools.date.value,walk.overhead,walk.metres])
    const before=await pose()
    const state=()=>p.evaluate(()=>window.apartmentSim.state())
    assert(!await p.isVisible('#roomPanel'))
    await p.click('#more')
    await p.click('#simulate')
    const first=await state()
    assert('from' in first)
    assert.equal(first.status,'paused')
    assert.equal(first.from,'Спальня')
    const blocked=await p.evaluate(to=>window.apartmentSim.start({from:'Спальня',radius:.3,steps:[{to}]}),first.to)
    assert.equal(blocked.status,'blocked')
    assert.deepEqual(await state(),first)
    const lag=await p.evaluate(()=>{
      const now=performance.now.bind(performance)
      const t=now()
      try{
        performance.now=()=>t
        window.apartmentSim.play(120)
        performance.now=()=>t+250
        const state=window.apartmentSim.pause()
        return 'elapsed' in state?state.elapsed:0
      }finally{Reflect.deleteProperty(performance,'now')}
    })
    assert.equal(lag,30)
    await p.click('#simPlay')
    await p.waitForFunction(()=>{const state=window.apartmentSim.state();return 'elapsed' in state && state.elapsed>0})
    await p.click('#simPlay')
    assert.equal((await state()).status,'paused')
    await p.keyboard.press('m')
    assert(await p.evaluate(()=>!walk.overhead && !walk.flight))
    await p.evaluate(()=>window.apartmentSim.step(90000))
    const last=await state()
    assert('distance' in last)
    assert.equal(last.status,'done')
    assert.equal(last.distance,first.totalDistance)
    assert.equal(last.completed.length,3)
    await p.click('#simPlay')
    await p.waitForFunction(()=>window.apartmentSim.state().status==='playing')
    await p.keyboard.press('Escape')
    assert.deepEqual(await pose(),before)
    const midnight=await p.evaluate(()=>{
      window.apartmentSim.start({from:'Офис',minute:1439,steps:[{to:'Офис',seconds:120}]})
      return window.apartmentSim.step(60)
    })
    assert('time' in midnight)
    assert.equal(midnight.time,'00:00:00')
    assert.equal(Date.parse(midnight.date)-Date.parse(String(before[6])),86400000)
    await p.click('#simClose')
    assert.deepEqual(await pose(),before)
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})

test('Смена ориентации, ракурсы 4С и неверный азимут',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const p=await browser.newPage({locale:'ru-RU',viewport:{width:960,height:540}})
    await openWalk(p,url)
    for(const label of ['Кухня','Офис','Кошачья галерея']){
      await openRoom(p,label==='Офис'?'Офис':label==='Кухня'?'Кухня-гостиная':'Кошкин порт')
      if(label!=='Офис')await p.selectOption('#places',{label})
      assert(await p.evaluate(()=>walk.active.nav.can(walk.active.cam.position.x,walk.active.cam.position.z) && (tools.target()?.distance??0)>1))
    }
    await p.setViewportSize({width:390,height:844})
    await p.waitForFunction(()=>walk.active.cam.fov===84)
    await p.click('#lighting')
    await p.click('#sunDetails summary')
    await p.fill('#bearing','360')
    await p.click('#presets [data-hour="0"]')
    await p.keyboard.press('Escape')
    assert.deepEqual(await p.evaluate(()=>[tools.bearing.value,tools.$<HTMLOutputElement>('clock').value,walk.active.key.intensity]),['11','00:00',0])
  }finally{await browser.close()}
})

test('Телефон · управление двумя пальцами, прерывание касания и смена ориентации',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const p=await browser.newPage({locale:'ru-RU',isMobile:true,hasTouch:true,deviceScaleFactor:3,viewport:{width:390,height:844}})
    const session=await p.context().newCDPSession(p)
    const touch=(type:'Start'|'Move'|'Cancel'|'End',...points:[number,number][])=>session.send('Input.dispatchTouchEvent',{
      type:`touch${type}`,touchPoints:points.map(([x,y],id)=>({x,y,id}))
    })
    const center=async (selector:string)=>{
      const box=await p.locator(selector).boundingBox()
      assert(box,selector)
      const {x,y,width,height}=box
      return [x+width/2,y+height/2] as [number,number]
    }
    await openWalk(p,url)
    assert(await p.evaluate(()=>tools.canvas.width*tools.canvas.height<860000 && walk.post.motion.width*walk.post.motion.height<320000))
    const pose=()=>p.evaluate(()=>[...walk.active.cam.position.toArray(),walk.yaw,walk.pitch])
    const before=await pose()
    await p.tap('#fly')
    assert(await p.isVisible('#stick'))
    await p.focus('[data-key=KeyA]')
    await p.keyboard.down('Space')
    await p.waitForFunction(x=>walk.active.cam.position.x!==x,before[0])
    await p.keyboard.press('Tab')
    await p.keyboard.up('Space')
    assert(await p.evaluate(()=>!tools.keys.size))
    assert.equal((await pose())[1],before[1])
    await p.tap('#cancel')
    assert.deepEqual(await pose(),before)
    await p.tap('#fly')
    const [x,y]=await center('#stick')
    await touch('Start',[x,y])
    await touch('Move',[x+16,y-16])
    await p.waitForFunction(()=>walk.stickX>0 && walk.stickX<.5 && walk.stickZ<0)
    await touch('Start',[x+16,y-16],[260,340])
    await touch('Move',[x,y-48],[316,380])
    await p.waitForFunction(([x,y])=>walk.yaw>x && walk.pitch<y && walk.stickZ<-.9,before.slice(3))
    assert.notDeepEqual((await pose()).slice(0,3),before.slice(0,3))
    await touch('Cancel')
    await p.waitForFunction(()=>walk.stickPointer===null && !tools.touches.size && !walk.stickX && !walk.stickZ)
    await touch('Start',[x,y])
    await touch('Start',[x,y],await center('#faster'))
    await touch('End')
    await p.waitForFunction(()=>walk.speed>1.5)
    assert.equal(await p.evaluate(()=>walk.speed),2.25)
    await p.tap('#slower')
    await p.tap('#cancel')
    assert.deepEqual(await pose(),before)
    await p.tap('#overview')
    await p.waitForFunction(()=>walk.overhead && walk.fittedMap===false)
    const scale=await p.evaluate(()=>walk.metres)
    await touch('Start',[150,400],[230,400])
    await touch('Move',[110,400],[270,400])
    await touch('End')
    assert(await p.evaluate(m=>Math.abs(walk.metres-m/2)<1e-5 && visualViewport?.scale===1,scale))
    await p.tap('#flat')
    await p.setViewportSize({width:844,height:390})
    await p.waitForFunction(m=>walk.metres!==m && walk.active.cam.aspect>1,scale)
    await p.tap('#back')
    await p.tap('#more')
    await p.tap('#help')
    assert(await p.isVisible('#guide'))
    await p.tap('#close')
    await p.tap('#roomToggle')
    await p.tap('#mapToggle')
    await p.tap('#map')
    assert(!await p.isVisible('#map'))
  }finally{await browser.close()}
})

test('Полёт · смена источника мыши, короткий шаг между кадрами и фокус кнопок',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const p=await browser.newPage({locale:'ru-RU',viewport:{width:720,height:500}})
    await openWalk(p,url)
    const pose=()=>p.evaluate(()=>[...walk.active.cam.position.toArray(),walk.yaw,walk.pitch])
    const before=await pose()
    await p.evaluate(()=>{
      const ordinary=tools.canvas.requestPointerLock.bind(tools.canvas)
      window.rawRequests=0
      tools.canvas.requestPointerLock=options=>{
        if(!options)return ordinary()
        window.rawRequests++
        document.dispatchEvent(new Event('pointerlockerror'))
        return Promise.reject(new DOMException('Raw unavailable','NotSupportedError'))
      }
    })
    await p.click('#fly')
    await p.waitForFunction(()=>tools.locked() && walk.flight?.control==='locked')
    assert(await p.evaluate(()=>tools.$('toast').hidden))
    const result=await p.evaluate(async()=>{
      const start=walk.yaw
      const frame=()=>new Promise<number>(requestAnimationFrame)
      const mouse=(x:number)=>tools.canvas.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:x}))
      tools.canvas.dispatchEvent(new PointerEvent('pointerrawupdate',{bubbles:true,pointerType:'mouse',movementX:36}))
      mouse(36)
      await frame()
      const angle=walk.yaw-start
      const empty=new PointerEvent('pointerrawupdate',{bubbles:true,pointerType:'mouse'})
      empty.getCoalescedEvents=()=>[new PointerEvent("pointerrawupdate",{movementX:0,movementY:0})]
      tools.canvas.dispatchEvent(empty)
      mouse(-36)
      await frame()
      const initial=walk.active.cam.position.clone()
      const now=performance.now()
      try{
        performance.now=()=>now
        window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}))
        performance.now=()=>now+10
        window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}))
      }finally{Reflect.deleteProperty(performance,'now')}
      return [angle,walk.yaw-start,initial.distanceTo(walk.active.cam.position),tools.keys.size]
    })
    assert(result[0]>0 && Math.abs(result[1])<1e-9,JSON.stringify(result))
    assert(Math.abs(result[2]-.015)<1e-8 && result[3]===0,JSON.stringify(result))
    await p.focus('#cancel')
    await p.keyboard.press('Enter')
    await p.waitForFunction(()=>!walk.flight && !tools.locked())
    assert.deepEqual(await pose(),before)
    await p.click('#more')
    await p.click('#simulate')
    await p.click('#more')
    await p.keyboard.press('m')
    assert(await p.evaluate(()=>walk.overhead && tools.$('extras').matches(':popover-open')))
    await p.keyboard.press('Escape')
    await p.waitForFunction(()=>!tools.$('extras').matches(':popover-open'))
    assert.equal(await p.evaluate(()=>window.apartmentSim.state().status),'paused')
    await p.keyboard.press('Escape')
    assert.deepEqual(await pose(),before)
    await p.click('#fly')
    await p.waitForFunction(()=>tools.locked())
    assert.equal(await p.evaluate(()=>window.rawRequests),1)
    await p.keyboard.press('Enter')
    await p.waitForFunction(()=>!tools.locked() && !walk.flight)
  }finally{await browser.close()}
})

test('Загрузка · запоздалое чтение и битый GLB не заменяют рабочую сцену',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const p=await browser.newPage({locale:'ru-RU'})
    await openWalk(p,url)
    const result=await p.evaluate(async()=>{
      const initial=walk.active
      let finish:((data:ArrayBuffer)=>void)|undefined
      const delayed=tools.openFile({name:'first.glb',size:8,arrayBuffer:()=>new Promise(r=>{finish=r})})
      await tools.openFile(new File(['invalid'],'last.glb'))
      const error=tools.$('toast').textContent
      if(!finish)throw Error('Файл не запрошен')
      finish(new ArrayBuffer(8))
      await delayed
      return [walk.active===initial,walk.local,walk.fetching,error,tools.$('toast').textContent===error]
    })
    assert.deepEqual(result,[true,false,false,'Выберите двоичный файл GLB 2.0.',true])
  }finally{await browser.close()}
})
test('Прогулка · после своего файла снова собирается квартира',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const p=await browser.newPage({locale:'ru-RU',viewport:{width:760,height:480}})
    const models:string[]=[]
    p.on('request',r=>{
      const path=new URL(r.url()).pathname
      if(path.endsWith('.glb'))models.push(path)
    })
    await openWalk(p,url)
    await p.setInputFiles('#fileInput',fileURLToPath(apartmentFile('apartment.glb')))
    await p.waitForFunction(()=>walk.local&&!walk.fetching)
    // Даже тот же файл с теми же именами материалов не подключает профиль проекта.
    assert(await p.evaluate(()=>!walk.active.profile&&!walk.active.apartment&&!walk.active.sky.labels))
    assert.equal(await p.locator('#simulate').count(),0)
    await p.click('#more')
    await p.click('#reset')
    await p.waitForFunction(()=>!walk.local&&!walk.fetching&&tools.$('reset').hidden)
    assert.equal(models.length,522)
    assert.equal(new Set(models).size,261)
    assert(models.every(path=>path.endsWith('/model.glb')))
  }finally{await browser.close()}
})
test('Антресоли · ссылки, обе дорожки, сенсорное и клавиатурное управление',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const p=await browser.newPage({locale:'ru-RU',viewport:{width:320,height:640},hasTouch:true,isMobile:true})
    await openWalk(p,url+'#loft-corridor')
    for(const [name,prefix,left,right] of [
      ['Антресоль в коридоре','LoftCorridor',674,624],['Антресоль в прихожей','LoftEntry',829,779]
    ] as const){
      assert.equal(await p.textContent('#places option:checked'),name)
      const initial=await p.evaluate(prefix=>['Front','Rear'].map(side=>{
        const root=walk.active.scene.getObjectByName(prefix+side)
        if(!root)throw Error('Створка не найдена')
        const meshes:Object3D[]=[]
        root.traverse(o=>{if('isMesh' in o)meshes.push(o)})
        if(!meshes.length||meshes.some(o=>!o.visible))throw Error('Створка скрыта или объединена с корпусом')
        return Math.round(root.position.x*1000)
      }),prefix)
      const moved=(a:number,b:number)=>p.waitForFunction(([prefix,x,y])=>
        ['Front','Rear'].every((side,i)=>Math.round((walk.active.scene.getObjectByName(prefix+side)?.position.x??NaN)*1000)===[x,y][i]),
        [prefix,initial[0]+a,initial[1]+b])
      for(const [width,height] of [[320,640],[640,320]]){
        await p.setViewportSize({width,height})
        await p.waitForFunction(()=>walk.active.cam.aspect===innerWidth/innerHeight && !walk.redraw)
        assert(await p.evaluate(()=>{
          const rect=tools.$('loftDoors').getBoundingClientRect()
          const loft=walk.active.spots[walk.point].loft
          if(!loft)return false
          const {front,rear}=loft
          let fits=rect.width>0 && rect.left>=0 && rect.right<=innerWidth && rect.bottom<=innerHeight
          for(const door of [front,rear])door.traverse(o=>{
            if(!('geometry' in o))return
            const pos=(o as Mesh).geometry.attributes.position
            for(let i=0;i<pos.count;i++){
              const v=new tools.V().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).project(walk.active.cam)
              if(Math.abs(v.x)>1 || v.y>1 || (1-v.y)*innerHeight/2>=rect.top)fits=false
            }
          })
          return fits
        }))
      }
      await p.getByRole('button',{name:'Открыть слева'}).tap()
      await moved(-left,0)
      await p.getByRole('button',{name:'Открыть справа'}).press('Enter')
      await moved(0,right)
      await p.tap('#loftDoors [value="0"]')
      await moved(0,0)
      if(prefix==='LoftCorridor'){
        await openRoom(p,'Прихожая')
        assert(!await p.isVisible('#loftDoors'))
        await p.evaluate(()=>location.hash='#loft-entry')
        await p.waitForFunction(()=>walk.active.spots[walk.point].name==='Антресоль в прихожей')
      }
    }
  }finally{await browser.close()}
})
test('Комнаты · взгляд с места, выбор точки на плане и возврат',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const p=await browser.newPage({locale:'ru-RU',viewport:{width:375,height:800},hasTouch:true,isMobile:true})
    await openWalk(p,url)
    assert(await p.evaluate(()=>new Set(walk.active.groups.flatMap(g=>g.views)).size===walk.active.spots.length))
    await openRoom(p,'Спальня')
    assert.equal(await p.evaluate(()=>walk.active.spots[walk.point].name),'Спальня')
    assert.equal(await p.locator('#places option').count(),4)
    const pose=()=>p.evaluate(()=>[...walk.active.cam.position.toArray(),walk.yaw,walk.pitch])
    const before=await pose()
    await p.mouse.move(140,330)
    await p.mouse.down()
    await p.mouse.move(214,415,{steps:3})
    await p.mouse.up()
    const after=await pose()
    assert.deepEqual(after.slice(0,3),before.slice(0,3))
    assert.notEqual(after[3],before[3])
    await p.tap('#restoreView')
    assert.deepEqual(await pose(),before)
    await p.tap('#next')
    assert.equal(await p.evaluate(()=>walk.active.spots[walk.point].name),'Хранение спальни')
    await p.tap('#prev')
    await p.tap('#overview')
    await p.waitForFunction(()=>walk.overhead && !walk.redraw)
    // Центр свободного участка коридора в экранных координатах.
    const destination=await p.evaluate(()=>{
      const dx=5.55-tools.aerial.position.x,dz=.52-tools.aerial.position.z,c=Math.cos(walk.rotation),s=Math.sin(walk.rotation)
      return [innerWidth/2+(dx*c-dz*s)/walk.metres,innerHeight/2+(dx*s+dz*c)/walk.metres]
    })
    await p.touchscreen.tap(destination[0],destination[1])
    await p.waitForFunction(()=>!walk.overhead)
    const [x,,z]=await pose()
    assert(Math.hypot(x-5.55,z-.52)<.15)
    assert.equal(await p.textContent('#counter'),'Свободный вид')
    await p.tap('#restoreView')
    assert.deepEqual(await pose(),before)
  }finally{await browser.close()}
})
