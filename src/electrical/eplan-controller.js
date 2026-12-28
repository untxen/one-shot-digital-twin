import {makeWiring} from './eplan-layer.js'
import {parseEplan,readEplan,writeEplan} from './eplan-import.js'
import {mountWiring} from './eplan-panel.js'

const jsonLimit=32*1024*1024
const format='EasyTwin.Wiring'
const modes=['both','scene','only']
const text=(value,n=300)=>typeof value==='string'?value.slice(0,n):''
const messages=list=>Array.isArray(list)?list.filter(v=>typeof v==='string').slice(0,2000).map(v=>text(v,450)):[]
const empty=()=>({rows:[],mode:'scene',query:'',id:'',cable:''})

function packageData(source){
 if(typeof source!=='string'||source.length>jsonLimit||new TextEncoder().encode(source).length>jsonLimit)throw Error('El proyecto de cableado no puede superar 32 MiB.')
 let value
 try{value=JSON.parse(source.trimStart())}catch{throw Error('El documento de cableado no contiene JSON válido.')}
 if(!value||value.version!==1||value.format!=null&&value.format!==format||
  !Array.isArray(value.rows)||!value.rows.length||value.rows.length>2000||
  !Array.isArray(value.bindings)||value.bindings.length>4000||
  !Array.isArray(value.anchors)||value.anchors.length>2000||!modes.includes(value.mode))throw Error('Se esperaba un proyecto de cableado de Easy Twin con conexiones, correspondencias y anclajes.')
 const {warnings,format:_,...saved}=value
 return {saved,warnings:messages(warnings)}
}

function summary(state,warnings){
 const {rows,mode,query,id,cable}=state
 return {total:rows.length,connected:rows.filter(r=>r.connected).length,visible:rows.filter(r=>r.visible).length,
  matched:rows.filter(r=>r.matches!==false).length,mode,query:text(query,512),id:text(id,512),cable:text(cable,512),
  warningCount:warnings.length,warnings:warnings.slice(0,4)}
}

// Keep bulk coordinates in the downloadable project. A model call only needs
// enough information to choose a cable, find its endpoints and frame a wire.
function pageOf(state,warnings,{offset=0,limit=20}){
 if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1)throw Error('Usa un inicio desde cero y un límite positivo.')
 limit=Math.min(limit,50)
 const head=summary(state,warnings),rows=[]
 const matching=state.rows.filter(r=>r.matches!==false)
 let used=JSON.stringify(head).length
 for(const r of matching.slice(offset,offset+limit)){
  const {route,...rest}=r
  const item={...rest,routePoints:route?.length||0}
  for(const key of Object.keys(item))if(typeof item[key]==='string')item[key]=text(item[key],key==='description'?180:512)
  const size=JSON.stringify(item).length
  if(rows.length&&used+size>32000)break
  used+=size;rows.push(item)
 }
 const next=offset+rows.length
 return {...head,offset,limit,next:next<matching.length?next:null,rows}
}

export function createWiringController({icon,download,view,scene,objects,path,label,notice,mount=mountWiring}){
 let layer=null,panel=null,index=null,warnings=[],pending=null,state=empty()
 const ensure=()=>layer??=makeWiring({doc:scene(),map:objects(),view})
 const read=()=>({...state,warnings,objects:index??=Array.from(objects().values(),o=>({id:o.uuid,name:label(o),path:path(o)}))})
 function open(){
  ensure()
  panel??=mount({icon,read,execute:action,loadFile,download})
  panel.open()
 }
 function cancel(){
  pending?.abort()
  pending=null
 }
 function reset(){
  cancel()
  panel?.close()
  layer?.dispose()
  layer=null;index=null;warnings=[];state=empty()
 }
 function restoreView(){
  cancel()
  panel?.close()
  if(layer&&state.mode==='only'){
   state=layer.filter({mode:'both'})
   panel?.update()
   view.invalidate()
  }
 }
 function refresh(){
  index=null
  if(!layer)return
  layer.reindex(objects())
  state=layer.list()
  panel?.update()
  view.invalidate()
 }
 function update(){layer?.update()}
 function camera(){
  if(!view.camera||!view.orbit)return
  if(view.camera.isOrthographicCamera)view.setCamera('perspective')
  const c=view.camera,aim=view.orbit.target
  const stage=view.host?.getBoundingClientRect?.()
  const panelBox=globalThis.document?.getElementById('wiringPanel')?.getBoundingClientRect()
  const covered=stage?.width&&panelBox?.width?Math.max(0,Math.min(.4,(stage.right-panelBox.left)/stage.width)):0
  const aspect=c.aspect||1
  aim.set(0,1.3,1.75)
  c.fov=43;c.near=.04;c.far=350;c.zoom=1
  c.position.set(17,-23,18).sub(aim).multiplyScalar(Math.max(1,1.3/(aspect*(1-covered))))
  if(covered){
   const right=c.up.clone().cross(c.position).normalize()
   aim.addScaledVector(right,c.position.length()*Math.tan(c.fov*Math.PI/360)*aspect*covered)
  }
  c.position.add(aim)
  c.updateProjectionMatrix();view.orbit.update()
 }
 // Parsing and file selection never clear the previous layer. A scene change,
 // a newer import or a manual change invalidates every older pending read.
 async function replace(readSource,demo=false){
  cancel()
  const active=pending=new AbortController(),doc=scene()
  try{
   const next=await readSource(active.signal)
   if(pending!==active||doc!==scene())return {cancelled:true}
   if(!next.saved&&!next.rows?.length)throw Error('La lista no contiene conexiones válidas.')
   const target=ensure()
   state=next.saved?target.restore(next.saved):target.load(next.rows)
   warnings=messages(next.warnings)
   if(demo){
    if(state.mode!=='both')state=target.filter({mode:'both'})
    open();camera()
   }
   panel?.update()
   view.invalidate()
   const status=summary(state,warnings)
   notice?.(status.connected+' de '+status.total+' conexiones vinculadas'+(warnings.length?' · '+warnings.length+' avisos':''))
   return status
  }catch(error){
   if(pending!==active||doc!==scene())return {cancelled:true}
   throw error
  }finally{if(pending===active)pending=null}
 }
 function loadFile(file){
  return replace(async()=>{
   if(/\.json$/i.test(file.name)||file.type==='application/json'){
    if(file.size>jsonLimit)throw Error('El proyecto de cableado no puede superar 32 MiB.')
    return packageData(await file.text())
   }
   return readEplan(file)
  })
 }
 async function action(name,p={}){
  if(name==='wiring.open'){open();return {open:true,...summary(state,warnings)}}
  if(name==='wiring.list')return pageOf(state,warnings,p)
  if(name==='wiring.demo'){
   if(!scene()?.factory)throw Error('Abre primero la fábrica Nova Cola para situar las conexiones de la demo.')
   return replace(async signal=>{
    const r=await fetch('./Nova_Cola_07_EPLAN.csv',{signal,credentials:'omit',mode:'same-origin',redirect:'error',referrerPolicy:'no-referrer'})
    if(!r.ok)throw Error('No se pudo cargar el ejemplo de conexiones de la fábrica.')
    return parseEplan(await r.text())
   },true)
  }
  if(name==='wiring.import')return replace(()=>{
   if(typeof p.csv!=='string'||!p.csv.trim())throw Error('Pega una lista de conexiones CSV o un proyecto JSON de Easy Twin.')
   return p.csv.trimStart().startsWith('{')?packageData(p.csv):parseEplan(p.csv)
  })
  if(!layer||!state.rows.length)throw Error('Carga una lista de conexiones o abre la demo de cableado.')
  if(name==='wiring.export'){
   const kind=p.format||'json'
   if(!['json','csv'].includes(kind))throw Error('Elige JSON o CSV.')
   const saved=layer.save()
   const payload=kind==='json'?JSON.stringify({format,...saved,warnings}):writeEplan(saved.rows)
   if(kind==='json'&&new TextEncoder().encode(payload).length>jsonLimit)throw Error('Este proyecto supera 32 MiB. Divide la lista por zonas antes de guardar el JSON.')
   const base=(scene().name||'Escena').replace(/\.[^.]*$/,'').replace(/[^\w.-]+/g,'_').slice(0,100)
   const file=base+'_EPLAN.'+kind
   download(payload,file)
   return {file,format:kind,total:saved.rows.length}
  }
  if(name==='wiring.bind'){
   if(!p.endpoint||typeof p.id!=='string')throw Error('Indica el extremo y su objeto de la escena.')
   cancel()
   state=layer.bind(p.endpoint,p.id,p.offset)
  }else if(name==='wiring.filter'){
   if(p.mode!==undefined&&!modes.includes(p.mode))throw Error('Elige scene, both u only.')
   cancel()
   state=layer.filter(p)
  }else if(name==='wiring.focus'){
   cancel()
   state=layer.focus(p.id||undefined)
  }else throw Error('Comando de cableado desconocido.')
  panel?.update()
  view.invalidate()
  return summary(state,warnings)
 }
 return {reset,refresh,update,action,restoreView}
}
