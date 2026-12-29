const loaded=new Map()
export function loadProduct(key){
  if(!loaded.has(key)){
    loaded.set(key,fetch(new URL('./modules/products/'+encodeURIComponent(key)+'.json',import.meta.url),{cache:'no-cache'}).then(response=>{
      if(!response.ok)throw Error('Не найдена модель '+key)
      return response.json()
    }).catch(error=>{loaded.delete(key);throw error}))
  }
  return loaded.get(key)
}
