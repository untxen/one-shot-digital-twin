import {english} from './english.js'
import {languageKey as key,initialLanguage,setLanguage,validLanguage as valid} from '../physical/language.js'

// The editor builds a number of panels lazily. Keep their source strings in
// weak references so that switching languages does not rebuild the scene,
// lose focus, restart a simulation, or retain discarded DOM subtrees.
const originals=new WeakMap()
const attrs=['title','aria-label','placeholder','alt','data-prompt']
const skip='script,style,pre,code,canvas,[contenteditable=true],[translate=no],#filename,#tree .row,#crumb,#cpContext,#cpChat .cpMsg,#cpChat details,#results .asset strong,.jointfield,#tcp,[data-lamp],:is(#ja,#jb,#newa,#newb) option:not([value=""]),#preset option[value="-1"],[data-act^="sel-"],[data-act^="cam-"],#flowActor option[value]:not([value=""]):not([value=":manual"]),#cpModel,#cpCode,#cpKey code,#photoPending span'
export function originalText(el){
 const node=el.firstChild,entry=originals.get(node)?.text
 return entry?.output===el.textContent?entry.source:el.textContent
}
const direct=text=>Object.hasOwn(english,text)?english[text]:text
export function translate(text){
 if(!text)return text
 const value=text.trim()
 let out=direct(value)
 if(out===value){
  out=value
   .replace(/^([\d.,]+) L · (.+)$/,(_,n,state)=>n.replace(',','.')+' L · '+direct(state))
   .replace(/^(-?\d+),(\d+)(°| m| cm| mm| m\/s²?| L| %)$/,'$1.$2$3')
   .replace(/^(\d+ fps · \d+),(\d+×)$/,'$1.$2')
   .replace(/^Página (\d+)$/,'Page $1')
   .replace(/^(Objeto|Ancla) ([XYZ])$/,(_,k,axis)=>direct(k)+' '+axis)
   .replace(/^(\d+) anclajes?$/,(_,n)=>n+(n==='1'?' attachment':' attachments'))
   .replace(/^Fresado · canal (\d+)$/,'Milling · slot $1')
   .replace(/^Pasada (\d+\/\d+)$/,'Pass $1')
   .replace(/^Señales · (\d+)$/,'Signals · $1')
   .replace(/^(\d+) de (\d+) conexiones vinculadas$/,'$1 of $2 connections linked')
   .replace(/^(\d+) conductores$/,'$1 wires')
   .replace(/^Mostrar más · (\d+) restantes$/,'Show more · $1 remaining')
   .replace(/^Eje ([XYZ]) · (Metros|Centímetros|Milímetros)$/,(_,axis,unit)=>axis+' axis · '+({Metros:'Meters',Centímetros:'Centimeters',Milímetros:'Millimeters'})[unit])
   .replace(/^(\d+) mallas\s+·\s+([\d.]+) triángulos$/,(_,a,b)=>a+(a==='1'?' mesh':' meshes')+' · '+Number(b.replaceAll('.','')).toLocaleString('en-US')+' triangles')
   .replace(/^Reproducir a ([\d,]+×)$/,(_,speed)=>'Play at '+speed.replace(',','.'))
   .replace(/^Luz · (.+)$/,(_,type)=>'Light · '+direct(type))
   .replace(/^Impactos · /,'Impacts · ')
   .replace(/^(Ligeras|Pesadas|Muy pesadas) · /,(_,k)=>({'Ligeras':'Light','Pesadas':'Heavy','Muy pesadas':'Very heavy'})[k]+' · ')
   .replace(/^(\d+\/\d+) caídas · /,'$1 down · ')
   .replace(/^Compresión máx. (\d+) %$/,'Peak compression $1%')
   .replace(/^(\d+) kg por caja · (\d+) kg en total · (\d+) contactos directos · velocidad ([\d,]+) m\/s · pliegue residual (\d+) %$/,(_,m,total,hits,v,d)=>m+' kg per box · '+total+' kg total · '+hits+' direct contacts · speed '+v.replace(',','.')+' m/s · residual crease '+d+'%')
   .replace(/^Último contacto · /,'Last contact · ')
   .replace(/^(\d+) de (\d+)$/,'$1 of $2')
   .replace(/^(\d+ × \d+ px) · Resolución del visor$/,'$1 · Viewport resolution')
   .replace(/^Entrada de (.+)$/,(_,title)=>'Input of '+direct(title))
   .replace(/^Eje (\d+)\s*·/,'Axis $1 ·')
   .replace(/^Cámara (\d+)$/,'Camera $1')
   .replace(/^Objetivo · /,'Target · ')
   .replace(/^Error de posición · /,'Position error · ')
   .replace(/^Objetivo sin alcanzar · /,'Target out of reach · ')
   .replace(/^Fotografía de /,'Photo of ')
   .replace(/^Paso (\d+) · (.+)$/,(_,i,label)=>'Step '+i+' · '+direct(label))
   .replace(/^Siguiente · (.+)$/,(_,label)=>'Next · '+direct(label))
   .replace(/^Completado · (\d+) pasos$/,'Completed · $1 steps')
   .replace(/^(R03 · (?:OK|STOP) · CV-03) · (\d+) pasos$/,'$1 · $2 steps')
   .replace(/^Paso (\d+) \/ (\d+)$/,'Step $1 / $2')
   .replace(/^Ir al paso. Paso actual /,'Jump to step. Current step ')
   .replace(/^(\d+)\. (.+)$/,(_,n,title)=>n+'. '+direct(title))
 }
 return value===out?text:text.replace(value,()=>out)
}
function update(node,attr,en){
 const raw=attr?node.getAttribute(attr):node.data
 if(!raw)return
 const name=attr||'text'
 const saved=originals.get(node)
 const prior=saved?.[name]
 const source=prior?.output===raw?prior.source:raw
 let output=en?translate(source):source
 if(!attr){
  const el=node.parentElement
  if(el.matches('textarea,option:not([value])'))return
  // User-defined labels in a graph do not belong to the UI dictionary.
  if(el.matches('.node>div>strong')){
   const parent=el.parentElement
   const title=originals.get(parent)?.title?.source||parent.title
   if(title!==source&&source!=='Detener')return
  }
  if(el.matches('.node>small')&&!/^(Eje \d+\s*·|Cámara \d+$|Física libre$|Control de ejes$|Aplicar pose$|Restaurar pose$)/.test(source))return
 }
 if(output===raw)return
 if(en){
  const entries=saved||{}
  entries[name]={source,output}
  originals.set(node,entries)
 }else delete saved[name]
 if(attr)node.setAttribute(attr,output)
 else node.data=output
}

export function mountLanguage(){
 const selector=document.getElementById('language')
 if(!selector)return
 const page=new URL(location.href)
 const requested=page.searchParams.get('lang')
 const observer=new MutationObserver(records=>{
  for(const record of records){
   if(!record.target.isConnected)continue
   if(record.type==='childList'){
    for(const node of record.addedNodes)if(node.isConnected)visit(node,true)
   }else if(record.type==='attributes'){
    if(!record.target.closest(skip))update(record.target,record.attributeName,true)
   }else visit(record.target,true)
  }
 })
 function visit(node,en){
  const el=node.nodeType===3?node.parentElement:node
  if(!el?.closest||el.closest(skip))return
  function walk(n){
   if(n.nodeType===3){update(n,null,en);return}
   if(n.nodeType!==1||n.matches(skip))return
   for(const attr of attrs)if(n.hasAttribute(attr))update(n,attr,en)
   for(const child of n.childNodes)walk(child)
  }
  walk(node)
 }
 function set(lang,persist){
  const en=lang==='en'
  observer.disconnect()
  selector.value=lang
  document.documentElement.lang=lang
  if(persist)setLanguage(lang)
  if(page.searchParams.has('lang')&&page.searchParams.get('lang')!==lang){
   page.searchParams.set('lang',lang)
   try{history.replaceState(history.state,'',page)}catch{}
  }
  visit(document.body,en)
  if(en)observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs})
  document.dispatchEvent(new Event('easy-twin-language'))
 }
 selector.onchange=()=>set(selector.value,true)
 window.addEventListener('storage',e=>{if(!valid(requested)&&e.key===key&&valid(e.newValue))set(e.newValue,false)})
 set(initialLanguage(page.search),false)
}
