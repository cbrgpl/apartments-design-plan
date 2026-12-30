import {computed,ref,watch,type Ref} from 'vue'
import {accessClearances} from 'architectural-plan'
import type {DesignEngine,Trace} from '@apartments/viewer'

export function useAccess(engine:Ref<DesignEngine|undefined>,zones:Ref<(Trace&{sliding?:boolean})[]>,
  selection:Ref<string[]>,room:Ref<string|undefined>,ui:Ref<Record<string,string>>){
  const filtered=ref(false),owner=ref(''),overlaps=ref<string[]>([])
  const instance=(id:string)=>engine.value?.scene.index?.nodes.get(id)?.instanceId??''
  const objects=computed(()=>new Set(zones.value.map(z=>instance(z.owner!))))
  const selected=computed(()=>new Set(selection.value.map(instance).filter(id=>id&&objects.value.has(id))))
  const shown=computed(()=>filtered.value?zones.value.filter(z=>selected.value.has(instance(z.owner!))):zones.value)
  const current=computed(()=>shown.value.find(z=>z.owner===owner.value&&(!z.arrow||z.sliding)))
  const gaps=computed(()=>{
    const scene=engine.value?.scene.index
    if(!scene||!current.value)return []
    return accessClearances(scene,current.value,room.value).map(g=>({
      ...g,label:(g.mm>1e-6&&g.mm<1?'<1':Math.round(g.mm))+' '+ui.value.units,color:g.mm<1e-6?'#b63226':'#075e55'
    }))
  })
  const traces=computed<Trace[]>(()=>{
    if(!current.value)return shown.value
    const active=shown.value.filter(z=>z.owner===owner.value)
    return [
      ...shown.value,
      ...active.map(z=>({...z,color:'#a43b09',weight:2.7,fill:z.arrow?undefined:'#f590128c'})),
      ...gaps.value.map(({points,label,color})=>({points,label,color,dimension:true,weight:1.6}))
    ]
  })
  function filter(value:boolean){
    filtered.value=value
    owner.value=''
    engine.value?.selection.select(value?[...selected.value]:[])
  }
  function pick(owners:string[],hit?:string){
    if(owners.length){
      // Один клик по стопке ящиков выбирает следующий ярус.
      overlaps.value=owners
      owner.value=owners[(owners.indexOf(owner.value)+1)%owners.length]
      return true
    }
    owner.value=''
    if(!filtered.value)return false
    const id=hit&&instance(hit)
    if(id&&objects.value.has(id))engine.value?.selection.pick(id,true)
    return true
  }
  watch(zones,items=>{
    owner.value=''
    if(!items.length)filtered.value=false
  })
  watch(room,()=>{filtered.value=false})
  watch(selection,()=>{owner.value=''})
  return {filtered,selected,owner,overlaps,shown,traces,gaps,filter,pick}
}
