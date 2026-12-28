const central='https://nvidia-simready-central.hf.space/search'
const hierarchyURL='https://nvidia-simready-central.hf.space/wikidata_hierarchy.json'
const categoryKey='central:category',cacheKey='axis.central.categories.v1',ttl=12*60*60*1000
const hub='https://huggingface.co'
const translations={palet:'wooden pallet',palets:'wooden pallets','palé':'wooden pallet','palés':'wooden pallets',pales:'wooden pallets',caja:'cardboard box',cajas:'cardboard boxes',pinza:'robot gripper',pinzas:'robot grippers',brazo:'arm','robótico':'robotic',robotico:'robotic',robot:'robot',almacen:'warehouse','almacén':'warehouse',industrial:'industrial',mesa:'table',silla:'chair',botella:'bottle',estanteria:'shelf','estantería':'shelf',contenedor:'container',tornillo:'screw',herramientas:'tools',cinta:'belt',transportadora:'conveyor',rueda:'wheel',carretilla:'forklift'}
const encode=s=>s.split('/').map(encodeURIComponent).join('/')
const safe=k=>!!k&&!k.startsWith('/')&&!k.includes('\\')&&!k.includes('\0')&&!k.includes('@')&&k.split('/').every(x=>x&&x!=='.'&&x!=='..'&&x!=='__proto__')
async function request(url,signal=new AbortController().signal,options={}){
 let r
 try{r=await fetch(url,{...options,credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.any([signal,AbortSignal.timeout(60000)])})}
 catch(e){if(signal.aborted)throw e;throw Error('No hay respuesta de Hugging Face. Comprueba la conexión y vuelve a intentarlo.')}
 if(!r.ok)throw Error('Hugging Face · '+r.status+(r.status===429?' · Límite de consultas. Espera un momento.':r.status===403||r.status===401?' · Este recurso requiere acceso.':' · Recurso no disponible.'))
 return r
}
export function identify(hit){
 const match=hit.url?.match(/^https:\/\/huggingface\.co\/datasets\/([\w.-]+\/[\w.-]+)\/(?:blob|resolve)\/([a-z0-9._-]+)\/(.+\.usd[acz]?)$/i)
 if(!match)return null
 const [,dataset,rev,p]=match
 let path;try{path=decodeURIComponent(p)}catch{return null}
 if(!safe(path)||!safe(dataset)||!safe(rev))return null
 const parts=path.split('/'),pos=parts.findIndex(x=>x.toLowerCase()==='simready_usd')
 const folder=parts.slice(0,pos>0?pos:-1).join('/')
 const name=parts.at(-1).replace(/^sm_/i,'').replace(/\.usd[acz]?$/i,'').replace(/_/g,' ')
 const image=hit.image?.match(/^[a-zA-Z0-9+/=]+$/)?'data:image/jpeg;base64,'+hit.image:'https://nvidia-simready-central.hf.space/images?asset_url='+encodeURIComponent(hit.url)
 return {url:hit.url,name:name.charAt(0).toUpperCase()+name.slice(1),dataset,rev,path,folder,image}
}
// A leaf in NVIDIA's published hierarchy can group more than one indexed qcode.
// Always use the actual property values for search, never the translated label.
export function makeCategories(entries,date=Date.now(),stale=false){
 const root={id:'',name:'Todas',children:[],codes:[],count:0,path:[]},nodes=new Map([['',root]])
 const seen=new Set()
 for(const [code,count,parts] of entries){
  if(typeof code!=='string'||!code||seen.has(code)||/[,=]/.test(code)||!Number.isSafeInteger(count)||count<1||!Array.isArray(parts)||!parts.length)continue
  seen.add(code)
  let node=root
  root.codes.push(code);root.count+=count
  for(const [id,name] of parts){
   if(!nodes.has(id)){
    const child={id,name,children:[],codes:[],count:0,path:[...node.path,id]}
    nodes.set(id,child);node.children.push(child)
   }
   node=nodes.get(id);node.codes.push(code);node.count+=count
  }
 }
 if(!root.count)throw Error('NVIDIA no devolvió categorías con modelos.')
 for(const node of nodes.values())node.children.sort((a,b)=>a.name.localeCompare(b.name,'en'))
 return {nodes,root,date,stale}
}
let loading
export function loadCategories(force=false){
 if(loading&&!force)return loading
 const load=async()=>{
  let cache
  try{
   cache=JSON.parse(globalThis.localStorage?.getItem(cacheKey)||'null')
   if(!force&&cache&&Date.now()-cache.date<ttl)return makeCategories(cache.entries,cache.date)
  }catch{cache=null}
  try{
   const [meta,stats]=await Promise.all([hierarchyURL,central+'/stats/usd_properties'].map(async url=>(await request(url)).json()))
   const entries=[]
   for(const {key,value,asset_count} of stats.kv_pairs){
    if(key!==categoryKey)continue
    const trail=meta.qcodes[value]?.path||[{label:'Sin clasificar',qcode:'folder:Other'},{label:value,qcode:value}]
    entries.push([value,asset_count,trail.map(x=>[x.qcode,x.label])])
   }
   const result=makeCategories(entries)
   try{globalThis.localStorage?.setItem(cacheKey,JSON.stringify({entries,date:result.date}))}catch{}
   return result
  }catch(e){
   if(cache)return makeCategories(cache.entries,cache.date,true)
   throw e
  }
 }
 loading=load().catch(e=>{loading=null;throw e})
 return loading
}
Object.assign(translations,{estanterías:'shelves',estanterias:'shelves',estante:'shelf',valla:'safety fence',vallas:'safety fence',verja:'machine guard',verjas:'machine guard',rodillos:'rollers',transportador:'conveyor',transportadores:'conveyors',botellas:'bottles',cartón:'cardboard',carton:'cardboard',brazo:'robot arm',brazos:'robot arms',industrial:'industrial',industriales:'industrial',seguridad:'safety',móvil:'mobile',luces:'lights'})
export async function search(q,page,signal,category=null){
 const term=q.trim().toLowerCase()
 const exact={'brazo':'industrial robot arm','brazo robótico':'industrial robot arm','cinta transportadora':'belt conveyor','transportador de rodillos':'roller conveyor','cajas de cartón':'cardboard boxes','estantería industrial':'warehouse pallet rack','valla de seguridad':'machine guard'}
 const description=Object.hasOwn(exact,term)?exact[term]:term.split(/\s+/).map(w=>Object.hasOwn(translations,w)?translations[w]:w).join(' ')
 const params={limit:17,offset:page*16,return_images:true}
 if(description)params.description=description
 let r
 if(category?.id){
  params.filter_by_properties_include_any=category.codes.map(code=>categoryKey+'='+code).join(',')
  r=await request(central,signal,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(params)})
 }else r=await request(central+'?'+new URLSearchParams(params),signal)
 const items=await r.json()
 if(!Array.isArray(items))throw Error('Formato de resultados no reconocido.')
 const hits=items.slice(0,16).map(identify).filter(Boolean)
 Object.defineProperty(hits,'hasMore',{value:items.length>16})
 return hits
}
export async function fetchPackage(item,progress,signal){
 const {dataset,rev,path,folder}=item
 const url=hub+'/datasets/'+dataset+'/resolve/'+rev+'/'
 const src=hub+'/api/datasets/'+dataset+'/tree/'+rev+(folder?'/'+encode(folder):'')+'?recursive=true'
 progress('Consultando archivos…')
 let listing=await request(src,signal),entries=await listing.json()
 const manifest=entries.find(x=>x.path.endsWith('com.nvidia.simready.packaging.json'))
 let license='Consultar en origen'
 if(manifest&&safe(manifest.path)){
  try{const data=await (await request(url+encode(manifest.path),signal)).json();license=data.license||license}catch{}
 }
 const selected=entries.filter(x=>x.type==='file'&&safe(x.path)&&(!folder||x.path.startsWith(folder+'/'))&&!x.path.includes('/.thumbs/')&&(/\.(usd[acz]?|png|jpe?g|bmp|webp|avif|tiff?|dds|hdr|exr|mtlx|mdl|ies|vdb|obj|bin)$/i.test(x.path)||/\/(LICENSE[^/]*|com\.nvidia\.simready\.packaging\.json)$/i.test(x.path)))
 if(!selected.some(x=>x.path===path))throw Error('La revisión publicada no contiene la capa raíz esperada.')
 const total=selected.reduce((s,x)=>s+x.size,0)
 if(total>640*1024*1024||entries.length>=1000)throw Error('El paquete es demasiado grande para la descarga directa. Usa el enlace de origen y abre la carpeta localmente.')
 const files=Object.create(null),byOID=new Map()
 let i=0,bytes=0
 progress('Descargando '+(total/1e6).toFixed(1)+' MB · '+license)
 async function next(){
  while(i<selected.length){
   const f=selected[i++]
   if(!byOID.has(f.oid))byOID.set(f.oid,request(url+encode(f.path),signal).then(r=>r.arrayBuffer()).then(b=>new Uint8Array(b)))
   const bytes0=await byOID.get(f.oid)
   if(bytes0.length!==f.size)throw Error('Descarga incompleta de '+f.path)
   files[f.path]=bytes0
   bytes+=f.size;progress(Math.round(bytes/total*100)+' % · '+(total/1e6).toFixed(1)+' MB · '+license)
  }
 }
 await Promise.all(Array.from({length:5},next))
 return {files,path,license}
}
