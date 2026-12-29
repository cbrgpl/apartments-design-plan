'use strict'

// Вид справа со снятой боковиной. В локальных координатах Y направлена вглубь.
function cargoSketch(width,travel,plinth,inset){
  const w=width,a=basketInset06,b=w-a,edge='#496365'
  const p=(x,y,z)=>[.54*x+.84*y,.29*x-.185*y-.94*z]
  function panel(x,y,z,X,Y,Z,front,side,top,line=edge){
    const face=(points,color)=>L('M'+points.join('L')+'Z',line,3,color)
    return face([p(x,y,z),p(X,y,z),p(X,y,Z),p(x,y,Z)],front)+
      face([p(X,y,z),p(X,Y,z),p(X,Y,Z),p(X,y,Z)],side)+
      face([p(x,y,Z),p(X,y,Z),p(X,Y,Z),p(x,Y,Z)],top)
  }
  const board=(...box)=>panel(...box,'#f6f4ed','#e5eeeb','#fcfdf9','#89a49f')
  const metal=(...box)=>panel(...box,'#7f969b','#aec2c6','#f4fbfc')
  function wire(...points){
    const path='M'+points.join('L')
    return L(path,edge,10)+L(path,'#dce8ea',4)
  }
  function bottle(y,z,color){
    const [u,v]=p(b-62,y,z)
    return `<g transform="translate(${u} ${v})">`+
      L('M-39 -12V-143Q-39 -163 -15 -184V-218H15V-184Q39 -163 39 -143V-12C39 6 -39 6 -39 -12Z',edge,3,color)+
      R(-20,-228,40,27,edge,5,edge,2)+L('M-38 -121Q0 -108 38 -121V-53Q0 -40 -38 -53Z','none',0,'#f9f5dd')+
      L('M-25 -144V-24','#ffffff80',6)+'</g>'
  }
  let body=panel(0,inset,-plinth,w,inset+16,0,'#49685f','#304941','#53786d')+
    board(18,542,220,w-18,560,847)+board(0,16,0,18,560,865)+
    board(18,16,0,w-18,560,18)+board(18,16,847,w-18,560,865)
  const runners=(inset,y)=>metal(w-inset-5,y,108,w-inset,y+486,149)
  const moving=p(0,-travel,0)
  body+=`<g transform="translate(${moving.join(' ')})">`+metal(a,455,140,a+15,480,695)
  for(const z of [140,560]){
    body+=panel(a,16,z,b,480,z+18,'#769893','#82a59f','#e2f2ed')
    for(const h of [76,126])body+=wire(p(a+5,16,z+h),p(a+5,470,z+h),p(b-5,470,z+h))
    body+=bottle(362,z+18,z===140?'#86c6c3':'#d8b255')+bottle(215,z+18,z===140?'#99b9d5':'#ecce78')
    for(const y of [55,256,465])body+=wire(p(b-5,y,z+18),p(b-5,y,z+126))
    for(const h of [76,126])body+=wire(p(b-5,16,z+h),p(b-5,470,z+h))
  }
  body+=metal(b-15,455,140,b,480,695)+runners(28,16)+
    panel(0,0,0,w,16,865,'#c6ded1','#87b3a3','#edf7ec')+
    L('M'+p(32,0,824)+'L'+p(w-32,0,824),'#48776b',17)+'</g>'
  body+=runners(23,16-travel/2)+runners(18,16)+
    L('M'+[p(w,16,0),p(w,560,0),p(w,560,865),p(w,16,865),p(w,16,0)].join('L'),'#89a49f',3,'none','13 13')
  const frameHeight=Math.max(1170,974+p(w,inset,-plinth)[1])
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${.27*w-528} -944 1140 ${frameHeight}" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`
}
