import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { buildFastenings, mechanismScene } from './fastenings.js'
import { drawingMarkup, mm } from './drawing.js'
import { assemblySteps, sequence, poseStep, openingParts } from './assembly.js'
import { inspect } from './parametric/resolve.js'
import catalog from './parametric/catalog-v1.json' with {type:'json'}

const methodNames=new Map(Object.values(catalog.fastenings).map(m=>[m.number,m.name]))

function leafIds(item) {
  const leaves=new Set()
  function visit(n) {
    if(n.children) n.children.forEach(visit)
    else leaves.add(n.id)
  }
  visit(item)
  return leaves
}

export function buildAssembly(model) {
  const nodes = inspect(model)
  const [w,d,h] = nodes.get(model.root.id).size
  const group = new T.Group()
  const spread = new T.Vector3(1,1,1)
  const colors = {sage:0x75a69a,linen:0xd8ccb9,graphite:0x465465,white:0xf5f2e9, oak:0xd6a36b, steel:0x82969b, clear:0xb0dede}
  const materials = new Map()
  const lines = new T.LineBasicMaterial({color:0x283c41, transparent:true, opacity:0.72})
  for (const [id, {origin, size, texture, kind, number, shape, name}] of nodes) {
    if (kind === 'module') continue
    if (!materials.has(texture)) materials.set(texture, new T.MeshLambertMaterial({
      color:colors[texture], transparent:texture==='clear', opacity:texture==='clear'?0.45:1,
      polygonOffset:true, polygonOffsetFactor:1, polygonOffsetUnits:1
    }))
    const [x,y,z] = origin, [a,b,c] = size
    const geometry = shape==='cylinder'?new T.CylinderGeometry(.5,.5,1,32).scale(a,c,b):
      shape==='ellipsoid'?new T.SphereGeometry(.5,32,20).scale(a,c,b):new T.BoxGeometry(a,c,b)
    // Сечение, расчёт хода и выноски используют наружный габарит любой формы.
    if(shape)Object.assign(geometry.parameters,{width:a,height:c,depth:b})
    const mesh = new T.Mesh(geometry, materials.get(texture))
    mesh.name = id
    mesh.userData.kind=kind
    mesh.userData.number=number
    mesh.userData.label=name
    mesh.add(new T.LineSegments(new T.EdgesGeometry(geometry), lines))
    mesh.position.set(x+(a-w)/2,z+(c-h)/2,(d-b)/2-y)
    mesh.userData.closed = mesh.position.clone()
    group.add(mesh)
  }
  const hardware = buildFastenings(model,nodes,group)
  hardware.group.visible = false
  function branch(item) {
    const {size,origin}=nodes.get(item.id)
    const [x,y,z]=origin
    const center=[x+(size[0]-w)/2,z+(size[2]-h)/2,(d-size[1])/2-y]
    const leaves=leafIds(item)
    const parts=group.children.filter(mesh=>leaves.has(mesh.name))
    const links=hardware.group.children.filter(link=>{
      const {partRef,supportRef}=link.userData
      return [partRef,supportRef].some(id=>id===item.id || leaves.has(id)) ||
        link.children.some(piece=>leaves.has(piece.userData.mesh?.name))
    })
    return {item,size,center,parts,links}
  }
  return {
    branch,
    group, nodes, spread, fastenings:hardware.group, size:[w,d,h],
    explode(fraction) {
      if (!Number.isFinite(fraction) || fraction<0 || fraction>1) throw new RangeError('Разнесение от 0 до 1')
      // Сохраняем порядок центров по каждой оси, чтобы детали не проходили друг сквозь друга.
      spread.set(1+0.7*fraction,1+0.5*fraction,1+1.8*fraction)
      for (const part of group.children) part.position.copy(part.userData.closed).multiply(spread)
      hardware.update()
    },
    dispose() {
      hardware.dispose()
      group.traverse(o => o.geometry?.dispose())
      for (const material of materials.values()) material.dispose()
      lines.dispose()
    }
  }
}

export function mountViewer(host, model, {steps,fasteningId,onBack,drawing:initialDrawing=false,partId,floorOffset=0,initialProgress=0,onProgress}={}) {
  if(fasteningId && !model.fastenings.some(f=>f.id===fasteningId)) throw new RangeError('Нет крепления '+fasteningId)
  const recipe=assemblySteps(model,steps)
  const assembly = buildAssembly(model)
  const renderer = new T.WebGLRenderer({antialias:true, alpha:true})
  const canvas = renderer.domElement
  const wrap = document.createElement('div')
  wrap.style.cssText = 'height:100%;width:100%'
  const ui = wrap.attachShadow({mode:'open'})
  ui.innerHTML = `
    <style>
      *{box-sizing:border-box}
      section{height:100%;position:relative;overflow:hidden;color:#203639;font:14px system-ui,sans-serif;
        background:radial-gradient(#b6c7c685 .8px,transparent 1px) center/22px 22px,#f4f7f6;container-type:size}
      canvas{display:block;width:100%;height:100%;cursor:grab;outline-offset:-3px}
      canvas:active{cursor:grabbing}
      canvas:focus:not(:focus-visible){outline:none}
      section.paper{background:white}
      .paper #content,#drawingTools{grid-template-columns:minmax(0,1fr)}
      .paper header>div{min-width:0;max-width:100%}
      .paper h2{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .paper header small{overflow-wrap:anywhere}
      .paper canvas{outline:1px solid #a4b1b5;outline-offset:-5px}
      .handle{position:absolute;transform:translate(-50%,-50%);width:18px;min-height:18px;padding:0;pointer-events:none;opacity:0}
      .handle:focus-visible{opacity:1}
      @media(any-pointer:coarse){.handle{opacity:1}}
      .handle:after{content:'';width:5px;height:5px;background:#125f56dd;border:1px solid white;border-radius:50%;box-shadow:0 1px 3px #173b3566}
      .handle[aria-pressed=true]{background:none}
      .handle[aria-pressed=true]:after{background:#fff;border-color:#12685e}
      #shut{position:absolute;bottom:calc(100% + 7px);right:0;background:white;color:#165f58;font-size:13px;min-height:36px}
      #mark{position:absolute;pointer-events:none;background:#173738;color:white;padding:6px 10px;border-radius:7px;max-width:80%;overflow-wrap:anywhere;font-size:13px}
      #sheet{pointer-events:none;position:absolute;left:0;top:0;color:#172b34;stroke:currentColor;fill:none;stroke-width:.9}
      #sheet text{font:500 14px system-ui;fill:currentColor;stroke:white;stroke-width:3;paint-order:stroke;text-anchor:middle;dominant-baseline:central}
      #sheet .callout,#sheet .slicePart{pointer-events:all;cursor:pointer}
      #sheet .muted{opacity:.28}
      #sheet .leader.active{stroke:#007d67;stroke-width:2}
      #sheet .active circle{fill:#007d67;r:3px}
      #sheet .callout.active rect{fill:#08665b;stroke:#064c45}
      #sheet .slicePart.active{fill:#7dd7bf;stroke:#045f51}
      #sheet .callout:hover rect,#sheet .callout:focus rect{stroke:#075f59;stroke-width:2}
      #sheet .leader{stroke:#39817b;stroke-width:1}
      #sheet .leader circle{fill:#075f59;stroke:white;stroke-width:.6}
      #sheet .callout rect{fill:#f5fbfa;stroke:#9cc5bc}
      #sheet .callout text{stroke:none;font-family:monospace}
      #sheet .callout text.position{font:600 12px monospace;fill:#075f59}
      #sheet .callout.active text{fill:white}
      #sheet.section{background:white}
      #sheet.section text{font-size:13px}
      #drawingTools{display:grid;gap:3px}
      #filter{margin-left:auto;background:#e5efed;min-height:36px}
      .measurements{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:2px 8px}
      .elevation{color:#126357;font:600 12px/1.4 system-ui;white-space:nowrap;font-variant-numeric:tabular-nums}
      #partPanel{display:grid;gap:5px;overflow-wrap:anywhere}
      #partPanel button,#done{background:#165f58;color:white}
      dialog{color:inherit;border:none;border-radius:15px;padding:12px;width:min(440px,94vw);max-height:86dvh}
      dialog::backdrop{background:#142b3180}
      #list{margin:6px 0;overflow:auto;max-height:calc(86dvh - 124px)}
      #list label{min-height:44px;gap:10px;border-top:1px solid #d8e1df;overflow-wrap:anywhere}
      #list input{flex:none}
      #list small{display:block}
      #parent{width:44px;font-size:20px}
      #title + #parent{display:block;width:auto;max-width:55%;font-size:14px;overflow:hidden;text-overflow:ellipsis}
      #drawingTools .row{justify-content:space-between;gap:4px;flex-wrap:wrap}
      @container(max-width:460px) or (max-height:540px){#drawingTools .row label{font-size:12px;gap:4px}}
      #drawingTools label{min-height:34px}
      #drawingTools small{font-size:12px;line-height:1.4;overflow-wrap:anywhere}
      #drawingTools output{white-space:nowrap}
      #drawingTools input[type=range]{height:32px}
      .paper #content{max-height:calc(100cqh - 245px)}
      @container(max-height:540px) and (min-width:560px){.paper #content{max-height:calc(100cqh - 82px)}}
      header,nav,label,button,.row{display:flex;align-items:center}
      header{position:absolute;inset:12px 0 auto;flex-direction:column;gap:9px;text-align:center;pointer-events:none}
      h2{font-size:clamp(17px,3cqw,25px);letter-spacing:-.035em;margin:0 0 4px;line-height:1.1}
      small{font-size:13px;color:#526869;font-variant-numeric:tabular-nums}
      .card{background:white;border:1px solid #d8e1df;box-shadow:0 4px 16px #17393210;border-radius:16px;pointer-events:auto}
      button{border:0;background:transparent;font:inherit;font-weight:550;justify-content:center;color:inherit;
        padding:0 10px;min-height:44px;border-radius:11px;cursor:pointer;gap:6px;white-space:nowrap}
      button:hover{background:#eef4f3}
      button[aria-pressed=true],#copy{background:#165f58;color:white}
      #reset{font-size:21px;width:44px}
      footer{position:absolute;left:50%;transform:translateX(-50%);bottom:max(8px,env(safe-area-inset-bottom));
        width:min(460px,100% - 16px);display:grid;gap:8px}
      .bar{position:relative;padding:6px;gap:4px;justify-content:space-between}
      .bar>button{padding:0 6px;gap:4px}
      canvas,#sheet,button,label,select,input,output{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
      #panPad{display:none;grid-template-columns:repeat(2,44px);position:absolute;right:8px;transform:translateY(-50%);padding:3px}
      #panPad button{width:44px;font-size:24px;color:#165f58}
      #panPad button:active{background:#e5efed}
      #panPad button,#spread{touch-action:none}
      @media(pointer:coarse){#panPad{display:grid}}
      @container(max-width:680px){#panPad{display:grid}}
      @container(min-height:541px) or ((min-width:560px) and (max-width:660px)){
        #panPad{grid-template-columns:44px}
        #panPad button:nth-child(3){border-top:1px solid #d8e1df;border-radius:0}
      }
      #spread{cursor:ew-resize;color:#165f58}
      #spread b{font:inherit;font-variant-numeric:tabular-nums;min-width:38px}
      #spreadPanel{position:absolute;bottom:calc(100% + 6px);inset-inline:0;padding:6px 12px}
      @container(max-width:459px){#spread span{display:none}}
      @container(max-width:374px){.bar>button .arrow{display:none}}
      @container(max-width:339px){#lens svg,#angle svg{display:none}}
      #angle,#lens{touch-action:manipulation;background:#e5efed;color:#165f58}
      :is(#angle,#lens,#spread)[aria-expanded=true],#lens.active{background:#165f58;color:white}
      button[aria-expanded=true] .arrow{transform:rotate(180deg)}
      #views{bottom:calc(100% + 6px);right:0;width:160px}
      #choices{bottom:calc(100% + 6px);left:0;width:190px}
      .options{position:absolute;padding:5px;max-height:65cqh;overflow:auto}
      .options button{width:100%;justify-content:flex-start}
      .options button[aria-pressed=true]:after{content:'✓';margin-left:auto}
      .scale{gap:6px;flex:1;min-width:0;color:#165f58;font-weight:550}
      output{min-width:39px;text-align:right;font-variant-numeric:tabular-nums;font-size:13px}
      input{accent-color:#165f58;cursor:pointer;margin:0}
      input[type=range]{width:100%;min-width:0;height:44px}
      #content{display:grid;padding:5px 10px 10px;gap:6px;overflow:auto;max-height:calc(100cqh - 320px)}
      .row{gap:8px;justify-content:space-between}
      .row label{gap:6px;min-height:42px;font-size:13px}
      input[type=checkbox]{width:18px;height:18px}
      #close{width:44px;margin-right:-7px;font-size:22px}
      select{font:inherit;color:inherit;padding:6px;border:1px solid #bdcfcc;border-radius:9px;background:white;min-width:0;width:100%;height:44px}
      #stages{display:grid;gap:6px}
      #stages small{min-height:18px}
      #stages button{flex:1;background:#e5efed;padding:0 6px}
      #stages button:disabled{opacity:.45;cursor:default}
      #stages #play{background:#165f58;color:white}
      #stepLabel{display:block;font-size:12px}
      #stepLabel input{height:30px}
      #stepLabel output{float:right}
      #ids{display:grid;gap:6px;min-width:0}
      #message{line-height:1.3;text-align:center}
      #clear,#parent{background:#e5efed}
      #copy{flex:1}
      #ids button:disabled{opacity:.5;cursor:default}
      textarea{width:100%;height:46px;resize:none;border:1px solid #bdcfcc;border-radius:8px;padding:5px 9px;font:13px/17px monospace;color:#174c4a}
      .note{color:#42595a;font-size:13px;line-height:1.4}
      #detail{display:grid;gap:6px;padding:6px 12px 12px;max-height:calc(100cqh - 275px);overflow:auto}
      #detail .row{justify-content:flex-start}
      #back{background:#e5efed;color:#165f58;padding:0 9px}
      #detail strong{font-size:15px;line-height:1.2}
      #detail small{color:#8c4813;overflow-wrap:anywhere}
      #detail p{margin:0;line-height:1.4;font-size:13px}
      #detail.active{border-color:#539d93}
      #progressLabel{display:block;font-size:12px}
      #progressLabel input{height:30px}
      #progressLabel output{float:right}
      #static{flex:1;text-align:center}
      section:has(#detail:not([hidden])) header>div{display:none}
      section:has(#detail:not([hidden])) header{justify-content:center}
      aside{display:none;position:absolute;bottom:26px;left:28px;color:#536967;font-size:13px;line-height:1.65;pointer-events:none}
      [hidden]{display:none!important}
      @container(min-width:681px){header{inset:22px 24px auto;flex-direction:row;justify-content:space-between;text-align:left}footer{bottom:18px}}
      @container(min-width:960px) and (min-height:501px){aside{display:block}}
      @container(max-width:680px) and (max-height:700px){
        section:has(#lens.active) header>div{display:none}
      }
      @container(max-height:540px){
        header{inset:5px 0 auto;justify-content:center}header>div{display:none}
        #content{max-height:calc(100cqh - 238px)}
      }
      @container(max-height:540px) and (min-width:560px){
        #panPad{right:318px}
        canvas{width:calc(100% - 310px)}
        header{right:310px}
        footer{width:300px;left:auto;right:6px;bottom:8px;transform:none;gap:6px}
        #spread span,#angle svg,#lens svg{display:none}
        #content,#detail{max-height:calc(100cqh - 80px)}
      }
    </style>
    <section>
      <svg id="sheet" role="img" hidden></svg>
      <div id="handles"></div>
      <div id="mark" hidden></div>
      <header>
        <div><h2></h2><small></small></div>
      </header>
      <div id="panPad" class="card" role="group" aria-label="Перемещение камеры">
        <button type="button" aria-label="Камера вверх" data-pan="KeyW">↑</button>
        <button type="button" aria-label="Камера вниз" data-pan="KeyS">↓</button>
        <button type="button" aria-label="Камера влево" data-pan="KeyA">←</button>
        <button type="button" aria-label="Камера вправо" data-pan="KeyD">→</button>
      </div>
      <aside>Перетащите для поворота<br>Колесо или щипок для масштаба<br>W A S D · перемещение камеры</aside>
      <dialog aria-label="Видимость подписей">
        <div class="row"><strong>Подписи деталей</strong><button id="done">Готово</button></div>
        <div class="row"><button id="all">Показать все</button><button id="none">Скрыть все</button></div>
        <div id="list"></div>
      </dialog>
      <footer>
        <div class="card" id="content" hidden>
          <div class="row">
            <strong id="title"></strong>
            <label id="linkFilter"><input type="checkbox">Показать связи</label>
            <button id="filter" hidden>Фильтр</button>
            <button id="close" type="button" aria-label="Закрыть линзу">×</button>
          </div>
          <div class="row">
            <button id="parent" type="button" hidden aria-label="К родительской сборке" title="К родительской сборке">↑</button>
            <select aria-label="Выбрать соединение"></select>
          </div>
          <div hidden id="partPanel">
            <div class="measurements"><small></small><b class="elevation" aria-live="polite"></b></div>
            <div class="row">
              <label><input type="checkbox" id="partMark"><span>Подпись</span></label>
              <button id="enter">Перейти →</button>
            </div>
          </div>
          <div hidden id="drawingTools">
            <div class="measurements"><small></small><b class="elevation" aria-live="polite"></b></div>
            <div class="row">
              <label><input type="checkbox" id="dims" checked>Размеры</label>
              <label><input type="checkbox" id="numbers">Подписи</label>
              <label><input type="checkbox" id="cut">Сечение</label>
            </div>
            <label class="scale" id="depthRow" hidden>
              <input type="range" id="depth" min="0" step="1" aria-label="Глубина сечения от фасада">
              <output for="depth"></output>
            </label>
          </div>
          <div hidden id="stages">
            <small role="status"></small>
            <label class="scale" id="stepLabel">
              <output for="step"></output>Шаг
              <input type="range" min="0" value="0" id="step" aria-label="Шаг сборки">
            </label>
            <div class="row">
              <button type="button" id="prev">← Назад</button>
              <button type="button" id="play">▶ Пуск</button>
              <button type="button" id="next">Вперёд →</button>
            </div>
          </div>
          <div hidden id="ids">
            <b class="elevation" aria-live="polite" hidden></b>
            <textarea rows="2" readonly aria-label="Выбранные ID" placeholder="Нажмите на детали или выберите их в списке"></textarea>
            <div class="row">
              <button type="button" id="clear">Очистить</button>
              <button type="button" id="copy" aria-live="polite">Копировать ID</button>
            </div>
            <small role="status" id="message" hidden></small>
          </div>
          <div hidden role="status" class="note"></div>
        </div>
        <div class="card" id="detail" hidden>
          <div class="row">
            <button type="button" id="back">← Назад</button>
            <strong></strong>
          </div>
          <small></small>
          <p></p>
          <label class="scale" id="progressLabel" hidden>
            <output for="progress"></output>Открытие
            <input type="range" min="0" max="100" value="0" id="progress" aria-label="Открытие">
          </label>
          <small id="static" hidden>Неподвижное соединение</small>
        </div>
        <nav class="card bar" aria-label="Управление видом">
          <button id="shut" type="button" class="card" hidden>Закрыть всё</button>
          <button id="lens" type="button" aria-controls="choices" aria-expanded="false">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
            Линза
            <svg class="arrow" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m2 8 4-4 4 4"/></svg>
          </button>
          <div class="card options" id="choices" hidden role="group" aria-label="Режим линзы">
            <button type="button" data-lens="">Без линзы</button>
            <button type="button" data-lens="drawing">Чертёж</button>
            <button type="button" data-lens="ids">Выбор ID</button>
            <button type="button" data-lens="assembly">Сборка</button>
            <button type="button" data-lens="hardware">Крепления</button>
            <button type="button" data-lens="example" hidden>Пример</button>
          </div>
          <button id="spread" type="button" aria-expanded="false" aria-controls="spreadPanel" title="Разнесение · потяните вправо или влево">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/></svg>
            <span>Разнесение</span><b></b>
          </button>
          <label class="card scale" id="spreadPanel" hidden>
            Разнесение
            <input type="range" min="0" max="100" value="0" id="explosion" aria-label="Разнесение">
            <output for="explosion"></output>
          </label>
          <button type="button" id="angle" aria-expanded="false" aria-controls="views">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m12 2 9 5v10l-9 5-9-5V7Zm0 20V12L3 7m9 5 9-5"/></svg>
            Ракурс
            <svg class="arrow" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m2 8 4-4 4 4"/></svg>
          </button>
          <div class="card options" id="views" role="group" aria-label="Ракурсы" hidden>
            <button type="button">Объём</button><button type="button">Фасад</button><button type="button">Сверху</button><button type="button" hidden>Справа</button>
          </div>
          <button type="button" id="reset" title="Сбросить вид и разнесение" aria-label="Сбросить вид и разнесение">↺</button>
        </nav>
      </footer>
    </section>`
  const find = selector => ui.querySelector(selector)
  const names=new Map(), parents=new Map()
  function remember(item,path=[]){
    names.set(item.id,[...path,item.name].join(' › '))
    for(const child of item.children||[]){
      parents.set(child.id,item.id)
      remember(child,item===model.root?[]:[...path,item.name])
    }
  }
  remember(model.root)
  find('h2').textContent = model.root.name
  find('small').textContent = assembly.size.join(' × ')+' мм  ·  '+assembly.group.children.length+' дет.'
  const tooltip=find('#mark')
  const slider=find('#explosion'), spread=find('#spread'), panPad=find('#panPad')
  const angle=find('#angle'), reset=find('#reset')
  const buttons=[...find('#views').children]
  const picker = find('select'), note = find('.note')
  let scope=assembly.branch(model.root)
  const lens=find('#lens'), choices=find('#choices'), content=find('#content')
  const showLinks=find('#linkFilter input')
  const modes=[...choices.children]
  let activeLens
  find('[data-lens="hardware"]').hidden=!scope.links.length
  const sheet=find('#sheet'), tools=find('#drawingTools'), dims=find('#dims'), cut=find('#cut'), depth=find('#depth')
  const partPanel=find('#partPanel'), partMark=find('#partMark'), filter=find('#filter')
  const dialog=find('dialog'), list=find('#list'), hidden=new Set()
  const faint=new T.LineBasicMaterial({color:0x27494c,transparent:true,opacity:.19,depthWrite:false})
  const numbers=find('#numbers')
  const drawingMode=find('[data-lens=drawing]')
  const paper=new T.MeshBasicMaterial({color:0xffffff,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})
  const ink=new T.LineBasicMaterial({color:0x172b34})
  const edges=assembly.group.children[0].children[0].material
  let drawing, suspended
  const panel=find('#ids'), preview=find('textarea')
  const copy=find('#copy'), clear=find('#clear'), message=find('#message')
  const chosen=new Set()
  const highlight=new T.MeshLambertMaterial({color:0x36b899,emissive:0x075644})
  // Точка на стыке даёт цель для касания, когда сам крепёж меньше пикселя.
  const dotGeometry=new T.SphereGeometry(1,10,6)
  const dotMaterial=new T.MeshBasicMaterial({color:0xb65314})
  const dots=[]
  for(const link of scope.links){
    if(link.userData.motion) continue
    const anchor=link.children[0]
    for(const unit of [...anchor.children]){
      const dot=new T.Mesh(dotGeometry,dotMaterial)
      dot.name='locator'
      dot.position.copy(unit.position)
      anchor.add(dot)
      dots.push(dot)
    }
  }
  const linkColors=new Map()
  for(const link of scope.links) link.traverse(obj=>{
    if(obj.isMesh) linkColors.set(obj,obj.material)
  })
  canvas.tabIndex = 0
  const cameraHelp='. Вращение стрелками, перемещение клавишами W, A, S и D, масштаб клавишами плюс и минус.'
  canvas.setAttribute('aria-label',model.root.name+cameraHelp)
  find('section').prepend(canvas)
  host.append(wrap)
  const stopLanguage=window.apartmentLanguage?.observe(ui)
  const scene = new T.Scene()
  const light = new T.DirectionalLight(0xfff8ed,2.05)
  light.position.set(-4,7,4)
  const subject = new T.Group()
  subject.add(assembly.group,assembly.fastenings)
  const ghost = new T.MeshLambertMaterial({color:0x8bacae,transparent:true,opacity:.09,depthWrite:false})
  const original = assembly.group.children.map(p=>p.material)
  const detail=find('#detail'), progress=find('#progress'), back=find('#back')
  const exampleMode=find('[data-lens="example"]')
  let demo, building
  const stages=find('#stages'), stepSlider=find('#step'), play=find('#play')
  const assemblyMode=find('[data-lens=assembly]')
  const savedSteps=new Map()
  const future=new T.MeshBasicMaterial({visible:false})
  const guide=new T.LineBasicMaterial({color:0x506e72,transparent:true,opacity:.065,depthWrite:false})
  const incoming=new T.MeshLambertMaterial({color:0x43c4ad,transparent:true,depthWrite:false})
  const incomingEdge=new T.LineBasicMaterial({color:0x045c51,transparent:true})
  scene.add(subject, new T.HemisphereLight(0xf7ffff,0xd6dfeb,1.85),light)
  const radius = Math.hypot(...assembly.size)
  const camera = new T.OrthographicCamera(-1,1,1,-1,0.1,10*radius)
  const controls = new OrbitControls(camera,canvas)
  controls.enablePan = false
  controls.minZoom = .5
  controls.maxZoom = 5
  const pan=new T.Vector2(), viewport=new T.Vector2(), modelSpan=new T.Vector2()
  function draw() {
    // Сдвигаем проекцию целиком, включая выноски и область попадания.
    const extra=Math.max(0,camera.zoom-1)/2
    const limitX=.4+extra*modelSpan.x, limitY=.4+extra*modelSpan.y
    pan.x=T.MathUtils.clamp(pan.x,-limitX,limitX)
    pan.y=T.MathUtils.clamp(pan.y,-limitY,limitY)
    camera.setViewOffset(1,1,pan.x*viewport.x,-pan.y*viewport.y,1,1)
    if(!demo && assembly.fastenings.visible && canvas.clientWidth){
      const pixel=(camera.right-camera.left)/(canvas.clientWidth*camera.zoom)
      for(const dot of dots) dot.scale.setScalar(Math.min(32,2.8*pixel))
    }
    if(!demo)subject.position.set(...(drawing||scope).center).negate().multiply(assembly.spread)
    renderer.render(demo?.scene ?? scene,camera)
    drawHandles()
    if(!drawing) return
    const index=drawingView()
    if(index!==drawing.projection){
      drawing.projection=index
      updateDrawingTitle()
      select(index)
    }
    const {clientWidth:w,clientHeight:h}=canvas
    sheet.setAttribute('viewBox','0 0 '+w+' '+h)
    sheet.setAttribute('width',w)
    sheet.setAttribute('height',h)
    sheet.innerHTML=drawingMarkup(camera,w,h,drawing.parts,drawing.size,
      cut.checked ? depth.valueAsNumber : null, dims.checked && !fraction, numbers.checked,drawing)
  }
  function drawingView() {
    const direction=camera.position.clone().normalize()
    return direction.z>.99999999 ? 1 : direction.y>.99999999 ? 2 : direction.x>.99999999 ? 3 : 0
  }
  // При вращении меняются видимые грани, но не масштаб ортографической камеры.
  let autoFrame=true
  controls.addEventListener('change',()=>{
    autoFrame=false
    draw()
  })
  const select = i => buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
  controls.addEventListener('start',()=>{
    mouse=null
    hoverPart(null)
    canvas.focus({preventScroll:true})
    tooltip.hidden=true
    hover(null)
    if(!drawing)select(-1)
  })
  function view(i,automatic=false) {
    const oblique = demo?.link.userData.methodRef==='runner' ? [demo.link.userData.viewSide,.33,.46] : [.48,.32,1]
    if(drawing && i!==1 && cut.checked) {
      cut.checked=false
      sheetOptions()
    }
    const dir = [oblique,[0,0,1],[0,1,.00001],[1,0,0]][i]
    camera.position.set(...dir).setLength(4*radius)
    stopPan()
    pan.set(0,0)
    camera.zoom = 1
    controls.update()
    autoFrame=automatic
    select(i)
    fit()
  }
  let fraction = 0
  function layout() {
    const top=find('header').offsetTop+find('header').offsetHeight+8
    const bottom=canvas.clientWidth<wrap.clientWidth ? 8 : canvas.clientHeight-find('footer').offsetTop+8
    const y=(canvas.clientHeight-bottom)/2
    panPad.style.top=y+'px'
    if(drawing){
      drawing.top=top
      drawing.bottom=bottom
      const rx=panPad.offsetWidth/2
      drawing.obstacle=rx ? {x:panPad.offsetLeft+rx,y,rx,ry:panPad.offsetHeight/2} : null
    }
    return {top,bottom}
  }
  function fit() {
    tooltip.hidden=true
    hover(null)
    const {clientWidth:w, clientHeight:h} = canvas
    if (!w || !h) return
    const ratio=Math.min(devicePixelRatio,2)
    if(renderer.getPixelRatio()!==ratio) renderer.setPixelRatio(ratio)
    if(canvas.width!==Math.floor(w*ratio) || canvas.height!==Math.floor(h*ratio)) renderer.setSize(w,h,false)
    const {top,bottom}=layout()
    // Огибающая при вращении позволяет держать один масштаб для всех ракурсов.
    let wide = 0, tall = 0
    const frame=drawing || ((building || scope.item!==model.root) && !demo ? scope : null)
    for (const part of demo || frame ? [] : scope.parts) {
      const {width,height,depth} = part.geometry.parameters
      const {x,y,z} = part.userData.closed.clone().multiply(assembly.spread)
      const span = Math.hypot(2*Math.abs(x)+width,2*Math.abs(z)+depth)
      wide = Math.max(wide,span)
      tall = Math.max(tall,Math.hypot(span,2*Math.abs(y)+height))
    }
    if (demo) [wide,tall]=demo.span
    let margin=0
    if(frame) {
      const [a,b,c]=frame.size
      const spread=assembly.spread
      const width=a*spread.x,depth=b*spread.z,height=c*spread.y
      const side=Math.hypot(width,depth)
      const index=drawing ? drawingView() : 0
      wide=[side,width,width,depth][index]
      tall=[Math.hypot(height,side),height,depth,height][index]
      if(drawing && !fraction && !cut.checked && dims.checked) margin=80
    }
    if(building){
      wide+=building.margin
      tall+=building.margin
    }
    const callouts=drawing && (numbers.checked || drawing.active)
    const padWidth=panPad.offsetWidth ? w-panPad.offsetLeft : 0
    const gutter=callouts ? 0 : padWidth
    const frameWidth=callouts ? w-Math.max(2*padWidth+12,Math.min(214,w*.63))
      : (w-gutter)*(drawing ? .96 : .92)-margin
    const frameHeight=h-top-bottom-(callouts ? 94 : margin)
    const unit=Math.max(wide/Math.max(1,frameWidth),tall/Math.max(1,frameHeight))
    viewport.set(Math.max(1,w-gutter)/w,Math.max(1,h-top-bottom)/h)
    modelSpan.set(wide/w,tall/h).divideScalar(unit).divide(viewport)
    camera.left=(gutter-w)*unit/2
    camera.right=camera.left+w*unit
    camera.top=(h+top-bottom)*unit/2
    camera.bottom=camera.top-h*unit
    draw()
  }
  function explode(value) {
    if(building) {
      if(!Number.isFinite(value) || value<0 || value>1) throw new RangeError('Разнесение от 0 до 1')
    } else {
      assembly.explode(value)
      clearOpenings()
    }
    fraction = value
    slider.value = Math.round(value*100)
    const percent=slider.value+'%'
    find('output[for=explosion]').value=percent
    spread.querySelector('b').textContent=percent
    spread.setAttribute('aria-label','Разнесение '+percent)
    slider.setAttribute('aria-valuetext',percent)
    if(drawing) sheetOptions()
    fit()
  }
  // Отметка собранного изделия не зависит от разнесения и положения камеры.
  function showElevation(container,id){
    const label=container.querySelector('.elevation')
    const node=assembly.nodes.get(id)
    label.hidden=!node
    label.textContent=node?'Низ от пола '+mm(floorOffset+node.origin[2])+' мм':''
  }
  function sheetOptions() {
    if(fraction) cut.checked=false
    cut.disabled=!!fraction
    dims.disabled=!!fraction || cut.checked
    controls.enableRotate=!cut.checked
    find('aside').hidden=cut.checked
    find('#depthRow').hidden=!cut.checked
    sheet.classList.toggle('section',cut.checked)
    find('output[for=depth]').value=depth.value+' мм'
    const status=fraction?'Разнесено · без размеров':cut.checked?'Глубина от фасада':drawing.size.map(mm).join(' × ')+' мм'
    const {quantity}=assembly.nodes.get(drawing.item.id)
    const meta='Эскиз · '+status+(quantity>1?' · '+quantity+' шт. в изделии':'')
    find('#drawingTools small').textContent=meta
    showElevation(tools,drawing.item.id)
    sheet.setAttribute('aria-label',drawing.item.name+' · '+meta)
    if(drawing.projection!==undefined)updateDrawingTitle()
  }
  const parentButton=find('#parent')
  function updateParent(id) {
    const parent=parents.get(id)
    parentButton.hidden=!parent
    if(parent){
      parentButton.textContent=drawing.active?'↑ '+drawing.items.get(parent).name:'↑'
      const title=(drawing.active?'Выделить выше':'Открыть выше')+' · '+drawing.items.get(parent).name
      parentButton.title=title
      parentButton.setAttribute('aria-label',title)
    }
  }
  function updateDrawingTitle() {
    find('#title').textContent=drawing.active
      ? (drawing.items.get(drawing.active).children?'Сборка':'Деталь')
      : 'Чертёж · '+(cut.checked?'Сечение':buttons[drawing.projection].textContent)
  }
  function focusPart(id, pathStart=id) {
    // Чертёж меняет выбор узлов, но не теряет выбранные в другой линзе крепления.
    for(const key of chosen) if(assembly.nodes.has(key)) chosen.delete(key)
    if(id) chosen.add(id)
    displayPart(id,pathStart)
  }
  function displayPart(id,pathStart) {
    if(id && pathStart){
      drawing.pathStart=pathStart
      find('#title').after(parentButton)
      picker.replaceChildren()
      picker.setAttribute('aria-label','Уровень выделения')
      for(let key=pathStart;key;key=parents.get(key)){
        picker.add(new Option(drawing.items.get(key).name,key))
      }
    }
    if(!id){
      picker.before(parentButton)
      picker.replaceChildren(...drawing.options)
      picker.setAttribute('aria-label','Объект чертежа')
    }
    picker.value=id || drawing.item.id
    drawing.active=id
    updateParent(picker.value)
    partPanel.hidden=!id
    tools.hidden=filter.hidden=!!id
    find('#close').setAttribute('aria-label',id?'Снять выделение':'Закрыть линзу')
    const item=drawing.items.get(id)
    drawing.focused=item && leafIds(item)
    for(const mesh of drawing.parts){
      const muted=id && !drawing.focused.has(mesh.name)
      mesh.material=muted?ghost:id?highlight:paper
      mesh.children[0].material=muted?faint:ink
    }
    if(item){
      const size=assembly.nodes.get(id).size
      find('#partPanel small').textContent=size.map(mm).join(' × ')+' мм'
      showElevation(partPanel,id)
      const visible=[...drawing.focused].filter(key=>!hidden.has(key)).length
      partMark.checked=visible===drawing.focused.size
      partMark.indeterminate=visible>0 && !partMark.checked
      find('#partPanel span').textContent=item.children?'Подписи':'Подпись'
      find('#enter').hidden=id===drawing.item.id
    }
    tooltip.hidden=true
    updateDrawingTitle()
    draw()
  }
  function selectLevel(id) {
    focusPart(id,null)
    if(parentButton.hidden) picker.focus()
  }
  // Первый узел после общего предка: внутри ящика это его деталь,
  // при клике на соседний ящик — сам соседний ящик.
  function hitLevel(leaf,root,active){
    const branch=new Set([root])
    for(let id=active;id&&id!==root;id=parents.get(id))branch.add(id)
    for(let id=leaf;id&&id!==root;id=parents.get(id)){
      if(branch.has(parents.get(id)))return id
    }
    return root
  }
  function pickPart(leaf){
    const id=hitLevel(leaf,drawing.item.id,drawing.active)
    if(id!==drawing.active)focusPart(id,leaf)
  }
  find('#enter').onclick=()=>{
    const id=drawing.active
    focusPart(null)
    picker.value=id
    chooseDrawing()
    picker.focus({preventScroll:true})
  }
  partMark.onchange=()=>{
    for(const id of drawing.focused){
      if(partMark.checked) hidden.delete(id)
      else hidden.add(id)
    }
    draw()
  }
  filter.onclick=()=>{
    list.replaceChildren()
    for(const mesh of drawing.parts){
      const id=mesh.name
      const row=document.createElement('label'), box=document.createElement('input')
      box.type='checkbox'
      box.value=id
      box.checked=!hidden.has(id)
      const title=document.createElement('span'), info=document.createElement('small')
      title.textContent=names.get(id)
      info.textContent=assembly.nodes.get(id).size.map(mm).join(' × ')+' мм'
      title.append(info)
      row.append(box,title)
      list.append(row)
    }
    list.scrollTop=0
    dialog.showModal()
  }
  for(const action of ['all','none']) find('#'+action).onclick=()=>{
    for(const box of list.querySelectorAll('input')) box.checked=action==='all'
  }
  find('#done').onclick=()=>{
    for(const box of list.querySelectorAll('input')){
      if(box.checked) hidden.delete(box.value)
      else hidden.add(box.value)
    }
    numbers.checked=true
    dialog.close()
    fit()
  }
  sheet.onclick=e=>{
    const id=e.target.closest('[data-id]')?.dataset.id
    if(id) pickPart(id)
  }
  sheet.onkeydown=e=>{
    if(e.key==='Enter' || e.key===' '){
      e.preventDefault()
      pickPart(e.target.dataset.id)
      if(drawing.active) partMark.focus()
      else picker.focus()
    }
  }
  function displayBranch({item,size,parts}) {
    find('h2').textContent=item.name
    find('header small').textContent=size.map(mm).join(' × ')+' мм · '+parts.length+' дет.'
    canvas.setAttribute('aria-label',item.name+cameraHelp)
    const visible=new Set(parts)
    for(const mesh of assembly.group.children){
      mesh.visible=visible.has(mesh)
      mesh.children[0].material=drawing?ink:edges
      if(drawing) mesh.material=paper
    }
  }
  function setScope(item) {
    scope=assembly.branch(item)
    displayBranch(scope)
    for(const link of assembly.fastenings.children) link.visible=scope.links.includes(link)
  }
  function chooseDrawing(enteringLens=false) {
    if(!enteringLens) chosen.clear()
    const item=drawing.items.get(picker.value)
    Object.assign(drawing,assembly.branch(item))
    updateParent(item.id)
    find('#title').title=item.name
    displayBranch(drawing)
    depth.max=Math.max(0,Math.ceil(drawing.size[1])-1)
    depth.value=Math.floor(drawing.size[1]/2)
    sheetOptions()
    if(!enteringLens){
      stopPan()
      pan.set(0,0)
      camera.zoom=1
      autoFrame=true
      fit()
    }
  }
  function restorePart(previousId) {
    // Одна карточка показывает последний подходящий узел, сохраняя остальные ID.
    const id=[...chosen].findLast(key=>assembly.nodes.has(key))
    if(id) displayPart(id,id===previousId ? drawing.pathStart : id)
  }
  function drawingLens(enabled) {
    find('section').classList.toggle('paper',enabled)
    filter.hidden=tools.hidden=buttons[3].hidden=!enabled
    picker.parentElement.hidden=false
    partPanel.hidden=true
    find('#close').setAttribute('aria-label','Закрыть линзу')
    sheet.toggleAttribute('hidden',!enabled)
    controls.enableRotate=true
    find('aside').hidden=false
    if(enabled) {
      if(suspended){
        drawing=suspended
        suspended=null
        displayBranch(drawing)
        picker.replaceChildren(...drawing.options)
        picker.value=drawing.item.id
        picker.setAttribute('aria-label','Объект чертежа')
        updateParent(drawing.item.id)
        find('#title').title=drawing.item.name
        cut.checked=drawing.cut && drawingView()===1
        const selected=drawing.active
        drawing.active=null
        drawing.focused=null
        sheetOptions()
        restorePart(selected)
        return
      }
      drawing={items:new Map(),hidden}
      picker.replaceChildren()
      picker.setAttribute('aria-label','Объект чертежа')
      function add(item,level) {
        drawing.items.set(item.id,item)
        picker.add(new Option(' '.repeat(level)+item.name,item.id))
        item.children?.forEach(child=>{
          add(child,level+1)
        })
      }
      add(model.root,0)
      drawing.options=[...picker.options]
      chooseDrawing(true)
      restorePart()
    } else {
      // Линзы меняют отображение открытой ветви. Выделение остаётся в карточке.
      const item=drawing.item
      drawing.cut=cut.checked
      cut.checked=false
      suspended=item===model.root && !drawing.active ? null : drawing
      drawing=undefined
      picker.before(parentButton)
      parentButton.hidden=true
      find('#title').removeAttribute('title')
      sheet.replaceChildren()
      setScope(item)
    }
  }
  parentButton.onclick=()=>{
    const parent=parents.get(picker.value)
    if(drawing.active) return selectLevel(parent)
    picker.value=parent
    chooseDrawing()
  }
  numbers.onchange=fit
  dims.onchange=()=>fit()
  cut.onchange=()=>{
    sheetOptions()
    if(cut.checked) view(1)
    else fit()
  }
  depth.oninput=()=>{sheetOptions();draw()}
  function paintSelection() {
    const activeParts=new Set()
    function mark(item, ancestor=false) {
      const active=ancestor || chosen.has(item.id)
      if(item.children) item.children.forEach(child=>mark(child,active))
      else if(active) activeParts.add(item.id)
    }
    if(activeLens.dataset.lens!=='hardware') mark(scope.item)
    assembly.group.children.forEach((part,i)=>{
      part.material=activeParts.has(part.name) ? highlight : assembly.fastenings.visible ? ghost : original[i]
    })
    for(const link of scope.links) paintLink(link)
    if(!panel.hidden){
      const available=new Set()
      for(const option of picker.options) if(option.value){
        available.add(option.value)
        option.textContent=(chosen.has(option.value)?'✓ ':'')+option.dataset.title
      }
      const ids=[...chosen].filter(id=>available.has(id))
      showElevation(panel,ids.length===1?ids[0]:null)
      preview.value=ids.join('\n')
      preview.scrollTop=preview.scrollHeight
      copy.disabled=!ids.length
      clear.disabled=!chosen.size
      copy.textContent='Копировать ID'+(ids.length?' · '+ids.length:'')
      message.hidden=true
    }
    draw()
  }
  function toggle(id) {
    if(chosen.has(id)) chosen.delete(id)
    else chosen.add(id)
    paintSelection()
  }
  function fillPicker() {
    const picking=!panel.hidden
    picker.replaceChildren()
    picker.setAttribute('aria-label',picking?'Добавить или снять ID':'Выбрать соединение')
    picker.add(new Option(picking?'Выбрать объект по названию':'Все связи ('+scope.links.length+')',''))
    if(picking) {
      function add(id,name) {
        const option=new Option(name,id)
        option.dataset.title=option.textContent
        picker.add(option)
      }
      function visit(item) {
        add(item.id,names.get(item.id))
        item.children?.forEach(visit)
      }
      visit(scope.item)
      for(const link of scope.links) add(link.userData.id,link.name)
    } else {
      const groups=new Map()
      scope.links.forEach((link,i)=>{
        const method=link.userData.methodRef
        if(!groups.has(method)){
          const group=document.createElement('optgroup')
          group.label=link.name.split(' · ')[0]
          groups.set(method,group)
          picker.append(group)
        }
        const check=chosen.has(link.userData.id)?'✓ ':''
        groups.get(method).append(new Option(check+link.name,String(i)))
      })
    }
  }
  let opened, drag
  function closeMenu() {
    if(!opened) return
    opened.panel.hidden=true
    opened.trigger.setAttribute('aria-expanded','false')
    opened=drag=null
  }
  function openMenu(trigger) {
    const panel=ui.getElementById(trigger.getAttribute('aria-controls'))
    closeMenu()
    opened={trigger,panel}
    panel.hidden=false
    trigger.setAttribute('aria-expanded','true')
    return panel
  }
  for(const trigger of [lens,angle,spread]) {
    trigger.onclick=e=>{
      if(trigger===spread && e.detail) return
      if(opened?.trigger===trigger) return closeMenu()
      const panel=openMenu(trigger)
      const option=panel.querySelector('[aria-pressed=true],input') || panel.firstElementChild
      option.focus({preventScroll:true})
    }
  }
  spread.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0) return
    const wasOpen=opened?.trigger===spread
    openMenu(spread)
    spread.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,value:fraction,wasOpen}
  }
  spread.onpointermove=e=>{
    if(e.pointerId!==drag?.id) return
    const dx=e.clientX-drag.x
    if(!drag.moved && Math.abs(dx)<4) return
    drag.moved=true
    const distance=Math.min(160,wrap.clientWidth/3)
    explode(T.MathUtils.clamp(drag.value+dx/distance,0,1))
  }
  spread.onpointerup=e=>{
    if(e.pointerId!==drag?.id) return
    if(drag.moved || drag.wasOpen) closeMenu()
    drag=null
  }
  spread.onpointercancel=spread.onlostpointercapture=e=>{
    if(e.pointerId===drag?.id) closeMenu()
  }
  function dismiss(e) {
    if(opened && !opened.panel.contains(e.target) && !opened.trigger.contains(e.target)) closeMenu()
  }
  ui.addEventListener('pointerdown',dismiss)
  ui.addEventListener('focusin',dismiss)
  ui.addEventListener('keydown',e=>{
    if(e.key!=='Escape' || dialog.open) return
    if(opened || demo || drawing?.active)e.preventDefault()
    if(opened) {
      const {trigger}=opened
      closeMenu()
      trigger.focus()
    } else if(demo) leaveDetail()
    else if(drawing?.active) focusPart(null)
  })
  function renderStep(position) {
    const {steps}=building
    building.position=position
    const {index,eased}=poseStep(steps,position)
    const step=steps[index]
    const complete=position===steps.length
    incoming.opacity=eased
    incomingEdge.opacity=eased
    for(const [i,stage] of steps.entries()){
      for(const mesh of stage.batch){
        mesh.material=i>index?future:i===index && !complete?incoming:building.materials.get(mesh)
        mesh.children[0].material=i>index?guide:i===index && !complete?incomingEdge:edges
      }
    }
    const count=index+1
    if(building.shown!==count || building.complete!==complete){
      building.shown=count
      building.complete=complete
      picker.value=String(count)
      const status=step ? [step.batch.length+' дет.',...Array.from(step.methods,n=>methodNames.get(n))].join(' · ') : 'Контур изделия'
      find('#stages small').textContent=(complete?'Собрано · ':'')+status
      find('output[for=step]').value=count+' / '+steps.length
      stepSlider.value=count
      stepSlider.setAttribute('aria-valuetext',picker.selectedOptions[0].textContent)
    }
    find('#prev').disabled=position<=0
    find('#next').disabled=position>=steps.length
    const action=building.playing?'Ⅱ Пауза':position===steps.length?'↺ Снова':'▶ Пуск'
    if(play.textContent!==action) play.textContent=action
    draw()
  }
  function stopPlayback() {
    cancelAnimationFrame(building.frame)
    clearTimeout(building.timer)
    building.playing=false
    building.goal=null
  }
  function moveTo(goal,auto=false) {
    stopPlayback()
    const state=building
    state.playing=auto
    state.goal=goal
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
    const start=performance.now()
    const from=state.position
    const duration=Math.max(1,Math.abs(goal-from)*720)
    function tick(now) {
      if(building!==state) return
      const t=reduced?1:Math.min(1,Math.max(0,(now-start)/duration))
      if(t<1){
        renderStep(from+(goal-from)*t)
        state.frame=requestAnimationFrame(tick)
      } else {
        state.goal=null
        state.playing=auto && goal<state.steps.length
        renderStep(goal)
        if(state.playing) state.timer=setTimeout(()=>moveTo(goal+1,true),reduced?1500:850)
      }
    }
    tick(start)
  }
  function seek(index) {
    stopPlayback()
    renderStep(index)
  }
  function advance(direction) {
    const {position,goal,steps}=building
    const next=direction>0?Math.floor(position)+1:Math.ceil(position)-1
    const target=goal!==null && (goal-position)*direction>0 ? goal+direction : next
    moveTo(Math.max(0,Math.min(steps.length,target)))
  }
  find('#prev').onclick=()=>advance(-1)
  find('#next').onclick=()=>advance(1)
  play.onclick=()=>{
    if(building.playing) return seek(building.position)
    if(building.position===building.steps.length) seek(0)
    moveTo(Math.floor(building.position)+1,true)
  }
  stepSlider.oninput=()=>seek(stepSlider.valueAsNumber)
  function startAssembly() {
    assembly.explode(0)
    const steps=sequence(scope,recipe)
    building={steps,goal:null,materials:new Map(scope.parts.map(part=>[part,part.material])),
      margin:Math.max(...steps.map(step=>step.offset.length()))}
    stepSlider.max=steps.length
    picker.setAttribute('aria-label','Этап сборки')
    picker.replaceChildren(new Option('0 · Исходное положение','0'))
    steps.forEach((step,i)=>picker.add(new Option((i+1)+' · '+step.name,String(i+1))))
    const saved=savedSteps.get(scope.item.id)
    renderStep(saved??0)
    if(saved===undefined) moveTo(1)
  }
  function leaveAssembly() {
    stopPlayback()
    savedSteps.set(scope.item.id,Math.round(building.position))
    building=null
    for(const part of scope.parts) part.children[0].material=edges
    assembly.explode(fraction)
  }
  function setLens(key) {
    const current=modes.find(option=>option.dataset.lens===key)
    closeMenu()
    if(!current || current.hidden || current===activeLens) return
    hover(null)
    if(interactive())clearOpenings()
    if(building) leaveAssembly()
    if(drawing) drawingLens(false)
    activeLens=current
    for(const option of modes) option.setAttribute('aria-pressed',String(option===current))
    lens.classList.toggle('active',!!key)
    if(demo){
      detail.classList.toggle('active',current===exampleMode)
      renderProgress()
      refreshLens()
      return
    }
    stages.hidden=key!=='assembly'
    spread.hidden=key==='assembly'
    content.hidden=!key
    find('#title').textContent=current.textContent+(key && key!=='drawing' && scope.item!==model.root?' · '+scope.item.name:'')
    panel.hidden=key!=='ids'
    find('#linkFilter').hidden=panel.hidden || !scope.links.length
    showLinks.checked=false
    canvas.style.cursor=panel.hidden?'':'crosshair'
    if(key==='ids' || key==='hardware') fillPicker()
    showHardware(key==='hardware' || (key==='ids' && scope.links.some(link=>chosen.has(link.userData.id))))
    if(key==='drawing'){
      drawingLens(true)
      if(autoFrame)return view(1,true)
    }
    if(key==='assembly') startAssembly()
    refreshLens()
  }
  function refreshLens(){
    // Пока пользователь не настроил камеру, оставляем место под панель линзы.
    if(autoFrame)return fit()
    layout()
    draw()
  }
  for(const option of modes) option.onclick=()=>{
    setLens(option.dataset.lens)
    if(content.hidden || picker.disabled) lens.focus()
    else picker.focus({preventScroll:true})
  }
  find('#close').onclick=()=>{
    if(drawing?.active) { focusPart(null); picker.focus(); return }
    setLens('')
    lens.focus()
  }
  clear.onclick=()=>{chosen.clear();paintSelection()}
  copy.onclick=async()=>{
    const text=preview.value
    const count=text.split('\n').length
    if(!text) return
    message.hidden=true
    try {
      await navigator.clipboard.writeText(text)
      if(text===preview.value) copy.textContent='Скопировано · '+count
      return
    } catch {
      if(text!==preview.value) return
      copy.textContent='Копировать ID · '+count
      preview.focus()
      preview.select()
      message.textContent='Скопируйте выделенные ID вручную'
    }
    message.hidden=false
  }
  const ray=new T.Raycaster()
  const hoverColor=new T.MeshBasicMaterial({color:0x2755ff})
  let hovered=null
  function paintLink(link, color=chosen.has(link.userData.id)?highlight:null) {
    link.traverse(obj=>{if(obj.isMesh) obj.material=color??linkColors.get(obj)})
  }
  function hover(link) {
    if(link===hovered) return
    if(hovered) paintLink(hovered)
    hovered=link
    if(link) paintLink(link,hoverColor)
    canvas.style.cursor=link?'pointer':''
    picker.value=link?String(scope.links.indexOf(link)):''
    draw()
  }
  function aim(e,dx=0,dy=0) {
    const rect=canvas.getBoundingClientRect()
    ray.setFromCamera({x:2*(e.clientX+dx-rect.left)/rect.width-1,y:1-2*(e.clientY+dy-rect.top)/rect.height},camera)
  }
  function hitLink(e) {
    function hit(dx,dy) {
      aim(e,dx,dy)
      if(!assembly.fastenings.visible) return null
      let link=ray.intersectObjects(scope.links,true)[0]?.object
      if(!link) return null
      while(link.parent!==assembly.fastenings) link=link.parent
      return link
    }
    const direct=hit(0,0)
    if(direct || !assembly.fastenings.visible || !panel.hidden || e.pointerType!=='touch') return direct
    // Для тонких шин на телефоне учитываем касание рядом с видимым ребром.
    for(const r of [4,9]){
      for(const [x,y] of [[r,0],[-r,0],[0,r],[0,-r]]){
        const link=hit(x,y)
        if(link) return link
      }
    }
    return null
  }
  const openings=openingParts(assembly,model.root)
  const handles=find('#handles'),shut=find('#shut')
  const soft=new Map()
  let hot=null,openFrame,mouse
  const interactive=()=>!demo&&activeLens?.dataset.lens===''&&openings.all.length>0
  function hoverPart(action){
    if(action===hot)return
    if(hot)for(const [mesh,material] of hot.saved)mesh.material=material
    hot=action
    if(action){
      action.saved=action.parts.map(mesh=>[mesh,mesh.material])
      for(const [mesh,material] of action.saved){
        if(!soft.has(material)){
          const tint=material.clone()
          tint.color.lerp(new T.Color(0x82e6ce),.28)
          tint.emissive.setHex(0x103a34)
          soft.set(material,tint)
        }
        mesh.material=soft.get(material)
      }
    }
    canvas.style.cursor=action?'pointer':''
    draw()
  }
  function actionAt(e){
    aim(e)
    const hit=ray.intersectObjects(scope.parts,false)[0]
    const action=openings.owners.get(hit?.object)
    if(openings.available(action))return action
    // Торец открытой дверцы на телефоне иногда уже пикселя.
    if(e.pointerType==='touch'){
      const rect=canvas.getBoundingClientRect()
      return openings.all.find(a=>!a.button.hidden&&a.goal&&
        Math.hypot(e.clientX-rect.left-a.x,e.clientY-rect.top-a.y)<8)
    }
    return null
  }
  function clearOpenings(){
    mouse=null
    hoverPart(null)
    cancelAnimationFrame(openFrame)
    for(const action of openings.all)action.goal=0
    openings.advance(1)
  }
  function animateOpenings(){
    cancelAnimationFrame(openFrame)
    let lastOpen=performance.now()
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
    function tick(now){
      const moving=openings.advance(reduced?1:Math.max(0,now-lastOpen)/460)
      lastOpen=now
      draw()
      if(moving)openFrame=requestAnimationFrame(tick)
      else if(mouse)hoverPart(actionAt(mouse))
    }
    tick(lastOpen)
  }
  function toggleOpening(action){
    if(!openings.available(action))return
    hoverPart(null)
    action.goal=1-action.goal
    animateOpenings()
  }
  shut.onclick=()=>{
    hoverPart(null)
    for(const action of openings.all)action.goal=0
    animateOpenings()
  }
  for(const action of openings.all){
    const button=document.createElement('button')
    button.type='button'
    button.className='handle'
    button.setAttribute('aria-label',names.get(action.item.id))
    button.onclick=()=>toggleOpening(action)
    handles.append(button)
    action.button=button
  }
  function drawHandles(){
    handles.hidden=!interactive()
    shut.hidden=handles.hidden||!openings.all.some(a=>a.goal)
    if(handles.hidden)return
    const placed=[]
    const w=canvas.clientWidth,h=canvas.clientHeight
    for(const action of openings.all){
      const {button,parts}=action
      if(!openings.available(action)){button.hidden=true;continue}
      const face=action.face||parts[0]
      const p=face.getWorldPosition(new T.Vector3()).project(camera)
      const x=(p.x+1)*w/2,y=(1-p.y)*h/2
      ray.setFromCamera(p,camera)
      const hidden=x<0||y<0||x>w||y>h||placed.some(pt=>Math.hypot(x-pt.x,y-pt.y)<14)||
        openings.owners.get(ray.intersectObjects(scope.parts,false)[0]?.object)!==action
      button.hidden=hidden
      if(hidden)continue
      action.x=x
      action.y=y
      placed.push(action)
      button.style.left=x+'px'
      button.style.top=y+'px'
      button.setAttribute('aria-pressed',String(!!action.goal))
    }
  }

  // Вращение, щипок и отмена касания не должны выбирать объект.
  let press
  canvas.addEventListener('pointerdown',e=>{
    press=!demo && (interactive() || !panel.hidden || assembly.fastenings.visible || (drawing && !cut.checked)) && e.isPrimary && e.button===0 ? e : null
  })
  canvas.addEventListener('pointermove',e=>{
    if(press && Math.hypot(e.clientX-press.clientX,e.clientY-press.clientY)>5) press=null
    if(e.buttons || e.pointerType==='touch') return
    if(interactive()){mouse=e;return hoverPart(actionAt(e))}
    if(drawing && !cut.checked && !numbers.checked && !drawing.active){
      aim(e)
      const hit=ray.intersectObjects(drawing.parts,false)[0]
      tooltip.hidden=!hit
      if(hit){
        tooltip.textContent=drawing.items.get(hitLevel(hit.object.name,drawing.item.id)).name
        tooltip.style.left=Math.min(e.offsetX+12,canvas.clientWidth-tooltip.offsetWidth-6)+'px'
        tooltip.style.top=Math.max(4,e.offsetY-tooltip.offsetHeight-10)+'px'
      }
    }
    if(!demo && panel.hidden && assembly.fastenings.visible) hover(hitLink(e))
  })
  canvas.addEventListener('pointerleave',()=>{mouse=null;tooltip.hidden=true;hover(null);hoverPart(null)})
  canvas.addEventListener('pointercancel',()=>{mouse=null;press=null;hover(null);hoverPart(null)})
  canvas.addEventListener('pointerup',e=>{
    const start=press
    press=null
    if(!start || demo || start.pointerId!==e.pointerId ||
        Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>5) return
    if(interactive()){
      if(e.pointerType==='mouse')mouse=e
      return toggleOpening(actionAt(e))
    }
    const link=hitLink(e)
    if(link) {
      if(panel.hidden) enterDetail(link)
      else toggle(link.userData.id)
      return
    }
    if(drawing){
      const hit=ray.intersectObjects(drawing.parts,false)[0]
      if(hit) pickPart(hit.object.name)
      else if(drawing.active) focusPart(null)
      return
    }
    if(panel.hidden) return
    const hit=ray.intersectObjects(scope.parts,false)[0]
    if(!hit)return
    const active=[...chosen].findLast(key=>assembly.nodes.has(key))
    const id=hitLevel(hit.object.name,scope.item.id,active)
    if(id===active)return
    if(parents.get(id)===active)chosen.delete(active)
    chosen.delete(id)
    chosen.add(id)
    paintSelection()
  })
  function renderProgress() {
    const amount=progress.valueAsNumber/100
    const example=activeLens===exampleMode
    demo.span=demo.update(amount,example)
    const {motion,link}=demo
    const {qty}=link.userData
    const distance=motion && (motion.travel!==undefined ?
      Math.round(Math.abs(motion.travel)*amount)+' мм' : Math.round(Math.abs(motion.angleDeg)*amount)+'°')
    const value=motion ? progress.value+'% · '+distance : ''
    find('output[for=progress]').value=motion?value:''
    if(motion) progress.setAttribute('aria-valuetext',value)
    const [name,...parts]=link.name.split(' · ')
    find('#detail strong').textContent=example?'Пример · '+name:name
    find('#detail small').textContent=parts.join(' · ')+' · '+(qty===undefined?'количество не задано':qty+' шт.')
    find('#detail p').textContent=example ?
      'Бирюзовым показана опора, оранжевым — закреплённая деталь. '+(motion?'Измените ход, чтобы увидеть их в работе.':'Соединение неподвижно.') :
      demo.principle
  }
  function enterDetail(link) {
    hover(null)
    if(!chosen.has(link.userData.id)){
      for(const id of chosen) if(!assembly.nodes.has(id)) chosen.delete(id)
      chosen.add(link.userData.id)
    }
    paintLink(link,null)
    demo=mechanismScene(link)
    demo.link=link
    // У крупного плана механизма собственный масштаб. Вернём всю проекцию изделия.
    demo.saved={camera:camera.clone(),autoFrame,pan:pan.clone(),viewport:viewport.clone(),modelSpan:modelSpan.clone(),
      width:canvas.clientWidth,height:canvas.clientHeight,view:buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true')}
    for(const obj of scene.children) if(obj.isLight) demo.scene.add(obj.clone())
    progress.value=fasteningId?initialProgress*100:0
    content.hidden=true
    detail.hidden=false
    exampleMode.hidden=false
    assemblyMode.hidden=drawingMode.hidden=true
    find('[data-lens=hardware]').hidden=find('[data-lens=ids]').hidden=true
    spread.hidden=true
    find('#progressLabel').hidden=!demo.motion
    find('#static').hidden=!!demo.motion
    canvas.setAttribute('aria-label',link.name+cameraHelp)
    reset.title='Сбросить ракурс и ход'
    reset.setAttribute('aria-label',reset.title)
    setLens('')
    view(0,true)
    back.focus({preventScroll:true})
  }
  function leaveDetail() {
    if(fasteningId && onBack) return onBack()
    const {saved}=demo
    demo.dispose()
    demo=undefined
    exampleMode.hidden=detail.hidden=find('#progressLabel').hidden=find('#static').hidden=true
    assemblyMode.hidden=drawingMode.hidden=false
    spread.hidden=false
    find('[data-lens=hardware]').hidden=find('[data-lens=ids]').hidden=false
    canvas.setAttribute('aria-label',scope.item.name+cameraHelp)
    reset.title='Сбросить вид и разнесение'
    reset.setAttribute('aria-label',reset.title)
    setLens('hardware')
    camera.copy(saved.camera)
    pan.copy(saved.pan)
    viewport.copy(saved.viewport)
    modelSpan.copy(saved.modelSpan)
    controls.update()
    autoFrame=saved.autoFrame
    select(saved.view)
    if(saved.width!==canvas.clientWidth||saved.height!==canvas.clientHeight)fit()
    else draw()
    picker.focus({preventScroll:true})
  }
  back.onclick=leaveDetail
  progress.oninput=()=>{
    renderProgress()
    onProgress?.(progress.valueAsNumber/100)
    refreshLens()
  }
  function showHardware(enabled) {
    showLinks.checked=enabled && !panel.hidden
    note.hidden = !enabled || !panel.hidden
    picker.value = ''
    assembly.fastenings.visible = enabled && scope.links.length>0
    for(const part of assembly.group.children) part.children[0].material.opacity = enabled ? .2 : .72
    picker.disabled=enabled && !scope.links.length
    note.textContent=!scope.links.length?'Для выбранного объекта крепления не заданы.':'Нажмите на крепление в чертеже или выберите его в списке, чтобы увидеть, как оно работает.'
    paintSelection()
  }
  showLinks.onchange=()=>showHardware(showLinks.checked)
  picker.onchange=()=>{
    if(building){
      const goal=Number(picker.value)
      if(Math.abs(goal-building.position)>1) seek(Math.max(0,goal-1))
      moveTo(goal)
      return
    }
    if(drawing){
      const id=picker.value
      if(drawing.active) return selectLevel(id)
      if(drawing.items.get(id).children) return chooseDrawing()
      picker.value=drawing.item.id
      if(!drawing.parts.some(mesh=>mesh.name===id)){
        picker.value=model.root.id
        chooseDrawing()
      }
      if(cut.checked){cut.checked=false;sheetOptions()}
      focusPart(id)
      return
    }
    if(panel.hidden) { if(picker.value) enterDetail(scope.links[picker.value]); return }
    const id=picker.value
    picker.value=''
    if(!id) return
    if(!assembly.fastenings.visible && scope.links.some(link=>link.userData.id===id)) showHardware(true)
    toggle(id)
  }
  slider.oninput = () => explode(slider.valueAsNumber/100)
  buttons.forEach((btn,i)=>btn.onclick=()=>{
    closeMenu()
    view(i)
    angle.focus({preventScroll:true})
  })
  reset.onclick=()=>{
    setLens('')
    if(demo) { progress.value=0; progress.oninput() }
    else {
      chosen.clear()
      savedSteps.clear()
      if(suspended){
        suspended=null
        setScope(model.root)
      }
      paintSelection()
      explode(0)
    }
    view(0,true)
  }
  const directions={
    KeyW:new T.Vector2(0,1), KeyS:new T.Vector2(0,-1),
    KeyA:new T.Vector2(-1,0), KeyD:new T.Vector2(1,0)
  }
  const moving=new Map()
  let panFrame, lastPan
  function stopPan() {
    cancelAnimationFrame(panFrame)
    moving.clear()
  }
  function releasePan(source) {
    if(moving.delete(source) && !moving.size) stopPan()
  }
  function tickPan(now) {
    panFrame=requestAnimationFrame(tickPan)
    if(now<=lastPan) return
    const distance=Math.min(now-lastPan,64)*.00065
    lastPan=now
    for(const direction of moving.values()) pan.addScaledVector(direction,distance)
    draw()
  }
  function startPan(code,source) {
    autoFrame=false
    tooltip.hidden=true
    hover(null)
    const direction=directions[code]
    pan.addScaledVector(direction,.04)
    draw()
    if(source===undefined) return
    if(!moving.size){
      lastPan=performance.now()+120
      panFrame=requestAnimationFrame(tickPan)
    }
    moving.set(source,direction)
  }
  for(const button of panPad.children){
    button.onpointerdown=e=>{
      if(e.button!==0) return
      button.setPointerCapture(e.pointerId)
      startPan(button.dataset.pan,e.pointerId)
    }
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>releasePan(e.pointerId)
    button.onclick=e=>{if(!e.detail) startPan(button.dataset.pan)}
  }
  function panKey(e) {
    if(e.type==='keyup') return releasePan(e.code)
    if(!directions[e.code] || e.altKey || e.ctrlKey || e.metaKey || dialog.open) return
    if(!ui.activeElement){
      const focus=document.activeElement
      if(focus===document.body){
        if(!wrap.matches(':hover') && (wrap.clientWidth!==innerWidth || wrap.clientHeight!==innerHeight))return
      }else if(!wrap.closest('dialog[open]')?.contains(focus) || !focus.matches('a,button'))return
    }
    if(ui.activeElement===preview) return
    e.preventDefault()
    if(!e.repeat) startPan(e.code,e.code)
  }
  document.addEventListener('keydown',panKey)
  document.addEventListener('keyup',panKey)
  window.addEventListener('blur',stopPan)
  canvas.onkeydown = e => {
    if(cut.checked && e.key.startsWith('Arrow')) return
    const step = Math.PI/24
    const pos = new T.Spherical().setFromVector3(camera.position)
    switch (e.key) {
      case 'ArrowLeft': pos.theta-=step; break
      case 'ArrowRight': pos.theta+=step; break
      case 'ArrowDown': pos.phi+=step; break
      case 'ArrowUp': pos.phi-=step; break
      case '+': case '=': camera.zoom=Math.min(controls.maxZoom,camera.zoom*1.15); break
      case '-': camera.zoom=Math.max(controls.minZoom,camera.zoom/1.15); break
      default: return
    }
    e.preventDefault()
    autoFrame=false
    hover(null)
    tooltip.hidden=true
    if(!drawing) select(-1)
    pos.phi=T.MathUtils.clamp(pos.phi,.001,Math.PI-.001)
    camera.position.setFromSpherical(pos)
    controls.update()
    draw()
  }
  const observer = new ResizeObserver(entries=>{
    if(entries.some(entry=>entry.target===wrap))return fit()
    // Панель линзы влияет на место для выносок и кнопок, но не на камеру.
    layout()
    if(drawing)draw()
  })
  window.addEventListener('languagechange',draw)
  observer.observe(wrap)
  observer.observe(find('footer'))
  setLens(fasteningId?'hardware':'')
  view(0,true)
  explode(0)
  if(fasteningId) enterDetail(scope.links.find(link=>link.userData.id===fasteningId))
  else if(initialDrawing){
    setLens('drawing')
    if(partId && drawing.items.has(partId) && partId!==model.root.id){
      picker.value=partId
      chooseDrawing()
    }
  }
  return {
    selectPart(id){
      if(demo)return
      if(!drawing)setLens('drawing')
      if(!id)return focusPart(null)
      const item=drawing.items.get(id)
      if(!item)return
      const ids=leafIds(item)
      if(drawing.parts.some(part=>ids.has(part.name)))focusPart(id)
    },
    get showFastenings(){return assembly.fastenings.visible},
    set showFastenings(value){
      if(demo) leaveDetail()
      if(panel.hidden) setLens(value?'hardware':'')
      else showHardware(Boolean(value))
    },
    get explosion(){return fraction},
    set explosion(value){explode(value)},
    dispose(){
      cancelAnimationFrame(openFrame)
      for(const material of soft.values())material.dispose()
      stopPan()
      document.removeEventListener('keydown',panKey)
      document.removeEventListener('keyup',panKey)
      window.removeEventListener('blur',stopPan)
      if(building) leaveAssembly()
      future.dispose()
      guide.dispose()
      incoming.dispose()
      incomingEdge.dispose()
      demo?.dispose()
      observer.disconnect()
      controls.dispose()
      hoverColor.dispose()
      faint.dispose()
      paper.dispose()
      ink.dispose()
      dotGeometry.dispose()
      dotMaterial.dispose()
      highlight.dispose()
      ghost.dispose()
      assembly.dispose()
      renderer.dispose()
      window.removeEventListener('languagechange',draw)
      stopLanguage?.()
      wrap.remove()
    }
  }
}
