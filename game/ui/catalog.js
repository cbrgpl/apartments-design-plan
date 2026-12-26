'use strict'

function actionName(item,on){
  switch(item.type){
    case 'seat':return on?'Встать':'Сесть'
    case 'bed':return on?'Встать':'Прилечь'
    case 'water':return on?'Перекрыть воду':'Пустить воду'
    case 'screen':case 'device':case 'switch':return on?'Выключить':'Включить'
    case 'drawer':return on?'Задвинуть':'Выдвинуть'
    case 'rollout':return on?'Задвинуть':'Выкатить'
    default:return on?'Закрыть':'Открыть'
  }
}

// Проверяем реальным лучом, что из выбранной позиции видна именно нужная деталь.
function objectView(item,demo,fronts,grid,targets){
  const camera=new T.PerspectiveCamera(70,1,.24,450)
  const positions=fronts.anchors(item)
  if(!positions.length){
    const boxes=targets.filter(t=>t.id===item.id).map(t=>t.box)
    const size=([x,z,y,X,Z,Y])=>(X-x)*(Z-z)*(Y-y)
    for(const [x,z,y,X,Z,Y] of boxes.sort((a,b)=>size(b)-size(a))){
      positions.push(new T.Vector3((x+X)/2,(y+Y)/2,(z+Z)/2))
    }
  }
  const free=demo.clearance(item)
  const angle={'-z':Math.PI,'+z':0,'-x':-Math.PI/2,'+x':Math.PI/2}[item.unit.face]??0
  // В первую очередь ищем место перед фасадом с запасом для открывания.
  for(const available of new Set([p=>demo.roomAt(p)===item.unit.room && free(p),free,demo.can])){
    for(const at of positions.slice(0,6)){
      for(const range of [1300,900,1750,620,2200,390]){
        for(const turn of [0,.45,-.45,.85,-.85,1.3,-1.3,1.8,-1.8,2.3,-2.3,2.7,-2.7,Math.PI]){
          const x=at.x*cell-500+range*Math.sin(angle+turn)
          const z=at.z*cell-3800+range*Math.cos(angle+turn)
          if(!available({x,z}))continue
          camera.position.set((x+500)/cell,iy(1450),(z+3800)/cell)
          camera.lookAt(at)
          camera.updateMatrixWorld()
          if(fronts.pick(camera,grid,0,0,targets)?.id!==item.id)continue
          const d=at.clone().sub(camera.position)
          const path=demo.route(demo.person,{x,z})
          if(!path)continue
          let metres=0
          for(let i=1;i<path.length;i++)metres+=Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z)/1000
          return {x,z,yaw:Math.atan2(d.x,-d.z),tilt:Math.atan2(d.y,Math.hypot(d.x,d.z)),metres}
        }
      }
    }
  }
}

function objectCatalog(demo,focus,restore){
  const dialog=document.getElementById('catalog'),area=document.getElementById('area'),list=document.getElementById('objectList')
  for(const [id,name] of rooms)area.add(new Option(name,id))
  area.add(new Option('Вся квартира',0))
  const groups=[
    ['Свет и техника',['switch','device','screen','water']],
    ['Мебель',['seat','bed']],
    ['Выдвижные секции',['drawer','rollout']],
    ['Дверцы и створки',['door','slide','oven','dish','partition']]
  ]
  function fill(){
    const room=Number(area.value)
    list.replaceChildren()
    for(const [name,types] of groups){
      const items=demo.objects().filter(f=>(!room || f.room===room) && types.includes(f.type))
      if(!items.length)continue
      const title=document.createElement('h3')
      title.textContent=name
      list.append(title)
      for(const f of items){
        const b=document.createElement('button')
        b.dataset.object=f.id
        b.classList.toggle('active',f.active)
        b.textContent=f.label
        b.title='Показать · '+f.label
        const state=document.createElement('small')
        const toggle=['device','water','switch','screen'].includes(f.type)
        state.textContent=!room?roomName(f.room):toggle?(f.active?'Вкл':'Выкл'):
          types.includes('seat')?'':f.active?'Открыто':'Закрыто'
        b.append(state)
        b.insertAdjacentHTML('beforeend','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>')
        b.onclick=()=>{dialog.close();focus(f.id)}
        list.append(b)
      }
    }
    if(!list.childElementCount)list.textContent='В этом помещении нет управляемых предметов.'
    list.scrollTop=0
  }
  area.onchange=fill
  document.getElementById('restore').onclick=()=>{dialog.close();restore()}
  return room=>{
    area.value=String(room)
    fill()
    dialog.showModal()
    list.scrollTop=0
  }
}
