import assert from 'node:assert/strict'
import {test} from 'node:test'
import {chromium,firefox,type Page} from 'playwright'
const base=process.env.SITE_URL||'http://127.0.0.1:8766/'
const url=new URL('walk/voxel.html?play=1',base).href

test('Главная · переходы к прогулке и вокселям',async t=>{
  const browser=await chromium.launch({channel:'chrome'})
  t.after(()=>browser.close())
  const p=await browser.newPage({locale:'ru-RU'})
  await p.goto(base)
  for(const file of ['walk/index.html','walk/voxel.html']){
    await p.locator('a[href="'+file+'"]').first().waitFor({state:'attached'})
  }
})

// Полноцветный кадр отличает модель от пустой заливки при неверной матрице камеры.
async function checkFrame(page:Page){
  const colors=await page.evaluate(async()=>{
    await new Promise<void>(resolve=>{requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))})
    const sample=document.createElement('canvas').getContext('2d')
    const scene=document.querySelector<HTMLCanvasElement>('#scene')
    if(!sample || !scene)throw Error('Холст не найден')
    sample.drawImage(scene,0,0,64,32)
    return new Set(new Uint32Array(sample.getImageData(0,0,64,32).data.buffer)).size
  })
  assert(colors>100,'Кадр не заполнен деталями квартиры')
}
async function checkReticle(p:Page){
  const box=await p.locator('#reticle').boundingBox()
  const viewport=p.viewportSize()
  assert(viewport)
  const {width,height}=viewport
  assert(box && box.x+box.width/2===width/2 && box.y+box.height/2===height/2)
  assert.equal(await p.evaluate(()=>document.elementFromPoint(innerWidth/2,innerHeight/2)?.id),'scene')
}
for(const engine of [chromium,firefox]){
  test(engine.name()+' · демо квартиры, центр прицела и управление предметами',async()=>{
    const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--enable-unsafe-swiftshader']}:{})
    try{
      const p=await browser.newPage({locale:'ru-RU',viewport:{width:320,height:568}})
      const errors:string[]=[]
      p.on('pageerror',e=>errors.push(e.message))
      await p.goto(url)
      await p.waitForSelector('#scene[data-faces]',{timeout:10000})
      const state=()=>p.evaluate(()=>window.apartmentLife.state())
      assert.equal(await p.locator('#panel,#timeControls,#agenda,#planner,#kitchenMenu').count(),0)
      assert(await p.locator('body.inside').count())
      await checkFrame(p)
      await checkReticle(p)
      await p.click('#objects')
      await p.click('[data-object="fridge-2-1"]')
      await p.waitForSelector('#reticle.ready')
      await p.click('#interact')
      const before=await state()
      assert(before.fixtures['fridge-2-1'])
      await p.click('#mapView')
      await p.waitForSelector('#layers')
      assert(await p.locator('#reticle').isHidden())
      await checkFrame(p)
      await p.selectOption('#room','4')
      for(const layer of ['full','open','cut']){
        await p.click('[data-layer='+layer+']')
        await checkFrame(p)
      }
      await p.setViewportSize({width:844,height:390})
      await p.click('#mapView')
      await checkFrame(p)
      await checkReticle(p)
      assert.deepEqual(await state(),before)
      await p.setViewportSize({width:1070,height:680})
      await p.evaluate(()=>window.apartmentLife.reset())
      await checkFrame(p)
      const initial=await state()
      // Первый клик над выключателем лишь захватывает мышь. Координаты курсора больше не важны.
      await p.mouse.click(444,340)
      await p.waitForSelector('body.looking',{timeout:4000})
      await checkReticle(p)
      assert.deepEqual(await state(),initial)
      await p.evaluate(()=>{
        for(const [raw,movementX,movementY] of [[1,45,24],[1,-45,-24],[0,45,24],[0,-45,-24],[1,-26,77],[0,-26,77]]){
          document.dispatchEvent(raw
            ?new PointerEvent('pointerrawupdate',{pointerType:'mouse',movementX,movementY})
            :new MouseEvent('mousemove',{movementX,movementY}))
        }
      })
      // До поворота прицел уже активен на чайнике. Дождёмся обработки движения в draw().
      await checkFrame(p)
      await p.waitForSelector('#reticle.ready')
      assert.match(await p.locator('#interact').innerText(),/Приборы/)
      await p.mouse.down()
      await p.mouse.up()
      assert((await state()).fixtures['boards-3-1'])
      assert((await state()).fixtures['light-4'])
      // Смена цели и E до следующего кадра не должны повторно закрыть ящик.
      await p.evaluate(()=>{
        document.dispatchEvent(new PointerEvent('pointerrawupdate',{pointerType:'mouse',movementX:-31,movementY:-79}))
        window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE'}))
      })
      assert(!(await state()).fixtures['light-4'])
      assert((await state()).fixtures['boards-3-1'])
      await checkFrame(p)
      await p.keyboard.press('Escape')
      await p.waitForSelector('body.looking',{state:'detached'})
      assert(await p.locator('#objects').isVisible())
      await checkReticle(p)
      await p.keyboard.press('w')
      assert((await state()).person.distance>0)
      await p.evaluate(()=>window.apartmentLife.reset())
      await checkFrame(p)
      await p.mouse.click(258,284)
      await p.waitForSelector('body.looking',{timeout:4000})
      await p.evaluate(()=>document.dispatchEvent(new MouseEvent('mousemove',{movementX:-110,movementY:50})))
      await p.keyboard.press('e')
      assert((await state()).fixtures.hob)
      assert.deepEqual(errors,[])
    }finally{await browser.close()}
  })
}

test('При отказе захвата можно навести прицел перетаскиванием и повторить вход',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const p=await browser.newPage({locale:'ru-RU',viewport:{width:1070,height:680}})
    p.setDefaultTimeout(6000)
    await p.goto(url)
    await p.waitForSelector('#scene[data-faces]')
    await p.evaluate(()=>{
      const canvas=document.getElementById('scene')
      if(!canvas)throw Error('Холст не найден')
      canvas.requestPointerLock=()=>{
        Reflect.deleteProperty(canvas,'requestPointerLock')
        return Promise.reject(new DOMException('Захват запрещён','NotAllowedError'))
      }
    })
    await p.mouse.click(440,340)
    await p.waitForFunction(()=>document.getElementById('help')?.textContent.includes('повтора'))
    await p.mouse.move(300,260)
    await p.mouse.down()
    await p.mouse.move(282,318,{steps:4})
    await p.mouse.up()
    await p.waitForSelector('#reticle.ready')
    const drawer=()=>p.evaluate(()=>window.apartmentLife.state().fixtures['boards-3-1'])
    assert(!await drawer())
    await p.mouse.click(110,251)
    assert(await drawer())
    await p.keyboard.press('Escape')
    await p.mouse.click(110,251)
    await p.waitForSelector('body.looking')
    assert(await drawer())
  }finally{await browser.close()}
})

test('Телефон · свайп для поворота, касание для действия строго по центру',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const p=await browser.newPage({locale:'ru-RU',isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
    p.setDefaultTimeout(6000)
    await p.goto(url)
    await p.waitForSelector('#scene[data-faces]')
    await checkReticle(p)
    const client=await p.context().newCDPSession(p)
    const touch=(type:'touchStart'|'touchMove'|'touchEnd',touchPoints:{x:number,y:number}[])=>client.send('Input.dispatchTouchEvent',{type,touchPoints})
    await touch('touchStart',[{x:192,y:290}])
    await touch('touchMove',[{x:174,y:348}])
    await touch('touchEnd',[])
    await checkFrame(p)
    await p.waitForSelector('#reticle.ready')
    assert.match(await p.locator('#interact').innerText(),/Приборы/)
    await checkReticle(p)
    await p.touchscreen.tap(48,260)
    assert(await p.evaluate(()=>window.apartmentLife.state().fixtures['boards-3-1'] && !document.pointerLockElement))
    await p.setViewportSize({width:568,height:320})
    await checkFrame(p)
    await checkReticle(p)
  }finally{await browser.close()}
})

test('Каталог · подсветка предметов, свободная посадка и переключение комнат',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const p=await browser.newPage({locale:'ru-RU',viewport:{width:844,height:390},hasTouch:true})
    p.setDefaultTimeout(8000)
    await p.goto(url)
    await p.waitForSelector('#scene[data-faces]')
    const state=()=>p.evaluate(()=>window.apartmentLife.state())
    for(const id of ['coffee','kettle','kitchenTap','bathTap','washer','showerDoor','shower','sofa','bench','litter']){
      const item=await p.evaluate(id=>window.apartmentLife.objects().find(o=>o.id===id),id)
      assert(item,id)
      await p.tap('#objects')
      await p.selectOption('#area',String(item.room))
      await p.tap('[data-object="'+id+'"]')
      await checkFrame(p)
      assert.match(await p.locator('#interact').innerText(),new RegExp(item.label))
      await p.tap('#interact')
      assert((await state()).fixtures[id],id)
      if(item.type==='seat'){
        assert.equal(await p.inputValue('#room'),String(item.room))
        await p.tap('#stand')
        assert(!(await state()).seat)
      }
      if(id==='showerDoor')await p.waitForTimeout(350)
    }
    await p.tap('#objects')
    await p.tap('#restore')
    assert(!(await state()).fixtures.washer)
    // «Вся квартира» доступна только в макете. Устаревшее событие не меняет комнату.
    const current=(await state()).room
    const errors:Error[]=[]
    p.on('pageerror',error=>errors.push(error))
    await p.selectOption('#room','0')
    assert.equal((await state()).room,current)
    assert.deepEqual(errors,[])
    for(const id of [1,2,3,4,6,7,8,9,10,11]){
      await p.selectOption('#room',String(id))
      await checkFrame(p)
      assert.equal((await state()).room,id)
    }
  }finally{await browser.close()}
})
