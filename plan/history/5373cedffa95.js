// Прямоугольные габариты деталей в мм. X вправо, Y вниз, Z вверх.
function bounds(parts) {
  return parts[0].map((_,i)=>(i<3?Math.min:Math.max)(...parts.map(p=>p[i])))
}
function slice(parts,lo,hi){
  return parts.filter(p=>lo===hi ? p[2]<=lo && p[5]>=hi : p[2]<hi && p[5]>lo)
}
function segment(a,b,c,d){
  if(b<c)return [b,c]
  if(d<a)return [a,d]
  const t=(Math.max(a,c)+Math.min(b,d))/2
  return [t,t]
}
// Для составных предметов проверяем все пары, включая пустоту в углу дивана.
function gap(A,B){
  let best, spatial=Infinity
  for(const a of A)for(const b of B){
    const [x,X]=segment(a[0],a[3],b[0],b[3])
    const [y,Y]=segment(a[1],a[4],b[1],b[4])
    const [z,Z]=segment(a[2],a[5],b[2],b[5])
    const flat=Math.hypot(X-x,Y-y), rise=Math.abs(Z-z)
    spatial=Math.min(spatial,Math.hypot(flat,rise))
    if(!best || flat<best.flat || flat===best.flat && rise<best.rise)
      best={x,y,X,Y,flat,rise}
  }
  return {...best,spatial}
}
// Ближайшие соседи по четырём направлениям с перекрытием по высоте и поперечной оси.
function neighbors(selected,visible,lo,hi){
  const result={}
  const active=slice(selected.parts,lo,hi)
  for(const o of visible){
    if(o===selected||o.kind==='door'||o.kind==='passage'||o.kind==='rug')continue
    for(const a of active)for(const b of slice(o.parts,lo,hi)){
      if(a[2]>=b[5]||a[5]<=b[2])continue
      for(const i of [0,1]){
        const j=1-i, start=Math.max(a[j],b[j]),end=Math.min(a[j+3],b[j+3])
        if(end<=start)continue
        const [u,v]=segment(a[i],a[i+3],b[i],b[i+3])
        if(u===v)continue
        const side=i===0?(v<u?'Слева':'Справа'):(v<u?'Сверху':'Снизу')
        const distance=Math.abs(v-u),mid=(start+end)/2
        if(result[side] && result[side].distance<=distance)continue
        result[side]={o,distance,coords:i?[mid,u,mid,v]:[u,mid,v,mid]}
      }
    }
  }
  return result
}
if(typeof module!=='undefined')module.exports={bounds,slice,gap,neighbors}
