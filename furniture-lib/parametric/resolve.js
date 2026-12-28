import catalog from './catalog-v1.json' with { type: 'json' }

function assert(ok, message) {
  if (!ok) throw new Error(message)
}

export function inspect(model) {
  const { format, version, catalogVersion, parameters, formulas, materials, edgings = {}, root, fastenings } = model
  assert(format === 'furniture-4c' && version === '1' && catalogVersion === catalog.version && model.project.units === 'mm', 'Неизвестный формат модели')
  assert(root.kind === 'module', 'Нет корневого модуля')
  for (const key of [...Object.keys(parameters), ...Object.keys(formulas)]) assert(/^[a-zA-Z][\w-]*$/.test(key), key)
  const values = new Map(Object.entries(parameters).map(([key, p]) => [key, p.value]))
  for (const [key, n] of values) assert(Number.isFinite(n), key)
  const pending = new Set()
  function value(expr) {
    if (typeof expr === 'number' && Number.isFinite(expr)) return expr
    if (typeof expr === 'string') {
      assert(expr.startsWith('$'), expr)
      const key = expr.slice(1)
      if (values.has(key)) return values.get(key)
      assert(Object.hasOwn(formulas, key), 'Нет параметра ' + expr)
      assert(!pending.has(key), 'Цикл формул ' + expr)
      pending.add(key)
      values.set(key, value(formulas[key]))
      pending.delete(key)
      return values.get(key)
    }
    assert(Array.isArray(expr) && expr.length === 3, 'Неверное выражение')
    const [op, left, right] = expr
    const a = value(left), b = value(right)
    const result = { '+': a + b, '-': a - b, '*': a * b, '/': a / b }[op]
    assert(Number.isFinite(result), 'Ошибка вычисления ' + JSON.stringify(expr))
    return result
  }
  for (const key of Object.keys(formulas)) {
    assert(!Object.hasOwn(parameters, key), 'Повтор параметра ' + key)
    value('$' + key)
  }
  for (const table of [materials, edgings]) for (const [key, entry] of Object.entries(table)) {
    assert(/^[1-9]\d*$/.test(key), key)
    assert(Object.hasOwn(catalog.textures, entry.textureRef), 'Нет текстуры ' + entry.textureRef)
    assert(value(entry.thickness) > 0, entry.name)
  }

  const nodes = new Map()
  const positions = new Map()
  const reserved = new Set()
  function groupPosition(node, entry, depth) {
    const {id,kind,role='other',number}=node
    const table=catalog.prefixes[kind]
    assert(Object.hasOwn(table,role), 'Неизвестная роль ' + id)
    const prefix=table[role]
    const edges=[1,2,3,4].map(i=>node.edging?.[i])
    const key=JSON.stringify([kind,role,entry.size,node.plane,node.material,entry.texture,node.shape,
      node.textureDirection,edges,kind==='module'?id:role==='other'?node.name:null])
    if(!positions.has(key)) positions.set(key,{prefix,items:[],depth,id})
    const position=positions.get(key)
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
  const ids = new Set()
  function register(id) {
    assert(typeof id === 'string' && /^[a-zA-Z][\w-]*$/.test(id), 'Некорректный id ' + id)
    assert(!ids.has(id), 'Повторный id ' + id)
    ids.add(id)
  }
  function visit(node, parent, depth=0) {
    const { id, opening } = node
    register(id)
    assert(['module','panel','component'].includes(node.kind), id)
    assert(node.kind === 'module' ? Array.isArray(node.children) && node.children.length : !node.children, id)
    assert(node.at.length === 3, id)
    const at = node.at.map(value)
    let size
    if (node.kind === 'panel') {
      const material = materials[node.material]
      assert(material, 'Нет материала ' + id)
      assert(node.dimensions.length === 2 && ['uv','uz','vz'].includes(node.plane), id)
      const [a, b] = node.dimensions.map(value), t = value(material.thickness)
      size = { uv: [a, b, t], uz: [a, t, b], vz: [t, a, b] }[node.plane]
      if (catalog.textures[material.textureRef].directional) assert(node.textureDirection, id)
      for (const ref of Object.values(node.edging || {})) assert(edgings[ref], 'Нет кромки ' + id)
    } else size = node.size.map(value)
    assert(size.length === 3 && size.every(n => n > 0), 'Неверный размер ' + id)
    if (!parent) assert(at.every(n => n === 0), id)
    else assert(at.every((n, i) => n >= 0 && n + size[i] <= parent.size[i] + 1e-8), 'Вне модуля ' + id)
    const origin = at.map((n, i) => n + (parent?.origin[i] ?? 0))
    const texture = node.kind === 'panel' ? materials[node.material].textureRef : node.textureRef
    if (node.kind !== 'module') assert(Object.hasOwn(catalog.textures, texture), 'Нет текстуры ' + id)
    if(node.shape!==undefined)assert(node.kind==='component' && ['cylinder','ellipsoid'].includes(node.shape),'Неверная форма '+id)
    const entry = { origin, size, opening, texture, name:node.name, kind: node.kind, shape:node.shape }
    groupPosition(node,entry,depth)
    nodes.set(id, entry)
    for (const child of node.children || []) visit(child, entry,depth+1)
  }
  visit(root)
  // Сначала резервируем все явно заданные позиции, включая последние ветви.
  const counters=new Map()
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
  for (const { id, partRef, supportRef, qty, methodRef } of fastenings) {
    register(id)
    assert(Object.hasOwn(catalog.fastenings, methodRef), 'Нет способа крепления ' + methodRef)
    assert(nodes.has(partRef) && partRef !== supportRef, 'Неверная деталь ' + partRef)
    assert(nodes.has(supportRef) || ['@wall', '@floor'].includes(supportRef), 'Нет опоры ' + supportRef)
    if (qty !== undefined) assert(Number.isInteger(qty) && qty > 0, 'Неверное количество ' + partRef)
  }
  const checked = new Set()
  function access(id) {
    if (checked.has(id)) return
    const opening = nodes.get(id)?.opening
    assert(opening, 'Нет механизма ' + id)
    assert(!pending.has(id), 'Цикл доступа ' + id)
    pending.add(id)
    for (const ref of opening.requiresOpen || []) access(ref)
    pending.delete(id)
    checked.add(id)
  }
  for (const [id, { opening }] of nodes) if (opening) {
    access(id)
    assert(opening.front===undefined || opening.front==='-v' ||
      opening.front==='-u' && ['swing','rollOut'].includes(opening.methodRef),'Неверное направление фасада '+id)
    const method = catalog.openings[opening.methodRef].fasteningRef
    assert(fastenings.some(f => f.partRef === id && f.methodRef === method), 'Нет крепления ' + id)
    if (opening.pivot) {
      const pivot=opening.pivot.map(value)
      const angleDeg=value(opening.angleDeg)
      assert(pivot.length===3 && angleDeg !== 0, id)
      nodes.get(id).motion={pivot,angleDeg,methodRef:opening.methodRef}
    } else {
      const travel=value(opening.travel)
      assert(opening.methodRef === 'slide' ? travel !== 0 : travel > 0, id)
      nodes.get(id).motion={travel,methodRef:opening.methodRef}
    }
    if(opening.front)nodes.get(id).motion.front=opening.front
  }
  return nodes
}
