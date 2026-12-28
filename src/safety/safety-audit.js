import {Box3,Matrix4,Ray,Vector3} from 'three'

// Evidence for a review of one visible pose. Never use these sampling parameters
// as protective distances, safety functions, a swept volume or a risk score.
const raysPerSide=18
const clean=s=>String(s??'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,90)
const name=o=>clean(o.userData.label||o.name)||'Objeto sin nombre'
const ref=o=>({id:o.uuid,name:name(o)})
const m=v=>v.toFixed(2).replace('.',',')+' m'
const vec=()=>new Vector3()
const geometryVisible=o=>o.isMesh&&o.geometry?.attributes.position?.count&&o.geometry.drawRange?.count!==0&&
 [o.material].flat().some(mat=>mat?.visible!==false&&(!mat?.transparent||mat.opacity>0))

function classify(o,parent){
 const u=o.userData
 const explicit=u.safetyRole||u.safety?.role
 if(['robot','hazard','guard','gate','stop','vehicle','person'].includes(explicit))return explicit
 const s=[name(o),o.name,u.provenance?.name,u.catalog?.path,u.provenance?.url?.split('/').pop()]
  .map(clean).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ')
 if(u.person||/\b(persona|operari[ao]|worker|human)\b/.test(s))return 'person'
 if(/\b(parada (de )?emergencia|paro (de )?emergencia|parada syncro10|emergency ?stop|e ?stop)\b/.test(s))return 'stop'
 if(/\b(gate|puerta vertical|safety ?gate|puerta de seguridad)\b/.test(s)||
  (parent==='guard'||/\bcnc\b/i.test(o.parent?.name.replaceAll('_',' ')||''))&&/\bpuerta\b/.test(s))return 'gate'
 if(/\b(resguardo|vallado|valla|verja|fence|fencing|guard|machineguard|safetyfence|guarding)\b/.test(s))return 'guard'
 if(/\b(mir ?\d+|agibot|amr|agv|robot movil|mobile robot|carretilla|apilador|forklift|stacker)\b/.test(s))return 'vehicle'
 if(/\b(prensa|hydraulic press|mechanical press|zona peligrosa|hazard)\b/.test(s))return 'hazard'
 if(u.articulation||u.apis?.includes?.('PhysicsArticulationRootAPI')||
  /\b(robot|robotico|cobot|fanuc|kuka|yaskawa|abb irb|ur\d+e?|addverb syncro10)\b/.test(s))return 'robot'
}

// A cube or an empty sign labelled "valla" does not define a wall. Compare
// horizontal projections of the three local edges after any parent rotations.
function panelLike(matrix,local,axis){
 const {x,y,z}=local.getSize(vec()),e=matrix.elements,j=axis==='Z'?1:2
 const spans=[x,y,z].map((s,i)=>s*Math.hypot(e[i*4],e[i*4+j])).sort((a,b)=>b-a)
 return spans[0]>2*spans[1]
}

// Keep panel meshes separate. Merging a group into one world-aligned box
// would fill the gaps between its children and close every rotated corner.
function inventory(doc,map){
 const items=[],panels=[]
 let joints=0
 doc.root.updateWorldMatrix(true,true)
 const visit=(o,owner)=>{
  if(!o.visible||o.userData.safetyDraft||/borrador/i.test(o.name+' '+name(o)))return
  if(o.userData.joint)joints++
  if(o!==doc.root&&!o.userData.joint&&!o.isLight&&!o.isCamera){
   const role=classify(o,owner?.role)
   const insideMachine=owner?.role==='robot'||owner?.role==='hazard'
   if(role&&(!owner||role==='stop'&&owner.role!=='stop'||role==='gate'&&owner.role==='guard'||
    insideMachine&&['gate','guard','person','vehicle'].includes(role))){
    owner={o,role,box:new Box3()}
    items.push(owner)
   }
  }
  if(owner&&geometryVisible(o)){
   const g=o.geometry
   if(!g.boundingBox)g.computeBoundingBox()
   const local=g.boundingBox
   if(local&&!local.isEmpty()){
    const each=matrix=>{
     const box=local.clone().applyMatrix4(matrix)
     if(![...box.min.toArray(),...box.max.toArray()].every(Number.isFinite))return
     owner.box.union(box)
     if((owner.role==='guard'||owner.role==='gate')&&matrix.determinant()!==0&&panelLike(matrix,local,doc.axis)){
      panels.push({owner,local,box,matrix,inverse:matrix.clone().invert()})
     }
    }
    if(o.isInstancedMesh){
     const instance=new Matrix4()
     for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,instance)
      each(new Matrix4().multiplyMatrices(o.matrixWorld,instance))
     }
    }else each(o.matrixWorld)
   }
  }
  for(const child of o.children)visit(child,owner)
 }
 visit(doc.root,null)
 const group=role=>items.filter(t=>t.role===role&&!t.box.isEmpty()&&(!map?.size||map.has(t.o.uuid)))
 return {robots:group('robot'),hazards:group('hazard'),people:group('person'),vehicles:group('vehicle'),
  guards:group('guard'),gates:group('gate'),stops:group('stop'),panels,joints}
}

function coordinates(doc){
 const {axis,unit}=doc
 if(!['Y','Z'].includes(axis)||!Number.isFinite(unit)||unit<=0)throw Error('Indica el eje vertical y los metros por unidad de la escena.')
 const up=axis.toLowerCase(),side=axis==='Z'?'y':'z'
 const xyz=(x,y,h)=>axis==='Z'?[x,y,h]:[x,h,y]
 const floor=box=>doc.ground&&Math.abs(box.min[up]*unit)<1?0:box.min[up]
 return {unit,up,side,xyz,floor}
}

function perimeter(item,panels,axes){
 const {unit,side,up,xyz,floor}=axes,{box}=item
 const size=box.getSize(vec()),c=box.getCenter(vec()),base=floor(box)
 const span=Math.max(size.x,size[side])*unit
 const radius=Math.min(10,Math.max(3.5,2*span))
 c[up]=base+Math.min(1/unit,(box.max[up]-base)/2)
 const candidates=panels.filter(p=>p.box.min[up]<=c[up]&&p.box.max[up]>=c[up]&&
  p.box.distanceToPoint(c)*unit<=radius&&!p.local.containsPoint(c.clone().applyMatrix4(p.inverse)))
 const ray=new Ray(c),localRay=new Ray(),hit=vec(),hits=new Set()
 let nearest=Infinity
 const n=raysPerSide,step=Math.PI/2/n
 const sides=['+X','+'+side.toUpperCase(),'-X','-'+side.toUpperCase()]
 const location={kind:'perimeter',center:c.toArray(),rays:[]}
 const open=Array.from({length:4*n},(_,i)=>{
  const angle=i*step-Math.PI/4
  ray.direction.fromArray(xyz(Math.cos(angle),Math.sin(angle),0))
  let first,end,dist=Infinity
  for(const p of candidates){
   // Transform the ray into the actual mesh frame, including parent scale.
   localRay.copy(ray).applyMatrix4(p.inverse)
   if(!localRay.intersectBox(p.local,hit))continue
   const d=hit.applyMatrix4(p.matrix).distanceTo(c)*unit
   if(d<=radius&&d<dist){first=p.owner.o;dist=d;end=hit.toArray()}
  }
  if(first){hits.add(first);nearest=Math.min(nearest,dist)}
  // Keep the measured endpoints in world units. The illustrative guard
  // proposal uses a different footprint and must never stand in for the scan.
  const sector=sides[Math.floor(i/n)]
  location.rays.push(first?{sector,end,hit:first.uuid}:{sector,end:ray.at(radius/unit,vec()).toArray()})
  return !first
 })
 // Provisional guides follow only adjacent unhit rays. The drawing is based
 // on this pose's bounding box. Independent interference checks precede use.
 const half=Math.max(.65,span*.78),segments=[]
 const counts=sides.map((label,k)=>{
  const edge=(i)=>{
   const h=half/unit,t=h*Math.tan(i*step-Math.PI/4)
   const [dx,dy]=[[h,t],[-t,h],[-h,-t],[t,-h]][k]
   return xyz(c.x+dx,c[side]+dy,base)
  }
  const flags=Array.from({length:n+1},(_,i)=>open[(k*n+i)%open.length])
  for(let i=0;i<n;i++){
   if(!flags[i])continue
   const start=edge(i)
   while(i<n&&flags[i+1])i++
   const end=edge(i)
   if(half*2<=15&&segments.length<8&&vec().fromArray(start).distanceTo(vec().fromArray(end))*unit>=.25)
    segments.push({start,end})
  }
  return label+' '+flags.slice(0,n).filter(Boolean).length+'/'+n
 })
 const count=open.filter(Boolean).length
 const proposal=segments.length&&half*8<=60?{type:'guard',target:item.o.uuid,segments}:
  {type:'marker',target:item.o.uuid,point:xyz(c.x,c[side],base)}
 return {count,total:open.length,proposal,location,objects:[item.o,...[...hits].slice(0,3)].map(ref),
  observation:count+' de '+open.length+' direcciones sin corte con cajas de resguardos visibles ('+counts.join(', ')+'). '+
   'Sondeo desde el centro en planta, a '+m((c[up]-base)*unit)+' sobre la base estimada y hasta '+m(radius)+'. '+
   (Number.isFinite(nearest)?'Primer corte más cercano a '+m(nearest)+' del centro.':'Sin cortes en esta cota.')}
}

// Never average multiple objects into a marker between them. The control or
// access that needs verification is at each measured box, not the group pivot.
function objectLocation(items,bottom){
 if(!items.length)return {}
 const points=items.map(({o,box})=>{
  const center=box.getCenter(vec())
  if(bottom)center[bottom]=box.min[bottom]
  return {id:o.uuid,point:center.toArray()}
 })
 return {location:{kind:'objects',points}}
}

function mobileFinding({vehicles,people},{side,up,unit,xyz,floor}){
 // Keep manually pushed pallet trucks and the operator holding their handle
 // out of the AMR measurement when a more specific classification is possible.
 const autonomous=vehicles.filter(({o})=>o.userData.autonomous===true||
  /\b(mir ?\d+|agv|amr|mobile robot|robot movil)\b/i.test(name(o).replaceAll('_',' ')))
 const measured=autonomous.length?autonomous:vehicles
 const counts=vehicles.length+' equipos móviles y '+people.length+' personas identificados en esta pose. '+
  (autonomous.length?'Medición limitada a '+autonomous.length+' posibles AGV o AMR.':'Conducción sin clasificar.')
 let pair,min=Infinity
 for(const a of measured)for(const b of people){
  if(a.box.max[up]<b.box.min[up]||a.box.min[up]>b.box.max[up])continue
  const gap=d=>Math.max(0,a.box.min[d]-b.box.max[d],b.box.min[d]-a.box.max[d])
  const distance=Math.hypot(gap('x'),gap(side))*unit
  if(distance<min){min=distance;pair=[a,b]}
 }
 const action='Reproducir rutas, giros, cruces, frenadas y cargas. Contrastar la segregación de peatones y las funciones de detección con ensayos y documentación del equipo.'
 if(!pair)return {id:'mobile',title:'Rutas de vehículos y peatones',severity:'medium',status:'unknown',action,...objectLocation(measured),
  observation:counts+' Sin pares medibles a una cota común. No se deducen rutas libres.',objects:measured.slice(0,3).map(v=>ref(v.o))}
 const [a,b]=pair
 const p=a.box.clampPoint(b.box.getCenter(vec()),vec()),q=b.box.clampPoint(p,vec())
 const {location}=objectLocation(pair)
 location.segment=[p.toArray(),q.toArray()]
 return {id:'mobile',title:'Proximidad de personas y equipos móviles',severity:min===0?'high':'medium',status:'observed',action,location,
  observation:counts+' Separación mínima en planta entre cajas envolventes de la pareja indicada, '+m(min)+'. El solape de cajas no demuestra contacto. No hay umbral de seguridad implícito.',
  objects:pair.map(v=>ref(v.o)),proposal:{type:'marker',target:a.o.uuid,point:xyz((p.x+q.x)/2,(p[side]+q[side])/2,floor(a.box))}}
}

function elevationFinding(items,{up,unit},doors){
 const samples=items.map(({o,box})=>({o,z:(doors?box.min[up]:box.getCenter(vec())[up])*unit})).sort((a,b)=>a.z-b.z)
 const low=samples[0],high=samples.at(-1)
 const objects=[...new Set([low.o,high.o])].map(ref)
 const range=high.z-low.z<.005?m(low.z):'entre '+m(low.z)+' y '+m(high.z)
 const reference=' respecto al origen del mundo. Verificar la cota del suelo local y las dimensiones reales.'
 return {id:doors?'access-height':'stop-height',title:doors?'Cota inferior de accesos':'Ubicación de las paradas',severity:'info',status:'observed',objects,
  ...objectLocation(items,doors?up:null),
  observation:(doors?'Bordes inferiores de las cajas de puertas visibles ':'Centros de las cajas de posibles mandos visibles ')+range+reference,
  action:doors?'Comprobar el hueco inferior en cada fase de apertura, las zonas de aproximación y los pasos de material.':'Contrastar la accesibilidad de cada mando desde los puestos e intervenciones previstas.'}
}

function communicationAudit(id,signals){
 // An allowlist of aggregate counts is the only information crossing this boundary.
 const types={opcua:'OPC UA',mqtt:'MQTT',modbus:'Modbus TCP',ads:'ADS',logix:'EtherNet/IP',ws:'WebSocket',remote:'Modelo remoto'}
 const labels=[]
 let connections=0
 for(const [key,label] of Object.entries(types)){
  const n=signals?.[key]
  if(Number.isSafeInteger(n)&&n>0&&n<=1000000){labels.push(label+' × '+n);connections+=n}
 }
 const [title,action]={
  ot:['Arquitectura OT sin verificar','Contrastar el inventario con el diagrama autorizado de zonas y conductos, los flujos previstos, las identidades y las reglas de acceso.'],
  nis2:['Ámbito y responsabilidades de la entidad','Verificar jurisdicción, sector, tamaño y posibles excepciones. Solicitar evidencias de gestión del riesgo, cadena de suministro y notificación de incidentes.'],
  nist:['Perfil de ciberseguridad de la organización','Identificar resultados actuales y objetivos con sus responsables y evidencias. Revisar gobierno, activos, protección, detección, respuesta y recuperación.']
 }[id]
 return {summary:'Solo se cuentan perfiles configurados, sin incluir el simulador local. La escena no revela el estado de la red ni acredita cumplimiento.',metrics:{connections},
  findings:[{id:'protocols',title:'Inventario parcial de comunicaciones',status:'observed',severity:'info',objects:[],
   observation:labels.length?labels.join(', ')+'. No se deduce que estén conectados.':'No se recibieron conteos de perfiles externos. No implica aislamiento.',
   action:'Conciliar los perfiles con el inventario de activos y servicios autorizados.'},
   {id:'evidence',title,status:'unknown',severity:'medium',objects:[],action,observation:'No hay evidencia suficiente en la escena 3D ni en los nombres de protocolos.'}]}
}

// A snapshot lives only for the duration of a review. Sharing it across
// profiles avoids scanning the scene again or retaining stale world poses.
function analyzeProfile({doc,map,profile,frame,signals},snapshot){
 const id=profile?.id
 if(['ot','nis2','nist'].includes(id))return communicationAudit(id,signals)
 if(!['machinery','robots','guards','controls','mobile','eu'].includes(id))throw Error('Perfil de revisión desconocido.')
 const axes=snapshot.axes??=coordinates(doc)
 const inv=snapshot.inventory??=inventory(doc,map)
 const {robots,hazards,guards,gates,stops,vehicles,people,joints}=inv
 const metrics={robots:robots.length,guards:guards.length,gates:gates.length,stops:stops.length,vehicles:vehicles.length,people:people.length,joints}
 const findings=[]
 let summary='Pose '+(Number.isFinite(frame)?frame:'actual')+'. Objetos visibles identificados por nombre, articulaciones y metadatos. Los borradores se excluyen. La prioridad orienta la revisión, sin certificar cumplimiento.'
 if(['robots','guards','machinery','eu'].includes(id)){
  summary+=' Las cajas de mallas pueden ocultar huecos. El sondeo horizontal no valida alcance, distancias, continuidad, ciclo completo ni otras medidas de protección.'
  metrics.probes=metrics.openProbes=0
  const items=id==='robots'?robots:[...robots,...hazards]
  if(items.length>24)summary+=' Muestra limitada a los primeros 24 equipos de '+items.length+'.'
  if(!items.length)findings.push({id:'missing',title:'Sin equipos identificados para el sondeo',severity:'medium',status:'unknown',objects:[],
   observation:'No se reconocen equipos con geometría visible en este perfil.',action:'Comprobar visibilidad, jerarquía, unidades y nombres de robots y zonas peligrosas antes de repetir.'})
  for(const item of items.slice(0,24)){
   if(!snapshot.scans.has(item))snapshot.scans.set(item,perimeter(item,inv.panels,axes))
   const scan=snapshot.scans.get(item)
   metrics.probes+=scan.total
   metrics.openProbes+=scan.count
   const cobot=/cobot|syncro10/i.test(name(item.o))
   findings.push({id:'perimeter-'+item.o.uuid,title:(scan.count?'Perímetro por revisar · ':'Cobertura por validar · ')+name(item.o),
    severity:scan.count&&!cobot?'high':'medium',status:scan.count?'observed':'unknown',observation:scan.observation,
    action:(cobot?'Verificar el modo colaborativo, contacto, velocidad y carga. ':'')+
     'Contrastar la envolvente de trabajo y los accesos con la evaluación de riesgos. Revisar protecciones alternativas antes de dimensionar un resguardo.',
    objects:scan.objects,location:scan.location,...(scan.count&&!cobot?{proposal:scan.proposal}:{})})
  }
 }
 if(['guards','robots','controls','machinery','eu'].includes(id)){
  if(id==='guards'&&gates.length)findings.push(elevationFinding(gates,axes,true))
  findings.push({id:'interlocking',title:'Enclavamientos de accesos',status:'unknown',severity:'medium',objects:gates.slice(0,4).map(v=>ref(v.o)),
   ...objectLocation(gates),
   observation:gates.length+' posibles puertas de resguardo identificadas. La geometría y la animación no demuestran la función de seguridad.',
   action:'Cotejar accesos, sensores, enclavamiento, necesidad de bloqueo, parada y prevención del rearranque con esquemas, lógica de seguridad y pruebas.'})
 }
 if(['controls','machinery','eu'].includes(id)){
  if(id==='controls'&&stops.length)findings.push(elevationFinding(stops,axes,false))
  findings.push({id:'stop',title:'Mando y parada de emergencia',status:'unknown',severity:'medium',objects:stops.slice(0,3).map(v=>ref(v.o)),
   ...objectLocation(stops),
   observation:stops.length+' posibles mandos de parada visibles y '+joints+' articulaciones modeladas. No se acredita respuesta funcional ni nivel de seguridad.',
   action:'Contrastar ubicación y accesibilidad, alcance de cada parada, rearme y funciones de mando con el cálculo y la validación del sistema.'})
 }
 if(id==='mobile'||vehicles.length&&['machinery','eu'].includes(id))findings.push(mobileFinding(inv,axes))
 if(id==='eu')findings.push({id:'scope',title:'Marco aplicable a la instalación',severity:'medium',status:'unknown',objects:[],
  observation:'El archivo 3D no acredita jurisdicción, fechas, uso previsto, modificaciones ni responsables.',
  action:'Determinar el régimen aplicable y revisar el expediente, la evaluación de riesgos, las instrucciones y los registros de puesta en servicio.'})
 return {summary,findings,metrics}
}

export function analyzeSafety(options){
 return analyzeProfile(options,{scans:new Map()})
}

export function analyzeAllSafety({doc,map,frame,signals,profiles}){
 if(!Array.isArray(profiles)||!profiles.length)throw Error('Selecciona al menos un perfil de revisión.')
 const snapshot={scans:new Map()},coverage=[],metrics={},unique=new Map()
 for(const profile of profiles){
  if(coverage.some(p=>p.id===profile?.id))throw Error('Perfil de revisión repetido.')
  const {id,title}=profile
  const report=analyzeProfile({doc,map,profile,frame,signals},snapshot)
  const {summary,findings}=report
  const observed=findings.filter(f=>f.status==='observed').length
  coverage.push({id,title,summary,metrics:report.metrics,observed,unknown:findings.length-observed})
  // Inventory and connection counts describe the same installation.
  Object.assign(metrics,report.metrics)
  for(const finding of findings){
   const {title,observation,action,objects}=finding
   const key=JSON.stringify([title,observation,action,objects.map(o=>o.id).sort()])
   if(!unique.has(key)){
    // Each communication profile has its own documentary evidence request.
    const keyId=finding.id==='evidence'?'evidence-'+id:finding.id
    unique.set(key,{...finding,id:keyId,profileIds:[]})
   }
   unique.get(key).profileIds.push(id)
  }
 }
 // The robots profile omits other hazards. Count the union of measured
 // objects, even when the last profile covered only a subset.
 if(snapshot.scans.size){
  metrics.probes=metrics.openProbes=0
  for(const scan of snapshot.scans.values()){
   metrics.probes+=scan.total
   metrics.openProbes+=scan.count
  }
 }
 const findings=[...unique.values()]
 const summary='Pose '+(Number.isFinite(frame)?frame:'actual')+'. Revisión local de '+coverage.length+' perfiles, con '+findings.length+' hallazgos distintos. '+
  'La geometría visible y los perfiles de comunicación configurados aportan indicios. Comprueba los recorridos completos, las funciones de seguridad y la documentación de la instalación. Esta revisión no certifica el cumplimiento.'
 return {summary,findings,metrics,coverage}
}
