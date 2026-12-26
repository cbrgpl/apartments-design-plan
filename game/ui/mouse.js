'use strict'

// Захват начинается только после жеста игрока. Esc и потеря фокуса возвращают курсор.
function gameMouse(canvas,enabled,look,changed,refresh){
  const locked=()=>document.pointerLockElement===canvas
  let options={unadjustedMovement:true},request=null,drag=!canvas.requestPointerLock
  const samples=[]
  let rawTime=-Infinity
  function failed(){
    if(!request || locked())return
    request=null
    drag=true
    changed(false,true)
  }
  async function capture(){
    if(request || locked())return
    const session=request={}
    while(request===session){
      try{
        const result=canvas.requestPointerLock(options)
        if(!result)session.legacy=true
        else await result
        return
      }catch(error){
        if(request!==session)return
        if(options && error.name==='NotSupportedError'){
          options=undefined
          continue
        }
        failed()
        return
      }
    }
  }
  function release(){
    request=null
    samples.length=0
    drag=!canvas.requestPointerLock
    if(locked())document.exitPointerLock()
  }
  document.addEventListener('pointerlockerror',()=>{if(request?.legacy)failed()})
  document.addEventListener('pointerlockchange',()=>{
    samples.length=0
    rawTime=-Infinity
    if(locked() && (!request || !enabled() || !document.hasFocus()))return release()
    request=null
    changed(locked(),false)
  })
  // При Esc Chrome может прислать возврат курсора до снятия захвата.
  // Проверяем захват в момент отрисовки или действия и сохраняем порядок разворотов.
  function flush(){
    if(locked() && enabled()){
      for(const s of samples)look(s.movementX,s.movementY)
    }
    samples.length=0
  }
  document.addEventListener('pointerrawupdate',e=>{
    if(!locked() || !enabled() || e.pointerType!=='mouse')return
    const packet=e.getCoalescedEvents?.()
    if(!e.movementX && !e.movementY && !packet?.some(s=>s.movementX || s.movementY))return
    rawTime=e.timeStamp
    if(packet?.length>1)for(const s of packet)samples.push(s)
    else samples.push(e)
    refresh()
  })
  document.addEventListener('mousemove',e=>{
    if(!locked() || !enabled() || samples.length || e.timeStamp<=rawTime)return
    if(!e.movementX && !e.movementY)return
    look(e.movementX,e.movementY)
    refresh()
  })
  return {locked,capture,release,flush,get drag(){return drag}}
}
