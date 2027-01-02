import assert from 'node:assert/strict'
import {test} from 'node:test'
import {chromium} from 'playwright'

const url=new URL('demo/kettle.html',process.env.SITE_URL||'http://127.0.0.1:8766/')

test('Чайник · один файл, независимый поворот и переход в квартиру',async t=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  t.after(()=>browser.close())
  const page=await browser.newPage({locale:'ru-RU',viewport:{width:390,height:844},hasTouch:true})
  page.setDefaultTimeout(15000)
  let files=0
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.url().endsWith('/model.glb'))files++})
  await page.goto(url.href+'#pair')
  const turn=page.locator('.pair button')
  await turn.first().tap()
  assert.deepEqual(await turn.allTextContents().then(items=>items.map(s=>s.trim())),['Чайник 1 · 90°','Чайник 2 · 180°'])
  await page.setViewportSize({width:1000,height:650})
  await turn.last().click()
  assert.deepEqual(await turn.allTextContents().then(items=>items.map(s=>s.trim())),['Чайник 1 · 90°','Чайник 2 · 270°'])
  assert.equal(files,1)
  assert.equal(await page.getByRole('link',{name:'На кухне'}).getAttribute('href'),'../walk/#kettle')
  await page.getByRole('button',{name:'Один чайник'}).click()
  await page.waitForSelector('canvas[data-mode=single]')
  const file=page.waitForEvent('download')
  await page.locator('a[download]').click()
  assert.equal((await file).suggestedFilename(),'kettle-r01.glb')
  assert.deepEqual(errors,[])
})
