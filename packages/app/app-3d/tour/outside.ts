import * as T from 'three'

// Свет и окружение в системе координат плана, метры. Дальние кварталы условны.
export function outside(scene:T.Scene,nav:{y:number},apartment:boolean) {
  const uniforms={
    snow:{value:0},autumn:{value:0},
    sun:{value:new T.Vector3()}, day:{value:1}, warmth:{value:0},
    horizon:{value:new T.Color()}, zenith:{value:new T.Color()}
  }
  const u: typeof uniforms & {labels?: [number,number,string][], season?: (month:number)=>void}=uniforms
  const common=`
    uniform float day, warmth, snow, autumn;
    uniform vec3 sun, horizon, zenith;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                 mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }`
  const sky=new T.Mesh(new T.SphereGeometry(880,36,20),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
    fragmentShader:common+`
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        float up=max(0.,d.y), toward=max(0.,dot(d,sun));
        vec3 col=mix(horizon,zenith,smoothstep(0.,.78,pow(up,.65)));
        vec2 p=d.xz/(.065+up)*1.8;
        float cloud=noise(p)*.55+noise(p*2.4)*.28+noise(p*5.3)*.12+noise(p*11.)*.05;
        col=mix(col,horizon*1.22,.68*smoothstep(.49,.78,cloud)*smoothstep(0.,.13,up));
        vec3 glow=mix(vec3(1.,.82,.62),vec3(1.,.39,.10),warmth);
        col+=glow*(day*.5+warmth)*pow(toward,14.);
        col+=glow*smoothstep(-.02,.02,sun.y)*(.7*pow(toward,450.)+
          12.*(1.-smoothstep(.0039,.0054,length(d-sun))));
        gl_FragColor=vec4(col,1.);
      }`
  }))
  sky.frustumCulled=false
  sky.renderOrder=100
  sky.layers.set(1)
  scene.add(sky)
  if(!apartment)return u

  const ground=nav.y-28
  let seed=72
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  type Instance=[x:number,y:number,z:number,width:number,height:number,depth:number,rotation:number,color:number,shadow?:boolean]
  type Street=[x:number,z:number,length:number,width:number,angle:number]
  const blocks:Instance[]=[],roofs:Instance[]=[],terrain:Instance[]=[],trees:[number,number,number,number,number][]=[]
  function house(x:number,z:number,width:number,depth:number,floors:number,rotation:number,paint:number,shadow=false) {
    const h=floors*3.05+.6
    blocks.push([x,ground+h/2,z,width,h,depth,rotation,paint,shadow])
    roofs.push([x,ground+h+.11,z,width+.35,.22,depth+.35,rotation,0x646967])
    if(!shadow || width<7)return
    const c=Math.cos(rotation),s=Math.sin(rotation)
    roofs.push([x,ground+h+.94,z,3.9,1.45,2.9,rotation,0x9c9b8f])
    for(const j of [-1,1]){
      const offset=j*depth/2
      roofs.push([x+s*offset,ground+h+.34,z+c*offset,width,.25,.14,rotation,0x898a85])
      for(let i=-width*.36;i<width*.4;i+=8) {
        roofs.push([x+c*i+s*offset*.35,ground+h+.54,z-s*i+c*offset*.35,1.3,.67,.76,rotation,0x565b57])
      }
    }
  }
  // Карта 3200×1920. Привязка к основанию северо-западного угла №7, над ним квартира 4С.
  const px=5.8, tilt=Math.atan2(53,268)
  function site(X:number,Y:number) {
    const a=(X-1668)/px, b=(Y-940)/px
    return [a*Math.cos(tilt)+b*Math.sin(tilt)-.3, b*Math.cos(tilt)-a*Math.sin(tilt)-3.58]
  }
  // Отрезок по краю здания на уровне земли, глубина направлена вправо от отрезка.
  function footprint(x1:number,y1:number,x2:number,y2:number,depth:number,floors:number,paint:number) {
    const w=Math.hypot(x2-x1,y2-y1)
    const [x,z]=site((x1+x2-(y2-y1)*depth/w)/2,(y1+y2+(x2-x1)*depth/w)/2)
    house(x,z,w/px,depth/px,floors,tilt-Math.atan2(y2-y1,x2-x1),paint,true)
  }
  footprint(1738,451,1872,610,77,3,0xd9bfa4) // 9Б
  footprint(1464,739,1617,612,79,2,0xd9d6bf) // 7А
  footprint(1514,800,1563,759,55,2,0xd9d6bf)
  footprint(1618,714,1667,673,55,2,0xd9d6bf)
  footprint(1338,764,1474,924,81,2,0xd1a98a) // 5Б
  footprint(1520,970,1657,1135,81,3,0xc6b49d) // 5А
  footprint(1673,1125,1768,1237,118,5,0xc6b49d)
  footprint(1024,1028,1212,871,78,2,0xd5b9a2) // 5В
  footprint(1910,650,2044,809,81,3,0xd7c5b2) // 9А
  footprint(2025,826,2127,948,97,5,0xc5b7a4)
  footprint(2083,866,2247,730,80,5,0xc6bba9) // 9
  footprint(1806,380,1971,244,81,3,0xe6dac5) // 15
  footprint(2279,348,2419,513,81,3,0xc8baab) // 11
  footprint(2290,694,2458,553,82,3,0xd7d2c4)
  footprint(1402,439,953,813,154,5,0xa2aab0) // 40к40
  footprint(1268,309,1050,490,267,5,0xb4b7bb)
  footprint(1695,218,1531,354,255,4,0xafb6ba) // 40к44
  footprint(1023,1142,1220,1381,114,3,0xd1c3ae) // детский сад
  footprint(1304,1514,1415,1420,66,5,0xe1c5aa)
  footprint(1658,1475,1915,1260,110,5,0xddccbb)
  footprint(2312,923,2533,743,146,4,0xc6ced1)
  footprint(1583,510,1616,483,26,1,0xb7b1aa)
  const nearby=blocks.length
  const names=['9Б','7А','','','5Б','5А','','5В','9А','','9','15','11','11','40к40','','40к44','Детский сад','5','6','14']
  u.labels=names.flatMap((name,i)=>name ? [[blocks[i][0],blocks[i][2],name]] : [])
  u.labels.push([23,2.93,'7'],[4.9,.2,'4С'])
  const paints=[0xbcbfc1,0xe4d5c1,0xd1b59c,0xaf9b90,0xdfded4,0xc5cbd0]
  for(let row=0;row<5;row++){
    const radius=188+row*64
    for(let a=0;a<6.28;a+=58/radius){
      const dist=radius+rand()*36
      const x=Math.sin(a)*dist,z=Math.cos(a)*dist
      if(row===0 && z<-65 && x<20)continue
      house(x,z,19+rand()*23,12+rand()*6,Math.floor(3+rand()*(row?15:7)),rand()<.5 ? .89 : -.68,paints[Math.floor(rand()*paints.length)])
    }
  }
  const wallMat=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec2 coord;
      varying vec3 base,N,P;
      void main(){
        vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec2 count=vec2(abs(normal.x)>.5?size.z:size.x,size.y)/vec2(3.0,3.05);
        coord=uv*floor(count+.5);
        base=instanceColor; N=normalize(mat3(instanceMatrix)*normal);
        P=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:common+`
      varying vec2 coord;varying vec3 base,N,P;
      void main(){
        vec2 f=fract(coord);
        float id=hash(floor(coord)+base.xy);
        vec3 paint=base*(.79+.2*noise(coord*2.)+.08*id);
        if(f.y<.021 || f.x<.009)paint*=.68;
        float bay=mod(floor(coord.x),6.);
        if(bay==2.)paint*=.65;
        vec2 size=vec2(bay==2. ? .17 : .27,.28);
        vec2 edge=size-abs(f-vec2(.5,.53));
        bool pane=min(edge.x,edge.y)>.024 && abs(f.x-.45)>.015;
        if(min(edge.x,edge.y)>0.)paint=vec3(.75);
        if(pane){
          paint=mix(vec3(.045,.067,.084),vec3(.26,.35,.41),id);
          if(id>.65 && f.y>id-.32)paint=mix(paint,vec3(.68,.64,.56),.62);
          if(f.y>.72 || edge.x<.061)paint*=.55;
        }
        if(f.y>.18 && f.y<.25 && edge.x>-.025)paint*=.49;
        if(coord.y<.16)paint*=.4;
        float lit=max(0.,dot(N,sun));
        vec3 c=paint*(.032+day*.63+lit*day*vec3(.96,.79,.59));
        if(pane && id>.69)c+=vec3(1.,.65,.24)*(1.-day);
        if(N.y>.9)c=vec3(.31,.34,.32)*(.09+day);
        c=mix(c,horizon,1.-exp(-distance(cameraPosition,P)*.00158));
        gl_FragColor=vec4(c,1.);
      }`
  })
  const box=new T.BoxGeometry()
  function batch(list:Instance[],mat:T.Material,geo:T.BufferGeometry=box,cast=false) {
    const mesh=new T.InstancedMesh(geo,mat,list.length)
    const item=new T.Object3D()
    list.forEach(([x,y,z,w,h,d,rot,color],i)=>{
      item.position.set(x,y,z);item.scale.set(w,h,d);item.rotation.y=rot
      item.updateMatrix()
      mesh.setMatrixAt(i,item.matrix);mesh.setColorAt(i,new T.Color(color))
    })
    mesh.castShadow=cast
    scene.add(mesh)
  }
  // Дальние силуэты без точного обмера не должны создавать ложную тень в квартире.
  batch(blocks.filter(b=>b[8]),wallMat,box,true)
  batch(blocks.filter(b=>!b[8]),wallMat)
  const paving=new T.MeshLambertMaterial()
  const roofMat=new T.MeshLambertMaterial()
  batch(roofs,roofMat)
  const land=new T.Mesh(new T.PlaneGeometry(1400,1400),new T.MeshLambertMaterial())
  land.material.onBeforeCompile=shader=>{
    shader.fragmentShader=common+'\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      // Фиксируем рисунок травы в мировых координатах.
      vec2 p=(vec4(vViewPosition,0.)*viewMatrix).xz-cameraPosition.xz;
      diffuseColor.rgb*=.64+.37*noise(p*.15)+.2*noise(p*1.3)+.14*noise(p*8.);
    `)
  }
  land.rotation.x=-Math.PI/2;land.position.y=ground;scene.add(land)
  // Ниже квартиры продолжается фасад собственного дома, а не открытый участок земли.
  const podium:Instance[]=[[23,ground/2-.09,2.93,46.6,-ground-.18,12.85,0,0xb78361]]
  batch(podium,wallMat)
  const streets:Street[]=[]
  function road(points:[number,number][],width:number,cars=false) {
    const line=points.map(p=>site(...p))
    for(let i=1;i<line.length;i++){
      const [a,b]=line[i-1],[c,d]=line[i]
      const x=(a+c)/2,z=(b+d)/2,len=Math.hypot(c-a,d-b),yaw=Math.atan2(b-d,c-a)
      const walk=width<2.5
      streets.push([x,z,len,width,yaw])
      if(!walk)terrain.push([x,ground+.017,z,len+.6,.03,width+1.7,yaw,0xbab6ab])
      terrain.push([x,ground+(walk ? .023 : .061),z,len+.35,.034,width,yaw,walk?0xc2bcad:0x515860])
      for(let j=-len/2+3;j<len/2-3;j+=6) {
        const X=x+j*Math.cos(yaw),Z=z-j*Math.sin(yaw)
        if(width>7)terrain.push([X,ground+.09,Z,2.6,.017,.13,yaw,0xe2dfce])
        if(!cars || rand()>.43)continue
        const off=(width/2-1.14)*(rand()<.5?-1:1)
        const cx=X+off*Math.sin(yaw),cz=Z+off*Math.cos(yaw)
        const paint=[0xb7bcc0,0x354552,0xc9c7bc,0x87483a,0x2b2e35][Math.floor(rand()*5)]
        terrain.push([cx,ground+.54,cz,4.1,.88,1.82,yaw,paint],
          [cx,ground+1.14,cz,2.56,.43,1.65,yaw,0x2f3c46],[cx,ground+1.39,cz,1.98,.09,1.58,yaw,paint])
      }
    }
  }
  road([[1158,1810],[2640,591],[3210,127]],12,true) // Промышленная
  road([[2175,110],[3035,1150]],11,true) // Индустриальная
  road([[712,1188],[1778,265],[1980,110]],5.1,true)
  road([[827,1730],[1230,1448],[1315,1352],[1352,1324],[1462,1411]],6.3,true)
  road([[1230,1448],[1396,1687]],7,true)
  road([[1315,1352],[1424,1408],[1462,1411],[1513,1475]],3.6)
  road([[1334,930],[1306,955],[1064,1158]],3.4)
  road([[1210,781],[1334,930],[1531,1168]],3.8,true)
  road([[1546,474],[1580,517],[1578,554],[1410,696],[1544,864],[1732,714]],1.6)
  road([[1454,962],[1740,728],[1786,686],[1894,615]],1.7)
  road([[1576,993],[1715,872],[1795,810],[1821,817],[2052,1098]],3.6)
  road([[1731,349],[1949,600],[2110,804],[2229,703],[2394,569]],3.7,true)
  road([[1864,520],[2110,561],[2218,480]],1.8)
  road([[1454,962],[1363,1107],[1331,1230],[1352,1293]],1.8)
  road([[1306,955],[1376,1023],[1454,962]],1.7)
  road([[1744,344],[1838,276],[1972,155],[2045,182],[2243,476]],3.6)
  road([[1993,1149],[2030,1185]],3.8)
  road([[1632,1359],[1604,1329],[1520,1402]],2.2)
  road([[1649,872],[1603,825]],1.7)
  const crowns:Instance[]=[]
  function clear(x:number,z:number,r:number) {
    const hits=([a,b,length,width,angle]:Street)=>{
      const dx=x-a,dz=z-b,c=Math.cos(angle),s=Math.sin(angle)
      return Math.abs(dx*c-dz*s)<length/2+r && Math.abs(dx*s+dz*c)<width/2+r
    }
    return !obstacles.some(hits)
  }
  const obstacles=[...streets, ...[...blocks,...podium].map<Street>(([x,,z,w,,d,r])=>[x,z,w,d,r])]
  const planted:[number,number,number][]=[]
  function plant(x:number,z:number,h:number,pine=false) {
    // Сохраняем обзор 9Б и 5Б поверх деревьев со стороны десятого этажа.
    if(Math.abs(x-4)<10 && z<0 && z>-70)h=Math.min(h,24+z*.24)
    if(Math.abs(z)<11 && x<0 && x>-55)h=Math.min(h,22+x*.26)
    const bush=h<3, w=h*(bush ? .69 : pine ? .17 : .175)
    if(!clear(x,z,bush ? .75 : w*.58) || planted.some(([a,b,r])=>(x-a)**2+(z-b)**2<((w+r)*.66)**2))return
    planted.push([x,z,w])
    if(!bush){
      const trunk=h*(pine ? .28 : .56)
      terrain.push([x,ground+trunk/2,z,.018*h,trunk,.018*h,rand(),0x544739])
    }
    const palette=pine?[0x264e42,0x355946,0x395d49]:[0x749052,0x517436,0x4c7843,0x849d54,0x425f34,0x6a8545]
    const color=palette[Math.floor(rand()*palette.length)]
    trees.push([x,ground+h*.66,z,w,.31*h])
    // Неровные кроны собираются из перекрывающихся групп листвы в объёме.
    if(pine) {
      crowns.push([x,ground+h*.58,z,w*1.58,h*.49,2,0,color])
      return
    }
    const layers=bush?2:Math.hypot(x,z)>90?3:6
    for(let j=0;j<layers;j++){
      const a=j*2.4+x, t=j/(layers-1)
      const spread=bush ? .32 : Math.sin(t*2.8+.4)*.61
      const radius=w*(.67+rand()*.3)
      const level=bush ? .56 : .49+t*.36
      crowns.push([x+Math.cos(a)*w*spread,ground+h*level,z+Math.sin(a)*w*spread,
        radius,radius*(bush ? .63 : 1.05),1,rand()*6.28,color])
    }
  }
  // Группы в зелёных дворах, аллеи вдоль проездов и кустарник по краям газонов.
  for(const [a,b,w,d,yaw] of streets) {
    if(w<2)continue
    const row=rand()>.5?1:-1
    for(let i=-d/2;i<d/2;i+=6+rand()*3) {
      const s=row*(w/2+4+rand())
      plant(a+i*Math.cos(yaw)+s*Math.sin(yaw),b-i*Math.sin(yaw)+s*Math.cos(yaw),8+rand()*10,rand()<.23)
      for(let k=0;k<3;k++) {
        const f=s*.5+row*(w/4-.45)
        plant(a+(i+k)*Math.cos(yaw)+f*Math.sin(yaw),b-(i+k)*Math.sin(yaw)+f*Math.cos(yaw),.9+rand()*.85)
      }
    }
  }
  for(const [a,b,size,count] of [[1680,710,96,30],[1500,906,99,24],[1260,1110,155,42],[1975,436,170,51],[1602,810,85,14],[1774,790,90,20],[1350,700,90,14]]){
    for(let i=0;i<count;i++){
      const [x,z]=site(a+size*(rand()*2-1),b+size*(rand()*2-1))
      plant(x,z,9+rand()*12,rand()<.33)
    }
  }
  for(let i=0;i<980;i++){
    const a=rand()*6.28,r=12+rand()*198
    plant(Math.sin(a)*r,Math.cos(a)*r,6+rand()*15,rand()<.28)
  }
  // Атлас крон с полупрозрачными краями листвы и ярусами хвойных веток.
  const leaf=document.createElement('canvas')
  leaf.width=512;leaf.height=256
  const brush=leaf.getContext('2d')
  if(!brush)throw Error('Не удалось создать текстуру листвы')
  for(let i=0;i<210;i++){
    const a=rand()*Math.PI*2,r=103*Math.sqrt(rand())
    const x=128+r*Math.sin(a),y=128+r*Math.cos(a)
    const shade=65+rand()*80
    for(let j=0;j<68;j++){
      const b=rand()*6.28,d=rand()**.61*23
      const l=Math.floor(shade+rand()*89-Math.cos(b)*d*2)
      brush.fillStyle='rgb('+l+','+l+','+l+')'
      brush.beginPath()
      brush.ellipse(x+Math.sin(b)*d,y+Math.cos(b)*d,1+rand()*3,1+rand()*1.8,b,0,6.29)
      brush.fill()
    }
  }
  brush.fillStyle='#555';brush.fillRect(382,6,4,247)
  for(let i=0;i<360;i++){
    const y=213-i*.56, length=(y*.4+11)*(.38+.69*rand())
    const side=rand()<.5?-1:1, l=55+rand()*124
    for(let j=0;j<length;j+=.9){
      const b=Math.floor(l+rand()*65)
      brush.fillStyle='rgb('+b+','+b+','+b+')'
      brush.fillRect(384+side*j,y+j*.28-6*rand(),3,3+rand()*7)
    }
  }
  const leaves=new T.ShaderMaterial({
    uniforms:{...uniforms,foliage:{value:new T.CanvasTexture(leaf)},spring:{value:0}},
    vertexShader:`
      uniform vec3 sun; varying vec2 v, coords; varying vec3 base, center,lightDir; varying float pine;
      void main(){
        center=instanceMatrix[3].xyz;
        pine=step(1.5,length(instanceMatrix[2].xyz));
        vec3 nz=isOrthographic?vec3(0,1,0):normalize(vec3(4.,1.,0.)-center);
        vec3 nx=isOrthographic?vec3(1,0,0):normalize(cross(vec3(0,1,0),nz)),ny=cross(nz,nx);
        float w=length(instanceMatrix[0].xyz);
        vec3 p=center+position.x*nx*w+position.y*ny*(isOrthographic?w:instanceMatrix[1].y);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        lightDir=sun*mat3(nx,ny,nz);
        base=instanceColor; v=position.xy;
        vec2 rot=normalize(instanceMatrix[0].xz);
        coords=mix(mat2(rot.x,rot.y,-rot.y,rot.x)*v,v,isOrthographic?0.:pine);
      }`,
    fragmentShader:common+`
      uniform sampler2D foliage;
      uniform float spring;
      varying vec2 v,coords; varying vec3 base,center,lightDir; varying float pine;
      void main(){
        vec2 uv=vec2((coords.x+1.)*.25+(isOrthographic?0.:.5*pine),coords.y*.5+.5);
        vec4 leaf=texture2D(foliage,uv);
        if(leaf.a<.43 || abs(coords.y)>1. || abs(coords.x)>1.)discard;
        vec3 n=normalize(vec3(v,sqrt(max(.015,1.-dot(v,v)))));
        float detail=.25+leaf.r*1.24;
        float lit=max(.0,dot(lightDir,n));
        vec3 col=base*(.065+day*(.51+.93*lit))*detail*(.92+.29*n.y);
        col=mix(col,vec3(.35,.49,.09)*detail*day,spring*(1.-pine)*.58);
        col=mix(col,vec3(.46,.23,.052)*detail*day,autumn*(1.-pine)*.78);
        col=mix(col,mix(vec3(.18,.15,.13),base,pine)*detail*(.08+day*.68)+
            smoothstep(.22,1.12,n.y+leaf.r-.55)*day*vec3(.36,.39,.46),snow);
        float haze=isOrthographic?0.:1.-exp(-distance(center,cameraPosition)*.0014);
        gl_FragColor=vec4(mix(col,horizon,haze),1.);
      }`
  })
  leaves.addEventListener('dispose',()=>leaves.uniforms.foliage.value.dispose())
  batch(terrain,paving)
  batch(crowns,leaves,new T.PlaneGeometry(2,2))
  scene.fog=new T.FogExp2(0xc7d8ea,.0032)
  // Тени на земле отдельно от карты теней квартиры, чтобы сохранить точность на рамах.
  const mask=document.createElement('canvas')
  mask.width=mask.height=1024
  const ctx=mask.getContext('2d')
  if(!ctx)throw Error('Не удалось создать карту теней')
  const texture=new T.CanvasTexture(mask)
  const shade=new T.Mesh(new T.PlaneGeometry(256,256),
    new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,color:0x132239}))
  shade.rotation.x=-Math.PI/2
  shade.position.y=ground+.12
  scene.add(shade)
  u.season=month=>{
    const winter=month<2 || month===11
    u.snow.value=Number(winter)
    const spring=month>=2 && month<5
    u.autumn.value=month>=8 && month<=10 ? .8 : 0
    leaves.uniforms.spring.value=Number(spring)
    land.material.color.set(winter?0xb6bdc3:spring?0x64764a:u.autumn.value?0x78603a:0x52633c)
    roofMat.emissive.setScalar(winter ? .17*u.day.value : 0)
    const sun=u.sun.value
    shade.visible=sun.y>0
    if(!shade.visible)return
    shade.material.opacity=.55*Math.min(1,sun.y*8)
    const dx=-sun.x/Math.max(.05,sun.y), dz=-sun.z/Math.max(.05,sun.y)
    ctx.setTransform(4,0,0,4,512,512)
    ctx.clearRect(-128,-128,256,256)
    ctx.fillStyle='#fff'
    for(const [x,,z,w,h,d,r] of [...blocks.slice(0,nearby), ...podium]){
      const u=[Math.cos(r)*w/2,-Math.sin(r)*w/2],v=[Math.sin(r)*d/2,Math.cos(r)*d/2]
      const corners=[[1,1],[-1,1],[-1,-1],[1,-1]].map(([a,b])=>[x+a*u[0]+b*v[0],z+a*u[1]+b*v[1]])
      corners.forEach(([a,b],i)=>{
        const [c,e]=corners[(i+1)%4]
        ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,e)
        ctx.lineTo(c+dx*h,e+dz*h);ctx.lineTo(a+dx*h,b+dz*h);ctx.fill()
      })
    }
    for(const [x,y,z,w,h] of trees) {
      ctx.beginPath()
      ctx.ellipse(x+(y-ground)*dx,z+(y-ground)*dz,Math.hypot(w,h*Math.hypot(dx,dz)),w,Math.atan2(dz,dx),0,Math.PI*2)
      ctx.fill()
    }
    texture.needsUpdate=true
  }
  return u
}
