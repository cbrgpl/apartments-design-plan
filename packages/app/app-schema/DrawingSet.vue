<script setup lang="ts">
import {computed,nextTick,onBeforeUnmount,onMounted,ref,shallowRef} from 'vue'
import {createPictures,type View,type Picture,type SceneNode} from '@apartments/viewer'
import type {ArchitecturalScene} from 'architectural-plan'
import {messages,revisionUrl,sheetHash,type Context,type Project} from './project'
import {configureFigure,figureLegend,sheetMetrics} from './studies'
import {headings,schedule} from './output'

const props=defineProps<{context:Context,data:Project,scene:ArchitecturalScene,hidden:string[],root?:string,room?:string,album?:boolean,sheet?:string}>()
const emit=defineEmits<{close:[],error:[cause:unknown]}>()
const {language,project,revision}=props.context
const sheetId=project.sheets.find(s=>s.slug&&s.slug===props.sheet)?.id??props.sheet
const {text}=language
const ui=messages(language.locale)
const book=ref<HTMLElement>(),buttons=ref<HTMLElement>()
const zoom=ref(1),ready=ref(false),printing=ref(false)
const unit=computed(()=>{
  const queue:SceneNode[]=[...props.scene.roots]
  for(const item of queue){
    if(item.id===(props.root??props.room))return item
    if(item.children)queue.push(...item.children)
  }
})
const title=computed(()=>props.album?ui.drawingSet:text(unit.value?.name??project.plan.name))
type Figure={title:string,src:string,width:number,height:number,scale:number,href?:string,legend?:string[]}
interface Page {title:string,figures?:Figure[],metrics?:string[],remarks?:string[],rows?:(string|number)[][]}
const pages=shallowRef<Page[]>([])
let stop=false
function resize(){zoom.value=Math.max(.12,Math.min(1,(innerWidth-32)/(420*96/25.4)))}
function key(e:KeyboardEvent){
  if(e.key==='Escape'){e.stopImmediatePropagation();emit('close')}
}
function print(){printing.value=true;try{window.print()}finally{printing.value=false}}
function changeSheet(id:string){
  if(!sheetId){
    const index=project.sheets.findIndex(s=>s.id===id)
    book.value?.children[Math.max(0,index)]?.scrollIntoView()
    return
  }
  const url=new URL(location.href)
  if(id)url.searchParams.set('sheet',id)
  else url.searchParams.delete('sheet')
  location.assign(url)
}
async function compose(){
  const renderer=createPictures()
  const frame=(scene:ArchitecturalScene,name:string,options:Picture):Figure=>({
    title:name,...renderer.picture(scene,{style:'diagram',...options})
  })
  try{
    if(props.album){
      const day=props.data.scene(false),night=props.data.scene(true)
      const sheets=project.sheets.filter(s=>!sheetId||sheetId===s.id)
      if(!sheets.length)throw new Error(ui.missing+' · '+props.sheet)
      for(const sheet of sheets){
        if(stop)return
        const w=Math.floor((386-(sheet.figures.length-1)*5)/sheet.figures.length)
        let metrics:string[]=[]
        const figures=sheet.figures.map(({title,target,view},i)=>{
          const scene=project.guides&&sheet.figures[i].study===project.guides.presentation.unfolded.study?night:day
          const options:Picture={root:target||undefined,focus:target?undefined:sheet.room,view:view as View,paper:[w,134],
            style:target&&view!=='top'?'materials':'diagram'}
          const guides=project.guides
          if(guides)options.prepare=e=>{
            if(!i)metrics=sheetMetrics(e,scene,guides,sheet.id,language.locale==='en')
            return configureFigure(e,scene,guides,sheet,i,language)
          }
          if(target&&view!=='iso'&&!sheet.figures[i].study&&!sheet.figures[i].dimensions)options.dimensions=true
          const link=revisionUrl(props.context,props.data.hash)
          link.hash=sheetHash(sheet,i)
          const legend=guides?figureLegend(guides,sheet.figures[i]).map(text):[]
          return {...frame(scene,text(title),options),href:link.href,legend}
        })
        pages.value=[...pages.value,{title:text(sheet.name),figures,metrics,remarks:sheet.notes.map(text)}]
        await new Promise(requestAnimationFrame)
      }
    }else{
      const {scene,root,room,hidden}=props
      if(root&&!unit.value)throw new Error(ui.missing)
      const details=root&&unit.value?unit.value.size.map(d=>d/10).join(' × ')+' '+ui.units:ui.unitNote
      const views:View[]=root?['iso','front','right','top']:['top','iso']
      const names:Record<string,string>={iso:ui.iso,front:ui.front,right:ui.right,top:ui.plan}
      for(const view of views){
        if(stop)return
        const figure=frame(scene,names[view],{root,focus:room,view,hidden,paper:[382,203],style:view==='iso'?'materials':root?'drawing':'diagram',
          cut:root?undefined:{axis:'z',min:0,max:13500},dimensions:!!root})
        const label=title.value+' · '+names[view]
        pages.value=[...pages.value,{title:label,figures:[figure],remarks:[details,ui.exampleOnly]}]
        await new Promise(requestAnimationFrame)
      }
      const rows=schedule(scene,root??room,hidden,text)
      for(let i=0;i<rows.length;i+=14)pages.value=[...pages.value,{title:title.value+' · '+ui.structure,rows:rows.slice(i,i+14)}]
    }
    await nextTick()
    await Promise.all(Array.from(book.value?.querySelectorAll('img')??[],img=>img.decode()))
    if(!stop)ready.value=true
  }finally{renderer.dispose()}
}
onMounted(()=>{
  resize()
  addEventListener('resize',resize)
  addEventListener('keydown',key,true)
  buttons.value?.querySelector('button')?.focus()
  void compose().catch(error=>{if(!stop){emit('error',error);emit('close')}})
})
onBeforeUnmount(()=>{
  stop=true
  removeEventListener('resize',resize)
  removeEventListener('keydown',key,true)
})
</script>

<template>
  <Teleport to="body">
    <section class="delivery" role="dialog" aria-modal="true" :aria-label="title" :data-ready="ready">
      <div ref="buttons" class="delivery-bar">
        <button @click="emit('close')">← {{ui.back}}</button>
        <select v-if="album&&project.page==='storage06'" :value="sheetId??''" :aria-label="ui.sheet" :disabled="!ready"
          @change="changeSheet(($event.target as HTMLSelectElement).value)">
          <option value="">{{ui.drawingSet}}</option>
          <option v-for="(s,i) in project.sheets" :key="s.id" :value="s.id">{{i+1}} · {{text(s.name)}}</option>
        </select>
        <strong v-else>{{title}}</strong>
        <span>{{ui.nominal}}</span>
        <button class="send-print" :disabled="!ready||printing" @click="print">{{ready?ui.savePdf:ui.loading}}</button>
      </div>
      <div ref="book" class="book" :style="{'--zoom':zoom}">
        <article v-for="(p,i) in pages" :key="i" class="paper">
          <header>
            <h1>{{p.title}}</h1>
            <div>{{ui.sheet}} {{String(i+1).padStart(2,'0')}} / {{pages.length}}<br>{{ui.approval}}</div>
          </header>
          <div v-if="p.figures" class="figures">
            <figure v-for="(figure,j) in p.figures" :key="j" :style="{width:figure.width+'mm'}">
              <figcaption>{{figure.title}} · 1:{{figure.scale}}</figcaption>
              <component :is="figure.href?'a':'div'" :href="figure.href" @click="figure.href&&project.page==='viewer'&&emit('close')">
                <img :src="figure.src" :alt="figure.title" :style="{width:figure.width+'mm',height:figure.height+'mm'}">
              </component>
              <ol v-if="figure.legend?.length"><li v-for="marker in figure.legend" :key="marker">{{marker}}</li></ol>
            </figure>
          </div>
          <div v-if="p.metrics?.length" class="metrics"><span v-for="value in p.metrics" :key="value">{{value}}</span></div>
          <div v-if="p.remarks" class="description" :class="{narrow:album}"><p v-for="(s,j) in p.remarks" :key="j">{{s}}</p></div>
          <table v-if="p.rows">
            <thead><tr><th v-for="key in headings(ui)" :key="key">{{key}}</th></tr></thead>
            <tbody>
              <tr v-for="(row,j) in p.rows" :key="j"><td v-for="(cell,k) in row" :key="k">{{cell}}</td></tr>
            </tbody>
          </table>
          <footer>
            <span>{{text(project.plan.name)}} · {{revision}} · {{ui.units}}<br>SHA-256 · {{data.hash.slice(0,16)}}</span>
            <div class="scale-reference">{{ui.calibration}} · 100 {{ui.units}}</div>
            <b>A3 · 420 × 297 {{ui.units}}</b>
          </footer>
        </article>
      </div>
    </section>
  </Teleport>
</template>

<style>
@page{size:A3 landscape;margin:0}
.delivery{position:fixed;inset:0;overflow:auto;z-index:20;background:#e0e8e6}
.delivery-bar{position:sticky;top:0;z-index:1;padding:12px 18px;background:white;border-bottom:1px solid #dce6e3;display:flex;align-items:center;gap:12px}
.delivery-bar span{margin-left:auto;color:#51696a}
.delivery-bar button,.delivery-bar select{background:white;border:1px solid #cedbd7;padding:8px 14px;border-radius:8px;min-height:40px}
.delivery-bar select{min-width:0;max-width:40vw;flex:1}
.delivery-bar button{flex:none}
.delivery-bar .send-print{background:#10695d;color:white;border-color:transparent}
.book{zoom:var(--zoom)}
.paper{box-sizing:border-box;width:420mm;height:297mm;display:flex;flex-direction:column;padding:12mm 15mm;gap:5mm;background:white;color:#172e34;font:11pt/1.38 system-ui,sans-serif;margin:16px auto;box-shadow:0 6px 20px #21453d24;break-inside:avoid;print-color-adjust:exact}
.paper header,.paper footer,.paper .figures{display:flex;align-items:center;justify-content:space-between;gap:4mm}
.paper header{border-bottom:.4mm solid #225e59;padding-bottom:3mm}
.paper h1{font-size:19pt}
.paper header div{text-align:right;font-size:10pt;color:#354b4a}
.paper .figures{justify-content:center;align-items:flex-start}
.paper figure{margin:0}
.paper figure a{display:block}
.paper figcaption{font-weight:650;font-size:11pt;min-height:7mm}
.paper img{display:block}
.paper .metrics{display:flex;flex-wrap:wrap;gap:1.4mm 6mm;font-size:10pt;color:#18554e;font-weight:600}
.paper .description{font-size:10.5pt;column-gap:7mm}
.paper .description.narrow{columns:3}
.paper p{margin:0 0 2mm;break-inside:avoid}
.paper table{border-collapse:collapse;width:100%;font-size:10pt}
.paper th,.paper td{padding:2.25mm;border-bottom:.22mm solid #c1d3cd;vertical-align:top;text-align:left}
.paper td:nth-child(n+4){text-align:right;font-variant-numeric:tabular-nums}
.paper th{white-space:nowrap;background:#ecf4f1}
.paper footer{margin-top:auto;border-top:.3mm solid #618480;padding-top:3mm;font-size:10pt}
.paper .scale-reference{width:100mm;border:solid #162f31;border-width:0 .3mm .3mm;text-align:center;padding:0 0 1mm}
@media screen{
  .paper{scroll-margin-top:calc(72px / var(--zoom))}
  .paper figure a:is(:hover,:focus-visible){outline:2px solid #10695d}
}
@media(width <= 800px){.delivery-bar strong,.delivery-bar span{display:none}.delivery-bar{justify-content:space-between;gap:6px;padding:8px}.delivery-bar button{padding:6px}}
@media print{
  body:has(.delivery)>:not(.delivery){display:none!important}
  body:has(.delivery),html:has(.delivery){height:auto;overflow:visible}
  .delivery{background:white;position:static;overflow:visible}
  .delivery-bar{display:none}
  .book{zoom:1}
  .paper{margin:0;box-shadow:none;break-after:page}
  .paper:last-child{break-after:auto}
}
</style>
