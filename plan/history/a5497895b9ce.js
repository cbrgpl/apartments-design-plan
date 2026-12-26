'use strict'
const rooms=[
 [3,'Кабинет',2250,-1400,'1195,-3060 4230,-3060 4230,-120 1195,-120'],
 [2,'Офис',5810,-1230,'4480,-3280 7075,-3280 7075,-120 4350,-120 4350,-1400 4480,-1400'],
 [1,'Спальня',8650,-750,'7195,-3280 10210,-3280 10210,-120 7195,-120'],
 [4,'Кухня-гостиная',3130,790,'0,130 1195,130 1195,0 4960,0 4960,3960 0,3960'],
 [6,'Постирочная',5940,1840,'5080,1120 6790,1120 6790,2080 5080,2080'],
 [7,'Санузел',9680,740,'8415,0 10225,0 10225,1940 8415,1940'],
 [8,'Коридор',6270,500,'4960,0 8295,0 8295,1940 6910,1940 6910,1000 4960,1000'],
 [9,'Прихожая',5880,2780,'4960,2200 6790,2200 6790,3960 5080,3960 5080,3320 4960,3320'],
 [10,'Лоджия',410,-1330,'-55,-2260 895,-2260 895,-320 -55,-320'],
 [11,'Балкон',405,-2510,'-55,-3130 895,-3130 895,-2330 -55,-2330']
]
const roomName=id=>rooms.find(r=>r[0]===id)?.[1]||'Квартира 4С'
const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const mm=n=>Math.round(n).toLocaleString('ru-RU')
const R=(x,y,w,h,f='none',r=0,stroke='currentColor',sw=11)=>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" stroke="${stroke}" stroke-width="${sw}"/>`
const L=(d,s='currentColor',w=11,f='none',dash='')=>
  `<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}" ${dash?'stroke-dasharray="'+dash+'"':''}/>`
const C=(x,y,r,f='none',s='currentColor',w=10)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`
const T=(x,y,t,size,color,weight=500)=>`<text x="${x}" y="${y}" fill="${color}" text-anchor="middle" font-size="${size}" font-weight="${weight}">${esc(t)}</text>`
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const paper='#fffefb',wood='#eed8b7',ink='#495361',green='#a9c7bf',muted='#98a5ad'
function floors(){
  return `<defs><pattern id="tile" width="300" height="300" patternUnits="userSpaceOnUse"><rect width="300" height="300" fill="#f2f6f7" stroke="#dfe6ea" stroke-width="7"/></pattern><pattern id="hatch" width="58" height="58" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="58" height="58" fill="#ebe4d8"/><path d="M0 0V58" stroke="#dad1c1" stroke-width="14"/></pattern></defs>`+
    rooms.map(([id,,,,points])=>`<polygon points="${points}" fill="${[6,7,10,11].includes(id)?'url(#tile)':paper}" />`).join('')
}
function names(revision,lo,hi,service=false){
  const draft=revision!==2
  return rooms.map(([id,n,x,y,points])=>{
    if(revision===6&&lo===2132&&hi===2170&&(id===4||id===8))return ''
    if(revision>=4&&id===4){
      if(lo===1438&&hi===1520)return ''
      x=revision===6?3630:3620;y=revision===6?620:980
    }
    if(draft&&id===9)x=revision===6?6300:5415
    if(draft&&id===6)x=5610
    if(revision===6&&id===6){if(service&&lo<1740)return '';x=5575;y=1890}
    if(revision===6&&id===8){x=5840;y=506}
    if(draft&&id===7){x=8840;y=665}
    const v=points.split(' ').map(s=>s.split(',').map(Number))
    const area=Math.abs(v.reduce((s,[a,b],i)=>{const [c,d]=v[(i+1)%v.length];return s+a*d-c*b},0)/2e6)
    const size=revision===6&&(id===6||id===9)?118:id>=10?145:id===6?144:179
    const w=n.length*size*.595+116
    return `<g transform="translate(${x} ${y})"><rect x="${-w/2}" y="-${size}" width="${w}" height="${size*2.37}" rx="44" fill="#fffefb" fill-opacity=".87"/>`+
      T(0,-2,n,size,'#303947',600)+T(0,size*1.07,area.toFixed(2).replace('.',',')+' м²',size*.86,'#687481')+'</g>'
  }).join('')
}
function dimension(a,b,base,line,vertical=false){
  const color='#53637c', dir=base>line?1:-1
  return `<g transform="${vertical?'rotate(-90) translate('+(-a-b)+' 0)':''}">`+
    L(`M${a} ${base}V${line-85*dir}M${b} ${base}V${line-85*dir}M${a} ${line}H${b}`, '#a3aebb',10)+
    [a,b].map(x=>L(`M${x-49} ${line+49}l98 -98`,color,16)).join('')+T((a+b)/2,line-60,mm(b-a),165,color,500)+'</g>'
}
function dimensions(){
  return dimension(1195,4230,-3420,-3990)+dimension(4350,7075,-3640,-3990)+dimension(7195,10210,-3640,-3990)+
    dimension(0,4960,4270,4600)+dimension(5080,6790,4270,4600)+dimension(8415,10225,2250,2650)+
    dimension(-3060,-120,-235,-720,true)+dimension(130,3960,-360,-720,true)+
    dimension(-3280,-120,10580,10940,true)+dimension(0,1940,10580,10940,true)
}
function drawPart(k,w,h,n,outlet){
  const a=w/2,b=h/2,S=Math.min(w,h),rect=(f,r=12,s=ink,sw=12)=>R(0,0,w,h,f,r,s,sw)
  switch(k){
    case 'workLight':return rect('#ffce61',2,'#a16d16',4)
    case 'radiator':return rect('#efdfc6',9,'#997954')+seq(10,i=>L('M16 '+(h*(i+.5)/10)+'h123','#b4926c',10))
    case 'kTop':return rect('#efe9df',5,'#8a7860')+kitchen06.map(([x,width,label],i)=>
      L('M'+(x-kitchen06[0][0]+width)+' 0v'+h,'#937c61',9,'none','27 15')+
      (i===3?R(x-kitchen06[0][0]+3,7,width-6,h-14,'#c0dacd',5,'none')+T(x-kitchen06[0][0]+width/2,335,'300',102,'#275743',700):'')+
      (i===4?R(x-kitchen06[0][0]+12,12,width-24,133,'#607481',8,'none')+T(x-kitchen06[0][0]+width/2,115,'ПММ',105,paper,600):'')
    ).join('')
    case 'kBase':case 'kGap':case 'oven':case 'dish':{
      const label=k==='oven'?'Духовка':k==='dish'?'ПММ':k==='kGap'?'Для ПММ':n.startsWith('01')?kitchen06[0][2]:n.startsWith('02')?'Ящики':'Мойка'
      const device=k==='dish'||k==='oven'
      return rect(device?'#546572':k==='kGap'?'#b5d8c6':wood,6)+
        L('M'+w*.2+' 50h'+w*.6,device?paper:ink,14)+
        T(a,b+26,label,k==='kGap'?55:Math.min(98,w/3),device?paper:ink,600)
    }
    case 'kettle06':return L('M182 49Q310 110 182 171','#694b36',16)+
      C(117,110,101,'#fcf1d9','#885c36',12)+L('M35 86L6 54L55 36','#885c36',10,'#fcf1d9')+C(117,110,57,'#e7bd8e','#885c36',9)
    case 'coffee06':return rect('#425152',22,'#26383a')+R(25,22,w-50,174,'#748882',16)+
      C(a,104,65,paper,'#273d3a')+C(a,104,44,'#935c3f','none')+L('M48 240H307','#c7dcda',18)+C(279,333,25,'#b6e2c5')
    case 'hood06':return rect('#d1e2db',12,'#375c52')+
      R(10,6,w-20,62,'#38574f',7)+seq(3,i=>C(464+40*i,36,9,paper,'none'))+
      seq(2,i=>R(45+i*178,25,138,19,'#ffe6a5',5,'none'))+
      seq(4,i=>L('M65 '+(115+i*27)+'H535','#6c9187',11))+T(a,325,'Вытяжка',106,'#224d45',600)
    case 'duct06':return rect('#e7edf1',6)+C(a,b,104,'#fff','#708a95',12)+C(a,b,80,'#bccdd2','#708a95',7)
    case 'mwBoard':return rect('#edc690',1,'#916239',5)
    case 'micro06':return h<30?rect('#283644',3,ink,4):rect('#4b5b6d',6,ink,5)+
      T(a,191,'СВЧ',123,paper,600)+T(a,310,'+1 200',80,paper)
    case 'kennel':return rect('#c88e55',72,'#784b30')+R(26,24,w-52,h-45,'#f8e2bc',60,'#975e38')+
      R(58,60,w-116,h-140,'#df9970',116,'#9a5838')+R(82,h-63,w-164,65,'#fff2de',23,'#ac6f40')+
      C(a,b+26,51,'#fff2de','none')+seq(4,i=>C(a+(i-1.5)*47,b-42-(i===1||i===2?36:0),20,'#fff2de','none'))
    case 'backrest':return rect('#729f94',28,'#3d7267')
    case 'endSeat':return rect('#a9c7bf',46,'#41766c')+R(14,14,649,665,'#d5e6de',49,'#60887f')+R(22,h-192,650,184,'#82aba0',45,'#52746b')
    case 'pairSeat':return rect(green,46,'#41766c')+seq(2,i=>R(14+i*700,14,672,688,'#d5e6de',50,'#60887f')+R(16+i*700,694,668,194,'#82aba0',54,'#52746b')+R(241+i*700,468,240,224,i?'#f2eee2':'#e8ae82',56,'#846857'))
    case 'double':return rect(green,42,'#436b62')+seq(2,i=>R(14+i*700,16,672,h-32,'#dcebe6',42,'#658579')+R(73+i*700,h-437,554,339,i?'#f4dfbc':'#f5f0e4',82,'#9e8260')+L('M'+(28+i*700)+' 1080h644','#729c8c',12,'none','40 23'))
    case 'router':return rect('#486790',35,'#304568')+seq(3,i=>C(72+i*41,135,10,'#d7ffb5','none'))+L('M40 50H260M40 78H260','#bbe0f4',10)
    case 'loft':return rect('#d8ba91',5,'#765331')+seq(Math.round(w/485),i=>{const step=w/Math.round(w/485);return R(step*i+5,6,step-10,h-12,'#f5dfbe',4,'#af8960')+L('M'+(step*i+step/2)+' 30v60m-29-29 29 29 29-29','#a88456',11)})
    case 'vent':return rect('#e2e7eb')+seq(5,i=>L('M80 '+(140+72*i)+'h475','#8c9fad',18))
    case 'pocket':return rect('#d1b184',9,'#86673f')+R(19,18,w-38,h-36,'#fff2d2',19,'#a16d39')+L('M72 32h80','#916435',10)
    case 'hammock':return rect('#edbf8d',60,'#85542d',9)+R(22,22,w-44,h-44,'#cf714f',63,'#92452d',6)+
      R(51,54,w-102,h-108,'#fba984',114,'#ab5234',5)+
      L(`M80 92l-35-45m35 ${h-139}-35 45M${w-80} 92l35-45m-35 ${h-139} 35 45`,'#ffebce',10)
    case 'scratchPost':return C(a,b,a-3,'#ce9653','#775034',6)+C(a,b,a-14,'#f8d598','#976232',4)+C(a,b,8,'#986836','none')
    case 'mealSupport':return rect('#9b7055',4,'#614b40',5)
    case 'catStep':return rect('#e6af76',12,'#76412a',6)+R(12,12,w-24,h-24,'#cf774f',15,'#99503b',4)+
      seq(3,i=>L('M44 '+(b-33+i*33)+'H'+(w-44),'#f8d4a2',8))
    case 'mealDeck':{
      const {cut,post,inset,margin}=meal06,cx=w+margin-post-inset,cy=h-post-inset
      return L(`M0 0H${w}V${cy-cut}H${cx}A${cut} ${cut} 0 0 0 ${cx-cut} ${cy}V${h}H0Z`,'#91532f',6,'#efc798')+
        L(`M151 10H${w-10}V${cy-cut-10}H${cx}A${cut+10} ${cut+10} 0 0 0 ${cx-cut-10} ${cy}V${h-10}H151Z`,'#347366',4,'#acd0bd')+
        R(6,6,140,330,'#cd734f',35,'#8f492e',4)
    }
    case 'sisal':return rect('#c68e59',5,'#80502e',4)+seq(Math.floor(h/30),i=>L('M3 '+(10+30*i)+'l'+(w-6)+' 10','#f6d8a2',7))
    case 'wave':return rect('#227975',7,'#18474a',6)
    case 'landing':return rect('#ebbd86',32,'#945932',9)+R(24,24,w-48,h-48,'#91bfb1',28,'#39786e',6)
    case 'cabin':return rect('#ebbf92',14,'#955433',10)+R(24,24,w-48,h-68,'#4a8982',22,'#275957',6)+
      R(0,h-30,w,28,'#e17a51',6,'#9b482e',5)+seq(2,i=>R(155+510*i,h-30,220,26,'#e2f3f0',6,'#194f56',4))
    case 'spyglass':return rect('#eabb84',30,'#94603d',9)+C(a,b,148,'#a7dee2','#226369',20)+
      C(a,b,130,'#dff5f3','#619d9e',6)+L('M118 227l98-98m-57 94 71-71','#fff',20)
    case 'catwalk':return rect('#ebc391',15,'#95613a')+L('M15 '+b+' Q'+w*.25+' '+(-h*.17)+' '+a+' '+b+' T'+(w-15)+' '+b,'#70a691',94)
    case 'nest':return rect('#dfac78',162,'#8b512e')+R(35,35,w-70,h-70,'#fcdfb6',148,'#a45e32')+R(72,72,w-144,h-144,'#8eb5a4',130,'#537762')
    case 'robotKit':return rect('#b6d2c6',5,'#41695e',6)+R(28,30,w-56,h-60,'#f7edda',3,'#7c937c',4)+
      L('M28 185H672M350 185V366','#7c937c',6)+T(a,142,'Робот',65,ink,700)
    case 'dock':return rect('#e7edef',21,'#395967',7)+R(22,22,w-44,h-44,'#b7c9ce',15,ink,6)+R(40,26,w-80,179,ink,12,ink,4)
    case 'coatBay':return rect('#9bb7aa',2,'#47685a',5)
    case 'panelEntry':return rect('#c9a47d',3,'#846446',5)
    case 'shoeDrawer':case 'shoeShelf':return rect('#dfbd93',2,'#805b3c',5)
    case 'shoeLoad':return rect('#89afa1',45,'#41695e',5)+
      (w>h?R(w-126,18,105,79,ink,30,'none'):R(18,h-126,79,105,ink,30,'none'))
    case 'shoeHorn':return rect('#c9965e',9,'#72462c',4)
    case 'entryPhone':return rect('#566575',10,ink,4)+R(13,11,w-26,h-22,paper,13,'#80939a',5)
    case 'entrySocket':return rect(paper,4,'#a56122',4)+seq(h/80,i=>C(a,40+80*i,10,'#f2af58','#99562c',4))
    case 'shoeTray':return rect('#637778',14,'#354b49',6)
    case 'portal':return rect('#bd9160',3,'#83522d',6)
    case 'catchall':return rect('#e8b372',8,'#754423')+R(27,37,w-54,h-76,'#57867b',48,'#876236')+seq(3,i=>C(62+111*i,307,18,'#f8d48c','#83522d',7))
    case 'linen':return rect('#b7d5c8',6,'#426b60')+L(`M${a} 68V${h}`,'#749c8e',8)+
      R(10,8,a+20,24,paper,5,'#416352',7)+R(a-30,38,a+20,24,paper,5,'#416352',7)+
      L(`M130 185H390l-55-48m55 48-55 48M910 185H650l55-48m-55 48 55 48`,'#416352',13)
    case 'petCab':return rect('#c7d9cc',5,'#547968')+L(`M${a} 0V${h}M12 ${h-30}H${w-12}`,'#547968',9)
    case 'stickVac':return R(27,102,196,46,'#485d68',16,ink,6)+R(8,17,58,216,'#5e7787',16,ink,6)+
      C(158,125,79,'#9ebccc',ink,8)+C(158,125,45,'#4e6576',ink,5)+R(15,38,12,173,paper,4,'none')
    case 'vacBay':return w<30?rect('#567e71',0,'#426555',4):rect('#a8cbbd',14,'#426555',9)+R(12,18,20,h-36,paper,6,'#426555',5)
    case 'passage':return rect(paper,0,'none')
    case 'washerLeft':return `<g transform="translate(0 ${h}) rotate(-90)">${drawPart('washer',h,w,n)}</g>`
    case 'built':return rect('#c7d9cc',6,'#547968')+R(10,9,w-20,42,'#edf6eb',4,'#547968',8)+
      L(`M0 50L${w} ${h}M${w} 50L0 ${h}`,'#7c9b8b',9)
    case 'coupe':return rect('#c7d9cc',4,'#547968')+
      L(`M${w-98} 0V${h}M0 ${b}H${w-98}`,'#739485',10)+
      R(w-83,10,26,b+27,paper,3,'#416352')+R(w-40,b-36,26,b+26,paper,3,'#416352')+
      L('M282 140V460m-57-57 57 57 57-57M282 1140V820m-57 57 57-57 57 57','#517763',17)
    case 'doormat':return rect('#8fa9aa',32,'#536f74')+R(30,30,w-60,h-60,'none',22,'#e0e9e3',13)+
      seq(12,i=>L('M'+(76+68*i)+' 58v982','#6e9190',14))
    case 'vanity':return w<100?rect(wood):rect('#f2dbbc',18,'#896c4b')+
      R(130,h-56,w-260,40,'#cae0ea',7)+seq(3,i=>C(60+i*76,120,29,['#ce9973',paper,green][i]))
    case 'pouf':return C(a,b,178,'#d99270')+C(a,b,145,'#ebbc97','#975e46')
    case 'strip':return rect('#ffe69d',8,'#b69049')
    case 'pc':return rect('#46576b',14,'#283749')+seq(2,i=>C(106+i*168,b,74,'#304154','#b5cdd3',9)+C(106+i*168,b,25,'#92b3bc'))+L('M377 35v176','#cfdde5',14)
    case 'leftCab':return rect('#c7d9cc',6,'#547968')+R(4,8,30,h-16,'#edf6eb',4,'#416352',7)+L('M34 0L'+w+' '+h+'M34 '+h+'L'+w+' 0','#7c9b8b',7)
    case 'basinLeft':return rect('#d5e7ed',21)+R(26,30,w-115,h-60,paper,65,'#648591')+C(216,b,23,'#779ca8')+L('M362 66V554','#729bac',12)
    case 'screen':return rect('#956537',4,'#71451d',9)
    case 'bridge':return rect('#f1b98d',4,'#9e522e',10)+seq(Math.floor(Math.max(w,h)/92),i=>L(w>h?'M'+(i*92+44)+' 15v'+(h-30):'M15 '+(i*92+44)+'h'+(w-30),'#bd794b',10))
    case 'feeding':return rect('#ffc58f',18,'#955537')+R(294,19,161,362,'#ca8359',22,'#9a4f30',8)
    case 'catBowl':return C(a,b,61,'#fff5df','#7b4931',8)+C(a,b,41,n.endsWith('1')?'#a2d3ef':'#c9945c','#724e34',6)
    case 'sphereFront':return '<g transform="rotate(180 300 300)">'+drawPart('sphere',w,h,n)+'</g>'
    case 'sphere':return C(a,b,296,'#fff6e8','#a45834',16)+C(a,b,232,'#ebbf9f','#b57550')+
      R(149,52,302,156,'#805341',78,'#9c5c3a')+C(a,b+32,23,'white','#995f42')
    case 'reserve':return L(`M0 0H${w}V${h}H0Z`,'#397d70',12,'#dcefe7','35 18')
    case 'vacuum':return rect('#c2d0ea',20)+C(a,b,76,'#52677d')+R(6,26,44,195,paper,6)
    case 'chase':return rect('#8cabae',0,'#50777c',7)+
      seq(Math.floor((w>h?w:h)/300),i=>L(w>h?'M'+(i+1)*300+' 0V'+h:'M0 '+(i+1)*300+'H'+w,'#c8dbd9',7))
    case 'hatch':return rect('#d58d50',2,'#ac6328')
    case 'recess':return rect('#dbf0e7',6,'#346d62')+L(w<h?`M${w-22} 20V${h-20}`:`M20 ${h-22}H${w-20}`,'#488676',15)
    case 'valve':return rect('#fbdaa6',5,'#b87933')
    case 'corner':return rect('#b7d7df',0,'#376878',8)
    case 'wall':case 'sill':case 'lintel':return rect('#343f4e',0,'#343f4e',2)
    case 'rail':return rect('#b7c0c9',0)
    case 'glass':return rect('#a8d1e6',0,'#517386',8)
    case 'window':{
      const H=w>h, l=H?w:h,d=H?h:w
      return rect('#e6f4fc',0,'#657d91')+`<g transform="${H?'':'translate('+w+' 0) rotate(90)'}">`+
        R(0,d*.37,l,d*.26,'white',0,'#627889',14)+L(`M${l/2} 0V${d}`,'#647788',20)+'</g>'
    }
    case 'door':{
      const H=w>h, len=H?w:h
      const flip=/Постирочная|балкон/.test(n)
      const sign=/Санузел/.test(n)?-1:1
      const g=H?`translate(${flip?0:w} ${flip?h:0}) scale(${flip?1:-1} ${flip?1:-1})`:
        `translate(${sign===1?w:0} 0) rotate(90) scale(1 ${-sign})`
      return rect(paper,0,'none')+`<g transform="${g}" pointer-events="none">`+
        L(`M${len} 0A${len} ${len} 0 0 1 0 ${len}`,'#95a2b0',12,'none','36 25')+R(0,0,40,len,'#d9dfe4',2,'#657384',10)+'</g>'
    }
    case 'bed':return rect('#e5e8ef',34)+R(25,24,w-50,h-48,'#f2eee9',64)+
      seq(2,i=>R(88,65+i*(b-10),446,b-113,paper,95))+
      R(578,10,w-583,h-20,'#d6dfe9',39)+L(`M705 18V${h-18}`,'#96a4b5',13)+
      R(w-494,3,330,h-6,'#abbcd0',20,'#798ca2',10)
    case 'sofa':return rect(green,Math.min(48,S/4),'#4a6962',12)
    case 'cushion':case 'seat':return rect('#e6aa81',68,'#9e6f50')+R(39,39,w-78,h-78,'#fae3c7',57,'#b98967')
    case 'arm':return rect(green,82)+R(92,85,w-117,h-170,'#d8e6dd',54)+R(0,19,145,h-38,green,51)
    case 'chair':return rect('#cad2dc',100)+R(59,53,w-86,h-106,'#e7ecf2',75)+R(3,26,85,h-52,'#94a4b4',37)+
      seq(2,i=>R(142,i*(h-46),260,46,'#748396',18))
    case 'desk':case 'table':return rect(wood,22,'#917659')+(k==='table'?seq(2,i=>C(w/4+i*w/2,b,156,'#fffaf3','#b6a28e')+C(w/4+i*w/2,b,117,'none','#d3c2b0')+C(w===1200?485+i*600:449+i*(w-508),b+113,46,'#d6916a','#9f6849')):'')
    case 'keyboard':return rect('#eef1f5',14)+seq(4,i=>L(`M${28+i*32} 32v${h-64}`,muted,10,'none','16 11'))
    case 'tv':case 'monitor':return rect('#46546b',6,'#2c394d')
    case 'plant':return C(a,b,S*.49,'#f3ddbd','#977b58')+seq(7,i=>`<ellipse cx="${a}" cy="${b-S*.26}" rx="${S*.135}" ry="${S*.32}" fill="${i%2?'#80a489':'#a1bd94'}" stroke="#588163" stroke-width="6" transform="rotate(${51*i} ${a} ${b})"/>`)
    case 'lamp':return C(a,b,S*.49,'#ffe8ab','#af8831')+C(a,b,S*.29,'#fffbdf','#d9ae4c')
    case 'bowl':case 'round':case 'robot':case 'sniff':
      return C(a,b,S*.49,k==='robot'?'#d3dce2':k==='sniff'?'#dfae85':wood)+C(a,b,S*.36,paper)+
        (k==='sniff'?seq(8,i=>C(a+95*Math.sin(i*.7854),b+95*Math.cos(i*.7854),29,green)):'')
    case 'cab':case 'book':case 'night':case 'shelf':{
      const m=k==='cab'?Math.max(1,Math.round(w/490)):1
      return rect('#f3e5cf',4,'#8a7860')+seq(m,i=>L(`M${i*w/m} 0l${w/m} ${h}v-${h}l-${w/m} ${h}`,'#b8a68f',8))
    }
    case 'slats':return rect('#b28251',0,'#956a45')
    case 'rug':return rect('url(#hatch)',26,'#c9c0b0')+R(46,46,w-92,h-92,'none',15,'#cabfaf')
    case 'pipe':return rect('#fad9c3',7,'#b7623e')+C(a,b,S*.31,'#fffaf3','#b7623e')
    case 'counter':return rect('#efe9df',5,'#8a7860')
    case 'hob':return rect('#53606f',24)+seq(4,i=>C(152+276*(i%2),134+240*Math.floor(i/2),90,'none','#e1e6ec',13))
    case 'tap':if(n==='Смеситель кухни')return C(a,h-a,a-3,'#afc7cc',ink,6)+L(`M${a} ${h-a}V12`,ink,24)+L(`M${a} ${h-a}V12`,'#d9edf1',10)
      return rect('#dce4eb',10)
    case 'sink':return rect('#d5e7ed',22)+R(55,59,w-110,h-118,'#f6fbff',61,'#6d91a2')+C(a,b,24,'#a9c4d3','#6d91a2')
    case 'shower':{
      const [u,v]=outlet||[a,b]
      return rect('#e3f2f6',26)+L(`M26 26L${u} ${v}L${w-26} ${h-26}M26 ${h-26}L${u} ${v}L${w-26} 26`,'#a3c1cd')+C(u,v,54,paper)
    }
    case 'wc':return rect('#f6fbff',159)+R(44,45,w-88,h-187,'#daebf2',152,'#7f96a2')+R(1,h-129,w-2,129,paper,18)
    case 'tray':return rect('#eab28c',49,'#976342')+R(38,38,w-76,h-76,'#fff2dc',26,'#b47849')
    case 'deck':case 'mat':return rect('#f3bf98',19,'#a9653b')+R(27,27,w-54,h-54,'#f7d3b1',19,'#bd8159')
    case 'washer':return rect('#dbe3ec',26)+C(a,b,190,'#f7fbff')+C(a,b,143,'#aac3d5')+L(`M75 54H${w-75}`,muted,26)
    case 'fridge':return rect('#e2e6ec')+L(`M17 63H${w-17}M142 32H${w-142}`,ink,15)
    case 'custom':return rect('#cfbdf3',5,'#8453c0')+T(a,b+35,n,Math.min(158,h*.6,w/(n.length*.64)),'#523684',600)
    default:return rect(k==='house'?'#ecc5a1':'#dce4eb',10)
  }
}
function symbol(o,parts){
  const whole=parts.length===o.parts.length
  if(whole&&o.kind==='table'&&parts[0][4]-parts[0][1]===1200)parts=parts.slice(0,1)
  if(o.kind==='mealDeck'&&parts.length)parts=[bounds(parts)]
  if(o.kind==='sofa' && whole){
    const detail=parts.slice(7,10).map(([x,y,,X,Y])=>R(x,y,X-x,Y-y,'#d0e3d9',54,'#55736c',12)).join('')
    return L('M900 1010H1660V1550H3000V2450H900Z','#425d58',15,green)+detail+
      R(923,2240,2054,188,green,49,'#425d58')+R(911,1020,95,1215,green,39,'#425d58')+
      R(2900,1561,92,675,green,39,'#425d58')+seq(2,i=>`<g transform="translate(${1570+i*740} 2080) rotate(${i?-12:13})">`+R(-154,-133,308,266,i?'#f2eee2':'#e8ae82',59,'#766e58')+'</g>')
  }
  return parts.map(([x,y,z,X,Y,Z],i)=>{
    const w=X-x,h=Y-y
    let k=o.kind
    if(o.room===9&&o.parts.length>1&&(k==='robotKit'||k==='built'))k='panelEntry'
    if(k==='bed' && w<500)k='box'
    if(k==='table'&&h>=1000&&h>w)
      return `<g transform="translate(${x} ${Y}) rotate(-90)">${drawPart(k,h,w,o.name)}</g>`
    if(k==='table' && w<1000 || k==='lamp' && w<30)k='box'
    if((k==='desk'||k==='chair') && w<100)k='box'
    if(k==='washer' && w<500)k='box'
    if(whole && (k==='desk'||k==='table'||k==='lamp'||k==='chair') && i)return ''
    return `<g transform="translate(${x} ${y})">${drawPart(k,w,h,o.name,o.outlet)}</g>`
  }).join('')
}
function sofaLines(){
  return [1000,1700].map(x=>L('M'+x+' 1820V302m-55 78 55-78 55 78','#176b5f',15,'none','48 28')+
    T(x,1320,'700',113,'#143f3b',700)).join('')
}
function clearance(lo,hi,laundryOnly=false){
  const access=(x,y,w,d)=>R(x,y,w,d,'#5fbbaf30',0,'#1d887d',12).replace('/>',' stroke-dasharray="38 25"/>')
  const move=(x,y,X,Y)=>L('M'+x+' '+y+'L'+X+' '+Y,'#157766',16,'none','36 19')+C(X,Y,29,'#157766','none')
  let s=''
  if(lo<680)s+=access(5300,2220,620,620)+L('M5400 1440h210V2530','#157766',18,'none','37 19')+C(5610,2530,34,'#157766')
  if(lo<1740){
    s+=R(5670,1770,300,300,'#9a5f271a',12,'#9a5f27',9).replace('/>',' stroke-dasharray="28 18"/>')+
      L('M6180 1920H5820l68-53m-68 53 68 53','#9a5f27',15)
    s+=access(6350,1770,290,310)
  }
  if(lo<850)s+=L('M6230 1225 A430 430 0 0 0 5800 1655H6230Z','#19736a',10,'#5fbbaf38','32 15')
  if(laundryOnly)return s
  if(lo<690)s+=access(5290,2700,450,660)+L('M5515 3470V2820Q5515 2710 5405 2710H4690m90 -70 -90 70 90 70','#14786a',17,'none','40 19')
  if(lo<440)s+=access(9590,-945,360,360)+move(9770,-330,9770,-765)
  if(hi>=2110)for(let i=0;i<4;i++){
    const x=6910+346*i
    s+=L('M'+x+' 1250v-346a346 346 0 0 1 346 346Z','#117568',9,'#5fbbaf35','32 18')
  }
  if(hi>=780&&lo<=1430)s+=access(8425,1350,600,390)+move(8670,1740,8670,1390)
  if(hi>=365&&lo<=725)s+=access(9375,290,320,500)+move(9675,540,9375,540)
  if(hi>=990&&lo<=1210)s+=move(9650,1740,9650,1490)
  if(lo<1120&&hi>730)s+=access(5080,3010,700,350)
  if(lo<680&&hi>shoeTrays06[2].z) s+=access(5780,2820,450,540)
  if(lo<2110&&hi>680)for(const [x,d] of [[5780,1],[6754,-1]])
    s+=L('M'+x+' 3360h'+(487*d)+'a487 487 0 0 '+(d>0?0:1)+' '+(-487*d)+' -487Z','#795e41',8,'#c9a27420','24 16')
  if(lo<730)s+=move(5160,3800,5160,3130)
  return s
}

// После разворота стола часть фасадов находится по диагонали от его торца.
function tableClearance06(i){
  const [x,w]=kitchen06[i],front=i===3?lowerFront06:front06
  const travel={2:550,3:470,4:600}[i]
  return gap(table06,[[x,front-travel,0,x+w,front,865]])
}

function kitchenAccess(lo,hi,only='all'){
  const show=key=>only==='all'||only===key
  const tone='#a4512d'
  const swing=(x,y,d)=>L('M'+(x+d)+' '+y+'a'+d+' '+d+' 0 0 0 -'+d+' -'+d,tone,11,'none','36 23')+
    L('M'+x+' '+y+'v-'+d,tone,25)
  let out=show('fridge')&&lo<1990?swing(microwave06.sides[0][0]-600,3340,600):''
  const [x,y,,X,,Z]=microwave06.base
  if(show('column')&&lo<Z&&hi>0)out+=L(`M${x} ${y}v-450h${X-x}v450`,tone,10,'#b86c3914','28 16')
  if(show('cargo')&&lo<865&&hi>0)out+=L('M3460 '+lowerFront06+'v-470h300v470',tone,10,'#b86c3914','28 16')
  const [,,base,hinge,,top]=microwave06.face
  if(show('micro')&&hi>base&&lo<top)out+='<g transform="translate('+hinge+' 0) scale(-1 1)">'+swing(0,microwave06.face[1],480)+'</g>'
  if(lo<865)for(const [i,d] of [[2,550],[4,600]]){
    if(!show(i===2?'oven':'dish'))continue
    const [x,w,label]=kitchen06[i]
    out+=L('M'+x+' '+front06+'v-'+d+'h'+w+'v'+d+'Z',tone,13,'#b86c3922','35 16')+T(x+w/2,front06+40-d/2,label,100,tone,600)
  }
  if(lo<660&&hi>120){
    const mark=(x,y,X,Y)=>L('M'+x+' '+y+'L'+X+' '+Y,tone,11)+C(x,y,17,tone,'none')+C(X,Y,17,tone,'none')+
      R((x+X)/2-142,(y+Y)/2-76,284,152,tone,29,'none')+T((x+X)/2,(y+Y)/2+37,mm(Math.hypot(x-X,y-Y)),101,paper,600)
    if(only==='all')out+=mark(155,1620,650,1620)+mark(2750,1900,3860,1900)
    if(show('oven'))out+=mark(2750,sofaBack06,2860,front06-550)
    for(const [device,i] of [['oven',2],['cargo',3],['dish',4]]){
      if(!show(device)||only==='all'&&device==='oven')continue
      const {x,y,X,Y}=tableClearance06(i)
      out+=mark(x,y,X,Y)
    }
    if(only==='column'||only==='micro')out+=mark(1360,sofaBack06,1360,front06-(only==='micro'?480:450))
    if(only==='fridge')out+=mark(155,3100,460,3100)
  }
  return out
}

// Одна размерная цепочка для фасада, интерактивной схемы и альбома.
const ventilationLabels={hood06:'Вытяжка',duct06:'Канал'}
function kitchenSize([x,y,z,X,Y,Z]){
  return [X-x,Y-y,Z-z].join(' × ')
}
// Круглая миска в параллельной проекции. Центры обода и дна уже спроецированы.
function kitchenBowl([x,y],bottom,r,tilt){
  const base=r*.76,edge=r*tilt,stroke='#455f65'
  const ellipse=(radius,fill)=>`<ellipse cx="${x}" cy="${y}" rx="${radius}" ry="${radius*tilt}" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>`
  return '<g data-bowl="true">'+
    L(`M${x-r} ${y} Q${x-r} ${bottom} ${x-base} ${bottom} q${base} ${2*base*tilt} ${2*base} 0 Q${x+r} ${bottom} ${x+r} ${y}Z`,stroke,3,'#afc6c7')+
    L(`M${x-r} ${y}v5a${r} ${edge} 0 0 0 ${2*r} 0v-5`,stroke,3,'#f4f9f7')+
    (tilt?ellipse(r,'#f8fcfb')+ellipse(r*.88,'#647f82'):'')+'</g>'
}

// Условные силуэты в размерах фасада. Те же детали используются в печатной развёртке.
function kettleFace(){
  return '<g data-appliance="kettle" stroke-linejoin="round"><title>Чайник</title>'+
    L('M84 65H43Q12 65 12 107V144Q12 189 78 202',ink,22)+
    L('M185 88L255 55L208 167','#815638',8,'#edbc83')+
    L('M86 42H180Q205 44 210 100L223 212Q225 254 188 255H84Q52 250 55 211L67 88Q70 48 86 42Z','#815638',7,'#f6d5a6')+
    R(75,22,116,23,ink,11,'none')+R(113,3,41,25,ink,10,'none')+
    R(109,80,35,129,'#c1e4eb',17,ink,6)+L('M110 119h20M110 151h20M110 183h20',ink,6)+
    R(48,255,184,24,ink,10,'none')+'</g>'
}
function ovenFace(){
  return '<g data-appliance="oven"><title>Духовка</title>'+
    R(4,4,592,604,'#364451',6,ink,5)+R(10,10,580,100,'#9db0b8',2,'none')+
    [88,512].map(x=>C(x,60,33,'#e7eef0',ink,7)+L(`M${x} 32v24`,ink,7)).join('')+
    R(212,27,176,66,'#293b46',9,'none')+T(300,77,'180°',50,'#fdd39a',600)+
    R(48,135,504,25,'#dce8ed',9,'none')+R(62,198,476,346,'#1e303c',22,'#768b95',7)+
    L('M95 249H505M95 490H505','#718695',7)+L('M89 309l42-42m-38 94 92-92','#58707d',10)+
    L('M86 665H514M86 695H514','#344553',10)+'</g>'
}
function kitchenFace(){
  const oak='#ebd2ac',sage='#c2dacf',glass='#344553',line='#516065'
  const block=(x,z,w,h,f)=>R(x,2550-z-h,w,h,f,5,line,7)
  // Стена внизу плана. Из комнаты ось X направлена влево, текст читается как обычно.
  const text=(x,y,t,size=87,c=line)=>'<g transform="scale(-1 1)">'+T(-x,y,t,size,c,600)+'</g>'
  const pull=(x,y,w)=>L('M'+(x+w*.25)+' '+y+'h'+w*.5,line,13)
  let out=L('M0 0H4960V2550H0Z',line,8,'#fffcf6')+block(460,0,600,1990,'#d7e2e7')+
    L('M460 1760H1060M1000 1220v450m0 170v200',line,15)+text(760,1080,'Холод.')+
    L('M460 2575v205M1060 2575v205',line,6)+text(760,2750,'600')+text(1360,2750,'600')+
    block(10,0,440,8,'#b9926b')+text(230,2300,'Миски',82)+text(230,2750,'460')
  for(const x of [17,237])out+=kitchenBowl([x+103,2550-77],2550-8,103,0)
  const {sides,shelf,lid,face,base,upper}=microwave06
  for(const [part,fill] of [[base,sage],[upper,paper],[shelf,'#cf9854'],[lid,oak],
    ...sides.map(side=>[side,oak]),[face,'#566875']]){
    const [x,,z,X,,Z]=part
    out+=block(x,z,X-x,Z-z,fill)
  }
  out+=block(1156,1230,466,322,glass)+C(1108,1060,23,paper,'none')+
    text(1389,1204,'СВЧ',90,paper)+text(1360,660,'Пенал',85)+pull(1060,860,600)+
    L('M1078 1760H1642M1078 2160H1642',line,6)+
    seq(3,i=>pull(1060,1430+395*i,600))+text(1360,1640,'+1 200',78)
  kitchen06.forEach(([x,w,label],i)=>{
    out+=text(x+w/2,2750,w,99)+L('M'+x+' 2575v205',line,6)
    if(i===2){
      for(const [kind,box] of Object.entries(ventilation06)){
        const [a,,z,A,,Z]=box,mid=(a+A)/2,cy=2550-(z+Z)/2-(kind==='hood06'?30:0)
        out+=block(a,z,A-a,Z-z,kind==='hood06'?sage:'#d7e3e8')+
          text(mid,cy-14,ventilationLabels[kind],67)+text(mid,cy+65,kitchenSize(box),53,'#214f49')
      }
      out+=block(x,1570,w,66,glass)+block(2920,1592,138,20,'#ffe6a5')+block(3262,1592,138,20,'#ffe6a5')+
        L('M3160 1030V1584m-40-40 40 40 40-40 M3120 1070l40-40 40 40',line,8)+
        R(2990,1210,340,160,'#fffcf6',12,'none')+text(3160,1323,'654',95)
    }else{
      out+=block(x,1480,w,ceiling06-1480,paper)+pull(x,1000,w)
      if(upperDishes06[i])out+=text(x+w/2,773,upperDishes06[i])
    }
    if(i===2)out+=block(x,0,w,865,'#556573')+'<g transform="translate('+(x+w)+' 1685) scale(-1 1)">'+ovenFace()+'</g>'+text(x+300,2090,'Духовка',80,paper)
    else if(i===4)out+=block(x,0,w,865,'#bdcbd4')+pull(x,1780,w)+text(x+w/2,2160,'ПММ')
    else{
      out+=block(x,0,w,865,i===3?'#89bda5':sage)
      if(i===5)out+=L('M'+(x+w/2)+' 1685V2550',line,6)
      else if(i===0)out+=L('M'+x+' 1885h'+w+'M'+x+' 2090h'+w,line,6)
      else if(i!==3)out+=L('M'+x+' 1930h'+w+'M'+x+' 2210h'+w,line,6)
      if(i===0)out+=text(x+w/2,2340,'Доски',80)
      if(i===1)out+=text(x+w/2,1868,'Приборы и ножи',64)
      if(i===3)out+=text(x+w/2,2225,'для ПММ',57)
      out+=pull(x,1750,w)+text(x+w/2,i===0?2025:2110,label,88)
    }
  })
  out+='<g transform="translate(2385 1370) scale(-1 1)">'+kettleFace()+'</g>'+
    block(1710,900,355,407,'#536462')+block(1760,930,255,228,glass)+
    block(1820,950,135,90,paper)+L('M1887 1392v85M1770 1325H2005','#c2d9cc',14)
  out+=block(1660,865,3300,35,oak)+block(2870,900,580,16,glass)+block(4360,900,600,25,'#c8dde4')+
    L('M4660 1625v-220q0-95-85-95h-32v62',line,20)+L('M4960 2575v205',line,6)+
    text(2620,1585,'+900',78)+text(3905,1450,'910 мм',90,'#246352')+L('M3450 1520H4360m0 -36v72M3450 1484v72','#246352',9)
  for(const [, [x,,z,X,,Z]] of workLights06)out+=block(x,z,X-x,Z-z,'#ffcf67')
  return '<g transform="translate(4960 0) scale(-1 1)">'+out+'</g>'
}

// Центральный разрез пенала. По горизонтали глубина от фасада к стене.
function microwaveSection(){
  const {shelf,lid,body,face,base,upper}=microwave06
  const box=([,y,z,,Y,Z],color)=>R(y-3220,2580-Z,Y-y,Z-z,color,1,'#40566a',5)
  const call=(x,z,t)=>L('M'+x+' '+(2580-z)+'H835','#718691',5)+
    '<text x="865" y="'+(2601-z)+'" font-size="63" fill="#233849">'+t+'</text>'
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2250 2830" font-family="Arial,sans-serif" role="img" aria-label="Разрез пенала СВЧ, размеры в миллиметрах">'+
    R(0,0,2250,2680,'#faf8f4',16,'none')+R(740,25,32,2555,'#d9dfe1',0,'none')+
    box(upper,paper)+kitchenShelves06(true).map(z=>R(156,2580-z-18,534,18,wood,0,ink,4)).join('')+box(lid,wood)+box(body,'#54697a')+box(face,'#263949')+
    box(base,'#c2dacf')+box(shelf,'#df9e45')+T(365,1230,'СВЧ',85,paper,600)+
    R(690,30,50,2550,'#f0ece1',0,'#728087',2)+
    L('M140 1790H680M140 2190H680M60 2580H780',ink,5)+
    L('M140 2610v115m0-55h600m0-60v115',ink,4)+T(440,2770,'600 мм',70,ink,600)+
    call(690,2320,'Шкаф до потолка · 2 550')+call(690,1900,'Внутренняя полка')+
    call(610,1440,'Корпус печи · глубина 450')+call(680,1190,'Полка 20 · верх +1 200')+
    call(706,970,'Резерв сзади · 50')+call(680,575,'Три выдвижных ящика')+'</svg>'
}

// Условные пучки на фасаде. Координаты из плана зеркалим только по X.
function kitchenLighting(levels=[100,100,100]){
  const [coffee,work]=workLights06.map(([, [x,,z,X]])=>[4960-X,X-x,2550-z])
  const fixtures=[coffee,[4960-kitchen06[2][0]-600,600,980],work]
  const titles=['Л1 · 1 200','Вытяжка','Л2 · 1 500']
  const dim=Math.max(...levels)<50
  let out='<defs><linearGradient id="taskBeam" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff6bd" stop-opacity=".93"/><stop offset="1" stop-color="#ffd478" stop-opacity=".40"/></linearGradient></defs>'+
    kitchenFace()+R(0,0,4960,2550,'#142337',0,'none').replace('/>',' opacity="'+(dim ? .66 : .24)+'"/>')
  fixtures.forEach(([x,w,y],i)=>{
    const power=levels[i],on=power>0,fill=on?'#fff1ad':'#8c9ba6'
    const lens=(a,width)=>R(a,y-22,width,34,fill,7,'#765a2f',4)
    if(on)out+='<g opacity="'+(0.32+power*.006)+'">'+
      L(`M${x+12} ${y}H${x+w-12}L${Math.min(3300,x+w+110)} 1648H${Math.max(0,x-110)}Z`,'none',0,'url(#taskBeam)')+
      R(x,1634,w,20,'#fff4be',7,'none')+'</g>'
    out+=i===1?lens(x+65,138)+lens(x+w-203,138):lens(x,w)
    out+=R(x+24,123,w-48,186,on?'#184f49':'#344656',28,'none')+
      T(x+w/2,247,titles[i],i===1?82:100,'#fff',600)
  })
  return out
}
