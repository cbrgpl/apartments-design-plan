import {mm,sub,type SceneNode,type DesignScene,type Movement,type PrecisionLoss,type Vec3} from '@apartments/design-engine'
import {inspect,catalog,type FurnitureModel,type Node,type TextureRef} from '../parametric/index.ts'

const colors:Record<TextureRef,number>={
  sage:0x75a69a,linen:0xd8ccb9,graphite:0x465465,white:0xf5f2e9,oak:0xd6a36b,steel:0x82969b,clear:0xb0dede
}
/** Один экземпляр изделия, общий для плана и изолированной деталировки. */
export interface FurnitureOptions {
  /** ID размещения. По умолчанию используется ID корня изделия. */
  instanceId?:string
  /** Переопределение исходных параметров до вычисления формул. */
  overrides?:Record<string,number>
}
/** Преобразует u вправо, v вглубь, z вверх в координаты плана с задней гранью при Y=0. */
export function buildFurnitureScene(model:FurnitureModel,options:FurnitureOptions={}):DesignScene{
  return furnitureGeometry(model,inspect(model,options.overrides),options.instanceId)
}

export function furnitureGeometry(model:FurnitureModel,source:ReturnType<typeof inspect>,instanceId=model.root.id):DesignScene{
  const modelId=model.root.id
  const qualified=(id:string)=>id===modelId?instanceId:id.startsWith('@')?id:instanceId+'/'+id
  const depth=source.get(modelId)!.size[1]
  const precision:PrecisionLoss[]=[]
  function build(item:Node,parent:Vec3):SceneNode{
    const {origin:[x,v,z],size:[w,d,h],number,motion,texture,shape,contentId}=source.get(item.id)!
    const id=qualified(item.id),path=instanceId+'.'+item.id
    const point=(field:string,a:number,b:number,c:number):Vec3=>[
      mm(a,path+field+'[0]',precision),mm(b,path+field+'[1]',precision),mm(c,path+field+'[2]',precision)
    ]
    const low=point('.min',x,depth-v-d,z),high=point('.max',x+w,depth-v,z+h)
    const size=sub(high,low)
    if(size.some(n=>n<=0))throw new RangeError(path+': zero thickness after rounding')
    const result:SceneNode={
      id,modelId,instanceId,localId:item.id,name:item.name,number,at:sub(low,parent),size,
      role:item.role??item.kind,shape,color:texture?colors[texture]:undefined,opacity:texture==='clear'?.45:1,
      layer:'furniture'
    }
    if(contentId)result.contentId=qualified(contentId)
    if(motion){
      let movement:Movement
      if(motion.pivot){
        const [u,t,b]=motion.pivot
        movement={pivot:sub(point('.pivot',x+u,depth-v-t,z+b),low),
          axis:motion.methodRef==='flap'?[1,0,0]:[0,0,1],angle:-motion.angleDeg}
      }else{
        const travel=mm(motion.travel,path+'.travel',precision)
        movement={offset:motion.methodRef==='slide'?[travel,0,0]:motion.front==='-u'?[-travel,0,0]:[0,travel,0]}
      }
      result.motion={...movement,requires:item.opening?.requiresOpen?.map(qualified)}
    }
    if(item.children)result.children=item.children.map(child=>build(child,low))
    return result
  }
  const root=build(model.root,[0,0,0])
  return {id:instanceId,roots:[root],precision,links:model.fastenings.map(link=>({
    id:qualified(link.id),from:qualified(link.partRef),to:qualified(link.supportRef),
    number:catalog.fastenings[link.methodRef].number,method:link.methodRef,quantity:link.qty
  }))}
}
