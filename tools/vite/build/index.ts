import {cpSync, createReadStream, existsSync, mkdirSync, realpathSync} from 'node:fs'
import {dirname, join, resolve, sep} from 'node:path'
import type {Plugin} from 'vite'
import {fileURLToPath} from 'node:url'
import {apartmentFile, products, walkModels} from 'current-apartments'

const project = resolve(import.meta.dirname,'../../..')
const modelFiles = new Map<string,string>([
  ['products.json',fileURLToPath(apartmentFile('products.json'))],
  ['walk/apartment.glb',fileURLToPath(apartmentFile('apartment.glb'))],
  ['modules/three.LICENSE',join(project,'node_modules/three/LICENSE')]
])
for(const {assetRef} of walkModels.assets){
  if(!/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(assetRef))throw Error('assetRef: '+assetRef)
  for(const file of ['model.glb','asset.json']){
    const url='assets/'+assetRef+'/'+file
    const path=realpathSync(join(project,'packages',url))
    if(!path.startsWith(join(project,'packages/assets')+sep))throw Error('Файл вне библиотеки '+url)
    modelFiles.set(url,path)
  }
}
const furniture=realpathSync(fileURLToPath(apartmentFile('furniture/')))
function register(key:string,path:string){
  const asset='modules/products/'+key+'.json'
  if(!/^[a-zA-Z][\w-]*$/.test(key)||modelFiles.has(asset)||!path.endsWith('.json'))throw new Error('Некорректная запись реестра '+key)
  const file=realpathSync(fileURLToPath(apartmentFile(`furniture/${path}`)))
  if(!file.startsWith(furniture+sep))throw new Error('Файл вне библиотеки '+key)
  modelFiles.set(asset,file)
}
for(const p of products){
  register(p.id,p.file)
  if(p.unfolded)register(p.id+'-open',p.unfolded)
}

export function apartmentAssets():Plugin {
  let out:string
  return {
    name:'apartment-assets',
    configResolved(config){out=resolve(config.root,config.build.outDir)},
    configureServer(server){
      server.middlewares.use((req,res,next)=>{
        const path=req.url?.split('?')[0].slice(1)
        if(!path)return next()
        const file=modelFiles.get(path)
        if(!file||!existsSync(file))return next()
        const type=path.endsWith('.json')?'application/json;charset=utf-8':path.endsWith('.glb')?'model/gltf-binary':'text/plain'
        res.setHeader('Content-Type',type)
        res.setHeader('Cache-Control','no-store')
        const stream=createReadStream(file)
        stream.on('error',error=>res.destroy(error))
        res.on('close',()=>stream.destroy())
        stream.pipe(res)
      })
    },
    writeBundle(){
      for(const [path,source] of modelFiles){
        mkdirSync(dirname(join(out,path)),{recursive:true})
        cpSync(source,join(out,path))
      }
    }
  }
}
