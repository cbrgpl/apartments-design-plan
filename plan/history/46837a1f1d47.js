// Переносим существующие элементы управления вместе с их обработчиками.
;(()=>{
  const direct=$('scenarios')
  if(direct&&revision!==6)return
  const source=direct||$('experiment')
  const filters=document.createElement('div')
  filters.id='quickFilters'
  const quick=document.createElement('section')
  filters.append(quick)
  $('height').before(filters)
  source.classList.add('quickSource')
  const modeButtons=direct?[$('daySofa'),$('twoSofa')]:[...source.querySelectorAll('[data-state]:not([data-state="old"])')]
  const title=document.createElement('div')
  title.className='quickTitle'
  title.innerHTML='<b>'+(direct?'Переключатели':modeButtons.length?'Сценарий':'Вид')+'</b>'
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
    if(direct){
      const sofa=document.createElement('div')
      sofa.className='sofaRow'
      sofa.innerHTML=icon('furn')+'Диван'
      sofa.append(choices)
      quick.append(sofa)
    }else quick.append(choices)
  }
  if($('scenario'))quick.append($('scenario'))
  function toggle(button,label){
    button.classList.add('overlayToggle')
    button.innerHTML=label+'<span class="switch" aria-hidden="true"></span>'
    quick.append(button)
  }
  function group(parent,name,symbol,...controls){
    const section=document.createElement('details')
    section.innerHTML='<summary>'+(symbol?icon(symbol):'')+name+'</summary>'
    const buttons=document.createElement('div')
    buttons.className='shortcuts'
    buttons.append(...controls.filter(Boolean))
    section.append(buttons)
    parent.append(section)
  }
  if(direct){
    $('face06').hidden=true
    group(quick,'Срезы кухни','layers',$('kitchen06'))
    toggle($('service'),icon('open')+'Открывание и доступ')
    $('nicheView').textContent='Шкаф у входа'
    group(filters,'Комнаты и зоны',null,$('details06'),$('nicheView'),$('petViews'))
  }else{
    toggle($('check'),$('nodes')?'Путь от входа':'Размеры проходов')
    if($('access'))toggle($('access'),'Открывание дверец')
    if($('devices'))group(quick,'Кухня и техника','tech',$('zone'),$('nodes'),$('devices'))
    else quick.append($('zone'))
  }
  $('height').querySelector('.row').after($('ranges'))
  // На телефоне меню закрывается после перехода к зоне, как при выборе слоя.
  filters.addEventListener('click',e=>{
    if(e.target.closest('.shortcuts button, #whole, #zone, .modes button')){
      main.classList.remove('show')
    }
  })
})()
