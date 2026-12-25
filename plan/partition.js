// SVG 06. Развёртка и аксонометрия строятся по тем же деталям, что и план.
function railView(mode,open=false){
  const pieces=partition06().flatMap(o=>o.parts.map(p=>({p,kind:o.kind})))
  const night=mode==='night',flat=mode==='dimensions'
  const wood=night?['#a47149','#664632','#d4a879']:['#dfaf77','#a77242','#f4d1a1']
  const panel=night?['#495e59','#364342','#7b8981']:['#96b5a8','#66877a','#bfd4c5']
  const palette=kind=>kind==='sagePanel'?panel:kind==='railLight'?['#ffe297','#dfab56','#fff1c8']:wood
  const frame=body=>'<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+
    (flat?'Размеры задней и боковой секций':'Вид со стороны ТВ, '+(night?'вечер':'день'))+
    '" viewBox="'+(flat?'0 0 4160 3220':open?'-950 -4050 4050 4050':'-950 -4050 4050 3840')+'" font-family="Arial,sans-serif">'+body+'</svg>'
  if(flat){
    const ink='#35534b'
    const note=(x,y,t,size=96)=>T(x,y,t,size,ink,600)
    const span=(x,y,w,t)=>L('M'+x+' '+y+'h'+w+'m0 -35v70m-'+w+' 0v-70',ink,6)+note(x+w/2,y-55,t)
    let out=R(0,0,4160,3220,'#faf8f2',42,'none')+note(2770,155,'За диваном',115)+note(690,155,'У стола',115)
    for(const {p:[x,y,z,X,Y,Z],kind} of pieces){
      const rear=y>=2480
      const [color,stroke]=palette(kind)
      // От ТВ задняя секция идёт справа налево по X, боковая от дивана — слева направо по Y.
      // Угловая стойка и торец верхней планки видны на обеих развёртках.
      if(rear&&X===2825)out+=R(1240,2830-Z,Y-y,Z-z,color,1,stroke,4)
      out+=R(rear?4540-X:140+y-1380,2830-Z,rear?X-x:Y-y,Z-z,color,1,stroke,4)
    }
    out+=span(1780,3040,2040,'2 040')+span(140,3040,1100,'1 100')+
      span(2320,1410,960,'960')+note(2800,1580,'× 1 050')+
      note(2800,1110,'Свет 900',80)+note(2800,2430,'3 × 680',110)+
      L('M3912 280h70m-35 0v2550m35 0h-70M1710 1930h-110v900h110',ink,6)+
      '<g transform="translate(4080 1555) rotate(-90)">'+note(0,0,'2 550')+'</g>'+
      '<g transform="translate(1510 2380) rotate(-90)">'+note(0,0,'900')+'</g>'
    return frame(out)
  }
  // Смотрим с той же стороны, что на развёртке: окно справа, стол слева.
  const xy=(x,y,z)=>[2150-.89*x+.455*y,-.17*x-.34*y-.925*z]
  function block([x,y,z,X,Y,Z],[face,side,top],line='#31291e30'){
    const a=xy(x,y,z),b=xy(X,y,z),c=xy(x,Y,z),d=xy(x,y,Z),e=xy(X,y,Z),f=xy(x,Y,Z),g=xy(X,Y,Z)
    const poly=(v,color)=>'<polygon points="'+v.join(' ')+'" fill="'+color+'" stroke="'+line+'" stroke-width="3" stroke-linejoin="round"/>'
    return poly([a,c,f,d],side)+poly([a,b,e,d],face)+poly([d,e,g,f],top)
  }
  const fabric=night?['#58716d','#384c50','#718984']:['#69948c','#467671','#accac1']
  const pillow=night?['#77918a','#51625e','#9da399']:['#a9c8bf','#86a69d','#dbe8dc']
  const bg=night?'#202a33':'#f5f2ea'
  let out=R(-950,-4050,4050,open?4050:3840,bg,60,'none')
  const floor=(x,y,w,d,color)=>block([x,y,0,x+w,y+d,3],[color,color,color],'none')
  out+=floor(485,open?275:960,3650,open?2500:1815,night?'#344044':'#eae0cf')
  out+=floor(530,open?310:1390,2340,open?2280:1200,'#1b31311a')
  if(!open)out+=floor(675,1030,1975,500,night?'#665b55':'#e0ccad')
  // Стол остаётся за короткой секцией.
  for(const support of table06.slice(1).reverse())out+=block(support,panel)
  out+=block(table06[0],wood)
  for(const {p,kind} of pieces)out+=block(p,palette(kind))
  if(night){
    const [x,y]=xy(1740,2480,1950)
    out+='<defs><radialGradient id="warmSpread"><stop stop-color="#ffc470" stop-opacity=".68"/><stop offset="1" stop-color="#ffc470" stop-opacity="0"/></radialGradient></defs>'+
      '<g transform="translate('+x+' '+y+') rotate(10.8)"><ellipse rx="740" ry="325" fill="url(#warmSpread)"/>'+
      R(-399,-8,798,14,'#fff4d2',6,'none')+'</g>'
  }
  for(const x of [2050,1350,650]){
    const low=open&&x<2050
    const front=low?370:1550
    out+=block([x+45,front+25,25,x+655,2390,135],panel)
    out+=block([x+4,front,115,x+696,2440,335],fabric)
    out+=block([x+8,front,335,x+692,low?2370:2240,455],pillow)
    if(!low){
      out+=block([x+8,2240,325,x+692,2445,855],fabric)
      if(x!==2050){
        const fill=x===650?['#cd8a5c','#ac6544','#e5b795']:['#d6c2aa','#b59c87','#f3e6cd']
        out+=block([x+185,2120,455,x+515,2230,745],night?fabric:fill)
      }
    }else out+=block([x+80,1940,455,x+620,2300,556],pillow)
    if(low)out+=block([x+4,2370,325,x+696,2445,760],fabric)
  }
  return frame(out)
}
