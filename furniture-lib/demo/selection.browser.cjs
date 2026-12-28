// Запустить демо через npm start и выполнить node demo/selection.browser.cjs с доступным Playwright.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { chromium } = require('playwright')

test('Смена линзы сохраняет выбор и открытую сборку', async t => {
  const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  t.after(()=>browser.close())
  for(const width of [320,1120]){
    const page=await browser.newPage({locale:'ru-RU',viewport:{width,height:width===320?568:800},hasTouch:true})
    page.setDefaultTimeout(4000)
    await page.goto('http://127.0.0.1:8768/')
    const tap=selector=>page.locator(selector)[width===320?'tap':'click']()
    async function lens(key){
      await tap('#lens')
      await tap('[data-lens="'+key+'"]')
    }
    const picker=page.locator('main select')
    const ids=()=>page.locator('textarea').inputValue()
    await lens('drawing')
    await picker.selectOption('careLeft')
    await tap('#parent')
    await lens('ids')
    assert.equal(await ids(),'careBox')
    assert.equal(await picker.locator('option').count(),186)
    await picker.selectOption('coatBack')
    await picker.selectOption('runnerCareL')
    const selected='careBox\ncoatBack\nrunnerCareL'
    assert.equal(await ids(),selected)
    await lens('hardware')
    assert.match(await picker.locator('option[value="0"]').textContent(),/^✓/)
    assert(await page.locator('#detail').isHidden())
    await lens('')
    await lens('drawing')
    assert.equal(await picker.inputValue(),'coatBack')
    await lens('ids')
    assert.equal(await ids(),selected)
    await picker.selectOption('coatBack')
    await picker.selectOption('careBox')
    await lens('drawing')
    assert(await page.locator('#partPanel').isHidden())
    await lens('ids')
    assert.equal(await ids(),'runnerCareL')
    assert(await page.locator('#linkFilter input').isChecked())
    await tap('#clear')
    await lens('hardware')
    await picker.selectOption('1')
    await lens('example')
    await tap('#back')
    await lens('ids')
    assert.equal(await ids(),'runnerCareR')
    await tap('#reset')
    await lens('ids')
    assert.equal(await ids(),'')
    await page.close()
  }
})

test('Разнесение одним жестом и сдвиг чертежа по двум осям', async t => {
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  t.after(()=>browser.close())
  for(const mobile of [true,false]){
    const viewport=mobile?{width:320,height:568}:{width:1120,height:800}
    const page=await browser.newPage({locale:'ru-RU',viewport,hasTouch:mobile,isMobile:mobile})
    page.setDefaultTimeout(4000)
    await page.goto('http://127.0.0.1:8768/')
    const tap=selector=>page.locator(selector)[mobile?'tap':'click']()
    const slider=page.locator('#explosion')
    const button=page.locator('nav #spread')
    await button.waitFor()
    assert(await slider.isHidden())
    const {x,y,width,height}=await button.boundingBox()
    const start={x:x+width/2,y:y+height/2}
    const cdp=await page.context().newCDPSession(page)
    const touch=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]})
    if(mobile){
      await touch('touchStart',start)
      await touch('touchMove',{x:start.x+65,y:start.y})
    }else{
      await page.mouse.move(start.x,start.y)
      await page.mouse.down()
      await page.mouse.move(start.x+65,start.y)
    }
    await slider.waitFor()
    if(mobile) await touch('touchEnd')
    else await page.mouse.up()
    await slider.waitFor({state:'hidden'})
    assert(Number(await slider.inputValue())>0)
    await tap('#spread')
    assert(await slider.isVisible())
    await tap('nav #reset')
    assert.equal(await slider.inputValue(),'0')
    await tap('#lens')
    await tap('[data-lens=drawing]')
    const position=()=>page.locator('[data-axis=u]').evaluate(g=>{
      const {e,f}=g.transform.baseVal[0].matrix
      return [e,f]
    })
    const move=key=>mobile?tap('[data-pan="Key'+key+'"]'):page.keyboard.press('Key'+key)
    const initial=await position()
    await move('W')
    const up=await position()
    assert(up[1]>initial[1])
    await move('S')
    assert((await position())[1]<up[1])
    await move('A')
    const left=await position()
    assert(left[0]>initial[0])
    await move('D')
    assert((await position())[0]<left[0])
    await move('D')
    await tap('nav #angle')
    await tap('#views button:nth-child(2)')
    assert.deepEqual(await position(),initial)
    const selectable=await page.locator('button,input,label,select,canvas,#sheet').evaluateAll(
      nodes=>nodes.filter(node=>getComputedStyle(node).userSelect!=='none').map(node=>node.id))
    assert.deepEqual(selectable,[])
    await page.close()
  }
})

test('Линзы и первый поворот сохраняют масштаб и сдвиг камеры',async t=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  t.after(()=>browser.close())
  for(const mobile of [false,true]){
    const viewport=mobile?{width:360,height:780}:{width:1120,height:820}
    const page=await browser.newPage({locale:'ru-RU',viewport,isMobile:mobile,hasTouch:mobile})
    page.setDefaultTimeout(5000)
    await page.goto('http://127.0.0.1:8768/')
    const tap=s=>page.locator(s)[mobile?'tap':'click']()
    const lens=async key=>{
      await tap('#lens')
      await tap('[data-lens="'+key+'"]')
    }
    // Важна вся проекция: повторное вписывание меняет масштаб даже при одинаковом zoom.
    await page.evaluate(async()=>{
      const {OrthographicCamera}=await import('three')
      const update=OrthographicCamera.prototype.updateProjectionMatrix
      OrthographicCamera.prototype.updateProjectionMatrix=function(){
        update.call(this)
        window.camera=this
      }
    })
    const state=()=>page.evaluate(async()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      const c=window.camera
      const round=n=>Number(n.toFixed(10))
      return {zoom:c.zoom,projection:c.projectionMatrix.elements.map(round),angle:c.quaternion.toArray().map(round)}
    })
    const cdp=await page.context().newCDPSession(page)
    const touch=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{
      type:'touch'+type,touchPoints:points.map(([x,y],id)=>({x,y,id}))
    })
    async function rotate(){
      const before=await state()
      if(mobile){
        await touch('Start',[160,230])
        await touch('Move',[185,244])
        await page.waitForTimeout(140)
        await touch('End')
      }else{
        await page.mouse.move(480,295)
        await page.mouse.down()
        await page.mouse.move(495,301,{steps:3})
        await page.mouse.up()
      }
      const after=await state()
      assert.notDeepEqual(after.angle,before.angle)
      assert.deepEqual(after.projection,before.projection)
      return after
    }
    await lens('drawing')
    const initial=await state()
    if(mobile){
      await touch('Start',[110,230],[210,230])
      await touch('Move',[90,230],[230,230])
      await touch('End')
    }else{
      await page.mouse.move(480,295)
      await page.mouse.wheel(0,-480)
    }
    await page.waitForFunction(zoom=>window.camera.zoom>zoom,initial.zoom)
    const zoomed=await state()
    for(const key of ['W','D']){
      if(mobile)await tap('[data-pan="Key'+key+'"]')
      else await page.keyboard.press('Key'+key)
    }
    const moved=await state()
    for(const i of [12,13])assert.notEqual(moved.projection[i],zoomed.projection[i])
    await lens('ids')
    assert.deepEqual(await state(),moved)
    const rotated=await rotate()
    for(const key of ['hardware','assembly','','drawing']){
      await lens(key)
      assert.deepEqual(await state(),rotated,key)
    }
    await tap('#angle')
    await tap('#views button:nth-child(2)')
    await rotate()
    await page.locator('main select').selectOption('careBox')
    await page.locator('canvas').press('+')
    const nested=await state()
    await lens('hardware')
    assert.deepEqual(await state(),nested)
    await page.locator('main select').selectOption({index:1})
    await tap('#back')
    assert.deepEqual(await state(),nested)
    await lens('drawing')
    assert.equal(await page.locator('main select').inputValue(),'careBox')
    assert.deepEqual(await state(),nested)
    await tap('#reset')
    await lens('drawing')
    assert.deepEqual(await state(),initial)
    await page.close()
  }
})

test('Коды скрыты в подписях, копируются только выбранные ID',async t=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  t.after(()=>browser.close())
  const page=await browser.newPage({locale:'ru-RU'})
  page.setDefaultTimeout(4000)
  await page.goto('http://127.0.0.1:8768/')
  await page.evaluate(()=>{navigator.clipboard.writeText=async text=>{window.copied=text}})
  const lens=async key=>{
    await page.locator('#lens').click()
    await page.locator('[data-lens="'+key+'"]').click()
  }
  const check=async()=>{
    const labels=await page.locator('section').evaluate(root=>[
      root.textContent,...Array.from(root.querySelectorAll('[title],[aria-label]'),e=>e.title||e.getAttribute('aria-label'))
    ].join(' '))
    assert.doesNotMatch(labels,/\b[A-Z]\d+\b|\br0\d\b|\bentry\b|careLeft|coatBack|runnerCareL/)
  }
  await lens('drawing')
  await page.locator('#numbers').check()
  await page.locator('#filter').click()
  await check()
  await page.locator('#done').click()
  await page.locator('main select').selectOption('careLeft')
  await check()
  await lens('ids')
  await page.locator('main select').selectOption('coatBack')
  await check()
  await page.locator('#copy').click()
  assert.equal(await page.evaluate(()=>window.copied),'careLeft\ncoatBack')
  await lens('assembly')
  await check()
  await lens('hardware')
  await check()
  await page.locator('main select').selectOption('1')
  await check()
})

test('Без линзы · подсветка, открывание и закрывание ящика без изменения камеры',async t=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  t.after(()=>browser.close())
  for(const mobile of [false,true]){
    const page=await browser.newPage({locale:'ru-RU',viewport:mobile?{width:360,height:780}:{width:1120,height:800},isMobile:mobile,hasTouch:mobile})
    page.setDefaultTimeout(4500)
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.goto('http://127.0.0.1:8768/')
    const el=s=>page.locator(s)
    const tap=s=>el(s)[mobile?'tap':'click']()
    const drawer=el('#handles button[aria-label*="Ящик ухода"]')
    await drawer.waitFor()
    const center=async()=>{
      const {x,y,width,height}=await drawer.boundingBox()
      return [x+width/2,y+height/2]
    }
    const click=async point=>mobile?page.touchscreen.tap(...point):page.mouse.click(...point)
    const start=await center()
    assert.equal(await drawer.evaluate(b=>getComputedStyle(b).opacity),mobile?'1':'0')
    if(!mobile){
      const cursor=()=>el('canvas').evaluate(c=>getComputedStyle(c).cursor)
      await page.mouse.move(...start)
      assert.equal(await cursor(),'pointer')
      await page.mouse.move(8,12)
      assert.equal(await cursor(),'grab')
    }
    await click(start)
    await el('#shut').waitFor()
    await page.waitForTimeout(580)
    const opened=await center()
    assert(Math.hypot(start[0]-opened[0],start[1]-opened[1])>10)
    assert.equal(await drawer.getAttribute('aria-pressed'),'true')
    await click(opened)
    await page.waitForTimeout(580)
    assert.deepEqual(await center(),start)
    assert(await el('#shut').isHidden())
    await click(start)
    await tap('#lens')
    await tap('[data-lens=drawing]')
    assert(await el('#handles').isHidden())
    await tap('#reset')
    assert.equal(await drawer.getAttribute('aria-pressed'),'false')
    await page.emulateMedia({reducedMotion:'reduce'})
    await click(await center())
    assert.deepEqual(await center(),opened)
    await tap('#shut')
    assert.deepEqual(await center(),start)
    await page.mouse.move(...start)
    await page.mouse.down()
    await page.mouse.move(start[0]+40,start[1]+15,{steps:5})
    await page.mouse.up()
    assert(await el('#shut').isHidden())
    assert.deepEqual(errors,[])
    await page.close()
  }
})
