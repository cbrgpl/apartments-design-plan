import * as T from 'three'
import type {VoxelProject} from './project'
import {roomFloor} from './blocks'
import {cell,width,depth,plane,ix,iy,iz,kindId} from './coordinates'
import type {voxelize} from './world'

// Для каждой открытой грани считаем свет один раз, выключатели меняют только его вклад.
export function litVoxels({grid,lights}:ReturnType<typeof voxelize>,inside:boolean,rooms:VoxelProject['rooms']){
  const axes=[[1,0,0],[0,1,0],[0,0,1]],steps=[1,plane,width]
  let count=0
  for(let n=0;n<grid.length;n++){
    if(!grid[n])continue
    for(const step of steps)count+=Number(!grid[n+step])+Number(!grid[n-step])
  }
  // На грань три текселя — цвет, затенение углов и доля управляемого света.
  const rows=Math.ceil(count/512)
  const data=new Uint8Array(1536*rows*4)
  const atlas=new T.DataTexture(data,1536,rows)
  atlas.needsUpdate=true
  const zone=new Uint8Array(plane)
  for(const [id,,,,polygon] of rooms){
    for(const [x,z,,X,Z] of roomFloor(polygon)){
      for(let j=iz(z);j<iz(Z);j++)zone.fill(id,j*width+ix(x),j*width+ix(X))
    }
  }
  // В контуре 5 отдельно управляем лентой под шкафами кухни.
  const off=new Float32Array(12)
  const sources=lights.map(lamp=>{
    const [x,,z,,red,,blue]=lamp
    const room=zone[z*width+x]
    const circuit=red<blue?0:room===4 && z>=iz(3400)?5:room
    return {lamp,circuit}
  })
  const geometry=new T.BufferGeometry()
  const vertices:number[]=[],normals:number[]=[],coords:number[]=[],indices:number[]=[]
  const material=new T.ShaderMaterial({
    uniforms:{inside:{value:inside},atlas:{value:atlas},screens:{value:new Float32Array(5)},off:{value:off},
      low:{value:new T.Vector3()},high:{value:new T.Vector3()}},
    vertexShader:`
      attribute vec3 strip;
      varying vec3 world,face,coord;
      void main(){
        world=position;
        face=normal;
        coord=strip;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform bool inside;
      uniform float screens[5];
      uniform vec3 low,high;
      uniform float off[12];
      uniform highp sampler2D atlas;
      varying vec3 world,face,coord;
      float rand(vec2 p){
        vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      vec3 outsideView(vec3 v){
        vec2 st=(abs(face.x)>.5?v.zy:v.xy)/max(.12,abs(dot(v,face)));
        vec3 sky=mix(vec3(.95,.51,.41),vec3(.28,.38,.64),clamp(st.y*1.7+.47,0.,1.));
        for(int j=0;j<3;j++){
          float i=float(j);
          vec2 p=st*vec2(2.8,21.)* (1.-.18*i)+vec2(i*1.7,i*3.);
          float tower=rand(vec2(floor(p.x),i));
          float h=floor(tower*11.)+1.-i*2.;
          if(floor(p.y)<h && fract(p.x)<.91){
            vec2 f=vec2(p.x*6.,p.y);
            float n=rand(floor(f));
            vec3 brick=vec3(.37,.33,.49)*(1.-i*.25)*(.81+.35*n);
            if(n>.58 && all(lessThan(abs(fract(f)-.5),vec2(.28,.32))))brick=n>.79? vec3(1.,.72,.39):vec3(.58,.73,.95);
            sky=brick;
          }
        }
        return sky;
      }
      void main(){
        int pixel=(int(coord.z+.5)+int(coord.x))*3;
        ivec2 at=ivec2(pixel%1536,pixel/1536);
        vec4 paint=texelFetch(atlas,at,0);
        vec4 ao4=texelFetch(atlas,at+ivec2(1,0),0);
        vec4 lamps=texelFetch(atlas,at+ivec2(2,0),0);
        vec2 local=vec2(fract(coord.x),coord.y);
        int tag=int(paint.a*255.+.5);
        float type=float(tag & 15);
        float dark=mix(off[tag>>4],off[5],lamps.a);
        vec3 v=normalize(world-cameraPosition);
        vec3 block=floor(world-face*.01);
        float noise=rand(block.xz+block.y*vec2(17.,7.));
        float fleck=rand(floor(local*4.)+block.xy+block.z*13.);
        vec3 col=paint.rgb*2.55*(1.-lamps.rgb*dark);
        float grade=.88+noise*.21+(fleck-.5)*.09;
        vec2 rim=min(local,1.-local);
        float edge=min(rim.x,rim.y);
        if(type<1.5){
          vec2 plank=vec2(block.x+floor(block.z/4.)*11.,block.z);
          grade*=.8+.28*rand(floor(plank/vec2(19.,4.)));
          if(mod(plank.x,19.)<.5&&local.y<.09||mod(plank.y,4.)<.5&&local.x>.91)grade*=.65;
        }else if(type<2.5){
          grade*=.83+.28*rand(vec2(block.x+block.z,floor(block.y/12.)));
          if(fleck>.83)grade*=1.16;
        }else if(type<3.5){
          col=outsideView(v)*vec3(.86,.91,1.2);
          grade=1.;
        }else if(type<4.5){
          col=mix(vec3(1.65,1.12,.62),vec3(.27,.23,.25),dark);
        }else if(type<5.5){
          grade*=.92+.13*rand(floor(block.xz/6.));
        }else if(type<6.5){
          col+=vec3(.055,.13,.24)*(.7+noise*.3);
        }else if(type>8.5){
          grade*=.85+.23*rand(vec2(floor((block.x+block.z)/4.),floor(block.y/2.)));
        }
        if(type>2.5 && type<3.5)grade*=.99;
        else grade*=mix(.78,1.,smoothstep(.0,.045,edge));
        float ao=mix(mix(ao4.x,ao4.y,local.x),mix(ao4.z,ao4.w,local.x),local.y);
        col*=grade*mix(.49,1.,ao);
        if(inside){
          col+=vec3(.18,.13,.27)*min(length(world-cameraPosition)/220.,1.);
          if(type<3.5 || type>4.5)col=col/(.95+.53*col);
        }
        if(type==6. && (tag>>4)<=4 && screens[min(4,tag>>4)]>.5){
          col=vec3(.062,.062,.095)*grade;
        }
        if(all(greaterThanEqual(block,low)) && all(lessThan(block,high)))col+=vec3(.105,.065,.025);
        gl_FragColor=vec4(col,1.);
      }`
  })
  material.addEventListener('dispose',()=>atlas.dispose())
  const unit=cell/1000
  let i=0
  function brightness(n:number,a:number,b:number){
    const left=grid[n+a]?1:0,right=grid[n+b]?1:0
    return left && right ? 0 : 1-(left+right+Number(!!grid[n+a+b]))*.31
  }
  function paint(n:number,px:number,py:number,pz:number,nx:number,ny:number,nz:number,h:number,k:number,adjacent:number){
    const base=i++*12
    const type=grid[n]>>>24
    const room=zone[adjacent%plane] || zone[n%plane]
    data[base+4]=brightness(adjacent,-h,-k)*255
    data[base+5]=brightness(adjacent,h,-k)*255
    data[base+6]=brightness(adjacent,-h,k)*255
    data[base+7]=brightness(adjacent,h,k)*255
    const ambient=inside ? .205 : .62
    let r=ambient*(.93+ny*.26),g=ambient*(.94+ny*.26),blue=ambient*(1.38+ny*.24)
    // Свет из окон, экранов и соседних комнат остаётся при выключении.
    let lr=0,lg=0,lb=0,work=0
    for(const {lamp,circuit} of sources){
      const dx=lamp[0]-px,dy=lamp[1]-py,dz=lamp[2]-pz
      const dot=dx*nx+dy*ny+dz*nz
      if(dot<=0)continue
      const d2=dx*dx+dy*dy+dz*dz
      if(d2>7500)continue
      let strength=lamp[3]*(dot/Math.sqrt(d2))/(.32+d2*unit*unit)
      if(strength<.02)continue
      const stepsToLight=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy),Math.abs(dz)))
      for(let j=1;j<stepsToLight-1;j++){
        const t=j/stepsToLight
        const p=grid[Math.floor(px+dx*t)+Math.floor(pz+dz*t)*width+Math.floor(py+dy*t)*plane]
        if(p && p>>>24!==kindId.light && p>>>24!==kindId.sky){strength*=.055;break}
      }
      strength*=inside ? .38 : .16; r+=strength*lamp[4];g+=strength*lamp[5];blue+=strength*lamp[6]
      if(circuit && (circuit===room || room===4 && circuit===5)){
        lr+=strength*lamp[4];lg+=strength*lamp[5];lb+=strength*lamp[6]
        if(circuit===5)work+=strength*lamp[4]
      }
    }
    const rgb=grid[n]
    data[base]=Math.min(255,(rgb>>16&255)*r/2.55)
    data[base+1]=Math.min(255,(rgb>>8&255)*g/2.55)
    data[base+2]=Math.min(255,(rgb&255)*blue/2.55)
    data[base+8]=255*lr/r
    data[base+9]=255*lg/g
    data[base+10]=255*lb/blue
    let circuit=room
    if(type===kindId.light){
      // Индикация техники и подсветка холодильника не зависят от общего света.
      if(room===4 && pz>=iz(3200))circuit=px>=ix(1650) && py>=iy(1450) && py<=iy(1550)?5:0
      if(room===3 && pz<=iz(-2500))circuit=0
    }else if(lr)data[base+11]=255*work/lr
    data[base+3]=circuit*16+type
  }
  // Одна полоса на непрерывный ряд открытых граней. Шейдер читает ячейки из атласа.
  function strip(n:number,axis:number,sign:number){
    const step=steps[axis]*sign
    if(grid[n+step])return
    const a=axis===0?2:0,b=3-axis-a,flip=axis===2?sign:-sign
    const h=steps[a],k=steps[b]*flip
    if(grid[n-h]&&!grid[n-h+step])return
    const normal=axes[axis],nx=normal[0]*sign,ny=normal[1]*sign,nz=normal[2]*sign
    const start=i
    const center=[n%width+.5+nx*.5,Math.floor(n/plane)+.5+ny*.5,Math.floor(n/width)%depth+.5+nz*.5]
    const u=axes[a],v=axes[b]
    for(let q=n;grid[q]&&!grid[q+step];q+=h){
      const j=i-start
      paint(q,center[0]+j*u[0],center[1],center[2]+j*u[2],nx,ny,nz,h,k,q+step)
    }
    const first=vertices.length/3
    for(const [s,t] of [[0,0],[i-start,0],[0,1],[i-start,1]]){
      for(let j=0;j<3;j++)vertices.push(center[j]+u[j]*(s-.5)+v[j]*flip*(t-.5))
      normals.push(nx,ny,nz)
      coords.push(s,t,start)
    }
    indices.push(first,first+1,first+2,first+2,first+1,first+3)
  }
  for(let n=0;n<grid.length;n++){
    if(!grid[n])continue
    for(let axis=0;axis<3;axis++){
      strip(n,axis,1)
      strip(n,axis,-1)
    }
  }
  if(i!==count)throw Error('Ошибка сборки воксельных граней')
  geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(vertices),3))
  geometry.setAttribute('normal',new T.BufferAttribute(new Float32Array(normals),3))
  geometry.setAttribute('strip',new T.BufferAttribute(new Float32Array(coords),3))
  geometry.setIndex(indices)
  const mesh=new T.Mesh(geometry,material)
  mesh.userData.faces=count
  mesh.userData.setLight=(id:string,on:boolean)=>{
    const circuit=id==='light-work'?5:Number(id.slice(6))
    off[circuit]=on?0:1
  }
  return mesh
}

export function eveningPass(){
  const target=new T.WebGLRenderTarget(1,1)
  const material=new T.ShaderMaterial({
    uniforms:{image:{value:target.texture}},
    vertexShader:`varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D image;
      varying vec2 coord;
      void main(){
        vec3 color=texture2D(image,coord).rgb;
        vec2 one=1./vec2(textureSize(image,0));
        vec3 halo=vec3(0.);
        for(int j=0;j<24;j++){
          float i=float(j),a=i*2.4,t=(i+1.)/24.;
          vec3 s=texture2D(image,coord+vec2(cos(a),sin(a))*one*(3.+t*t*42.)).rgb;
          halo+=s*smoothstep(.75,1.,s.r)*smoothstep(.34,.95,s.g)*(1.-.48*t);
        }
        vec2 p=coord-.5;
        color=(color+halo*.041*vec3(1.,.73,.39))*(1.05-.62*dot(p,p));
        gl_FragColor=vec4(color,1.);
      }`
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  quad.frustumCulled=false
  return {target,quad,camera:new T.OrthographicCamera(-1,1,1,-1,0,1)}
}
