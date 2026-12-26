'use strict'

function kitchenMenu({products,recipes,state,order,cook,collect,fee}){
  const dialog=document.createElement('dialog')
  dialog.id='kitchenMenu'
  dialog.setAttribute('aria-labelledby','kitchenTitle')
  dialog.innerHTML=`
    <div class="k-title"><h2 id="kitchenTitle">Кухня</h2>
      <strong></strong><button aria-label="Закрыть">×</button></div>
    <div class="k-tabs">
      <button data-tab="recipes">Рецепты</button>
      <button data-tab="shop">Доставка</button>
    </div>
    <div class="k-body"></div>
    <div class="k-status" role="status"></div>
    <div class="k-checkout" hidden>
      <span></span><button class="k-primary"></button>
    </div>`
  document.body.append(dialog)
  const body=dialog.querySelector('.k-body')
  const status=dialog.querySelector('.k-status')
  const checkout=dialog.querySelector('.k-checkout')
  const submit=checkout.querySelector('button')
  const price=n=>n.toLocaleString('ru-RU')+' ₽'
  const tabs=dialog.querySelectorAll('[data-tab]')
  let cart
  dialog.querySelector('.k-title button').onclick=()=>dialog.close()
  dialog.onkeydown=e=>e.stopPropagation()
  for(const tab of tabs)tab.onclick=()=>show(tab.dataset.tab)

  const bowl=['M1 7h14v3h-1v2h-2v2H4v-2H2v-2H1z','M1 7h14v2H1zM2 9h2v2H2zM4 11h2v2H4z']
  const icons={
    eggs:['M5 3h3v2h2v7H8v1H4v-1H2V6h1V4h2z','M5 3h2v2h1v5H7v1H3V6h1V4h1z','M10 5h2v1h1v2h1v5h-1v1H9v-1H8V8h1V6h1z'],
    veg:['M3 5h10v1h2v6h-2v2H4v-1H2v-2H1V7h2z','M4 4h3V2h2v2h4v1h-3v2H7V6H4z','M3 7h2v3H3z'],
    pasta:['M3 2h10v12H3z','M3 4h10v8H3z','M6 5h1v6H6zM9 5h1v6H9z'],
    oats:['M3 2h10v2h-1v2h2v8H2V6h2V4H3z','M3 2h10v1H3zM3 7h10v6H3z','M7 7h2v2H7zM5 9h2v2H5zM9 9h2v2H9zM7 11h2v2H7z'],
    milk:['M5 1h6v2h1v2h1v10H3V5h1V3h1z','M3 5h7v9H3zM5 3h6v1H5z','M5 1h6v2H5zM6 8h1v1h1v2H5V9h1z'],
    coffee:['M2 5h10v1h3v5h-3v2H3v-2H2z','M3 6h7v6H4v-2H3zM12 7h2v3h-2z','M4 1h1v3H4zM8 2h1v2H8zM3 6h7v2H3z'],
    pet:['M3 2h10v3h-1v2h2v7H2V7h2V5H3z','M3 3h10v1H3zM3 7h2v6H3z','M6 8h1v1H6zM8 7h1v1H8zM10 8h1v1h-1zM7 10h3v2H7z'],
    powder:['M4 4h6v1h3v2h1v7H2V7h2z','M4 8h6v5H4zM11 7h2v3h-2z','M4 1h6v3H4zM6 9h2v3H6z'],
    omelet:['M3 4h10v1h2v2h1v3h-2v2H2v-2H0V7h1V5h2z','M3 6h2V5h6v1h2v4H3z','M5 7h2V6h2v1h1v2H5zM11 8h1v1h-1z'],
    salad:[...bowl,'M2 5h3V3h3v2h2V4h3v3H2z','M4 5h2v2H4zM10 3h2v2h-2z'],
    porridge:[...bowl,'M2 6h2V5h3V4h4v1h2v2H2z','M5 4h2v2H5zM9 5h2v2H9z'],
    noodles:[...bowl,'M2 6h1V4h2V3h6v1h2v2h1v1H2zM4 7h1v3H4z','M5 4h2V3h3v2h2v1H7V5H5z']
  }
  function icon(id){
    const shapes=icons[id]||icons.oats
    const colors=id==='veg'?['ec5d42','83a84a','ffb78b']:id==='milk'||id==='powder'?
      ['82aed9','fff6dc','4971ae']:id==='pet'?['bd7541','efb85f','fff0c9']:
      ['c69576','fff1d1',id==='salad'?'a5ca65':id==='coffee'?'915647':'ffbd49','d85447']
    return '<svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">'+
      shapes.map((d,i)=>'<path d="'+d+'" fill="#'+colors[i]+'"/>').join('')+'</svg>'
  }
  function finish(result){
    if(result.ok)dialog.close()
    else status.textContent=result.reason
  }
  function show(tab){
    const {house,actions}=state()
    const {balance,groceries,delivery}=house
    dialog.querySelector('.k-title strong').textContent=price(balance)
    for(const b of tabs)b.setAttribute('aria-pressed',b.dataset.tab===tab)
    status.textContent=''
    checkout.hidden=tab!=='shop'
    body.replaceChildren()
    body.scrollTop=0
    const note=document.createElement('p')
    const grid=document.createElement('div')
    grid.className='k-grid'
    body.append(note,grid)
    if(tab==='recipes'){
      note.textContent=actions.cook||'Ингредиенты указаны в формате «есть дома / нужно на порцию».'
      for(const [id,recipe] of Object.entries(recipes)){
        const card=document.createElement('div')
        card.className='k-dish'
        card.innerHTML=icon(id==='pasta'?'noodles':id)+'<div><b></b><small></small></div><div class="k-ingredients"></div><button></button>'
        card.querySelector('b').textContent=recipe.label
        card.querySelector('small').textContent=recipe.minutes+' мин · Сытость +'+recipe.food
        const missing={}
        for(const [item,n] of Object.entries(recipe.ingredients)){
          const stock=groceries[item]||0
          const label=document.createElement('span')
          if(stock<n){
            label.className='k-missing'
            missing[item]=n-stock
          }
          label.textContent=products[item].label+' '+stock+'/'+n
          card.querySelector('.k-ingredients').append(label)
        }
        const btn=card.querySelector('button')
        if(Object.keys(missing).length){
          btn.dataset.buy=id
          btn.textContent=delivery?'Проверить заказ':'Купить недостающее'
          btn.onclick=()=>{
            if(!delivery)for(const [item,n] of Object.entries(missing))cart[item]=Math.max(cart[item]||0,n)
            show('shop')
            tabs[1].focus()
          }
        }else{
          btn.dataset.cook=id
          btn.className='k-primary'
          btn.textContent='Приготовить'
          btn.disabled=!!actions.cook
          btn.onclick=()=>finish(cook(id))
        }
        btn.setAttribute('aria-label',btn.textContent+' · '+recipe.label)
        grid.append(card)
      }
      return
    }
    const total=checkout.querySelector('span')
    const waiting=delivery && delivery.remaining>0
    if(delivery){
      note.textContent=waiting?'Курьер будет у двери через '+Math.ceil(delivery.remaining/60)+' мин.':'Пакет с покупками ждёт у входной двери.'
      total.textContent='Оплачено '+price(delivery.cost)
      submit.id='collectOrder'
      submit.disabled=!waiting && !!actions.collect
      submit.textContent=waiting?'Вернуться в игру':'Забрать заказ'
      submit.onclick=()=>waiting?dialog.close():finish(collect())
      if(submit.disabled)status.textContent=actions.collect
    }else{
      note.textContent='Доставим за 25 игровых минут. Цены указаны за единицу.'
      submit.id='placeOrder'
      submit.onclick=()=>finish(order({...cart}))
    }
    function sum(){
      const cost=Object.entries(cart).reduce((amount,[id,n])=>amount+products[id].price*n,0)
      const charge=cost?cost+fee:0
      total.textContent=cost?'Товары '+price(cost)+' · Доставка '+price(fee):'Корзина пуста'
      status.textContent=charge>balance?'Не хватает '+price(charge-balance):''
      submit.disabled=!cost || charge>balance
      submit.textContent=cost?'Заказать · '+price(charge):'Заказать'
    }
    for(const [id,product] of Object.entries(products)){
      if(delivery && !delivery.cart[id])continue
      const row=document.createElement('div')
      row.className='k-item'
      row.innerHTML=icon(id)+'<div><b></b><small></small></div>'
      row.querySelector('b').textContent=product.label
      row.querySelector('small').textContent=price(product.price)+' · Дома '+(groceries[id]||0)
      if(delivery){
        const amount=document.createElement('strong')
        amount.textContent='× '+delivery.cart[id]
        row.append(amount)
      }else{
        const minus=document.createElement('button'),plus=document.createElement('button')
        const qty=document.createElement('b')
        function select(n){
          if(n)cart[id]=n
          else delete cart[id]
          qty.textContent=n
          minus.disabled=!n
          plus.disabled=n>=20
          row.classList.toggle('k-selected',n>0)
        }
        minus.dataset.minus=id
        plus.dataset.plus=id
        minus.textContent='−'
        plus.textContent='+'
        minus.setAttribute('aria-label','Убрать · '+product.label)
        plus.setAttribute('aria-label','Добавить · '+product.label)
        minus.onclick=()=>{select(cart[id]-1);sum()}
        plus.onclick=()=>{select((cart[id]||0)+1);sum()}
        row.append(minus,qty,plus)
        select(cart[id]||0)
      }
      grid.append(row)
    }
    if(!delivery)sum()
  }
  return function open(tab){
    cart={}
    show(tab)
    dialog.showModal()
    dialog.querySelector('[aria-pressed=true]').focus()
    body.scrollTop=0
  }
}
