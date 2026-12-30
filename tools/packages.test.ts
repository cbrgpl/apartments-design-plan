import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync,writeFileSync,readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'

const root=resolve(import.meta.dirname,'..')
const packages=['expressions','design-engine','viewer','furniture-lib','architectural-plan']

test('Установленные архивы доступны за пределами рабочих пакетов в Node, TypeScript и Vite',t=>{
  const dir=mkdtempSync(join(tmpdir(),'apartments-consumer-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const run=(cmd:string,args:string[])=>execFileSync(cmd,args,{cwd:dir,encoding:'utf8',stdio:['ignore','pipe','inherit']})
  const write=(name:string,source:string)=>writeFileSync(join(dir,name),source)
  const archives=packages.map(pkg=>{
    const out=run('npm',['pack','--cache',join(dir,'cache'),'--json','--ignore-scripts',join(root,'packages',pkg)])
    const [pack]=Object.values<{files:{path:string}[],filename:string}>(JSON.parse(out))
    assert(pack.files.some((f:{path:string})=>f.path==='dist/index.js'),pkg)
    assert(pack.files.every((f:{path:string})=>!/(\.test\.|node_modules|current-apartments|\.glb|objects\.json|\.blend|\.ifc)/.test(f.path)))
    return join(dir,pack.filename)
  })
  write('package.json',JSON.stringify({name:'project-consumer',type:'module',private:true}))
  const installed=(pkg:string)=>pkg+'@'+JSON.parse(readFileSync(join(root,'node_modules',pkg,'package.json'),'utf8')).version
  run('npm',['install',process.env.CI?'--prefer-offline':'--offline','--ignore-scripts','--no-fund','--no-audit',...archives,...['vue','three','@types/three','@webgpu/types','typescript','vite'].map(installed)])
  const source=`import {createDesignEngine,toMm} from '@apartments/design-engine'
import {buildFurnitureScene,sampleBase} from '@apartments/furniture-lib'
import {mountViewer} from '@apartments/viewer'
import {buildArchitecturalScene} from 'architectural-plan'
import {evaluateExpression} from '@apartments/expressions'
const scene=buildFurnitureScene(sampleBase)
const engine=createDesignEngine()
engine.scene.load(scene)
if (typeof buildArchitecturalScene!=='function'||evaluateExpression('3 * 2')!==6||toMm(engine.scene.body('base').size[0])!==600)throw Error('package contract')
engine.dispose()
if(typeof document!=='undefined')mountViewer(document.body,{scene})
`
  write('consumer.ts',source)
  run(process.execPath,['consumer.ts'])
  write('index.html','<script type="module" src="./consumer.ts"></script>')
  write('consumer.ts',"import '@apartments/viewer/style.css'\n"+source)
  write('tsconfig.json',JSON.stringify({compilerOptions:{strict:true,noEmit:true,target:'ES2022',module:'ESNext',moduleResolution:'Bundler',types:['@webgpu/types','vite/client'],resolveJsonModule:true},include:['consumer.ts']}))
  try{run('node_modules/.bin/tsc',['--noEmit'])}
  catch(e){throw new Error(String((e as {stdout?:string}).stdout),{cause:e})}
  run('node_modules/.bin/vite',['build','--logLevel','error'])
  assert.match(readFileSync(join(dir,'dist/index.html'),'utf8'),/assets\//)
})
