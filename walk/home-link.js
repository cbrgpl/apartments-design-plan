'use strict'
{
  const link=document.getElementById('home')
  if(document.getElementById('snapshot'))link.hidden=true
  else if(location.protocol==='file:')link.href='../plan/index.html'
  else if(location.port==='8765' && ['localhost','127.0.0.1'].includes(location.hostname)){
    const from=document.referrer && new URL(document.referrer)
    if(from && from.hostname===location.hostname && from.port==='8766')link.href=from.origin+'/'
  }
}
