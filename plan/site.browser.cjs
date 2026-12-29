// Запуск после сборки сайта. SITE_URL может включать подпапку Pages.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {chromium}=require('playwright')

test('Планировка, обе 3D-сцены, параметрический шкаф и справочник',async t=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--no-proxy-server']})
  t.after(()=>browser.close())
  const base=process.env.SITE_URL||'http://127.0.0.1:8766/'
  for(const mobile of [true,false]){
    const viewport=mobile?{width:360,height:780}:{width:1280,height:820}
    const page=await browser.newPage({locale:'ru-RU',viewport,isMobile:mobile,hasTouch:mobile})
    page.setDefaultTimeout(10000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('response',r=>{if(!r.ok()&&r.status()>=400)errors.push(r.url())})
    const el=s=>page.locator(s)
    const tap=s=>el(s)[mobile?'tap':'click']()
    await page.goto(base)
    await el('.target').first().waitFor()
    assert.equal(await el('.target').count(),10)
    await tap('[data-mode=zones]')
    assert.equal(await el('.fittings').count(),0)
    await tap('[data-mode=sizes]')
    assert.match(await el('#map').textContent(),/3\s?035/)
    await tap('[data-mode=furnished]')
    await tap('[data-icon=plus]')
    assert.equal(await el('#percent').innerText(),'125%')
    await tap('[data-icon=fit]')
    await tap('[data-mode=zones]')
    await tap('.target[data-id="9"]')
    assert.match(await el('#detail h2').innerText(),/Прихожая/)
    await tap('#detail a[href*="furniture"]')
    await tap('[data-model=entry]')
    await tap('#lens')
    await tap('[data-lens=assembly]')
    assert.equal(await el('#step').getAttribute('max'),'36')
    await tap('#closeModel')
    await tap('nav a[href*="hardware"]')
    await el('[data-model=runner]').waitFor()
    assert.equal(await el('#cards canvas').count(),18)
    await el('input[type=search]').fill('шкант')
    assert.equal(await el('#cards .card:visible').count(),1)
    await el('input[type=search]').fill('')
    await tap('[data-filter=entry]')
    assert.equal(await el('#cards .card').count(),12)
    await tap('[data-filter=""]')
    const methods=await el('[data-model]').evaluateAll(nodes=>nodes.map(n=>n.dataset.model))
    for(const key of mobile?['roller','runner']:methods){
      await tap('[data-model="'+key+'"]')
      await el('#widget #detail strong').waitFor()
      if(['runner','track','hinge','roller'].includes(key))await el('#progress').fill('50')
      await tap('#lens')
      await tap('[data-lens=example]')
      await tap('#back')
      await el('#model').waitFor({state:'hidden'})
    }
    await page.goto(base+'?room=1')
    await tap('#detail a[href*="walk/index"]')
    assert.equal(new URL(page.url()).origin,new URL(base).origin)
    await page.waitForFunction(()=>document.querySelector('#places')?.selectedOptions[0]?.textContent==='Спальня')
    await tap('#home')
    await tap('#sections a[href*="voxel"]')
    assert.equal(new URL(page.url()).origin,new URL(base).origin)
    await page.waitForFunction(()=>document.querySelector('#room')?.value==='1')
    await tap('#home')
    await tap('#sections a:first-child')
    await el('.target.selected[data-id="1"]').waitFor()
    if(!mobile){
      for(const [id,name] of [[8,'Коридор'],[11,'Балкон']]){
        await page.goto(base+'walk/?room='+id)
        await page.waitForFunction(label=>document.querySelector('#places')?.selectedOptions[0]?.textContent.startsWith(label),name)
      }
    }
    assert.deepEqual(errors,[])
    await page.close()
  }
})

test('Чертежи всех изделий в библиотеке и со страницы помещений используют один виджет', async t=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--no-proxy-server']})
  t.after(()=>browser.close())
  const page=await browser.newPage({locale:'ru-RU',viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  page.setDefaultTimeout(6000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  const base=process.env.SITE_URL||'http://127.0.0.1:8766/'
  const el=s=>page.locator(s)
  await page.route('**/*', route=>{
    const url=new URL(route.request().url())
    if(url.origin===new URL(base).origin)return route.continue()
    errors.push(url.href)
    return route.abort()
  })
  await page.goto(base+'?page=furniture')
  await el('[data-drawing]').first().waitFor()
  const keys=await el('[data-drawing]').evaluateAll(buttons=>buttons.map(b=>b.dataset.drawing))
  assert.equal(keys.length,23)
  assert.equal(await el('.preview svg').count(),0)
  assert(await el('.preview canvas').evaluateAll(images=>images.length===23&&images.every(canvas=>
    canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some(x=>x))))
  for(const key of keys){
    await el('[data-drawing="'+key+'"]').tap()
    await el('#widget #sheet').waitFor()
    assert.equal(await el('#widget select').inputValue(),key)
    assert(await el('#widget [data-axis]').count()>=2,key)
    await el('#closeModel').tap()
    await el('#widget canvas').waitFor({state:'detached'})
  }
  for(const key of keys){
    await page.goto(base+'viewer.html?v=6#item-'+key)
    await el('.productWidget #sheet').waitFor()
    assert.equal(await el('.productWidget select').inputValue(),key)
    assert.equal(await el('.fStudy .kCanvas svg').count(),0)
  }
  await page.goto(base+'?page=hardware&model=runner')
  await el('#widget #progress').waitFor()
  assert.equal(new URL(page.url()).origin,new URL(base).origin)
  assert.deepEqual(errors,[])
})

test('Повторные нажатия на плане идут по одной ветви до детали',async t=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--no-proxy-server']})
  t.after(()=>browser.close())
  const base=process.env.SITE_URL||'http://127.0.0.1:8766/'
  for(const mobile of [false,true]){
    const viewport=mobile?{width:320,height:568}:{width:1280,height:800}
    const p=await browser.newPage({locale:'ru-RU',viewport,isMobile:mobile,hasTouch:mobile})
    p.setDefaultTimeout(5000)
    const errors=[]
    p.on('pageerror',err=>errors.push(err.message))
    await p.goto(base)
    const svg=p.locator('#map')
    await svg.locator('.target').first().waitFor()
    const point=(x,y)=>svg.evaluate((map,[x,y])=>{
      const p=new DOMPoint(x,y).matrixTransform(map.getScreenCTM())
      return [p.x,p.y]
    },[x,y])
    const tap=([x,y])=>mobile?p.touchscreen.tap(x,y):p.mouse.click(x,y)
    const picked=id=>svg.locator('#picked [data-node="'+id+'"]').waitFor()
    const seat=await point(1250,1930)
    const pair='sofa__pairSeat-650-1550-0',module=pair+'__seat1',pad=module+'_seatPad2'
    for(const id of ['sofa',pair,module,pad,pad]){
      await tap(seat)
      await picked(id)
      assert.deepEqual(await point(1250,1930),seat)
    }
    assert.equal(await p.locator('#deeper').count(),0)
    await p.locator('#up').click()
    await picked(module)
    await tap(seat)
    await picked(pad)
    await tap(await point(1700,1930))
    await picked('sofa')
    await p.locator('[data-mode=sizes]').click()
    const table=await point(2400,3710)
    await tap(table)
    await picked('kitchen')
    await tap(table)
    await picked('kitchen__kTop-1660-3360-865')
    await p.locator('[data-mode=zones]').click()
    await tap(await point(1250,1930))
    assert(await p.locator('#detail').isVisible())
    assert.equal(await p.locator('#detail h2').innerText(),'Кухня-гостиная')
    assert.equal(await svg.locator('#picked rect').count(),0)
    await p.locator('[data-mode=furnished]').click()
    await p.locator('#percent').click()
    const dragStart=await point(1250,1930)
    await p.mouse.move(...dragStart)
    await p.mouse.down()
    await p.mouse.move(dragStart[0]+35,dragStart[1]-40,{steps:4})
    await p.mouse.up()
    assert.equal(await svg.locator('#picked rect').count(),0)
    await p.locator('[data-icon=plus]').click()
    const mat=await point(6090,3610)
    for(const id of ['entry','coats','mat']){
      await tap(mat)
      await picked(id)
    }
    await p.locator('#detail a').click()
    await p.locator('#widget #sheet').waitFor()
    assert.equal(await p.locator('#widget select').inputValue(),'mat')
    assert.deepEqual(errors,[])
    await p.close()
  }
})

test('Язык браузера, английский по умолчанию и ручной выбор между страницами',async t=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--no-proxy-server']})
  t.after(()=>browser.close())
  const base=process.env.SITE_URL||'http://127.0.0.1:8766/'
  for(const [locale,expected] of [['en-GB','en'],['fr-FR','en'],['ru-RU','ru']]){
    const p=await browser.newPage({locale,viewport:{width:360,height:780},isMobile:true,hasTouch:true})
    p.setDefaultTimeout(10000)
    const el=s=>p.locator(s)
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.goto(base)
    await el('.target').first().waitFor()
    assert.equal(await el('html').getAttribute('lang'),expected)
    assert.equal(await el('h1').innerText(),expected==='ru'?'Планировка':'Floor plan')
    if(locale==='ru-RU'){
      await el('#language').selectOption('en')
      assert.equal(await el('h1').innerText(),'Floor plan')
      await el('nav a[href*="furniture"]').tap()
      await el('[data-drawing=kitchen]').waitFor()
      assert.equal(await el('#language').inputValue(),'en')
      await el('input[type=search]').fill('kitchen cabinets')
      assert.equal(await el('.card:visible').count(),1)
      await el('#language').selectOption('ru')
      assert.equal(await el('.card:visible h3').innerText(),'Кухонный гарнитур')
      await el('input[type=search]').fill('кухонный гарнитур')
      await el('#language').selectOption('en')
      assert.equal(await el('.card:visible h3').innerText(),'Kitchen cabinets')
      await el('[data-drawing=kitchen]').tap()
      await el('#widget #sheet').waitFor()
      assert.equal(await el('#widget h2').innerText(),'Kitchen cabinets')
      await el('#widget #lens').tap()
      assert.equal(await el('[data-lens=hardware]').innerText(),'Fastenings')
      await el('#closeModel').tap()
      await p.goto(base+'?page=hardware')
      await el('[data-model=runner]').waitFor()
      assert.match(await el('[data-model=runner]').innerText(),/Side-mounted slide/)
      await el('input[type=search]').fill('side-mounted slide')
      await el('#language').selectOption('ru')
      assert.equal(await el('.card:visible h3').innerText(),'Боковая направляющая')
      await p.reload()
      assert.equal(await el('#language').inputValue(),'ru')
      await el('#language').selectOption('en')
      for(const url of ['walk/','walk/voxel.html']){
        await p.goto(base+url)
        await el('#home').tap()
        assert.equal(await el('#language').inputValue(),'en')
        assert.equal(await el('#sections a').first().innerText(),'Floor plan')
        await el('#language').selectOption('ru')
        assert.equal(await el('#sections a').first().innerText(),'Планировка')
        await el('#language').selectOption('en')
      }
    }
    assert.deepEqual(errors,[])
    await p.close()
  }
})

test('English pages, history, drawings and model loading errors',async t=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--no-proxy-server']})
  t.after(()=>browser.close())
  const base=process.env.SITE_URL||'http://127.0.0.1:8766/'
  const page=await browser.newPage({locale:'en-US'})
  page.setDefaultTimeout(15000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  for(const [path,ready] of [
    ['','#map .target'],['library.html','article.card'],['viewer.html?v=6&history=1','.commitCard'],
    ['storage06.html','main section'],['?page=furniture&model=kitchen&drawing=1','#widget canvas'],
    ['?page=hardware&model=runner','#widget #progress'],['viewer.html?v=6#item-kitchen','.productWidget canvas']
  ]){
    await page.goto(base+path)
    await page.locator(ready).first().waitFor({state:'attached'})
    const untranslated=await page.evaluate(()=>{
      const nodes=[...document.querySelectorAll('*')]
      for(const node of nodes)if(node.shadowRoot)nodes.push(...node.shadowRoot.querySelectorAll('*'))
      return nodes.filter(n=>!n.matches('script,style,textarea,[translate=no]')).flatMap(n=>[
        ...[...n.childNodes].filter(c=>c.nodeType===3).map(c=>c.data),
        ...['aria-label','placeholder','title','alt','data-compact'].map(attr=>n.getAttribute(attr))
      ]).filter(s=>s&&/\p{Script=Cyrillic}/u.test(s))
    })
    assert.deepEqual(untranslated,[],path)
  }
  await page.route(/\/walk\/apartment\.glb(\?|$)/,route=>route.abort())
  await page.goto(base+'walk/')
  await page.waitForFunction(()=>/Could not load the model/.test(document.querySelector('#toast').textContent))
  await page.locator('#home').click()
  await page.locator('#language').selectOption('ru')
  assert.match(await page.locator('#toast').textContent(),/Не удалось загрузить/)
  assert.deepEqual(errors,[])
})
test('Кухня 06cq · цоколь, ряды, общий ход корзин и открывание техники',async t=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--no-proxy-server']})
  t.after(()=>browser.close())
  const base=process.env.SITE_URL||'http://127.0.0.1:8766/'
  for(const mobile of [false,true]){
    const p=await browser.newPage({locale:mobile?'en-US':'ru-RU',isMobile:mobile,hasTouch:mobile,
      viewport:mobile?{width:360,height:780}:{width:1280,height:820}})
    p.setDefaultTimeout(5000)
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    const tap=s=>p.locator(s)[mobile?'tap':'click']()
    await p.goto(base+'?room=4')
    await tap('#detail a[href*="model=kitchen"]')
    await p.locator('#widget canvas').first().waitFor()
    await tap('#study')
    await p.locator('#sheet svg').waitFor()
    assert.deepEqual((await p.locator('#heights b').allTextContents()).map(t=>Number(t.replace(/\s/g,''))),[100,1000,970,180])
    assert.deepEqual(await p.locator('.widths text').allTextContents(),['800','400','600','600','900','600','600'])
    await tap('[data-pick=cargo]')
    assert.equal(await p.locator('output').textContent(),'0')
    const pose=()=>p.locator('#rack svg > g').first().getAttribute('transform')
    const closed=await pose()
    await p.locator('#travel').fill('235')
    const mid=await pose()
    assert.notEqual(mid,closed)
    await tap('[data-view=plan]')
    for(const id of ['sink','dish','ovenFace'])await tap('[data-motion='+id+']')
    assert.equal(await p.locator('#access [aria-pressed=true]').count(),4)
    assert.match(await p.locator('#sheet').textContent(),/360/)
    assert.match(await p.locator('#sheet').textContent(),/Подход|Access/)
    for(const id of ['drawers','hob','fridge'])await tap('[data-motion='+id+']')
    assert.doesNotMatch(await p.locator('#sheet').textContent(),/Подход|Access/)
    await tap('#reset')
    assert.equal(await pose(),closed)
    await tap('[data-motion=cargo]')
    assert.notEqual(await pose(),mid)
    assert.equal(await p.locator('output').textContent(),'470')
    for(const level of ['storage','work','upper'])await p.selectOption('#level',level)
    assert.match(await p.locator('#caption').textContent(),/175/)
    await tap('[data-view=column]')
    assert.match(await p.locator('#sheet').textContent(),/\+580/)
    assert.match(await p.locator('#sheet').textContent(),/\+100/)
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    if(mobile)assert.doesNotMatch(await p.locator('body').innerText(),/\p{Script=Cyrillic}/u)
    assert.deepEqual(errors,[])
    await p.close()
  }
})
