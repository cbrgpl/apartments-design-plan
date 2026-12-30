/** Обращение по обязательной ссылке в проверенной модели. */
export function required<K extends string | number, T>(index: ReadonlyMap<K, T>, id: K): T {
  const entry = index.get(id)
  if (entry === undefined) throw new Error('В модели нет объекта ' + id)
  return entry
}
