import type {Rules} from '../../shared/walk'
import * as T from 'three'
export type Control={
  key:string,name:string,room:number,center:T.Vector3,front:T.Vector3,
  apply:(n:number)=>void,kind:'move'|'toggle'|'kettle'|'door'|'extension'|'shade'
}
export function dynamic(node:T.Object3D,key:string){
  node.userData.action=key
  node.traverse(o=>{if(o instanceof T.Mesh)o.userData.dynamic=true})
}
export function register(list:Control[],key:string,name:string,room:number,object:T.Object3D,front:T.Vector3,apply:Control['apply'],kind:Control['kind']='move'){
  dynamic(object,key)
  const center=new T.Box3().setFromObject(object,true).getCenter(new T.Vector3())
  const control={key,name,room,center,front,apply,kind}
  list.push(control)
  return control
}
export const forward=(node:T.Object3D)=>node.getWorldDirection(new T.Vector3())

export function setPosition(rules:Rules,open:Record<string,number>,key:string,value:number){
  for(const [dependent,required] of rules.requires??[]){
    if(key===dependent&&value)open[required]=1
    if(key===required&&value<1)open[dependent]=0
  }
  for(const [left,right,a,b] of rules.pairs??[]){
    if(key===left||key===right){
      if(value)open[key===left?right:left]=0
    }else if(value&&(a.includes(key)||b.includes(key))){
      open[left]=Number(a.includes(key))
      open[right]=Number(b.includes(key))
    }else continue
    for(const bin of [...a,...b])open[bin]=0
  }
  open[key]=value
}

// Даём коробу вернуться в нишу до движения створки и наоборот.
export function waitingForClearance(rules:Rules,values:Map<string,number>,key:string,opening:boolean){
  for(const [dependent,required] of rules.requires??[]){
    if(key===dependent&&opening&&values.get(required)!==1)return true
    if(key===required&&!opening&&values.get(dependent))return true
  }
  for(const [left,right,a,b] of rules.pairs??[]){
    if(key===left||key===right){
      return [...a,...b].some(bin=>values.get(bin))||opening&&!!values.get(key===left?right:left)
    }
    if(opening&&a.includes(key))return values.get(left)!==1
    if(opening&&b.includes(key))return values.get(right)!==1
  }
  return false
}
