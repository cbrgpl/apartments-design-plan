'use strict'
const page=new URL(location.href)
if(page.searchParams.has('view')){
  const library=new URL('library.html',page)
  library.search=page.search
  library.hash=page.hash
  location.replace(library)
}
const latest=latestPlan('straight')
document.querySelector('.plans img').src='history/'+latest.commit+'.svg'
for(const link of document.querySelectorAll('a[href^="walk/"]')){
  if(page.protocol==='file:')link.href='../'+link.getAttribute('href')
  if(page.port==='8766' && ['localhost','127.0.0.1'].includes(page.hostname)){
    const target=new URL(link.href)
    target.port='8765'
    link.href=target
  }
}
function showLastPlan(){
  const resume=document.getElementById('resume')
  let id
  try{id=localStorage.getItem('4c.lastPlan')}catch{}
  const last=planCatalog.find(p=>p.commit===id || p.id===id)
  resume.hidden=!last
  if(!last)return
  resume.href=planURL(last)
  resume.querySelector('span').textContent='Продолжить · '+last.label
}
window.addEventListener('pageshow',showLastPlan)
window.addEventListener('storage',showLastPlan)
