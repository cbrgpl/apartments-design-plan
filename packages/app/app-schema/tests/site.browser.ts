import {after,before,test,type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {chromium,firefox,type Browser,type Locator,type Page} from 'playwright'
import {apartmentFile,apartmentPlan,guides,products,sheets} from 'current-apartments'
import reference from './reference.json' with {type:'json'}

const base=process.env.SITE_URL||'http://127.0.0.1:8766/'
const address=(path:string)=>new URL(path,base).href
let browser:Browser
before(async()=>{browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})})
after(async()=>browser?.close())

async function pageFor(t:TestContext,width=1280,height=800,locale='ru-RU',client=browser){
  const page=await client.newPage({viewport:{width,height},locale,hasTouch:true})
  page.setDefaultTimeout(8500)
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/\/(status|history\/|plans\.json)/.test(new URL(r.url()).pathname))errors.push(r.url())})
  t.after(async()=>{await page.close();assert.deepEqual(errors,[])})
  return page
}
function painted(){
  const canvases=document.querySelectorAll<HTMLCanvasElement>('.dv-canvas')
  return canvases.length>0&&Array.from(canvases).every(canvas=>{
    const copy=document.createElement('canvas')
    copy.width=64;copy.height=48
    const c=copy.getContext('2d')!
    c.drawImage(canvas,0,0,64,48)
    return c.getImageData(0,0,64,48).data.some((v,i)=>i%4===3&&v>100)
  })
}
async function ready(page:Page,path:string){
  await page.goto(address(path))
  await page.locator('.dv-canvas').first().waitFor()
  await page.locator('[data-tool="view"]').first().waitFor()
  await page.waitForFunction(painted)
}
async function waitForView(page:Page,key?:string){
  await page.evaluate(async hash=>{
    if(hash&&location.hash!=='#'+hash)await new Promise<void>(resolve=>{
      window.addEventListener('hashchange',()=>resolve(),{once:true})
      location.hash=hash
    })
    await new Promise<void>(resolve=>{requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))})
  },key)
}
async function frame(p:Page,key?:string){
  await waitForView(p,key)
  return p.locator('.dv-canvas').first().evaluate((el:HTMLCanvasElement)=>el.toDataURL())
}
async function lens(p:Page|Locator,id:string,touch=false){
  const action=touch?'tap':'click'
  await p.locator('[data-tool=lens]')[action]()
  await p.locator('[data-lens="'+id+'"]')[action]()
}
async function toggleLabels(p:Page,enabled:boolean,en=false){
  await p.tap('.project-menu')
  const toggle=p.locator('.sidebar [data-labels]')
  assert.equal(await toggle.innerText(),en?'Labels':'Подписи')
  assert.equal(await toggle.getAttribute('aria-pressed'),String(!enabled))
  await toggle.tap()
  assert.equal(await toggle.getAttribute('aria-pressed'),String(enabled))
  await p.locator('.sidebar').waitFor({state:'hidden'})
}
async function hitFastening(p:Page,touch=false){
  await waitForView(p)
  const at=await p.locator('.workspace .dv-canvas').evaluate((canvas:HTMLCanvasElement)=>{
    const {width,height}=canvas,rect=canvas.getBoundingClientRect()
    const copy=document.createElement('canvas')
    copy.width=width;copy.height=height
    const ctx=copy.getContext('2d')!
    ctx.drawImage(canvas,0,0)
    const {data}=ctx.getImageData(0,0,width,height)
    // Целимся в фактическую малиновую подсветку выбранного соединения.
    const hits=[]
    for(let i=0;i<data.length;i+=4){
      if(data[i]<185||data[i+1]>74||data[i+2]<60||data[i+2]>125)continue
      const x=rect.x+(i/4%width+.5)*rect.width/width,y=rect.y+(Math.floor(i/4/width)+.5)*rect.height/height
      if(document.elementFromPoint(x,y)===canvas)hits.push({x,y})
    }
    return hits[Math.floor(hits.length/2)]
  })
  assert(at,'Крепление должно быть видно и доступно на модели')
  if(touch)await p.touchscreen.tap(at.x,at.y)
  else await p.mouse.click(at.x,at.y)
  const dialog=p.locator('.joint-dialog[open]')
  await dialog.locator('.dv[data-preview=true]').waitFor()
  return dialog
}
test('Ресурсы · текущий GLB и реестр, отсутствие SVG-геометрии и старых маршрутов',async t=>{
  const p=await pageFor(t)
  const glb=await p.request.get(address('walk/apartment.glb'))
  assert.equal(glb.status(),200)
  assert(!glb.headers()['x-model-version'])
  const hash=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex')
  assert.equal(hash(await glb.body()),hash(readFileSync(apartmentFile('apartment.glb'))))
  const registry=await (await p.request.get(address('products.json'))).json()
  assert.equal(registry.length,23)
  for(const key of ['kitchen','entry','sofa','sofa-open']){
    const response=await p.request.get(address('modules/products/'+key+'.json'))
    assert.equal((await response.json()).root.id,key.replace('-open',''))
  }
  await ready(p,'')
  assert.equal(await p.locator('.room-link[data-room]').count(),10)
  assert.equal(await p.locator('svg:not([aria-hidden=true])').count(),0)
  for(const path of ['library.html','walk/index.html','walk/voxel.html'])assert(await p.locator('a[href="'+path+'"]').count())
})
test('Два виджета · камера, клавиатура, выбор по ветви, движение, потеря контекста и очистка',async t=>{
  const p=await pageFor(t)
  await ready(p,process.env.FIXTURE_PATH||'dist-test/demo/index.html')
  assert.equal(await p.locator('.dv-canvas').count(),2)
  const initial=await p.evaluate(()=>window.specimens.map(({engine})=>engine.camera.snapshot()))
  assert.deepEqual(initial.map(v=>v.view),['top','iso'])
  const a=p.locator('.dv').first()
  await a.locator('.dv-canvas').focus()
  await p.keyboard.press('w')
  const moved=await p.evaluate(()=>window.specimens.map(({engine})=>engine.camera.snapshot()))
  assert.notDeepEqual(moved[0].target,initial[0].target)
  assert.deepEqual(moved[1],initial[1])
  const selected=await p.evaluate(()=>{
    const [a,b]=window.specimens.map(s=>s.engine)
    const path:string[]=[]
    for(const id of ['base/boxLeft','base/boxLeft','base/boxLeft','base/boxRight']){
      a.selection.pick(id)
      path.push(a.selection.ids[0])
    }
    const start=a.scene.body('base/front').origin[1]
    a.motion.move('base/drawer',.5)
    const half=a.scene.body('base/front').origin[1]-start
    a.motion.move('base/drawer',1)
    return [path,half,a.scene.body('base/front').origin[1]-start,b.motion.progress('base/drawer'),b.selection.ids]
  })
  assert.deepEqual(selected,[['base/drawer','base/box','base/boxLeft','base/boxRight'],2250,4500,0,[]])
  await a.locator('[data-tool=lens]').click()
  await a.locator('[data-lens=dimensions]').click()
  assert.deepEqual(await p.evaluate(()=>window.specimens[0].engine.camera.snapshot()),moved[0])
  const canvas=a.locator('.dv-canvas')
  const loss=await canvas.evaluateHandle((el:HTMLCanvasElement)=>el.getContext('webgl2')!.getExtension('WEBGL_lose_context')!)
  await loss.evaluate(ext=>ext.loseContext())
  await a.locator('.dv-state').waitFor()
  await loss.evaluate(ext=>ext.restoreContext())
  await loss.dispose()
  await a.locator('.dv-state').waitFor({state:'hidden'})
  await p.evaluate(()=>{
    const {engine,dispose}=window.specimens[0]
    const scene=engine.scene.index!.scene
    for(let i=0;i<6;i++){engine.scene.unload();engine.scene.load(scene)}
    dispose()
  })
  assert.equal(await p.locator('.dv-canvas').count(),1)
  assert.deepEqual(await p.evaluate(()=>window.specimens[1].engine.camera.snapshot()),initial[1])
})
test('План · состояния дивана, переход к комнате, поиск, деталировка и возврат',async t=>{
  const p=await pageFor(t)
  await ready(p,'')
  assert.equal(await p.locator('.side-scroll [data-print],.side-scroll [data-csv]').count(),2)
  const original=await frame(p)
  await p.click('[data-sofa]')
  await p.waitForURL(/unfolded=1/)
  assert.notEqual(await frame(p),original)
  await p.click('[data-room="4"]')
  await p.locator('[data-node=kitchen]').waitFor()
  assert.equal(await p.locator('.side-scroll [data-print],.side-scroll [data-csv]').count(),2)
  assert(await p.locator('.sidebar').getByRole('button',{name:'Назад',exact:true}).isVisible())
  assert.equal(await p.locator('.project-nav:visible,.view-top,[data-mode]').count(),0)
  await p.click('[data-node=kitchen]')
  assert.match(await p.locator('.selected-object').innerText(),/4500 × 620 × 2550/)
  await p.click('[data-isolate]')
  await p.waitForURL(/#item-kitchen$/)
  await p.fill('.search','Сковороды')
  await p.locator('.part-row [data-node]').first().click()
  await p.click('[data-isolate]')
  await p.waitForURL(/drawer0/)
  await p.goBack()
  await p.waitForURL(/#item-kitchen$/)
  await p.goBack()
  await p.waitForURL(/#room-4$/)
  assert.match(await p.locator('h1').first().innerText(),/Кухня-гостиная/)
  assert(new URL(p.url()).searchParams.has('unfolded'))
})
test('Обзор изделия · характеристики и состав вместе, ракурсы доступны вне бокового меню',async t=>{
  const p=await pageFor(t)
  await ready(p,'viewer.html?v=6#item-kitchen')
  const sidebar=p.locator('.sidebar')
  const overview=sidebar.locator('[data-panel=overview][aria-pressed=true]')
  assert.equal(await overview.innerText(),'Обзор')
  assert.equal(await sidebar.locator('[data-panel=details],[data-panel=pose]').count(),0)
  assert.doesNotMatch(await sidebar.innerText(),/Спереди|Ракурсы/)
  assert.match(await sidebar.innerText(),/Характеристики.*Источник · r02.*Состав/s)
  await sidebar.locator('summary').click()
  assert.match(await sidebar.innerText(),/Цоколь под тумбами/)
  assert(await sidebar.locator('.part-row [data-node]').first().isVisible())
  const original=await frame(p)
  await p.click('[data-tool=view]')
  await p.click('[data-view=front]')
  assert.notEqual(await frame(p),original)
  assert.notEqual(await frame(p,'cats-top'),await frame(p,'cats-hall'))
  await p.setViewportSize({width:375,height:740})
  await p.selectOption('#language','en')
  await p.tap('.project-menu')
  assert.equal(await overview.innerText(),'Overview')
  assert.match(await sidebar.innerText(),/Properties.*Contents/s)
  await p.setViewportSize({width:740,height:350})
  await sidebar.locator('.part-row [data-node]').first().tap()
  await sidebar.waitFor({state:'hidden'})
})
test('Изделие · деталировка, движение, выноски, ID, секущая плоскость, сборка и соединение',async t=>{
  const p=await pageFor(t)
  await ready(p,'viewer.html?v=6#item-entry/care')
  assert.match(await p.locator('.project-heading').innerText(),/450 × 548 × 111/)
  const before=await frame(p)
  await p.click('[data-motion]')
  await p.waitForFunction(()=>document.querySelector<HTMLInputElement>('.dv-motion input')?.value==='100')
  const opened=await frame(p)
  assert.notEqual(opened,before)
  await lens(p,'fastenings')
  await p.locator('[data-method]').selectOption('runner')
  assert.equal(await p.locator('[data-joint] option').count(),2)
  assert.notEqual(await frame(p),opened)
  const selected=await p.locator('[data-joint]').inputValue()
  const dialog=await hitFastening(p)
  assert.match(await dialog.locator('h2').innerText(),/R1 · Боковая направляющая/)
  assert.equal(await dialog.locator('[data-joint],[data-method],.dv-spread').count(),0)
  await dialog.locator('input[type=range]').press('End')
  await lens(dialog,'example')
  assert.equal(await dialog.locator('input[type=range]').inputValue(),'100')
  await p.keyboard.press('Escape')
  await dialog.waitFor({state:'hidden'})
  assert.equal(await p.locator('[data-joint]').inputValue(),selected)
  assert.equal(await p.locator('[data-method]').inputValue(),'runner')
  await p.click('.dv-lens .dv-heading button')
  assert.equal(await frame(p),opened)
  await p.click('[data-motion]')
  await p.waitForFunction(()=>document.querySelector<HTMLInputElement>('.dv-motion input')?.value==='0')
  await lens(p,'dimensions')
  await p.getByLabel('Выноски',{exact:true}).check()
  const labels=p.locator('.dv-callout')
  await labels.first().waitFor()
  assert.equal(await labels.count(),6)
  await labels.first().focus()
  await p.keyboard.press('Enter')
  await p.locator('.dv-callout.active').first().waitFor()
  assert.equal(await p.locator('.dv-callout.active').count(),1)
  await p.fill('.dv-lens input[type=search]','G4')
  await p.waitForFunction(()=>[...document.querySelectorAll('.dv-callout')].every(el=>el.textContent.includes('G4')))
  assert(await labels.count()>=1)
  await p.click('.dv-lens .dv-heading button')
  await p.click('.selected-object .quiet')
  await p.context().grantPermissions(['clipboard-write','clipboard-read'])
  await lens(p,'ids')
  const copy=p.locator('.dv-lens').getByRole('button',{name:/Скопировать/})
  assert.equal(await p.locator('.dv-lens textarea').count(),0)
  assert(await copy.isDisabled())
  await p.locator('[data-node="entry/careFront"]').click()
  await p.locator('[data-node="entry/careBox"]').click()
  assert.equal(await copy.innerText(),'Скопировать · 2')
  await copy.click()
  await p.locator('.dv-lens [role=status]').waitFor()
  assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),'entry/careFront\nentry/careBox')
  await p.locator('[data-node="entry/careBox"]').click()
  assert.equal(await p.locator('.dv-lens [role=status]').count(),0)
  await p.click('.dv-lens .dv-heading button')
  await lens(p,'assembly')
  await p.click('[data-step=next]')
  const second=await frame(p)
  await p.click('[data-step=prev]')
  assert.notEqual(await frame(p),second)
  await p.click('.dv-lens .dv-heading button')
  await p.click('[data-tool=cut]')
  await p.locator('.dv-options button').last().click()
  await p.locator('.dv-pop input[type=range]').first().press('ArrowRight')
  assert.notEqual(await frame(p),before)
})
test('Телефон · меню без текста, подписи и возврат из комнаты рядом с меню',async t=>{
  const p=await pageFor(t,320,568)
  await ready(p,'')
  const nav=p.locator('.project-nav')
  const menu=nav.getByRole('button',{name:'Разделы и инструменты',exact:true})
  const back=nav.getByRole('button',{name:'Назад',exact:true})
  assert.equal(await menu.textContent(),'')
  assert(await menu.locator('svg[aria-hidden=true]').isVisible())
  assert.equal(await back.count(),0)
  assert.equal(await p.locator('.view-top,[data-mode],[data-sheet]').count(),0)
  await toggleLabels(p,false)
  await toggleLabels(p,true)
  await menu.tap()
  await p.tap('[data-room="7"]')
  await p.waitForURL(/#room-7$/)
  await back.waitFor()
  assert.equal(await p.locator('.sidebar').isVisible(),false)
  const a=await nav.locator('.project-back').boundingBox()
  const b=await nav.locator('.project-menu').boundingBox()
  assert(a&&b&&Math.abs(a.y-b.y)<=1&&Math.abs(a.x+a.width-b.x)<=8)
  await menu.tap()
  assert.match(await p.locator('.project-heading h1').innerText(),/Санузел/)
  await p.tap('.sidebar .mobile')
  await back.tap()
  await p.waitForURL(address(''))
  await back.waitFor({state:'hidden'})
  assert(await menu.isVisible())
  assert(await p.evaluate(painted))
})
test('Телефон · касания, смена ориентации, сохранённые пометки и язык между разделами',async t=>{
  const p=await pageFor(t,320,568)
  await ready(p,'viewer.html?v=6#item-entry/care')
  await p.tap('[data-motion]')
  await p.waitForFunction(()=>document.querySelector<HTMLInputElement>('.dv-motion input')?.value==='100')
  await p.setViewportSize({width:740,height:350})
  await p.tap('.project-menu')
  await p.tap('[data-panel=remarks]')
  await p.tap('.sidebar .mobile')
  await p.selectOption('#language','en')
  await p.locator('a[href="walk/index.html"]').first().click()
  await p.locator('#view').waitFor()
  assert.equal(await p.locator('html').getAttribute('lang'),'en')
  await p.click('#home')
  await p.locator('#sections a').first().click()
  await p.locator('.dv-canvas').waitFor()
  assert.equal(await p.locator('#language').inputValue(),'en')
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  await p.setViewportSize({width:375,height:740})
  await p.tap('.project-menu')
  await p.tap('[data-panel=notes]')
  await p.fill('.sidebar form input:not([type=number])','private note')
  await p.tap('.sidebar form button.primary')
  assert.match(await p.evaluate(()=>localStorage.getItem('plan4c.notes.v1')??''),/private note/)
  await p.reload()
  await p.tap('.project-menu')
  await p.tap('[data-panel=notes]')
  assert.match(await p.locator('.side-scroll').innerText(),/private note/)
})
test('Каталоги · 23 изделия, 18 креплений, фильтр и сцена учебного образца',async t=>{
  const p=await pageFor(t,390,844)
  await p.goto(address('?page=furniture'))
  await p.waitForFunction(()=>document.querySelectorAll('.catalog-grid img').length===23)
  await p.fill('.catalog-head input','Кухонный гарнитур')
  assert.equal(await p.locator('.catalog-grid a').count(),1)
  await p.click('[data-product=kitchen]')
  await p.locator('.dv-canvas').waitFor()
  const models:string[]=[]
  p.on('request',req=>{if(req.url().includes('/modules/products/'))models.push(req.url())})
  await p.goto(address('?page=hardware'))
  await p.waitForFunction(()=>document.querySelectorAll('.catalog-grid img').length===18)
  assert.equal(await p.locator('.catalog-filters button').count(),3)
  await p.click('[data-product=sectionTie]')
  await p.locator('.dv[data-preview=true]').waitFor()
  assert.match(await p.locator('.example-view h1').innerText(),/R13/)
  assert.equal(await p.locator('[data-method],[data-joint],[data-play],.dv-spread,[data-tool=cut],[data-tool=measure]').count(),0)
  const fixed=await frame(p)
  await p.click('[data-tool=lens]')
  assert.deepEqual(await p.locator('[data-lens]').evaluateAll(all=>all.map(el=>el.getAttribute('data-lens'))),['none','example'])
  await p.click('[data-lens=example]')
  assert.notEqual(await frame(p),fixed)
  await lens(p,'none')
  assert((await frame(p))===fixed)
  assert.deepEqual(models,[])
  await p.click('.example-view .catalog-head button')
  await p.locator('[data-product=runner]').waitFor()
})
test('Доступность линз и разнесения следует за открытым контекстом и составом изделия',async t=>{
  const p=await pageFor(t)
  await ready(p,'viewer.html?v=6')
  async function check(expected:string[],spread:boolean){
    assert.equal(await p.locator('.dv-spread').count(),Number(spread))
    assert.equal(await p.locator('.view-top,[data-mode],[data-sheet]').count(),0)
    await p.click('[data-tool=lens]')
    assert.equal(await p.locator('[data-lens]:disabled').count(),0)
    const ids=await p.locator('[data-lens]').evaluateAll(list=>list.map(el=>el.getAttribute('data-lens')))
    assert.deepEqual(ids,['none','dimensions','ids',...expected],p.url())
    await p.click('[data-tool=lens]')
  }
  await check(['architecture','rooms','furniture','connections','collisions'],false)
  await waitForView(p,'room-7')
  await check(['architecture','furniture','connections','collisions'],false)
  await lens(p,'connections')
  assert.equal(await p.locator('.connection-list button').count(),4)
  await waitForView(p,'room-1')
  await check(['architecture','furniture','collisions'],false)
  await waitForView(p,'item-entry')
  await check(['fastenings','assembly','collisions'],true)
  await p.locator('.dv-spread input').press('End')
  await waitForView(p,'room-9')
  await check(['architecture','furniture','connections','collisions'],false)
  await waitForView(p,'item-entry/careFront')
  await check(['fastenings'],false)
  await waitForView(p,'item-loggia')
  await check(['collisions'],false)
  await waitForView(p,'item-sofa')
  await check(['assembly','collisions'],true)
  await waitForView(p,'item-entry/care')
  assert.equal(await p.locator('.dv-spread input').inputValue(),'0')
  await lens(p,'fastenings')
  await p.locator('[data-open-joint]').press('Enter')
  await p.locator('.joint-dialog[open] .dv[data-preview=true]').waitFor()
  await p.keyboard.press('Escape')
  assert.equal(await p.locator('.joint-dialog[open]').count(),0)
  await waitForView(p,'room-1')
  assert.equal(await p.locator('.joint-browser,.dv-spread,.dv-lens').count(),0)
})
test('Повторный осмотр крепления сохраняет холст мебели, выбор и фокус',async t=>{
  const p=await pageFor(t,1024,720,'en-US')
  await ready(p,'viewer.html?lens=fastenings#item-entry/care')
  await p.locator('[data-method]').selectOption('runner')
  await p.locator('[data-joint]').selectOption({index:1})
  const selected=await p.locator('[data-joint]').inputValue()
  const original=await frame(p)
  const trigger=p.locator('[data-open-joint]')
  const modal=p.locator('.joint-dialog[open]')
  for(let i=0;i<18;i++){
    await trigger.click()
    await modal.locator('.dv[data-preview=true]').waitFor()
    if(i===0){
      await lens(modal,'example')
      await modal.locator('.dv-lens[aria-label="Installation example"]').waitFor()
      await modal.locator('[data-play]').click()
      await p.waitForFunction(()=>document.querySelector<HTMLInputElement>('.joint-dialog input[type=range]')?.value==='100')
    }
    await p.keyboard.press('Escape')
    await modal.waitFor({state:'hidden'})
    assert(await trigger.evaluate(el=>document.activeElement===el))
    assert.equal(await p.locator('.dv-state').count(),0)
  }
  assert.equal(await p.locator('[data-joint]').inputValue(),selected)
  assert((await frame(p))===original)
})
test('A3 и CSV · одинаковый состав, масштаб, отсутствие личных записей, пустая история',async t=>{
  const p=await pageFor(t)
  await p.addInitScript(()=>{
    localStorage.setItem('plan4c.remarks.v1.entry',JSON.stringify([{target:'entry/trays/shoeDrawer-5780-3360-569',text:'private note'}]))
  })
  await ready(p,'viewer.html?v=6#item-entry/care')
  assert.equal(await p.locator('.side-foot :is(#showLog,[data-print],[data-csv])').count(),0)
  await p.click('.side-tabs #showLog')
  assert.match(await p.locator('#versionLog').innerText(),/временно недоступна/)
  await p.keyboard.press('Escape')
  await p.click('[data-panel=remarks]')
  assert.equal(await p.locator('[data-print],[data-csv]').count(),0)
  assert.match(await p.locator('.side-scroll').innerText(),/private note/)
  await p.click('[data-panel=overview]')
  const event=p.waitForEvent('download')
  await p.click('.side-scroll [data-csv]')
  const file=await event
  const csv=readFileSync(await file.path(),'utf8')
  assert.equal(csv.split('\r\n').length,7)
  assert.doesNotMatch(csv,/private note/)
  const original=await frame(p)
  await p.click('.side-scroll [data-print]')
  await p.locator('.delivery[data-ready=true]').waitFor()
  assert.equal(await p.locator('.paper').count(),5)
  assert.equal(await p.locator('.paper tbody tr').count(),6)
  const contents=await p.locator('.book').innerText()
  assert.match(contents,/450 × 548 × 111/)
  assert.doesNotMatch(contents,/undefined|private note|NaN/)
  await p.emulateMedia({media:'print'})
  const sizes=await p.locator('.paper').first().evaluate(el=>[el,el.querySelector('.scale-reference')!].flatMap(n=>{
    const b=n.getBoundingClientRect()
    return [b.width,b.height].map(d=>Math.round(d*25.4/96))
  }))
  assert.deepEqual(sizes.slice(0,3),[420,297,100])
  const pdf=await p.pdf({printBackground:true,preferCSSPageSize:true})
  assert.match(pdf.toString('latin1'),/\/MediaBox\s*\[0 0 119[01]\.\d+ 84[12]\.\d+\]/)
  await p.emulateMedia({media:'screen'})
  await p.click('.delivery-bar button:first-child')
  assert.equal(await frame(p),original)
})
test('Второй проект в Firefox · изменение размеров и среза без перезагрузки',async t=>{
  const client=await firefox.launch()
  t.after(()=>client.close())
  const p=await pageFor(t,1060,720,'en-US',client)
  await ready(p,'demo/plan.html')
  const original=await frame(p)
  await p.locator('.demo-tuning input').first().press('ArrowRight')
  assert.notEqual(await frame(p),original)
  assert.equal(await p.locator('html').getAttribute('lang'),'en')
  await lens(p,'connections')
  await p.click('[data-tool=lens]')
  assert.match(await p.locator('[data-lens=connections][aria-pressed=true]').innerText(),/Connections/)
})

test('Выбор мышью по геометрии, касание без ложного клика при сдвиге, повторное открытие',async t=>{
  const p=await pageFor(t,1440,900)
  await ready(p,process.env.FIXTURE_PATH||'dist-test/demo/index.html')
  const canvas=p.locator('.dv-canvas').first()
  const point=await p.evaluate(()=>{
    const {engine}=window.specimens[0]
    const front=engine.scene.body('base/front')
    const [x,y,z]=front.origin
    const [w,d,h]=front.size
    const at=engine.renderer.project([x+w/2,y+d/2,z+h])!
    return {at,hit:engine.renderer.pick(...at)?.id,before:engine.camera.snapshot()}
  })
  assert.equal(point.hit,'base/front')
  const [x,y]=point.at
  await canvas.click({position:{x,y}})
  assert.deepEqual(await p.evaluate(()=>window.specimens[0].engine.selection.ids),['base/drawer'])
  await canvas.tap({position:{x,y}})
  assert.deepEqual(await p.evaluate(()=>window.specimens[0].engine.selection.ids),['base/front'])
  assert.deepEqual(await p.evaluate(()=>window.specimens[0].engine.camera.snapshot()),point.before)
  await p.mouse.move(x,y)
  await p.mouse.down()
  await p.mouse.move(x-80,y-90,{steps:6})
  await p.mouse.up()
  assert.deepEqual(await p.evaluate(()=>window.specimens[0].engine.selection.ids),['base/front'])
  assert.equal(await p.evaluate(()=>window.specimens[0].engine.motion.progress('base/drawer')),0)
  assert.notDeepEqual(await p.evaluate(()=>window.specimens[0].engine.camera.snapshot()),point.before)
})

test('Прежние адреса, режимы комнаты, маршрут к лотку и изменяемые отметки у С2',async t=>{
  const p=await pageFor(t)
  await ready(p,'viewer.html?v=6#item-entry/trays/shoeDrawer-5780-3360-569/box/left')
  assert.match(await p.locator('.project-heading').innerText(),/Левая стенка/)
  await p.goto(address('viewer.html?v=6#corridor-access'))
  await p.waitForFunction(()=>document.querySelector('.guide-panel')?.textContent.includes('630 мм'))
  await p.locator('.guide-panel').getByRole('button',{name:'Сбросить',exact:true}).click()
  await p.waitForFunction(()=>document.querySelector('.guide-panel')?.textContent.includes('1285 мм'))
  await p.goto(address('viewer.html?v=6#plumbing'))
  await p.locator('.guide-panel input[type=range]').last().press('Home')
  await p.locator('.guide-panel .conflict').waitFor()
  await p.locator('.guide-panel').getByRole('button',{name:'Сбросить пример'}).click()
  await p.locator('.guide-panel .conflict').waitFor({state:'hidden'})
  assert.match(await p.locator('.guide-panel').innerText(),/200 мм/)
  await p.goto(address('viewer.html?v=6#cats-meal'))
  await p.locator('.guide-panel button[aria-pressed=true]').waitFor()
  assert.match(await p.locator('.guide-panel button[aria-pressed=true]').innerText(),/Миски/)
  await p.goto(address('viewer.html?v=6#kitchen-lighting'))
  await p.getByRole('button',{name:'Выключить',exact:true}).click()
  assert.deepEqual(await p.locator('.guide-panel input[type=range]').evaluateAll(items=>items.map(n=>(n as HTMLInputElement).value)),['0','0','0'])
})

test('Смена вида без перезагрузки · изделия, комнаты, тематические виды и каждая иллюстрация альбома',async t=>{
  const p=await pageFor(t,1060,704)
  await ready(p,'viewer.html?v=6')
  const hashes=[...products.map(n=>'item-'+n.id),...apartmentPlan.rooms.map(n=>'room-'+n.id),
    ...Object.keys(guides.routes),...sheets.flatMap(s=>s.figures.map((_,i)=>'sheet-'+(s.slug??s.id)+'~'+i))]
  for(const key of hashes){
    await waitForView(p,key)
    assert(await p.evaluate(painted),key)
    assert.equal(await p.locator('.project-alert,.dv-state').count(),0,key)
  }
})
test('Выход из иллюстрации возвращает фасады, срез, положение ящика и секции пылесоса',async t=>{
  const p=await pageFor(t)
  await ready(p,'viewer.html?v=6')
  for(const [key,figure] of [
    ['item-entry','sheet-entry-views~0'],['item-kitchen','sheet-kitchen-light~0'],['item-kitchen','sheet-storage~0'],
    ['item-laundry','sheet-laundry-room~1'],['room-10','sheet-loggia~1'],['room-8','corridor-access']
  ]){
    const original=await frame(p,key)
    assert.notEqual(await frame(p,figure),original,figure)
    assert((await frame(p,key))===original,figure)
  }
})
test('Калибровка ссылок · номер и SHA-256 восстанавливают выбранный узел и выявляют замену данных',async t=>{
  const p=await pageFor(t)
  await p.context().grantPermissions(['clipboard-write','clipboard-read'])
  await ready(p,'viewer.html?v=6#item-entry')
  await p.click('[data-node="entry/loft"]')
  await p.click('.review-link')
  const link=new URL(await p.evaluate(()=>navigator.clipboard.readText()))
  assert.match(link.searchParams.get('checksum')??'',/^[a-f0-9]{64}$/)
  assert(link.searchParams.has('revision'))
  assert.equal(link.searchParams.get('selected'),'entry/loft')
  await p.goto(link.href)
  await p.locator('.selected-object').waitFor()
  assert.match(await p.locator('.selected-object').innerText(),/Антресоль/)
  assert.equal(await p.locator('[role=alert]').count(),0)
  link.searchParams.set('checksum','0'.repeat(64))
  await p.goto(link.href)
  await p.locator('.project-alert').waitFor()
  assert.match(await p.locator('.project-alert').innerText(),/контрольную сумму/)
})

test('Библиотека и замечания · фильтр вида, прежний путь, редактирование, пометки и уровни после перезагрузки',async t=>{
  const p=await pageFor(t)
  await p.addInitScript(()=>{
    if(!localStorage.getItem('plan4c.remarks.v1.entry')){
      localStorage.setItem('plan4c.remarks.v1.entry',JSON.stringify([{target:'entry/box/panelEntry-5080-3360-2110/p5',text:'<b>private</b>'}]))
    }
  })
  await ready(p,'library.html?view=kitchen')
  await p.click('[data-preview=full]')
  assert.equal(new URL(p.url()).searchParams.get('view'),'full')
  await p.click('[data-panel=levels]')
  await p.fill('.side-scroll input[placeholder="Название"]','Проверка среза')
  await p.locator('.side-scroll').getByRole('button',{name:'Сохранить'}).click()
  await p.reload()
  await p.click('[data-panel=levels]')
  await p.locator('.side-scroll').getByText(/Проверка среза/).waitFor()
  await p.goto(address('viewer.html?v=6#item-entry'))
  await p.click('[data-panel=remarks]')
  assert.equal(await p.locator('article p').innerText(),'<b>private</b>')
  assert.equal(await p.locator('article p b').count(),0)
  await p.locator('article').getByRole('button',{name:'Изменить'}).click()
  await p.fill('article textarea','Сохранённая пометка')
  await p.locator('article').getByRole('button',{name:'Сохранить'}).click()
  await p.reload()
  await p.click('[data-panel=remarks]')
  await p.locator('article button').first().click()
  assert.match(await p.locator('.selected-object').innerText(),/Правая створка/)
  assert.equal(await p.locator('article p').innerText(),'Сохранённая пометка')
})

test('Ошибка загрузки JSON отображается, повторная попытка восстанавливает рабочую сцену',async t=>{
  const p=await pageFor(t)
  await p.route('**/modules/products/kitchen.json',r=>r.fulfill({json:{format:'wrong'}}),{times:1})
  await p.goto(address('viewer.html?v=6#item-kitchen'))
  await p.locator('.project-alert').waitFor()
  assert.match(await p.locator('.project-alert').innerText(),/kitchen.json/)
  await p.click('.project-alert button')
  await p.locator('.dv-canvas').waitFor()
  assert.equal(await p.locator('.project-alert').count(),0)
})

test('Узкий экран · модель крепления отделена от панели, подключения оставляют доступ к разделам',async t=>{
  const p=await pageFor(t,320,568)
  await ready(p,'proposals/entry-fastenings.html')
  await p.locator('[data-method]').selectOption('runner')
  for(const [width,height] of [[320,568],[740,350],[1280,800]]){
    await p.setViewportSize({width,height})
    await waitForView(p)
    const dialog=await hitFastening(p,true)
    await lens(dialog,'example')
    for(const scope of [p.locator('.workspace'),dialog]){
      const image=await scope.locator('.dv-canvas').boundingBox()
      const panel=await scope.locator('.dv-lens').boundingBox()
      assert(image&&panel)
      assert(image.y+image.height<=panel.y||image.x>=panel.x+panel.width)
      assert(image.height>140&&image.width>185)
    }
    await dialog.locator('header button').tap()
    assert.equal(await p.locator('.dv-canvas').count(),1)
  }
  await p.setViewportSize({width:375,height:780})
  await ready(p,'library.html?sheet=connections')
  assert.equal(await p.locator('.dv-lens,.view-top,[data-mode],[data-sheet]').count(),0)
  await p.tap('.project-menu')
  assert.equal(await p.locator('.connection-list button').count(),6)
  await p.tap('.sidebar .mobile')
  await lens(p,'architecture',true)
  await p.tap('[data-tool=lens]')
  assert.equal(await p.locator('[data-lens=architecture]').getAttribute('aria-pressed'),'true')
})
test('Телефон · выноски высоких изделий, выбор и фильтр без сдвига модели',async t=>{
  for(const [key,width,height,compact] of [
    ['office-closet',320,568,true],['basin',390,844,true],['entry/care',390,844,false]
  ] as const){
    const p=await pageFor(t,width,height)
    await ready(p,'viewer.html?v=6#item-'+key)
    const original=await frame(p)
    await lens(p,'dimensions',true)
    await p.getByLabel('Выноски',{exact:true}).check()
    const notes=p.locator('.dv-callout')
    await notes.first().waitFor()
    assert((await frame(p))===original)
    assert((await p.locator('.dv-lens').boundingBox())!.height<56)
    assert(await notes.evaluateAll(nodes=>nodes.every(n=>{
      const r=n.getBoundingClientRect()
      return n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    })))
    const label=await notes.first().getAttribute('aria-label')
    assert(label&&label.endsWith(' мм'))
    const number=label.split(' · ')[0]
    assert.equal(await notes.first().innerText()===number,compact,key)
    await notes.first().tap()
    const selected=p.locator('.dv-callout.active')
    assert.equal(await selected.getAttribute('aria-label'),label)
    const description=compact?await p.locator('.dv-lens [role=status]').innerText():
      (await selected.locator('strong,small').allInnerTexts()).join(' · ')
    assert.equal(description,label,key)
    const filter=p.locator('.dv-lens summary')
    await filter.tap()
    await p.locator('.dv-lens input[type=search]').fill(number)
    await filter.tap()
    await notes.first().waitFor()
    assert((await notes.allInnerTexts()).every(t=>t.includes(number)))
  }
})
test('Обозначения · компактный экран, легенда доступа и соответствие букв на двух языках',async t=>{
  for(const en of [false,true]){
    const p=await pageFor(t,740,350,en?'en-US':'ru-RU')
    type Probe=typeof window&{captions:string[]}
    await p.addInitScript(()=>{
      const overlay=CanvasRenderingContext2D.prototype,clear=overlay.clearRect,paint=overlay.fillText
      overlay.clearRect=function(...args){
        if(this.canvas.matches('.dv-overlay'))Object.assign(window,{captions:[]})
        clear.apply(this,args)
      }
      overlay.fillText=function(value,x,y,maxWidth){
        if(this.canvas.matches('.dv-overlay')){
          const point=this.getTransform().transformPoint({x,y})
          const frame=this.canvas.getBoundingClientRect()
          const node=document.elementFromPoint(frame.x+point.x*frame.width/this.canvas.width,frame.y+point.y*frame.height/this.canvas.height)
          if(node?.matches('.dv-canvas'))(window as Probe).captions.push(value)
        }
        if(maxWidth===undefined)return paint.call(this,value,x,y)
        paint.call(this,value,x,y,maxWidth)
      }
    })
    await ready(p,'viewer.html?v=6#sheet-office~2')
    const labels=async(key:string)=>{
      await waitForView(p,'sheet-'+key)
      return p.evaluate(()=>(window as Probe).captions)
    }
    assert.deepEqual(await labels('office~2'),['1280','2550'])
    const serving=await labels('water-lines~2')
    assert(serving.includes(en?'B · 740×720':'Б · 740×720'))
    assert(serving.includes(en?'C · Cartridge':'В · Картридж'))
    assert.deepEqual((await labels('water-lines~1')).slice(0,4),en?['A · C2','B','C','D']:['А · С2','Б','В','Г'])
    await p.setViewportSize({width:320,height:568})
    const route=await labels('pets~3')
    assert.equal(route.length,8)
    assert(route.includes(en?'Floor window':'Окно в полу'))
    const bowls=await labels('pets~2')
    assert(bowls.includes(en?'Food':'Корм')&&bowls.includes(en?'Water':'Вода'))
    await toggleLabels(p,false,en)
    assert.deepEqual(await labels('pets~2'),[])
    await toggleLabels(p,true,en)
    assert.deepEqual(await labels('pets~2'),bowls)
  }
})
test('Альбом · 17 листов, 45 непустых изображений, размерные числа и отметки в кадре',async t=>{
  const p=await pageFor(t)
  type PaperWindow=typeof window&{captions:string[][]}
  await p.addInitScript(()=>{
    const labels=new WeakMap<HTMLCanvasElement,string[]>()
    const pictures:string[][]=[]
    Object.assign(window,{captions:pictures})
    const original=CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText=function(text,x,y,maxWidth){
      if(!this.canvas.isConnected){
        const items=labels.get(this.canvas)??[]
        const point=this.getTransform().transformPoint({x,y})
        if(point.x<0||point.x>this.canvas.width||point.y<0||point.y>this.canvas.height)throw new Error('За границами листа · '+text)
        items.push(text)
        labels.set(this.canvas,items)
      }
      if(maxWidth===undefined)return original.call(this,text,x,y)
      original.call(this,text,x,y,maxWidth)
    }
    const encode=HTMLCanvasElement.prototype.toDataURL
    HTMLCanvasElement.prototype.toDataURL=function(...args){
      if(!this.isConnected)pictures.push(labels.get(this)??[])
      return encode.apply(this,args)
    }
  })
  await p.goto(address('storage06.html'))
  await p.locator('.delivery[data-ready=true]').waitFor({timeout:90000})
  assert.equal(await p.locator('.paper').count(),17)
  assert.equal(await p.locator('.paper figure img').count(),45)
  const links=await p.locator('.paper figure a').evaluateAll(anchors=>anchors.map(a=>(a as HTMLAnchorElement).href))
  const digest=await p.locator('.review-link').getAttribute('title')
  assert(digest)
  assert.deepEqual(links.map(href=>new URL(href).hash),Object.keys(reference.captions).map(key=>'#sheet-'+key))
  const captions=await p.evaluate(()=>(window as PaperWindow).captions)
  assert.equal(captions.length,links.length)
  for(const [i,[key,expected]] of Object.entries(reference.captions).entries())assert.deepEqual(captions[i],expected,key)
  for(const href of links){
    const url=new URL(href)
    assert.equal(url.pathname,new URL(address('viewer.html')).pathname)
    assert.equal(url.searchParams.get('checksum'),digest)
    assert(url.searchParams.get('revision'))
  }
  await p.emulateMedia({media:'print'})
  assert(await p.locator('.paper').evaluateAll(pages=>pages.every(p=>p.scrollHeight<=p.clientHeight+1&&p.scrollWidth<=p.clientWidth+1)))
  const metrics=await p.locator('.paper .metrics span').allInnerTexts()
  assert.deepEqual(metrics.map(line=>line.replace(/С2/g,'').match(/\d+(?:[.,]\d+)?/g)?.map(v=>Number(v.replace(',','.')))),reference.metrics)
  const contents=await p.locator('.book').innerText()
  assert.doesNotMatch(contents,/NaN|undefined|Infinity/)
  assert.match(contents,/Управление у пенала.*доступное место для блока питания/)
  assert.match(contents,/Проверить низ сифона, опоры и высоту стекла/)
  assert.match(contents,/Б — соединения за WC.*В — картридж через накладку/)
  assert(await p.locator('.paper img').evaluateAll(images=>images.every(el=>{
    const canvas=document.createElement('canvas')
    canvas.width=128;canvas.height=82
    const ctx=canvas.getContext('2d')!
    ctx.drawImage(el as HTMLImageElement,0,0,128,82)
    const pixels=ctx.getImageData(0,0,128,82).data
    return new Uint32Array(pixels.buffer).some(pixel=>pixel!==0)
  })))
  await p.emulateMedia({media:'screen'})
  await p.locator('.delivery-bar select').selectOption('kitchen')
  const kitchen=p.locator('.paper').nth(4)
  const bounds=await kitchen.boundingBox()
  assert(bounds&&bounds.y>=0&&bounds.y<160)
  await kitchen.locator('figure a').first().press('Enter')
  await p.waitForURL(/#sheet-kitchen-wall~0$/)
  await p.locator('.dv-canvas').waitFor()
  assert.match(await p.locator('.side-scroll button[aria-pressed=true]').innerText(),/Фасад/)
  assert.equal(await p.locator('.project-alert').count(),0)
  await p.setViewportSize({width:375,height:780})
  await p.goto(address('storage06.html?sheet=kitchen'))
  await p.locator('.delivery[data-ready=true]').waitFor()
  assert.equal(await p.locator('.paper').count(),1)
  assert.equal(await p.locator('.delivery-bar select').inputValue(),'kitchen')
  await p.locator('.paper figure a').last().tap()
  await p.waitForURL(/#sheet-kitchen-wall~1$/)
  await p.locator('.dv-canvas').waitFor()
  await p.tap('.project-menu')
  assert.match(await p.locator('.side-scroll button[aria-pressed=true]').innerText(),/открывание/)
  assert.equal(await p.locator('.project-alert').count(),0)
})
