import * as T from 'three'

// Electrical connections are an independent view layer. No prim, authored
// visibility, collision shape or selection in the USD stage is overwritten.
const V=T.Vector3,isolated=29
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const colors=new Map()
for(const [hex,names] of [
 ['#2b3544','bk black schwarz negro sw'],['#e1e9ee','wh white weiss blanco ws'],
 ['#df443d','rd red rot rojo rt'],['#248bff','bu blue blau azul bl'],
 ['#19bc77','gn green grun verde'],['#fad339','ye yellow gelb amarillo ge'],
 ['#986046','bn brown braun marron br'],['#adb5c2','gy grey gray grau gris gr'],
 ['#ff8b38','og orange naranja or'],['#b97cf2','vt violet violett violeta lila vi'],
 ['#fa8caa','pk pink rosa rs'],['#46d8e6','tq turquoise turquesa turkis'],
 ['#11b76b','gnye yegn grungelb gelbgrun verdeamarillo amarilloverde greenyellow yellowgreen gnge']
])for(const code of names.split(' '))colors.set(code,hex)
function tint(color){
 if(/^#[a-f\d]{6}$/i.test(color))return color
 const code=fold(color).replace(/[^a-z]/g,'')
 return colors.get(code)||'#72b7da'
}
function text(s='',limit=8192){
 if(typeof s!=='string'||s.length>limit)throw Error('Texto eléctrico no válido o demasiado largo.')
 return s.trim()
}
function xyz(p){
 if(!Array.isArray(p)||p.length!==3||!p.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e6))
  throw Error('Se requieren tres coordenadas finitas en metros.')
 return p.slice()
}
function connections(rows){
 if(!Array.isArray(rows)||rows.length>2000)throw Error('Elige una lista de hasta 2000 conexiones.')
 const names=new Set()
 return rows.map(source=>{
  if(!source||typeof source!=='object')throw Error('Fila de conexión no válida.')
  const r={}
  for(const key of ['id','source','target','cable','color','section','potential','length','sourceTerminal','targetTerminal','description','metres'])
   r[key]=text(source[key])
  if(!r.id||!r.source||!r.target||names.has(r.id))throw Error('Cada hilo necesita un identificador único, un origen y un destino.')
  names.add(r.id)
  if(source.route!=null){
   if(!Array.isArray(source.route)||source.route.length<2||source.route.length>64)throw Error('Cada ruta admite de 2 a 64 puntos en metros.')
   r.route=source.route.map(xyz)
   if(r.route.some((p,i)=>i&&p.every((v,n)=>v===r.route[i-1][n])))throw Error('La ruta tiene dos puntos consecutivos iguales.')
  }
  return r
 })
}
const terminal=(row,side)=>[row[side],row[side+'Terminal']].filter(Boolean).join(':')

// Project just the two selected terminals. Keep the report's literal equipment
// and pin designations, even if they have been mapped to a differently named prim.
function terminalTags(view,wire){
 const host=view.host,owner=host?.ownerDocument
 if(!owner)return null
 const tags=['source','target'].map((side,i)=>{
  const pin=owner.createElement('div'),card=owner.createElement('span'),tag=owner.createElement('b')
  const color=i?'#77dec8':'#ffb681'
  pin.style.cssText='position:absolute;left:0;top:0;width:8px;height:8px;margin:-4px;border:2px solid #17202a;border-radius:50%;pointer-events:none;background:'+color
  card.style.cssText='position:absolute;display:flex;gap:6px;align-items:center;width:max-content;max-width:225px;border:1px solid #ffffff30;background:#171c24f0;color:#f5f7fb;padding:5px 8px;border-radius:6px;font-size:11px;line-height:15px;box-shadow:0 3px 8px #0004;white-space:nowrap'
  tag.textContent=i?'Destino':'Origen';tag.style.color=color
  const caption=terminal(wire.row,side).replace(/[\p{Cc}\p{Bidi_Control}]/gu,' ')
  const name=owner.createElement('span')
  name.style.cssText='overflow:hidden;text-overflow:ellipsis'
  name.textContent=caption.length>29?'…'+caption.slice(-28):caption
  card.append(tag,name);pin.append(card);host.append(pin)
  return {pin,card,pos:new V(),point:wire[side].point}
 })
 function place(){
  const c=view.camera,w=host.clientWidth,h=host.clientHeight
  c.updateMatrixWorld()
  for(const entry of tags)entry.pos.copy(entry.point).project(c)
  for(const {pin,card,pos} of tags){
   pin.hidden=Math.max(Math.abs(pos.z),Math.abs(pos.x),Math.abs(pos.y))>1
   if(pin.hidden)continue
   const x=(1+pos.x)*w*.5,y=(1-pos.y)*h*.5
   const above=y>h-110||y>90&&(pos===tags[0].pos?pos.y>=tags[1].pos.y:pos.y>tags[0].pos.y)
   pin.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px)'
   card.style.left=Math.round(x<120?10:x>w-120?0:4)+'px'
   card.style.transform='translate('+(x<120?'0':x>w-120?'-100%':'-50%')+','+(above?'-35px':'16px')+')'
  }
 }
 return {place,remove:()=>tags.forEach(t=>t.pin.remove())}
}
function pathOf(o,root){
 const names=[]
 for(let a=o;a&&a!==root;a=a.parent)names.unshift(a.name)
 return '/'+names.join('/')
}
function objectIndex(map,root){
 const names=new Map(),paths=new Map()
 function add(index,key,o){
  if(!key)return
  index.set(key,index.has(key)&&index.get(key)!==o?null:o)
 }
 for(const o of map.values()){
  add(paths,pathOf(o,root),o)
  add(names,o.name,o);add(names,o.userData.label,o)
 }
 function find(key,terminal=false){
  if(map.has(key))return map.get(key)
  // Never pick the first match when two devices share a designation.
  const table=key.startsWith('/')?paths:names
  if(table.has(key))return table.get(key)
  if(terminal){
   const i=key.indexOf(':')
   if(i>0)return find(key.slice(0,i))
  }
 }
 return {find,paths}
}

function selectors(p,base={}){
 const mode=p.mode??base.mode??'both'
 if(!['scene','both','only'].includes(mode))throw Error('Elige escena, escena con hilos o solo hilos.')
 const id=text(p.id??base.id),cable=text(p.cable??(p.id?'':base.cable)),query=text(p.query??(p.id?'':base.query),512)
 return {mode,id,cable,query}
}

// Use a fixed number of rings per conductor. Imported points define the
// centreline in world metres. Round elbows locally rather than fitting a
// global spline that might cut across an adjacent machine. Without a route
// the displayed sag is illustrative, never used to calculate cut length.
function shape(w,axis,unit,detail){
 const {a,b,route}=w
 const gap=a.distanceTo(b),points=[a],up=axis==='Z'?'z':'y'
 if(route){
  for(let i=1;i<route.length-1;i++){
   const p=route[i]
   if(!detail){points.push(p);continue}
   const last=i===1?a:route[i-1],next=i===route.length-2?b:route[i+1]
   const l=p.distanceTo(last),r=p.distanceTo(next),bend=Math.min(.09/unit,l*.3,r*.3)
   const left=p.clone().lerp(last,bend/(l||1)),right=p.clone().lerp(next,bend/(r||1))
   points.push(left,left.clone().lerp(right,.5).lerp(p,.5),right)
  }
 }else{
  const sag=Math.min(gap*.065,.18/unit,Math.max(0,Math.min(a[up],b[up])-.015/unit))
  for(let i=1;i<8;i++){
   const t=i/8,p=a.clone().lerp(b,t)
   p[up]-=4*t*(1-t)*sag
   if(gap*unit<.001){
    p[up]+=.054*(1-Math.cos(t*Math.PI*2))/unit
    p.x+=.052*Math.sin(t*Math.PI*2)/unit
   }
   points.push(p)
  }
 }
 points.push(b)
 // Ferrules at both ends remain attached to the exact terminal positions.
 const collar=(from,to,n)=>from.clone().lerp(to,Math.min(.18*n,n*w.radius/(from.distanceTo(to)||1)))
 points.splice(1,0,collar(a,points[1],2),collar(a,points[1],2.65))
 points.splice(points.length-1,0,collar(b,points.at(-2),2.65),collar(b,points.at(-2),2))
 return points
}

// Batch wires of like color. Endpoint movement only changes the existing
// position and normal buffers of the affected batch.
function bundle(items,axis,unit,detail,material){
 const sides=detail?8:6,g=new T.BufferGeometry(),circle=[]
 for(let i=0;i<sides;i++)circle.push([Math.cos(i*Math.PI*2/sides),Math.sin(i*Math.PI*2/sides)])
 const striped=items[0].color==='#11b76b'
 let rings=0,body=0
 for(const w of items){
  w.first=rings
  w.count=w.route?(w.route.length-2)*(detail?3:1)+6:13
  rings+=w.count;body+=w.count-5
 }
 const attr=()=>new T.BufferAttribute(new Float32Array(rings*sides*3),3).setUsage(T.DynamicDrawUsage)
 const positions=attr(),normals=attr()
 g.setAttribute('position',positions);g.setAttribute('normal',normals)
 const main=body*(striped?sides/2:sides)*6,ends=body*sides*6
 const indices=new Uint16Array(ends+items.length*(4*sides*6+(sides-2)*6))
 const index=[0,main,ends]
 for(const w of items){
  for(let i=0;i<w.count-1;i++)for(let j=0;j<sides;j++){
   const k=(w.first+i)*sides+j,l=(w.first+i)*sides+(j+1)%sides
   const part=i<2||i>=w.count-3?2:striped&&(sides===6?j>=3:(j>>1)%2)?1:0
   indices.set([k,l,k+sides,l,l+sides,k+sides],index[part]);index[part]+=6
  }
  const a=w.first*sides,b=a+(w.count-1)*sides
  for(let j=1;j<sides-1;j++){
   indices.set([a,a+j+1,a+j,b,b+j,b+j+1],index[2]);index[2]+=6
  }
 }
 g.setIndex(new T.BufferAttribute(indices,1))
 g.addGroup(0,main,0)
 if(striped)g.addGroup(main,ends-main,1)
 g.addGroup(ends,indices.length-ends,striped?2:1)
 const mats=[material(items[0].color)]
 if(striped)mats.push(material('#fbd137'))
 mats.push(material('#bac6d3',true))
 const mesh=new T.Mesh(g,mats)
 mesh.name='EPLAN · '+items[0].color
 mesh.layers.enable(isolated);mesh.raycast=()=>{};mesh.userData.eplan=true
 const x=new V(),y=new V(),t=new V(),previous=new V(),q=new T.Quaternion(),normal=new V(),c=new V()
 function write(w){
  const points=shape(w,axis,unit,detail),n=points.length
  w.bounds.makeEmpty()
  for(let i=0;i<n;i++){
   t.subVectors(points[Math.min(n-1,i+1)],points[Math.max(0,i-1)]).normalize()
   if(t.lengthSq()<.5)i?t.copy(previous):t.set(0,0,1)
   if(!i){
    x.set(0,0,1)
    if(Math.abs(x.dot(t))>.9)x.set(0,1,0)
    x.cross(t).normalize()
   }else x.applyQuaternion(q.setFromUnitVectors(previous,t))
   y.crossVectors(t,x).normalize()
   previous.copy(t)
   const r=(i<2||i>=n-2?1.8:1)*w.radius
   const lane=Math.min(1,i/3,(n-1-i)/3)
   c.copy(points[i]).addScaledVector(x,w.laneX*lane).addScaledVector(y,w.laneY*lane)
   w.bounds.expandByPoint(c)
   let k=(w.first+i)*sides
   for(const [u,v] of circle){
    normal.copy(x).multiplyScalar(u).addScaledVector(y,v)
    normals.setXYZ(k,normal.x,normal.y,normal.z)
    positions.setXYZ(k++,c.x+normal.x*r,c.y+normal.y*r,c.z+normal.z*r)
   }
  }
  w.bounds.expandByScalar(w.radius*1.8)
 }
 const tmp=new V()
 function update(force){
  let dirty=false
  for(const w of items){
   let changed=force
   for(const end of [w.source,w.target]){
    tmp.copy(end.local).applyMatrix4(end.object.matrixWorld)
    if(!end.point.equals(tmp)){end.point.copy(tmp);changed=true}
   }
   if(changed){write(w);dirty=true}
  }
  if(dirty){
   positions.needsUpdate=normals.needsUpdate=true
   g.computeBoundingSphere()
  }
  return dirty
 }
 return {mesh,update}
}

export function makeWiring({doc,map,view}){
 const unit=doc.unit||1,root=new T.Group(),materials=new Map()
 root.name='EPLAN · Conexiones';root.visible=false
 view.wiringRoot=root;view.scene.add(root)
 let rows=[],links=new Map(),anchors=new Map(),wires=[],groups=[],objects=new Set(),filters={mode:'scene',query:'',id:'',cable:''}
 let hiddenCamera,mask,oldEnabled,lastWidth=0,tags
 const table=()=>typeof map==='function'?map():map
 function material(color,metal=false){
  const key=color+(metal?'M':'')
  if(!materials.has(key)){
   const m=new T.MeshStandardMaterial({color,roughness:metal?.3:.48,metalness:metal?.65:.06,
    emissive:color,emissiveIntensity:metal?.09:.27})
   // Overlay materials are short lived and don't need a screen reflection pass.
   m.onBeforeCompile=()=>{}
   materials.set(key,m)
  }
  return materials.get(key)
 }
 function isolate(enabled){
  // Use a camera mask, never .visible on USD objects. Changing from
  // perspective to orthographic replaces the editor camera.
  if(hiddenCamera&&(!enabled||hiddenCamera!==view.camera)){
   hiddenCamera.layers.mask=mask;hiddenCamera=null
   if(view.tr)view.tr.enabled=oldEnabled
  }
  if(enabled&&!hiddenCamera&&view.camera?.layers){
   hiddenCamera=view.camera;mask=hiddenCamera.layers.mask;hiddenCamera.layers.set(isolated)
   if(view.tr){oldEnabled=view.tr.enabled;view.tr.enabled=false}
  }
  view.wiringOnly=enabled
 }
 function clearMeshes(){
  tags?.remove();tags=null
  for(const {mesh} of groups){mesh.removeFromParent();mesh.geometry.dispose()}
  groups=[];objects.clear()
 }
 function freeMaterials(){
  for(const m of materials.values())m.dispose()
  materials.clear()
 }
 function endpoints(){
  const index=objectIndex(table(),doc.root),centers=new Map()
  function attach(row,side){
   const endpoint=row[side],manual=links.get(terminal(row,side))
   const obj=manual?(table().get(manual.id)||index.paths.get(manual.path)):index.find(endpoint,true)
   const a=anchors.get(row.id)
   const point=new V()
   if(!obj)return {point,manual:!!manual}
   if(manual){manual.id=obj.uuid;manual.path=pathOf(obj,doc.root)}
   obj.updateWorldMatrix(true,false)
   let local
   if(manual?.offset)local=new V(...manual.offset).divideScalar(unit)
   else if(!manual&&a?.[side]&&a[side].path===pathOf(obj,doc.root))local=new V(...a[side].offset).divideScalar(unit)
   else if(!manual&&row.route){
    local=obj.worldToLocal(new V(...row.route.at(side==='source'?0:-1)).divideScalar(unit))
   }else{
    if(!centers.has(obj)){
     const box=new T.Box3().setFromObject(obj)
     centers.set(obj,box.isEmpty()?new V():obj.worldToLocal(box.getCenter(new V())))
    }
    local=centers.get(obj).clone()
   }
   if(!manual){
    if(!anchors.has(row.id))anchors.set(row.id,{id:row.id})
    anchors.get(row.id)[side]={path:pathOf(obj,doc.root),offset:local.clone().multiplyScalar(unit).toArray()}
   }
   return {object:obj,point,local,manual:!!manual}
  }
  wires=rows.map(row=>{
   const source=attach(row,'source'),target=attach(row,'target')
   const route=row.route?.map(p=>new V(...p).divideScalar(unit))
   const search=fold(Object.values(row).filter(s=>typeof s==='string').join(' '))
   const color=tint(row.color)
   return {row,source,target,route,a:source.point,b:target.point,bounds:new T.Box3(),color,search,
    connected:!!(source.object&&target.object),laneX:0,laneY:0}
  })
 }
 function rebuild(){
  clearMeshes()
  const byColor=new Map(),lanes=new Map(),query=fold(filters.query)
  let points=0
  for(const w of wires){
   const r=w.row
   w.matches=(!filters.id||filters.id===r.id)&&(!filters.cable||filters.cable===r.cable)&&(!query||w.search.includes(query))
   w.visible=w.connected&&w.matches&&filters.mode!=='scene'
   if(!w.visible)continue
   if(filters.mode==='only'&&filters.id)tags=terminalTags(view,w)
   points+=w.route?.length||8
   objects.add(w.source.object);objects.add(w.target.object)
   if(!byColor.has(w.color))byColor.set(w.color,[])
   byColor.get(w.color).push(w)
   // Spread cores sharing the exact same route, or coincident logical
   // endpoints. Distances below are diagram widths, not conductor sizes.
   const key=w.route?JSON.stringify(r.route):w.source.object.uuid+'>'+w.target.object.uuid
   if(!lanes.has(key))lanes.set(key,[])
   lanes.get(key).push(w)
  }
  for(const bunch of lanes.values()){
   const count=bunch.length
   for(let i=0;i<count;i++){
    const w=bunch[i]
    const radius=count===1?0:count<9?1.18/Math.sin(Math.PI/count):1.55*Math.sqrt(i)
    const angle=i*(count<9?Math.PI*2/count:2.399963)
    w.dx=Math.cos(angle)*radius;w.dy=Math.sin(angle)*radius
   }
  }
  const detail=points<14000
  for(const items of byColor.values())for(let i=0;i<items.length;i+=40){
   const group=bundle(items.slice(i,i+40),doc.axis,unit,detail,material)
   groups.push(group);root.add(group.mesh)
  }
  root.visible=groups.length>0
  update(true)
  view.invalidate()
 }
 function update(force=false){
  isolate(filters.mode==='only')
  if(!root.visible)return false
  // Keep the overview legible on a software z-buffer without antialiasing.
  // At close range the diagram automatically returns to its fine gauge.
  const c=view.camera,h=view.software?view.renderer?.domElement?.height:view.host?.clientHeight
  const span=c&&view.orbit?.target?(c.isOrthographicCamera?(c.top-c.bottom)/c.zoom:
   2*c.position.distanceTo(view.orbit.target)*Math.tan(T.MathUtils.degToRad(c.fov*.5))/c.zoom):0
  const only=filters.mode==='only',pixel=h?unit*span/h:0
  const width=Math.min(only?.046:.033,Math.max(only?.013:.007,pixel*(only?.82:.61)))
  if(force===true||Math.abs(width-lastWidth)>.12*lastWidth){
   lastWidth=width;force=true
   for(const w of wires)if(w.visible){
    w.radius=Math.max(width,only&&!w.dx&&!w.dy?.018:0)/unit
    w.laneX=w.radius*w.dx;w.laneY=w.radius*w.dy
   }
  }
  let dirty=false
  for(const o of objects)o.updateWorldMatrix(true,false)
  for(const g of groups)if(g.update(force===true))dirty=true
  tags?.place()
  if(dirty)view.invalidate()
  return dirty
 }
 function list(){
  const offset=end=>end.local?.clone().multiplyScalar(unit).toArray()
  return {...filters,rows:wires.map(w=>({
   ...w.row,...(w.row.route?{route:w.row.route.map(p=>p.slice())}:{}),
   matches:w.matches,visible:w.visible,connected:w.connected,displayColor:w.color,
   sourceKey:terminal(w.row,'source'),targetKey:terminal(w.row,'target'),
   sourceId:w.source.object?.uuid||'',targetId:w.target.object?.uuid||'',
   sourceOffset:offset(w.source),targetOffset:offset(w.target),sourceManual:w.source.manual,targetManual:w.target.manual
  }))}
 }
 function replace(data){
  if(data?.version!==1)throw Error('Versión de conexiones no reconocida.')
  const fresh=connections(data.rows),settings=selectors(data)
  if(!fresh.length)settings.mode='scene'
  const ids=new Set(fresh.map(r=>r.id)),ends=new Set(fresh.flatMap(r=>[terminal(r,'source'),terminal(r,'target')]))
  const manual=new Map(),auto=new Map()
  if(!Array.isArray(data.bindings)||data.bindings.length>ends.size)throw Error('Lista de enlaces no válida.')
  for(const link of data.bindings){
   const endpoint=text(link?.endpoint,16385),id=text(link?.id),path=text(link?.path,4096)
   if(!ends.has(endpoint)||manual.has(endpoint)||(!id&&!path))throw Error('Enlace eléctrico no válido.')
   manual.set(endpoint,{endpoint,id,path,offset:link.offset==null?undefined:xyz(link.offset)})
  }
  if(!Array.isArray(data.anchors)||data.anchors.length>fresh.length)throw Error('Lista de terminales no válida.')
  for(const row of data.anchors){
   const id=text(row?.id),item={id}
   if(!ids.has(id)||auto.has(id))throw Error('Terminal sin hilo correspondiente.')
   for(const side of ['source','target']){
    const a=row[side]
    if(a!=null)item[side]={path:text(a.path,4096),offset:xyz(a.offset)}
   }
   auto.set(id,item)
  }
  if(settings.id&&!ids.has(settings.id))throw Error('No se encuentra el hilo guardado.')
  if(settings.cable&&!fresh.some(r=>r.cable===settings.cable))throw Error('No se encuentra el cable guardado.')
  rows=fresh;filters=settings;links=manual;anchors=auto
  freeMaterials();endpoints();rebuild()
  return list()
 }
 function load(rows){return replace({version:1,rows,bindings:[],anchors:[]})}
 function save(){
  return structuredClone({version:1,rows,bindings:[...links.values()],anchors:[...anchors.values()],...filters})
 }
 function bind(endpoint,id,offset){
  endpoint=text(endpoint,16385);id=text(id,4096)
  const ends=new Set()
  for(const r of rows)for(const side of ['source','target']){
   const key=terminal(r,side)
   if(key===endpoint||r[side]===endpoint)ends.add(key)
  }
  if(!ends.size)throw Error('No se encuentra el borne indicado.')
  if(!id)for(const key of ends)links.delete(key)
  else{
   const obj=objectIndex(table(),doc.root).find(id)
   if(!obj)throw Error('Elige un objeto único por ruta o identificador.')
   const position=offset==null?undefined:xyz(offset)
   for(const key of ends)links.set(key,{endpoint:key,id:obj.uuid,path:pathOf(obj,doc.root),offset:position})
  }
  endpoints();rebuild()
  return list()
 }
 function filter(p){
  const next=selectors(p,filters)
  if(next.id&&!rows.some(r=>r.id===next.id))throw Error('No se encuentra el hilo indicado.')
  if(next.cable&&!rows.some(r=>r.cable===next.cable))throw Error('No se encuentra ese cable.')
  if(!rows.length&&next.mode!=='scene')throw Error('Primero importa una lista de conexiones.')
  filters=next;rebuild()
  return list()
 }
 function focus(id=''){
  const w=id?wires.find(w=>w.row.id===id):null
  if(id&&!w?.connected)throw Error('Vincula los dos extremos del hilo antes de encuadrarlo.')
  if(w&&!w.matches)filter({id,mode:filters.mode==='scene'?'both':filters.mode})
  else if(filters.mode==='scene')filter({mode:'both'})
  update()
  const bounds=new T.Box3()
  for(const item of wires)if(item.visible&&(!w||item===w))bounds.union(item.bounds)
  if(bounds.isEmpty())throw Error('No hay conexiones visibles para encuadrar.')
  const box=new T.Box3Helper(bounds)
  box.updateMatrixWorld(true)
  try{view.focus(box)}finally{box.dispose()}
  // Keep the focused bundle centred in the unobstructed viewport.
  const area=view.host?.getBoundingClientRect?.()
  const panel=globalThis.document?.getElementById?.('wiringPanel')?.getBoundingClientRect()
  if(view.orbit&&area?.width&&panel?.width&&area.right>panel.left){
   const free=panel.left-area.left-8
   if(free>Math.max(145,area.width*.25)){
    const c=view.camera,target=view.orbit.target
    const zoom=Math.max(1,area.height/free)/Math.max(1,area.height/area.width)
    if(c.isOrthographicCamera)c.zoom/=zoom
    else c.position.sub(target).multiplyScalar(zoom).add(target)
    const width=c.isOrthographicCamera?(c.right-c.left)/c.zoom:
     2*c.position.distanceTo(target)*Math.tan(T.MathUtils.degToRad(c.fov*.5))*c.aspect
    const shift=new V(1,0,0).applyQuaternion(c.quaternion).multiplyScalar(.5*width*(1-free/area.width))
    c.position.add(shift);target.add(shift);c.updateProjectionMatrix();view.orbit.update()
   }
  }
  view.invalidate()
  return list()
 }
 function reindex(next){
  if(next)map=next
  if(rows.length){endpoints();rebuild()}
 }
 function dispose(){
  isolate(false);clearMeshes();freeMaterials();root.removeFromParent()
  if(view.wiringRoot===root)delete view.wiringRoot
  rows=[];wires=[];links.clear();anchors.clear();view.invalidate()
 }
 return {load,list,bind,filter,update,dispose,focus,save,restore:replace,reindex}
}
