// Переносим существующие элементы управления вместе с их обработчиками.
;(()=>{
  const direct=$('scenarios')
  if(direct&&revision!==6)return
  const source=direct||$('experiment')
  const quick=document.createElement('section')
  quick.id='quickFilters'
  $('height').before(quick)
  source.classList.add('quickSource')
  const modeButtons=direct?[$('daySofa'),$('twoSofa')]:[...source.querySelectorAll('[data-state]:not([data-state="old"])')]
  const title=document.createElement('div')
  title.className='quickTitle'
  title.innerHTML='<b>'+(direct?'Диван':modeButtons.length?'Сценарий':'Вид')+'</b>'
  const whole=$('whole')||document.createElement('button')
  whole.id='whole'
  whole.innerHTML=icon('fit')+'Весь план'
  whole.title='Показать всю квартиру на уровне мебели'
  whole.onclick=()=>{mode('pick');select(null);range(0,1350);fit()}
  title.append(whole)
  quick.append(title)
  if(modeButtons.length){
    const choices=document.createElement('div')
    choices.className='modes'
    choices.setAttribute('role','group')
    choices.setAttribute('aria-label',direct?'Положение дивана':'Сценарий')
    choices.append(...modeButtons)
    quick.append(choices)
  }
  if($('scenario'))quick.append($('scenario'))
  function toggle(button,label){
    button.classList.add('overlayToggle')
    button.innerHTML=label+'<span class="switch" aria-hidden="true"></span>'
    quick.append(button)
  }
  function group(name,symbol,...controls){
    const section=document.createElement('details')
    section.name='quickViews'
    section.innerHTML='<summary>'+icon(symbol)+name+'</summary>'
    const buttons=document.createElement('div')
    buttons.className='shortcuts'
    buttons.append(...controls.filter(Boolean))
    section.append(buttons)
    quick.append(section)
  }
  if(direct){
    toggle($('service'),'Открывание и доступ')
    $('nicheView').textContent='Шкаф у входа'
    group('Комнаты и зоны','logo',$('details06'),$('nicheView'),$('petViews'))
    $('face06').hidden=true
    group('Срезы кухни','layers',$('kitchen06'))
  }else{
    toggle($('check'),$('nodes')?'Путь от входа':'Размеры проходов')
    if($('access'))toggle($('access'),'Открывание дверец')
    if($('devices'))group('Кухня и техника','tech',$('zone'),$('nodes'),$('devices'))
    else quick.append($('zone'))
  }
  $('height').querySelector('.row').after($('ranges'))
  // На телефоне меню закрывается после перехода к зоне, как при выборе слоя.
  quick.addEventListener('click',e=>{
    if(e.target.closest('.shortcuts button, #whole, #zone, .modes button')){
      main.classList.remove('show')
    }
  })
})()
