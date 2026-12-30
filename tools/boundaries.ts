import {existsSync, readFileSync, readdirSync} from 'node:fs'
import {dirname, join, relative, resolve, sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import ts from 'typescript'
import {parse} from 'vue/compiler-sfc'

const root=resolve(import.meta.dirname,'../packages')
const allowed:Record<string,string[]>={
  'root-app':['app-schema','app-3d','app-voxel','current-apartments'],
  'app-schema':['architectural-plan','furniture-lib','viewer'],
  'app-3d':[], 'app-voxel':[],
  viewer:['design-engine'],
  'architectural-plan':['expressions','design-engine','furniture-lib'],
  'furniture-lib':['expressions','design-engine'],
  'current-apartments':['architectural-plan','furniture-lib'],
  'design-engine':[],expressions:[]
}
const inside=(dir:string,path:string)=>path===dir||path.startsWith(dir+sep)
const owner=(file:string,dirs:Set<string>)=>[...dirs].filter(dir=>inside(dir,file)).sort((a,b)=>b.length-a.length)[0]
const name=(dir:string)=>dir.split(sep).at(-1)!

function files(dir:string):string[] {
  return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
    if(['node_modules','dist','dist-test','coverage','.vite'].includes(entry.name))return []
    const path=join(dir,entry.name)
    return entry.isDirectory()?files(path):[path]
  })
}

/** Соседям доступен индекс модуля. Внутренние файлы остаются у своего владельца. */
export function violation(source:string,target:string,modules:Set<string>) {
  const from=owner(source,modules), to=owner(target,modules)
  if(!to&&dirname(source)!==dirname(target)&&/\.(ts|vue)$/.test(target))return 'создайте index.ts для модуля'
  if(!to || from===to)return
  if(from&&inside(to,from))return 'дочерний модуль импортирует родителя'
  for(const dir of modules){
    if(inside(dir,target)&&!inside(dir,source)&&target!==join(dir,'index.ts'))
      return 'доступ только через '+relative(root,join(dir,'index.ts'))
  }
}

type Graph=Map<string,Set<string>>
function edge(graph:Graph,from:string,to:string){
  if(!graph.has(from))graph.set(from,new Set())
  graph.get(from)!.add(to)
}

/** Возвращает замкнутые пути, включая переходы через реэкспорты и типы. */
export function cycles(graph:Graph){
  const done=new Set<string>(), path=new Set<string>(), errors:string[]=[]
  function walk(id:string){
    if(path.has(id)){
      const chain=[...path,id]
      errors.push('цикл: '+chain.slice(chain.indexOf(id)).join(' → '))
      return
    }
    if(done.has(id))return
    path.add(id)
    for(const next of graph.get(id)??[])walk(next)
    path.delete(id)
    done.add(id)
  }
  for(const id of graph.keys())walk(id)
  return errors
}

export function check(base=root){
  const all=files(base)
  const modules=new Set(all.filter(p=>p.endsWith('/index.ts')).map(p=>dirname(p)))
  const workspaces=new Map<string,string>()
  for(const file of all.filter(p=>p.endsWith('/package.json'))){
    const {name}=JSON.parse(readFileSync(file,'utf8'))
    workspaces.set(name,dirname(file))
  }
  const packages=new Set(workspaces.values())
  function destination(file:string,id:string){
    const spec=id.split('?')[0]
    let path:string
    if(spec.startsWith('.'))path=resolve(dirname(file),spec)
    else if(spec.startsWith('/'))path=resolve(base,'app/root-app',spec.slice(1))
    else {
      const workspace=[...workspaces.keys()].find(key=>spec===key||spec.startsWith(key+'/'))
      if(!workspace)return
      path=join(workspaces.get(workspace)!,spec.slice(workspace.length))
    }
    return [path+'.ts',join(path,'index.ts'),path].find(p=>existsSync(p))??path
  }
  const errors:string[]=[],fileGraph:Graph=new Map(),moduleGraph:Graph=new Map(),packageGraph:Graph=new Map()
  for(const file of all.filter(p=>/\.(ts|vue)$/.test(p))){
    const source=readFileSync(file,'utf8')
    const sfc=file.endsWith('.vue')?parse(source,{filename:file}).descriptor:null
    const code=sfc?[sfc.script?.content,sfc.scriptSetup?.content].join('\n'):source
    const tree=ts.createSourceFile(file,code,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS)
    const test=/\/tests\/|\.(test|browser)\.ts$/.test(file)
    const from=owner(file,packages),sourceModule=owner(file,modules)
    function visit(node:ts.Node){
      function fail(reason:string){
        errors.push(relative(base,file)+':'+(tree.getLineAndCharacterOfPosition(node.getStart()).line+1)+' '+reason)
      }
      if(ts.isExportDeclaration(node)&&!node.exportClause)fail('перечислите публичные экспорты по имени')
      if(file.endsWith('/index.ts')&&(ts.isExportAssignment(node)||ts.canHaveModifiers(node)&&ts.getModifiers(node)?.some(m=>m.kind===ts.SyntaxKind.DefaultKeyword)))
        fail('точка входа публикует именованные экспорты')
      const spec=ts.isImportDeclaration(node)||ts.isExportDeclaration(node)?node.moduleSpecifier:
        ts.isCallExpression(node)&&node.expression.kind===ts.SyntaxKind.ImportKeyword?node.arguments[0]:
        ts.isImportTypeNode(node)&&ts.isLiteralTypeNode(node.argument)?node.argument.literal:undefined
      if(spec&&!ts.isStringLiteralLike(spec))fail('путь импорта должен быть строковым литералом')
      if(spec&&ts.isStringLiteralLike(spec)){
        const target=destination(file,spec.text)
        if(target&&inside(base,target)){
          const issue=violation(file,target,modules)
          if(issue)fail(spec.text+' — '+issue)
          if(!existsSync(target))fail('нет файла '+spec.text)
          const to=owner(target,packages),targetModule=owner(target,modules)
          if(from!==to&&to){
            if(target!==join(to,'index.ts'))fail('приватный импорт пакета '+spec.text)
            if(!test&&(!from||!allowed[name(from)]?.includes(name(to))))fail('запрещённая зависимость '+spec.text)
            if(from&&name(from)==='current-apartments'&&!(ts.isImportTypeNode(node)||
              ts.isImportDeclaration(node)&&node.importClause?.isTypeOnly||ts.isExportDeclaration(node)&&node.isTypeOnly))
              fail('проект импортирует только типы')
          }
          if(!test){
            edge(fileGraph,relative(base,file),relative(base,target))
            if(sourceModule&&targetModule&&sourceModule!==targetModule)edge(moduleGraph,relative(base,sourceModule),relative(base,targetModule))
            if(from&&to&&from!==to)edge(packageGraph,name(from),name(to))
          }
        }
      }
      ts.forEachChild(node,visit)
    }
    visit(tree)
  }
  errors.push(...cycles(fileGraph),...cycles(moduleGraph),...cycles(packageGraph))
  if(errors.length)throw new Error(errors.join('\n'))
  return modules.size
}
if(process.argv[1]===fileURLToPath(import.meta.url))console.log('Проверена структура модулей — '+check())
