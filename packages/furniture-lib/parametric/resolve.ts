import { calculator, type Expr } from '@apartments/expressions'
import data from './catalog-v1.json' with { type: 'json' }
import type { Catalog, Component, FurnitureModel, Node, Opening, TextureRef } from './model.ts'

export const catalog = data as Catalog

export type Motion = { front?: Opening['front'] } & (
  | { methodRef: 'swing' | 'flap', pivot: number[], angleDeg: number, travel?: never }
  | { methodRef: 'slide' | 'pullOut' | 'rollOut', travel: number, pivot?: never, angleDeg?: never }
)

export interface ResolvedNode {
  origin: number[]
  size: number[]
  opening?: Opening
  texture?: TextureRef
  name: string
  kind: Node['kind']
  /** Локальный ID предмета наполнения, включая сам предмет. */
  contentId?: string
  shape?: Component['shape']
  number: string
  quantity: number
  motion?: Motion
}

function assert(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message)
}

/** Проверяет документ и вычисляет исходные размеры в мм без квантизации. */
export function inspect(model: FurnitureModel, overrides:Record<string,number>={}): Map<string, ResolvedNode> {
  const record=(value:unknown)=>!!value&&typeof value==='object'&&!Array.isArray(value)
  const named=(value:unknown)=>typeof value==='string'&&!!value.trim()
  assert(record(model),'Нет документа furniture-4c')
  const { format, version, catalogVersion, parameters, formulas, materials, edgings = {}, root, fastenings } = model
  assert(format === 'furniture-4c' && version === '2' && catalogVersion === catalog.version && model.project?.units === 'mm', 'Неизвестный формат модели')
  assert(root?.kind === 'module', 'Нет корневого модуля')
  assert(named(model.project.name)&&named(model.project.revision)&&named(model.project.source),root.id+'.project')
  assert(Array.isArray(model.project.assumptions)&&model.project.assumptions.every(s=>typeof s==='string'),root.id+'.project.assumptions')
  for(const [key,table] of Object.entries({parameters,formulas,materials,edgings}))assert(record(table),root.id+'.'+key)
  assert(Array.isArray(fastenings),root.id+'.fastenings')
  for(const [key,p] of Object.entries(parameters)){
    assert(record(p)&&['measured','design','datasheet','assumed'].includes(p.basis)&&named(p.source),root.id+'.parameters.'+key)
  }
  const inputs = Object.fromEntries(Object.entries(parameters).map(([name, p]) => [name, p.value]))
  const { calculate } = calculator(inputs, formulas, overrides)
  function vector(items:Expr[],path:string){
    assert(Array.isArray(items),path)
    return items.map((expr,i)=>calculate(expr,path+'['+i+']'))
  }
  const thickness = new Map<number,number>()
  for (const [tableName, table] of Object.entries({materials, edgings})) {
    for (const [key, entry] of Object.entries(table)) {
      assert(/^[1-9]\d*$/.test(key), key)
      assert(entry&&named(entry.name),tableName+'.'+key+'.name')
      assert(Object.hasOwn(catalog.textures, entry.textureRef), 'Нет текстуры ' + entry.textureRef)
      const size = calculate(entry.thickness, tableName+'.'+key+'.thickness')
      assert(size > 0, entry.name)
      if (tableName==='materials') thickness.set(Number(key),size)
    }
  }

  const nodes = new Map<string, ResolvedNode>()
  const positions = new Map<string, { prefix:string, items:ResolvedNode[], depth:number, id:string, number?:string }>()
  const reserved = new Set<string>()
  function groupPosition(node: Node, entry: ResolvedNode, depth: number) {
    const {id,kind,role='other',number}=node
    const table: Record<string,string>=catalog.prefixes[kind]
    assert(Object.hasOwn(table,role), 'Неизвестная роль ' + id)
    const prefix=table[role]
    const panel=node.kind==='panel'?node:undefined
    const edges=([1,2,3,4] as const).map(i=>panel?.edging?.[i])
    const key=JSON.stringify([kind,role,entry.size,panel?.plane,panel?.material,entry.texture,node.kind==='component'?node.shape:undefined,
      panel?.textureDirection,edges,kind==='module'?id:role==='other'?node.name:null])
    let position=positions.get(key)
    if(!position){
      position={prefix,items:[],depth,id}
      positions.set(key,position)
    }
    if(depth<position.depth || (depth===position.depth && id<position.id)){
      position.depth=depth
      position.id=id
    }
    if(number!==undefined){
      assert(typeof number==='string' && /^[A-Z][1-9][0-9]*$/.test(number) && number[0]===prefix,
        'Неверное обозначение ' + id + ', ожидается ' + prefix)
      assert(position.number===number || (!position.number && !reserved.has(number)),
        'Конфликт обозначения ' + number + ' у ' + id)
      position.number=number
      reserved.add(number)
    }
    position.items.push(entry)
  }
  const ids = new Set<string>()
  function register(id:string) {
    assert(typeof id === 'string' && /^[a-zA-Z][\w-]*$/.test(id), 'Некорректный id ' + id)
    assert(!ids.has(id), 'Повторный id ' + id)
    ids.add(id)
  }
  function motion(id:string, opening:Opening, path:string):Motion {
    assert(Object.hasOwn(catalog.openings,opening.methodRef),path+'.methodRef')
    const pivoted=opening.methodRef==='swing'||opening.methodRef==='flap'
    assert(pivoted?Array.isArray(opening.pivot)&&opening.travel===undefined:opening.pivot===undefined&&opening.angleDeg===undefined,path)
    if(opening.requiresOpen!==undefined)assert(Array.isArray(opening.requiresOpen)&&opening.requiresOpen.every(named),path+'.requiresOpen')
    let result:Motion
    assert(opening.front===undefined || opening.front==='-v' ||
      opening.front==='-u' && ['swing','rollOut'].includes(opening.methodRef),'Неверное направление фасада '+id)
    if (opening.pivot) {
      const pivot=vector(opening.pivot,path+'.pivot')
      const angleDeg=calculate(opening.angleDeg,path+'.angleDeg')
      assert(pivot.length===3 && angleDeg !== 0, id)
      result={pivot,angleDeg,methodRef:opening.methodRef}
    } else {
      const travel=calculate(opening.travel,path+'.travel')
      assert(opening.methodRef === 'slide' ? travel !== 0 : travel > 0, id)
      result={travel,methodRef:opening.methodRef}
    }
    if(opening.front)result.front=opening.front
    return result
  }
  function visit(node: Node, path:string, parent?: ResolvedNode, depth=0) {
    assert(record(node)&&named(node.name),path+'.name')
    const { id, opening } = node
    register(id)
    if(node.kind==='panel')assert(!('isContent' in node),id+'.isContent')
    else assert(node.isContent===undefined||typeof node.isContent==='boolean',id+'.isContent')
    const content=node.kind!=='panel'&&node.isContent
    assert(!content||!parent?.contentId,'Вложенный предмет наполнения '+id)
    assert(['module','panel','component'].includes(node.kind), id)
    assert(node.kind === 'module' ? Array.isArray(node.children) && node.children.length : !node.children, id)
    assert(Array.isArray(node.at)&&node.at.length === 3, id+'.at')
    const at = vector(node.at, path+'.at')
    let size: number[]
    if (node.kind === 'panel') {
      const material = materials[node.material]
      assert(material, 'Нет материала ' + id)
      assert(Array.isArray(node.dimensions)&&node.dimensions.length === 2 && ['uv','uz','vz'].includes(node.plane), id)
      const [a, b] = vector(node.dimensions, path+'.dimensions'), t = thickness.get(node.material)
      assert(t!==undefined, 'Нет толщины материала ' + id)
      size = { uv: [a, b, t], uz: [a, t, b], vz: [t, a, b] }[node.plane]
      if (catalog.textures[material.textureRef].directional) assert(node.textureDirection, id)
      for (const [edge,ref] of Object.entries(node.edging || {}))assert(/^[1-4]$/.test(edge)&&Object.hasOwn(edgings,ref),'Нет кромки '+id+'.edging.'+edge)
    } else size = vector(node.size, path+'.size')
    assert(size.length === 3 && size.every(n => n > 0), 'Неверный размер ' + id)
    if (!parent) assert(at.every(n => n === 0), id)
    else assert(at.every((n, i) => n >= 0 && n + size[i] <= parent.size[i] + 1e-8), 'Вне модуля ' + id)
    const origin = at.map((n, i) => n + (parent?.origin[i] ?? 0))
    const texture = node.kind === 'panel' ? materials[node.material].textureRef : node.kind === 'component' ? node.textureRef : undefined
    if (node.kind !== 'module') assert(texture !== undefined && Object.hasOwn(catalog.textures, texture), 'Нет текстуры ' + id)
    if('shape' in node && node.shape!==undefined)assert(node.kind==='component' && ['cylinder','ellipsoid'].includes(node.shape),'Неверная форма '+id)
    const entry:ResolvedNode = { origin, size, opening, texture, name:node.name, kind: node.kind, shape:node.kind==='component' ? node.shape : undefined, number:'', quantity:0 }
    if(content||parent?.contentId)entry.contentId=parent?.contentId??id
    groupPosition(node,entry,depth)
    nodes.set(id, entry)
    if(opening!==undefined)assert(record(opening),path+'.opening')
    if (opening) entry.motion = motion(id, opening, path+'.opening')
    node.children?.forEach((child,i)=>visit(child,path+'.children['+i+']',entry,depth+1))
  }
  visit(root,'root')
  // Сначала резервируем все явно заданные позиции, включая последние ветви.
  const counters=new Map<string,number>()
  const ordered=[...positions.values()].sort((a,b)=>a.depth-b.depth || (a.id<b.id?-1:1))
  for(const {prefix,number,items} of ordered){
    let mark=number
    if(!mark){
      let n=counters.get(prefix)??0
      do { mark=prefix+(++n) } while(reserved.has(mark))
      counters.set(prefix,n)
    }
    for(const item of items){
      item.number=mark
      item.quantity=items.length
    }
  }
  for(const [i,f] of fastenings.entries()){
    assert(record(f),root.id+'.fastenings['+i+']')
    const {id,partRef,supportRef,qty,methodRef}=f
    register(id)
    assert(Object.hasOwn(catalog.fastenings, methodRef), 'Нет способа крепления ' + methodRef)
    assert(nodes.has(partRef) && partRef !== supportRef, 'Неверная деталь ' + partRef)
    assert(nodes.has(supportRef) || ['@wall', '@floor'].includes(supportRef), 'Нет опоры ' + supportRef)
    if (qty !== undefined) assert(Number.isInteger(qty) && qty > 0, 'Неверное количество ' + partRef)
  }
  const pending = new Set<string>()
  const checked = new Set<string>()
  function access(id:string) {
    if (checked.has(id)) return
    const opening = nodes.get(id)?.opening
    assert(opening, 'Нет механизма ' + id)
    assert(!pending.has(id), 'Цикл доступа ' + [...pending,id].join(' → '))
    pending.add(id)
    for (const ref of opening.requiresOpen || []) access(ref)
    pending.delete(id)
    checked.add(id)
  }
  for (const [id, entry] of nodes) {
    const {opening} = entry
    if (!opening) continue
    access(id)
    const method = catalog.openings[opening.methodRef].fasteningRef
    assert(fastenings.some(f => f.partRef === id && f.methodRef === method), 'Нет крепления ' + id)
  }
  return nodes
}
