import assert from 'node:assert/strict'
import {test} from 'node:test'
import {chromium} from 'playwright'
import {walkModels} from 'current-apartments'

test('Модели · прямая ссылка, фильтры, скачивание и переход к комплекту',async t=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  t.after(()=>browser.close())
  const page=await browser.newPage({locale:'ru-RU',viewport:{width:390,height:844},hasTouch:true})
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(new URL('demo/assets.html#appliances/kettle',process.env.SITE_URL||'http://127.0.0.1:8766/').href)
  await page.waitForSelector('canvas[data-model="appliances/kettle"]')
  const items=page.locator('.list button')
  assert.equal(await items.count(),walkModels.instances.length)
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.locator('select').selectOption('4')
  await page.locator('input').fill('духовой')
  await page.waitForSelector('canvas[data-model="appliances/oven"]')
  assert.equal(await items.count(),1)
  const file=page.waitForEvent('download')
  await page.locator('a[download]').tap()
  assert.equal((await file).suggestedFilename(),'appliances-oven.glb')
  await page.setViewportSize({width:1100,height:750})
  await page.getByRole('button',{name:/Комплекты/}).click()
  await page.waitForSelector('canvas[data-model="kitchen"]')
  assert.equal(await items.count(),walkModels.assemblies.length)
  assert.deepEqual(errors,[])
})
