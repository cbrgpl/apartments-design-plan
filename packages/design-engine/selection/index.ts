import type {SceneIndex} from '../scene/index.ts'

/** Первая различающаяся ветвь пути оставляет соседние детали на одном уровне. */
export function nextSelection(index:SceneIndex,hit:string,selected?:string,root?:string){
  hit=index.nodes.get(hit)?.contentId??hit
  const path=index.path(hit)
  if(!index.nodes.has(hit)||root&&!path.includes(root))return
  const current=selected?index.path(selected):[]
  const start=root?path.indexOf(root)+1:0
  for(let i=start;i<path.length;i++)if(current[i]!==path[i])return path[i]
  return hit
}
