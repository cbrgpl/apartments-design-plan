import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const files = new Map(Object.entries({
  '/':'demo/index.html',
  '/english.js':'../plan/english.js',
  '/language.js':'../plan/language.js',
  '/language.css':'../plan/language.css',
  '/entry.json':'../furniture/entry-wardrobe/r02.json',
  '/assembly.json':'../furniture/entry-wardrobe/assembly-r02.json',
  '/assembly.js':'assembly.js',
  '/entry-fastenings.html':'../plan/proposals/entry-fastenings.html',
  '/viewer.js':'viewer.js',
  '/drawing.js':'drawing.js',
  '/fastenings.js':'fastenings.js',
  '/parametric/resolve.js':'parametric/resolve.js',
  '/parametric/catalog-v1.json':'parametric/catalog-v1.json',
  '/three.module.js':'node_modules/three/build/three.module.js',
  '/three.core.js':'node_modules/three/build/three.core.js',
  '/OrbitControls.js':'node_modules/three/examples/jsm/controls/OrbitControls.js'
}))
createServer(async (req,res)=>{
  const file = files.get(req.url)
  if (!file) return res.writeHead(404).end()
  try {
    const data = await readFile(new URL('../'+file,import.meta.url))
    const mime = {css:'text/css',js:'text/javascript',html:'text/html',json:'application/json'}
    res.writeHead(200,{'Content-Type':mime[file.split('.').pop()]+'; charset=utf-8'}).end(data)
  } catch {res.writeHead(500).end()}
}).listen(8768,'127.0.0.1',()=>console.log('http://127.0.0.1:8768/'))
