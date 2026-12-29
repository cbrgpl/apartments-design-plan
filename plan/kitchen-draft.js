loadKitchen().then(()=>{
const $=id=>document.getElementById(id)
const plan=layout06(layout05(layout04(storagePlan(objects))))
const {model,draft}=plan.find(o=>o.kitchen).kitchen
const {row,parts:p,room,travel,access,leaves,sideAccess,drawerTop}=draft
const plinth=p.plinth[5]
const wall=row[0].X, height=p.upper[5]
const frontX=x=>wall-x
const teal='#126e61',line='#526966',dark='#324748',sage='#d1e4da',oak='#edd4aa',silver='#d9e4e8'
const state={cargo:travel.cargo,dish:0,ovenFace:0,hob:0,drawers:0}
let sinkOpen=false,fridgeOpen=false
let view='front'
const text=(x,y,label,size=90,color=dark)=>T(x,y,label,size,color,600)
const rect=(x,y,w,h,fill,stroke=line)=>R(x,y,w,h,fill,6,stroke,6)
const group=(x,y,body)=>'<g transform="translate('+x+' '+y+')">'+body+'</g>'
const hit=(id,x,y,w,h)=>'<g data-pick="'+id+'">'+R(x,y,w,h,'transparent',0,'none')+'</g>'
const item=kind=>p[kind]||room.find(o=>o.room===4&&o.kind===kind).parts[0]
const plinthColor='#49685f'
$('revision').textContent=model.project.revision
$('plinthHeight').textContent=mm(plinth)
$('counterHeight').textContent=mm(item('kTop')[5])
$('upperHeight').textContent=mm(p.sinkUpper[5]-p.sinkUpper[2])
$('drawerHeight').textContent=mm(drawerTop-p.bottom[2])
function chain(y){
  return '<g class="widths">'+L('M0 '+y+'h4500',line,5)+row.map(({x,X,w})=>
    L('M'+frontX(X)+' '+(y-45)+'l0 90',line,6)+text(frontX(x)-w/2,y+157,w,100)).join('')+
    L('M4500 '+(y-45)+'v90',line,6)+'</g>'
}
function front(){
  const box=([x,,z,X,,Z],color)=>rect(frontX(X),height-Z,X-x,Z-z,color)
  const pull=(x,y,w)=>L('M'+(x+w*.29)+' '+y+'h'+w*.42,line,12)
  const module=(x,y,w,h,c)=>rect(x,y,w,h,c)+pull(x,y+47,w)
  let body=rect(0,0,4500,height,'#fbf8f1','#d6deda')+box(p.plinth,plinthColor)
  for(const {id,w,X} of row.slice(0,-2)){
    const x=frontX(X),a=x+w/2
    const top=height-p[id][5],h=p[id][5]-p[id][2]
    if(id==='hob'){
      const lip=height-p.hood[2]-66
      body+=box(p.duct,paper)+box(p.hood,silver)+rect(x,lip,w,66,dark)+
        text(a,lip-93,'Вытяжка',68)+box(p.cooktop,dark)
    }else{
      const n=leaves[id+'Upper']
      body+=seq(n,i=>module(x+i*w/n,0,w/n,height-p[id+'Upper'][2],paper))
    }
    if(id==='sink'){
      body+=module(x,top,400,h,sage)+module(x+400,top,400,h,sage)+box(p.bowl,silver)+
        L('M400 '+(height-p.tap[2])+'v-224q0-88 82-88h48v62',dark,21)
    }else if(id==='dish'){
      body+=module(x,top,w,h,silver)+rect(x+24,top+80,w-48,54,dark)+
        C(x+509,top+107,11,'#8bd0b1','none')+text(a,top+495,'ПММ',77)
    }else if(id==='cargo'){
      const c=teal
      body+=rect(x,top,w,h,'#e3f2ec',c)
      for(const z of [140,560]){
        const b=height-plinth-z
        body+=rect(x+basketInset06,b-18,w-2*basketInset06,18,c,c)+
          L('M'+(x+36)+' '+(b-126)+'h'+(w-72)+'v110m0-63h-'+(w-72)+'v-47m0 47v63',c,9)
      }
      body+=pull(x,top+47,w)+L('M'+(x+12)+' '+(top+13)+'h'+(w-24)+'v'+(h-26)+'h-'+(w-24)+'Z',c,6,'none','21 15')
    }else{
      const cuts=id==='hob'?[0,373,765]:draft.drawerCuts
      for(let j=1;j<cuts.length;j++)body+=module(x,height-plinth-cuts[j],w,cuts[j]-cuts[j-1],sage)
      if(id==='hob')body+=rect(x,top,w,h-cuts.at(-1),'#b0c9bf')
    }
  }
  const f=frontX(p.ovenFace[3]),column=frontX(p.bottom[3])-18
  const coffee=item('coffee06'),cx=frontX(coffee[3])
  body+=box(item('kTop'),oak)+box(p.prep,'#f3c369')+box(p.drinks,'#f3c369')+
    group(frontX(item('kettle06')[3]),height-item('kettle06')[5],kettleFace())+box(coffee,dark)+
    group(cx,height-coffee[5],rect(57,112,241,188,'#243739')+rect(110,192,130,103,paper)+L('M175 97v104',silver,13))+
    rect(column,0,600,height-plinth,oak)+module(column+18,0,564,930,paper)+
    box(p.face,dark)+rect(f+32,1010,415,296,'#1b3036')+
    text(f+239,1185,'СВЧ',69,paper)+C(f+515,1155,30,silver,'none')+
    box(p.shelf,oak)+box([...p.ovenFace.slice(0,5),p.oven[5]],dark)+rect(f+30,1404,534,89,silver)+
    C(f+95,1449,24,dark,'none')+C(f+500,1449,24,dark,'none')+
    L('M'+(f+60)+' 1540h474',silver,18)+rect(f+48,1590,498,313,'#20343a')+
    text(f+297,1770,'Духовка',72,paper)+box(p.ovenShelf,oak)+
    module(column+18,height-p.bottom[5],564,p.bottom[5]-drawerTop,sage)+
    module(column+18,height-drawerTop,564,drawerTop-plinth,sage)+
    box(item('fridge'),silver)+L('M3900 1760h600M4410 1220v435m0 199v274',line,14)+
    text(4200,1080,'Холодильник',66)+chain(2670)
  for(const {id,X,w} of row){
    const [,,z,,,Z]=id==='fridge'?item('fridge'):id==='column'?p.bottom:p[id]
    body+=hit(id,frontX(X),height-Z,w,Z-z)
  }
  return ['-70 -40 4640 2930',body+hit('column',column,0,600,height-p.bottom[5])]
}
function section(){
  const x=240
  let body=rect(x,0,600,height-plinth,'#f4f6f4')+rect(x+550,0,50,height-plinth,'#e0ece9','#9cb5b0')
  const fill=(box,color)=>rect(x+box[1]-front06,height-box[5],box[4]-box[1],box[5]-box[2],color)
  body+=fill(p.plinth,plinthColor)+fill(p.bottom,sage)+L('M240 '+(height-drawerTop)+'H840',line,7)+fill(p.upper,paper)
  for(const z of draft.towerShelves)body+=rect(x,height-z-18,550,18,oak)
  for(const [box,color] of [[p.ovenShelf,oak],[p.shelf,oak],[p.lid,oak],[p.body,line],[p.face,dark],
    [p.oven,line],[p.ovenFace,dark]])body+=fill(box,color)
  body+=rect(x+52,1464,435,421,'#22363e')+L('M327 1580h359m-359 144h359',silver,8)+
    L('M810 1940V1640m-18 30 18-30 18 30M810 1380V1040m-18 30 18-30 18 30',teal,8)
  for(const [z,start,label,y=height-z] of [[2550,840,'Верх пенала'],[1600,790,'Верх ниши СВЧ'],[1200,790,'Опора СВЧ'],[580,790,'Опора духовки'],
    [plinth,x+p.plinth[4]-front06,'Верх цоколя',height-Math.max(plinth,160)],[0,840,'Пол']]){
    body+=L('M'+start+' '+(height-z)+'H880L990 '+y+'H1050',line,5)+
      text(1260,y+28,'+'+z,81,teal)+
      '<text x="1470" y="'+(y+28)+'" font-size="78" fill="'+dark+'">'+label+'</text>'
  }
  return ['50 -100 2340 2790',body]
}

// Разворот на 180° сохраняет порядок секций при переключении с фасада на план.
function topView(){
  const layer=$('level').value
  const box=([x,y,,X,Y],color,edge)=>rect(frontX(X),back06-Y,X-x,Y-y,color,edge)
  const draw=(b,kind)=>group(frontX(b[0]),back06-b[1],'<g transform="rotate(180)">'+
    drawPart(kind,b[3]-b[0],b[4]-b[1],kind==='tap'?'Смеситель кухни':'')+'</g>')
  const swing=(x,y,r,right=false)=>group(x,y,'<g transform="scale('+(right?-1:1)+' 1)">'+
    L('M'+r+' 0A'+r+' '+r+' 0 0 1 0 '+r,teal,8,'none','26 15')+L('M8 0V'+r,teal,16)+'</g>')
  let body=rect(0,0,wall,3020,'#fcfbf7','#d7e0dc')
  const table=item('table'),fridge=item('fridge'),sofa=bounds(room.filter(o=>o.kind==='pairSeat'||o.kind==='endSeat').flatMap(o=>o.parts))
  body+=box(sofa,'#e1e9e5')+L('M2910 1510v900M3610 1510v900',line,5)+text(3260,2010,'Диван',108)+
    box(table,oak)+text(350,2420,'Стол',110)+box(fridge,silver)+
    L('M0 640V0H4960V3020M0 1760V2960',line,19)
  for(const o of room.filter(o=>o.room===4&&['round','mat','bowl','radiator'].includes(o.kind)&&o.parts[0][1]>1000)){
    const b=o.parts[0]
    if(o.kind==='round'||o.kind==='bowl')body+=C(frontX((b[0]+b[3])/2),back06-(b[1]+b[4])/2,(b[3]-b[0])/2,oak,line,5)
    else body+=box(b,'#eadfcf')
  }
  const upper=layer==='upper'
  if(layer==='work'){
    body+=box(item('kTop'),oak)+draw(p.bowl,'sink')+draw(p.cooktop,'hob')+
      draw(item('kettle06'),'kettle06')+draw(item('coffee06'),'coffee06')
  }else for(const {id} of row.slice(0,-2)){
    const cargo=id==='cargo'
    const b=upper?(id==='hob'?p.hood:p[id+'Upper']):p[id]
    body+=box(b,upper?paper:cargo?'#a4d3bd':id==='dish'?silver:sage)
    if(!upper&&cargo){
      const left=frontX(b[3])+basketInset06
      body+=rect(left,80+(layer==='access'?state[id]:0),b[3]-b[0]-basketInset06*2,464,'#e5f2ee',teal)
    }
    if(upper&&id==='hob')body+=text(frontX(b[3])+300,231,'Вытяжка',70)
  }
  body+=rect(3300,0,600,600,oak)
  if(upper){
    for(const [id,n] of Object.entries(leaves)){
      const [a,b,,A]=p[id],r=(A-a)/n
      body+=swing(frontX(A),back06-b,r)
      if(n===2)body+=swing(frontX(a),back06-b,r,true)
    }
    const light=room.find(o=>o.name==='Плафон 5').parts[0]
    const cx=frontX((light[0]+light[3])/2),cy=back06-(light[1]+light[4])/2
    body+=C(cx,cy,(light[3]-light[0])/2,'#fff1c6','#a96531',8)+text(cx,cy+34,'5',108)
  }else if(layer==='storage'){
    body+=box(p.bottom,sage)+box(access('bottom'),'#dcf1e8',teal)+text(3600,865,travel.bottom)+
      swing(frontX(p.face[3]),back06-p.face[1],480)+swing(frontX(fridge[0]),back06-fridge[1],600,true)+
      text(4190,350,'Холодильник',68)
  }else{
    body+=box(p.oven,dark)+text(3600,357,'Духовка',82,paper)
    if(layer==='access'){
      body+=text(400,312,'Мойка',93)+text(1500,340,'ПММ',78)
      if(sinkOpen)body+=swing(0,560,400)+swing(800,560,400,true)
      if(fridgeOpen)body+=swing(frontX(fridge[0]),back06-fridge[1],600,true)
      body+=hit('fridge',3900,10,600,610)
      if(state.ovenFace&&!state.drawers)
        body+=box(sideAccess,'#ecf6f1',teal)+text(2865,1080,'Подход',96,teal)
      body+=hit('sink',0,0,800,sinkOpen?960:560)
      for(const id of Object.keys(state)){
        const d=state[id],[a,,,A,B]=access(id,d),w=A-a,x=frontX(A),y=back06-B
        const color=id==='dish'||id==='ovenFace'?'#b46130':teal
        if(d){
          body+=L('M'+x+' '+y+'v'+d+'h'+w+'v-'+d,color,9,color+'24','26 15')+
            L('M'+x+' '+(y+d)+'h'+w,color,20)
          if(w>=400&&d>180)body+=text(x+w/2,y+d/2+30,d,86,color)
        }
        body+=hit(id,x,y-560,w,560+d)
      }
      const ovenGap=front06-sofa[4]-state.ovenFace
      const mark=back06-front06+state.ovenFace
      body+=L('M3600 '+mark+'v'+ovenGap+'m-31 -42 31 42 31-42M3569 '+(mark+42)+'l31-42 31 42',line,7)+
        text(3800,mark+ovenGap/2+30,ovenGap,94)
    }else body+=draw(p.tap,'tap')
  }
  return ['-65 -88 5090 3180',body]
}
function render(){
  for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',b.dataset.view===view)
  const top=view==='plan',accessMode=top&&$('level').value==='access'
  $('level').hidden=!top
  $('access').hidden=!accessMode
  const open={...state,sink:sinkOpen,fridge:fridgeOpen}
  for(const b of document.querySelectorAll('[data-motion]'))b.setAttribute('aria-pressed',!!open[b.dataset.motion])
  const title={front:'Вид из комнаты',plan:'От стены к дивану',column:'Разрез пенала'}[view]
  $('viewTitle').textContent=title
  const [frame,body]=view==='front'?front():top?topView():section()
  $('sheet').innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+frame+'" role="img" aria-label="'+title+'" stroke-linejoin="round">'+body+'</svg>'
  $('rack').innerHTML=cargoSketch(p.cargo[3]-p.cargo[0],state.cargo,plinth,p.plinth[1]-p.cargo[1])
  $('travel').value=state.cargo
  document.querySelector('output').textContent=state.cargo
  $('cargoHint').hidden=view!=='front'
  $('description').textContent=view==='front'?'Мойка → карго 400 → ПММ → плита → ящики → пенал → холодильник.':
    view==='column'?'Духовка в нише 564 × 600 мм под СВЧ. Обе опорные полки толщиной 20 мм. За корпусом духовки оставлено 50 мм. Под ней два ящика.':
    accessMode?'До дивана 910 мм. При открытой духовке остаётся 360 мм. Для подхода сбоку закройте соседние ящики.':
    $('level').value==='upper'?'Над ПММ две створки по 300 мм. До габарита плафона 5 остаётся не менее 175 мм. Дуги показывают открывание на 90°.':
    $('level').value==='storage'?'Ящики пенала выдвигаются на 450 мм. Выше показана дуга дверцы СВЧ 480 мм. Холодильник открывается к окну.':
    'Столешница 3 300 × 600 мм. Между краями панели и мойки свободно 1 010 мм.'
}
function motion(id){
  if(id==='sink')sinkOpen=!sinkOpen
  else if(id==='fridge')fridgeOpen=!fridgeOpen
  else state[id]=state[id]?0:travel[id]
  render()
}
document.querySelector('nav').onclick=e=>{
  if(e.target.dataset.view){view=e.target.dataset.view;render()}
}
$('sheet').onclick=e=>{
  const id=e.target.closest('[data-pick]')?.dataset.pick
  if(!id)return
  if(view==='plan'||id==='cargo')return motion(id)
  if(id==='column')view='column'
  else{
    view='plan'
    $('level').value='access'
    if(id==='sink')sinkOpen=true
    else if(id==='fridge')fridgeOpen=true
    else state[id]=travel[id]
  }
  render()
}
$('access').onclick=e=>{
  if(e.target.dataset.motion)return motion(e.target.dataset.motion)
  if(e.target.id==='reset'){
    sinkOpen=fridgeOpen=false
    for(const key of Object.keys(state))state[key]=0
    render()
  }
}
$('level').onchange=render
$('travel').oninput=e=>{state.cargo=+e.target.value;render()}
render()
}).catch(error=>{
  console.error(error)
  document.querySelector('main').textContent=window.apartmentLanguage.t('modelError')
  document.querySelector('nav').hidden=true
})
