// One timebase and one vertical scale for both channels. A pointer selects
// an actual recorded sample, never an interpolated process value.
const colors=['#62dbc8','#ffad68']
const scopes=new WeakMap()
let nextId=0
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))
const number=(v,digits=6)=>Number.isFinite(v)?String(+v.toPrecision(digits)):'—'
const pixel=v=>+v.toFixed(2)
const seconds=t=>number(+t.toFixed(4),9)+' s'

function nearest(rows,time){
 let lo=0,hi=rows.length-1
 while(lo<hi){
  const i=(lo+hi)>>1
  if(rows[i].time<time)lo=i+1
  else hi=i
 }
 return lo&&time-rows[lo-1].time<rows[lo].time-time?lo-1:lo
}

function bind(graph){
 const scope={id:'mdArea'+(++nextId),width:graph.clientWidth||960,height:graph.clientHeight||150,cursor:null}
 graph.setAttribute('preserveAspectRatio','none')
 graph.setAttribute('tabindex','0')
 const point=e=>{
  const rect=graph.getBoundingClientRect()
  if(!rect.width)return
  scope.cursor=clamp((e.clientX-rect.left)/rect.width,0,1)
  scope.inspect?.()
 }
 const hide=()=>{scope.cursor=null;scope.inspect?.()}
 graph.addEventListener('pointermove',point)
 graph.addEventListener('pointerdown',point)
 graph.addEventListener('pointerleave',hide)
 graph.addEventListener('pointercancel',hide)
 graph.addEventListener('blur',hide)
 graph.addEventListener('keydown',e=>{
  if(!scope.inspect||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
  e.preventDefault();e.stopPropagation()
  scope.inspect(e.key)
 })
 if(typeof ResizeObserver!=='undefined'){
  const observer=new ResizeObserver(([{contentRect:{width,height}}])=>{
   if(!width||!height||width===scope.width&&height===scope.height)return
   scope.width=width;scope.height=height
   if(graph.firstElementChild)scope.paint?.()
  })
  observer.observe(graph)
 }
 scopes.set(graph,scope)
 return scope
}

export function drawScope(graph,history,state,names){
 const scope=scopes.get(graph)||bind(graph)
 const channels=[...new Set(names.filter(Boolean))].slice(0,2)
 if(!history.length||!channels.length||!Number.isFinite(state?.time)){
  graph.innerHTML='';scope.cursor=scope.inspect=scope.paint=null
  graph.setAttribute('aria-label','Monitor sin muestras')
  return
 }
 const start=state.running===false?history[0].time:Math.max(history[0].time,state.time-30)
 const span=Math.max(1,state.time-start)
 const rows=history.filter(r=>r.time>=start&&r.time<state.time)
 rows.push(state)
 let lo=Infinity,hi=-Infinity
 for(const {values} of rows)for(const name of channels){
  const n=values[name]
  if(Number.isFinite(n)){lo=Math.min(lo,n);hi=Math.max(hi,n)}
 }
 if(lo>hi)lo=hi=0
 const pad=(hi-lo)*.09||Math.abs(lo)*.07||1
 lo-=pad;hi+=pad
 scope.paint=()=>{
  // Keep the 960 × 150 host viewBox while drawing in CSS pixels. This also
  // keeps labels legible when the monitor gets narrower than the dialog.
  const w=Math.max(220,scope.width),h=Math.max(96,scope.height)
  const left=w<470?65:82,right=w-15,top=13,bottom=h-27
  const X=t=>pixel(left+(t-start)/span*(right-left))
  const Y=v=>pixel(bottom-(v-lo)/(hi-lo)*(bottom-top))
  const nx=w<460?2:w<740?4:6,ny=h<130?3:4
  const grid=[]
  for(let i=0;i<=ny;i++){
   const y=pixel(top+(bottom-top)*i/ny),value=hi-(hi-lo)*i/ny
   const label=number(Math.abs(value)<(hi-lo)*1e-12?0:value,w<470?3:5)
   grid.push(`<path d="M${left} ${y}H${right}" stroke="#343a44"/><text x="${left-10}" y="${y+4}" text-anchor="end">${label}</text>`)
  }
  for(let i=0;i<=nx;i++){
   const t=start+span*i/nx,x=X(t)
   grid.push(`<path d="M${x} ${top}V${bottom}" stroke="#333842" stroke-dasharray="3 4"/><text x="${x}" y="${h-8}" text-anchor="${i===nx?'end':'middle'}">${number(pixel(t),9)} s</text>`)
  }
  if(lo<0&&hi>0)grid.push(`<path d="M${left} ${Y(0)}H${right}" stroke="#697587" stroke-opacity=".62"/>`)
  const lines=channels.map((name,i)=>{
   let path='',pen=false,complete=true
   for(const row of rows){
    const n=row.values[name]
    if(!Number.isFinite(n)){pen=complete=false;continue}
    path+=(pen?'L':'M')+X(row.time)+' '+Y(n)
    pen=true
   }
   if(!path)return ''
   const x=X(state.time),n=state.values[name]
   const area=channels.length===1&&complete?`<path fill="url(#${scope.id})" d="${path}V${bottom}H${X(rows[0].time)}Z"/>`:''
   const dot=Number.isFinite(n)?`<circle cx="${x}" cy="${Y(n)}" r="${i?5.5:3.6}" fill="${i?'none':colors[i]}" stroke="${i?colors[i]:'#181a1f'}" stroke-width="1.7"/>`:''
   return area+`<path d="${path}" fill="none" stroke="${colors[i]}" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round" ${i?'stroke-dasharray="7 4"':''}/>`+dot
  }).join('')
  // Only numeric geometry, formatted numbers and constant strings enter
  // the SVG template. Variable names are inserted through textContent.
  graph.innerHTML=`<defs><linearGradient id="${scope.id}" x2="0" y2="1"><stop stop-color="#62dbc8" stop-opacity=".2"/><stop offset="1" stop-color="#62dbc8" stop-opacity="0"/></linearGradient></defs>
   <g transform="scale(${960/w} ${150/h})" fill="#a4aec1" font-size="11" style="font-variant-numeric:tabular-nums;cursor:crosshair">
    <rect width="${w}" height="${h}" fill="transparent"/>
    ${grid.join('')}${lines}
    <g data-probe="" visibility="hidden" pointer-events="none">
     <path stroke="#bfc9d9" stroke-dasharray="3 3" d="M0 ${top}V${bottom}"/>
     ${channels.map((_,i)=>`<circle r="${i?6:3.5}" stroke="${colors[i]}" stroke-width="2" fill="${i?'none':'#112829'}"/>`).join('')}
     <g data-box="">
      <rect width="196" height="${30+20*channels.length}" rx="7" stroke="#586272" fill="#101319" fill-opacity=".98"/>
      <text x="11" y="17" font-weight="600" fill="#f3f5fa"></text>
      ${channels.map((_,i)=>`<g transform="translate(11 ${36+i*20})" fill="${colors[i]}"><text></text><text x="174" text-anchor="end" font-weight="600"></text></g>`).join('')}
     </g>
    </g>
   </g>`
  const probe=graph.querySelector('[data-probe]'),box=probe.querySelector('[data-box]')
  const marks=probe.querySelectorAll('circle'),labels=box.querySelectorAll('text')
  const describe=row=>'Monitor · '+seconds(row.time)+' · '+channels.map(name=>name+' '+number(row.values[name])).join(' · ')
  channels.forEach((name,i)=>labels[1+i*2].textContent=name.length>12?name.slice(0,11)+'…':name)
  let selected
  scope.inspect=key=>{
   if(scope.cursor===null&&!key){
    selected=null;probe.setAttribute('visibility','hidden')
    graph.setAttribute('aria-label',describe(state))
    return
   }
   let index=scope.cursor===null?rows.length-1:nearest(rows,start+span*(scope.cursor*w-left)/(right-left))
   if(key==='Home')index=0
   if(key==='End')index=rows.length-1
   if(key==='ArrowLeft')index=Math.max(0,index-1)
   if(key==='ArrowRight')index=Math.min(rows.length-1,index+1)
   const row=rows[index],x=X(row.time)
   if(key)scope.cursor=x/w
   if(selected===row)return
   selected=row
   graph.setAttribute('aria-label',describe(row))
   probe.setAttribute('visibility','visible')
   probe.setAttribute('transform',`translate(${x} 0)`)
   const bx=clamp(x+212<w?x+12:x-208,4,w-200)
   box.setAttribute('transform',`translate(${bx-x} 7)`)
   labels[0].textContent=seconds(row.time)
   channels.forEach((name,i)=>{
    const n=row.values[name]
    marks[i].setAttribute('cy',Number.isFinite(n)?Y(n):-20)
    labels[2+i*2].textContent=number(n)
   })
  }
  scope.inspect()
 }
 scope.paint()
}
