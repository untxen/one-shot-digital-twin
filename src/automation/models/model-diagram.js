import {blockTypes,getBlockInputs,renameBlockReference} from './model-blocks.js'
const width=146, height=84
const categories=[
 ['Señales',['input','parameter','sine','output']],
 ['Dinámica',['lowpass','highpass','integrator','limit']],
 ['Operaciones',['gain','sum','subtract','product','divide']],
 ['Ecuaciones',['formula','derivative']]
]

const signs={input:'ArrowRightToLine',parameter:'Hash',sine:'Waves',output:'ArrowRightFromLine',gain:'Triangle',sum:'Plus',subtract:'Minus',product:'X',divide:'Divide',integrator:'Sigma',limit:'BetweenVerticalStart',formula:'FunctionSquare',derivative:'ChartSpline'}
const curves={lowpass:'M2 5h6c5 0 5 1 7 6l5 8h2',highpass:'M2 19h2l5-8c2-5 2-6 7-6h6'}
const tint=type=>({input:'#8ab8ff',sine:'#8ab8ff',parameter:'#c2acff',output:'#c2acff',lowpass:'#62dbc8',highpass:'#ffad68',integrator:'#ffad68',derivative:'#ffad68'})[type]||'#e4cc89'
const fmt=n=>Number.isFinite(n)?String(+n.toPrecision(5)):'—'
const formula=n=>n.type==='formula'||n.type==='derivative'
const nodeHeight=n=>Math.max(height,26+getBlockInputs(n).length*20)
const portY=(n,i)=>i===-1?nodeHeight(n)/2:nodeHeight(n)*(i+1)/(getBlockInputs(n).length+1)
const pathTo=(x,y,X,Y)=>{
 const d=Math.max(36,Math.min(135,Math.abs(X-x)*.52))
 if(X>=x+24)return `M${x} ${y} C${x+d} ${y} ${X-d} ${Y} ${X} ${Y}`
 const h=Math.abs(y-Y)>100?(y+Y)/2:Math.min(y,Y)-68
 return `M${x} ${y} C${x+46} ${y} ${x+46} ${h} ${x} ${h} H${X} C${X-46} ${h} ${X-46} ${Y} ${X} ${Y}`
}
const brief=n=>{
 switch(n.type){
  case 'highpass':case 'lowpass':return fmt(n.cutoff)+' Hz'
  case 'sine':return fmt(n.frequency)+' Hz'
  case 'input':case 'parameter':return fmt(n.start)
  case 'gain':return '× '+fmt(n.gain)
  case 'limit':return fmt(n.min)+' … '+fmt(n.max)
  case 'formula':case 'derivative':return n.expr
  default:return {output:'OUT',sum:'A + B',subtract:'A − B',product:'A × B',divide:'A / B',integrator:'1 / s'}[n.type]||''
 }
}

export function mountDiagram({root,icon,esc,changed,status,monitor}){
 const symbol=(type,size=16)=>curves[type]?`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 2v20h20" opacity=".35"/><path d="${curves[type]}"/></svg>`:icon(signs[type],size)
 const tool=(cmd,title,glyph)=>`<button type="button" aria-label="${title}" title="${title}" data-tool="${cmd}">${icon(glyph,15)}</button>`
 root.innerHTML=`<div class="bdShelf"><div class="bdHeadline">Biblioteca</div>
  ${categories.map(([label,types])=>`<div class="bdGroup">${label}</div>`+types.map(t=>`<button draggable="true" data-add="${t}" title="Añadir ${blockTypes[t].label}" style="--bd:${tint(t)}">${symbol(t)}${blockTypes[t].label}</button>`).join('')).join('')}</div>
  <div class="bdMiddle">
   <div class="bdBoard" tabindex="0" role="group" aria-label="Diagrama de bloques FMI">
    <div class="bdWorld"><svg class="bdWires" aria-label="Conexiones entre bloques"></svg><div class="bdBoxes"></div></div>
   </div>
   <div class="bdToolbar">${tool('undo','Deshacer cambio en bloques','Undo2')+tool('redo','Rehacer cambio en bloques','Redo2')}<span class="bdTip">Une una salida con una entrada</span>${tool('out','Alejar diagrama','Minus')}<output class="bdZoom"></output>${tool('in','Acercar diagrama','Plus')+tool('fit','Encuadrar todos los bloques','Scan')}</div>
  </div>
  <div class="bdProps"></div>`
 const get=q=>root.querySelector(q),board=get('.bdBoard'),world=get('.bdWorld'),boxes=get('.bdBoxes'),wires=get('.bdWires'),props=get('.bdProps')
 let graph={nodes:[],edges:[]},picked=null,selectedEdge=null,link=null,drag=null,values={},scale=1,tx=0,ty=0
 const history=[],future=[]
 const node=id=>graph.nodes.find(n=>n.id===id)
 const loc=e=>{const r=board.getBoundingClientRect();return {x:(e.clientX-r.left-tx)/scale,y:(e.clientY-r.top-ty)/scale}}
 const button=k=>get('[data-tool="'+k+'"]')
 const syncTools=()=>{button('undo').disabled=!history.length;button('redo').disabled=!future.length}
 function transform(){
  world.style.transform=`translate(${tx}px,${ty}px) scale(${scale})`
  board.style.backgroundPosition=tx+'px '+ty+'px'
  board.style.backgroundSize=24*scale+'px '+24*scale+'px'
  get('.bdZoom').textContent=Math.round(scale*100)+'%'
 }
 function fit(){
  if(!board.clientWidth||!board.clientHeight)return
  const all=graph.nodes
  if(!all.length){tx=ty=0;scale=1;transform();return}
  const minX=Math.min(...all.map(n=>n.x)),minY=Math.min(...all.map(n=>n.y))
  const w=Math.max(...all.map(n=>n.x+width))-minX,h=Math.max(...all.map(n=>n.y+nodeHeight(n)))-minY
  scale=Math.max(.08,Math.min(1.35,(board.clientWidth-64)/w,(board.clientHeight-42)/h))
  tx=(board.clientWidth-w*scale)/2-minX*scale;ty=(board.clientHeight-h*scale)/2-minY*scale
  transform()
 }
 function zoom(factor,x=board.clientWidth/2,y=board.clientHeight/2){
  const next=Math.max(.08,Math.min(2.2,scale*factor))
  tx=x-(x-tx)*next/scale;ty=y-(y-ty)*next/scale;scale=next;transform()
 }
 function renderWires(preview){
  wires.innerHTML=graph.edges.map((e,i)=>{
   const a=node(e.from),b=node(e.to)
   if(!a||!b)return ''
   const x=b.x-9,y=b.y+portY(b,e.port),path=pathTo(a.x+width+4,a.y+portY(a,-1),x,y)
   const ink=selectedEdge===e?'#fff':tint(a.type)
   return `<g data-edge="${i}" style="color:${ink}"><title>${esc(a.name)} → ${esc(b.name)}</title><path d="${path}" class="bdHit"/><path class="bdLine" d="${path}"/><path fill="currentColor" d="M${x-4} ${y-4}l7 4-7 4z"/></g>`
  }).join('')
  if(preview&&link){
   const n=node(link.id),out=link.port===-1,x=n.x+(out?width:0),y=n.y+portY(n,link.port)
   const d=out?pathTo(x,y,preview.x,preview.y):pathTo(preview.x,preview.y,x,y)
   wires.insertAdjacentHTML('beforeend',`<path d="${d}" class="bdLine bdPending"/>`)
  }
 }
 function renderBoard(){
  boxes.innerHTML=graph.nodes.map(n=>{
   const port=(i,label)=>{
    const used=graph.edges.some(e=>i===-1?e.from===n.id:e.to===n.id&&e.port===i)
    const active=link?.id===n.id&&link?.port===i
    return `<button type="button" data-port="${i}" class="bdPin ${i===-1?'bdOut':''} ${used?'linked':''} ${active?'chosen':''}" style="top:${portY(n,i)}px" aria-label="${esc(label)} de ${esc(n.name)}" title="${esc(label)} · ${esc(n.name)}"></button>`
   }
   const inputs=getBlockInputs(n)
   return `<div data-node="${n.id}" tabindex="0" role="group" aria-label="Bloque ${esc(n.name)}" class="bdNode ${n.id===picked?'chosen':''}" style="--bd:${tint(n.type)};left:${n.x}px;top:${n.y}px;height:${nodeHeight(n)}px">
    <div class="bdCap">${symbol(n.type,17)}<strong>${blockTypes[n.type].label}</strong></div>
    <div class="bdName" title="${esc(n.name)}">${esc(n.name)}</div>
    <div class="bdRead"><span title="${esc(brief(n))}">${esc(brief(n))}</span><output>${fmt(values[n.name])}</output></div>
    ${inputs.map((p,i)=>port(i,'Entrada '+p)).join('')}${n.type!=='output'?port(-1,'Salida'):''}
   </div>`
  }).join('')
  renderWires()
  get('.bdTip').textContent=link?(link.port===-1?'Elige una entrada · Esc cancela':'Elige una salida · Esc cancela'):'Une una salida con una entrada'
  syncTools()
 }
 function inspector(routesOnly=false){
  const n=node(picked)
  if(selectedEdge){
   const a=node(selectedEdge.from),b=node(selectedEdge.to)
   props.innerHTML=`<div class="bdHeadline">Conexión</div><p>${esc(a.name)} → ${esc(b.name)}</p><p>Puerto · ${esc(getBlockInputs(b)[selectedEdge.port])}</p><button class="bdDelete" data-tool="delete">${icon('Unlink',14)}Quitar conexión</button>`
   return
  }
  if(!n){
   props.innerHTML='<div class="bdHeadline">Propiedades</div><p>Elige un bloque para ajustar sus parámetros.</p><p>Pulsa o arrastra un bloque de la biblioteca para añadirlo. Une los círculos de izquierda a derecha.</p>'
   return
  }
  const spec=blockTypes[n.type]
  const field=(k,label,num=false)=>`<label>${label}<input type="${num?'number':'text'}" ${num?'step="any"':'maxlength="'+(k==='name'?48:k==='unit'?28:384)+'"'} value="${esc(n[k]??'')}" data-prop="${k}"></label>`
  const routes=getBlockInputs(n).map((name,i)=>{
   const incoming=graph.edges.find(e=>e.to===n.id&&e.port===i)
   const choices=graph.nodes.filter(o=>o.type!=='output'&&(!formula(n)||o.name===name))
   return `<label>${esc(name)}<select aria-label="Conexión ${esc(name)}" data-input="${i}"><option value="">Sin conectar</option>${choices.map(o=>`<option value="${o.id}" ${o.id===incoming?.from?'selected':''}>${esc(o.name)}</option>`).join('')}</select></label>`
  }).join('')
  const links=routes?'<div class="bdGroup">Conexiones</div>'+routes:''
  if(routesOnly){
   props.querySelector('.bdConnections').innerHTML=links
   return
  }
  props.innerHTML=`<div class="bdHeadline">Propiedades ${tool('delete','Eliminar bloque','Trash2')}</div>
   <div class="bdTitle" style="--bd:${tint(n.type)}">${symbol(n.type,19)}${spec.label}</div>
   ${field('name','Variable')+Object.entries(spec.params).map(([k,p])=>field(k,p.label,k!=='expr')).join('')+field('unit','Unidad')}
   <div class="bdConnections" style="display:contents">${links}</div>
   <button type="button" data-tool="plot" class="bdPlot">${icon('ChartSpline',15)}Ver en monitor</button>`
 }
 function render(){renderBoard();inspector()}
 function select(id,edge=null){
  picked=id;selectedEdge=edge
  for(const el of boxes.children)el.classList.toggle('chosen',el.dataset.node===id)
  renderWires();inspector()
 }
 function save(previous=structuredClone(graph)){
  history.push(previous);if(history.length>50)history.shift()
  future.length=0
 }
 function finish(keepFields=false){
  link=selectedEdge=null
  values={}
  renderBoard();inspector(keepFields)
  changed(graph)
 }
 function undo(stack,other){
  if(!stack.length)return
  other.push(structuredClone(graph));graph=stack.pop()
  if(!node(picked))picked=null
  finish()
 }
 function remove(){
  if(selectedEdge)graph.edges=graph.edges.filter(e=>e!==selectedEdge)
  else if(picked){graph.nodes=graph.nodes.filter(n=>n.id!==picked);graph.edges=graph.edges.filter(e=>e.from!==picked&&e.to!==picked);picked=null}
  finish()
 }
 function add(type,at){
  if(!Object.hasOwn(blockTypes,type))return
  if(graph.nodes.length>=48){status('El diagrama admite hasta 48 bloques.',true);return}
  save()
  const base=blockTypes[type].label.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll(' ','_')
  let i=1
  while(node('b'+i)||graph.nodes.some(n=>n.name===base+i))i++
  let x=at?at.x-width/2:Math.max(30,...graph.nodes.map(n=>n.x+width+68)),y=at?at.y-height/2:32
  if(!at&&node(picked)){
   const current=node(picked)
   x=current.x+width+68;y=current.y
   while(graph.nodes.some(n=>Math.abs(n.x-x)<width+10&&Math.abs(n.y-y)<height+12))y+=height+38
  }
  const n={id:'b'+i,type,name:base+i,unit:'',x:Math.round(x),y:Math.round(y)}
  for(const [k,p] of Object.entries(blockTypes[type].params))n[k]=p.default
  graph.nodes.push(n);picked=n.id;finish()
  if(!at)fit()
 }
 function connect(from,to,port){
  const a=node(from),b=node(to)
  if(!a||!b||a.type==='output'||port<0)return
  if(formula(b)&&getBlockInputs(b)[port]!==a.name){status('La expresión necesita la variable '+getBlockInputs(b)[port]+'.',true);return}
  save()
  graph.edges=graph.edges.filter(e=>e.to!==to||e.port!==port)
  graph.edges.push({from,to,port});picked=to;finish()
 }
 function pinAt(el){
  const b=el?.closest?.('[data-port]')
  return b&&boxes.contains(b)?{id:b.closest('[data-node]').dataset.node,port:Number(b.dataset.port)}:null
 }
 function pin(p){
  if(link&&link.id===p.id&&link.port===p.port)link=null
  else if(link&&(link.port<0)!==(p.port<0)){
   const i=link.port<0?p:link,o=link.port<0?link:p
   connect(o.id,i.id,i.port);return
  }else link=p
  renderBoard()
 }
 function updateProperty(el){
  const n=node(picked)
  if(!n)return
  if(el.dataset.input!==undefined){
   const port=Number(el.dataset.input)
   if(el.value)connect(el.value,n.id,port)
   else {save();graph.edges=graph.edges.filter(e=>e.to!==n.id||e.port!==port);finish()}
   return
  }
  const k=el.dataset.prop
  if(!k)return
  const old=n[k],value=el.type==='number'?el.valueAsNumber:el.value.trim()
  if(old===value)return
  if((el.type==='number'&&!Number.isFinite(value))||(k==='name'&&(!/^[A-Za-z_]\w{0,47}$/.test(value)||graph.nodes.some(o=>o!==n&&o.name===value)))){
   el.value=old;status('Revisa el valor. Cada variable necesita un nombre único con letras sin tilde, cifras o guiones bajos.',true);return
  }
  save()
  n[k]=value
  if(k==='name')for(const o of graph.nodes)if(formula(o))o.expr=renameBlockReference(o.expr,old,value)
  if(k==='expr'||k==='name'){
   const byName=new Map(graph.nodes.map(o=>[o.name,o]))
   for(const o of graph.nodes)if(formula(o)){
    graph.edges=graph.edges.filter(e=>e.to!==o.id)
    getBlockInputs(o).forEach((ref,port)=>{
     const source=byName.get(ref)
     if(source&&source.type!=='output')graph.edges.push({from:source.id,to:o.id,port})
    })
   }
  }
  // Blurring a field fires change before the following click or Tab. Keep
  // those input elements in place so the next control can receive focus.
  el.value=String(value)
  finish(true)
 }

 props.addEventListener('change',e=>updateProperty(e.target))
 props.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input'))e.target.blur()})
 root.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.add){add(b.dataset.add);return}
  if(b.dataset.port!==undefined){if(e.detail===0)pin(pinAt(b));return}
  switch(b.dataset.tool){
   case 'out':zoom(.8);break
   case 'in':zoom(1.25);break
   case 'fit':fit();break
   case 'delete':save();remove();break
   case 'plot':monitor(node(picked)?.name);break
   case 'undo':undo(history,future);break
   case 'redo':undo(future,history);break
  }
 })
 root.addEventListener('dragstart',e=>{
  const b=e.target.closest('[data-add]')
  if(!b)return
  e.dataTransfer.effectAllowed='copy'
  e.dataTransfer.setData('application/x-axis-block',b.dataset.add)
 })
 board.addEventListener('dragover',e=>{
  if(e.dataTransfer.types.includes('application/x-axis-block')){
   e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect='copy'
  }
 })
 board.addEventListener('drop',e=>{
  const type=e.dataTransfer.getData('application/x-axis-block')
  if(!Object.hasOwn(blockTypes,type))return
  e.preventDefault();e.stopPropagation();add(type,loc(e))
 })
 board.addEventListener('wheel',e=>{
  e.preventDefault()
  const b=board.getBoundingClientRect()
  zoom(e.deltaY<0?1.12:1/1.12,e.clientX-b.left,e.clientY-b.top)
 },{passive:false})
 board.addEventListener('pointerdown',e=>{
  if(e.button!==0||drag||!e.isPrimary)return
  e.preventDefault()
  const pin=pinAt(e.target),el=e.target.closest('[data-node]'),edge=e.target.closest('[data-edge]')
  board.focus({preventScroll:true})
  if(edge){
   link=null;select(null,graph.edges[Number(edge.dataset.edge)]);renderBoard()
   return
  }
  const n=el&&node(el.dataset.node)
  if(!pin){
   if(link){link=null;renderBoard()}
   select(n?.id||null)
  }
  board.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,pin,n,ox:n?n.x:tx,oy:n?n.y:ty,x:e.clientX,y:e.clientY,moved:false}
 })
 board.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!drag.moved&&Math.hypot(dx,dy)<4)return
  if(!drag.moved){
   drag.moved=true
   if(drag.pin){link=drag.pin;renderBoard()}
   else if(drag.n)drag.original=structuredClone(graph)
  }
  if(drag.pin){renderWires(loc(e));return}
  if(drag.n){
   const n=drag.n,el=boxes.querySelector('[data-node="'+n.id+'"]')
   n.x=Math.round(drag.ox+dx/scale);n.y=Math.round(drag.oy+dy/scale)
   el.style.left=n.x+'px';el.style.top=n.y+'px'
   renderWires()
  }else{tx=drag.ox+dx;ty=drag.oy+dy;transform()}
 })
 function endDrag(e){
  if(!drag||drag.id!==e.pointerId)return
  const d=drag;drag=null
  if(e.type!=='pointerup'){
   if(d.original)Object.assign(d.n,{x:d.ox,y:d.oy})
   link=null;render();return
  }
  if(d.pin){
   if(!d.moved){pin(d.pin);return}
   const target=pinAt(document.elementFromPoint(e.clientX,e.clientY))
   if(target)pin(target)
   else {link=null;renderBoard()}
  }else if(d.moved&&d.n){save(d.original);finish()}
 }
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])board.addEventListener(evt,endDrag)
 const cancel=()=>{
  if(!link&&!drag)return false
  if(drag?.original)Object.assign(drag.n,{x:drag.ox,y:drag.oy})
  drag=link=null;render();return true
 }
 root.closest('dialog').addEventListener('cancel',e=>{if(!root.hidden&&cancel())e.preventDefault()})
 root.addEventListener('keydown',e=>{
  if(e.isComposing||e.target.matches('select,input,textarea'))return
  if(e.key==='Escape'&&cancel()){e.preventDefault();e.stopPropagation();return}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
   e.preventDefault()
   if(e.shiftKey)undo(future,history);else undo(history,future)
  }
  if((e.key==='Delete'||e.key==='Backspace')&&(selectedEdge||picked)){
   e.preventDefault();save();remove()
  }
  if(e.key==='Enter'&&e.target.dataset.node){e.preventDefault();select(e.target.dataset.node)}
 })
 new ResizeObserver(()=>{if(!root.hidden&&!drag)fit()}).observe(board)
 return {
  load(blocks,keep=false){
   graph=blocks;drag=link=selectedEdge=null
   if(!keep){
    history.length=future.length=0
    picked=graph.nodes.find(n=>n.type==='lowpass'||n.type==='derivative')?.id||graph.nodes[0]?.id||null
   }else if(!node(picked))picked=null
   render()
   if(!keep)fit()
  },
  fit,
  sample(readings){
   values=readings
   for(const el of boxes.children){
    const value=fmt(values[node(el.dataset.node)?.name]),out=el.querySelector('output')
    if(out.textContent!==value)out.textContent=value
   }
  }
 }
}
