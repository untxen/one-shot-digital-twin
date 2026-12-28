// Report facts about the loaded scene, without assuming that Isaac Sim, MDL or
// a GPU runtime is available to the browser. Shared by the UI and MCP.
export function compatibility(doc){
 const counts={bodies:0,dynamic:0,kinematic:0,roots:0,joints:0,drives:0,axes:0,conveyors:0}
 const nodes=new Set(),joints=[],warnings=new Set(doc.warnings||[])
 const files=Object.keys(doc.source?.files||{})
 const extensions={}
 for(const file of files){
  const ext=file.match(/\.(mdl|mtlx|usd[acz]?)$/i)?.[1].toLowerCase()
  if(ext)extensions[ext]=(extensions[ext]||0)+1
 }
 doc.root.traverse(o=>{
  nodes.add(o.uuid)
  const {joint:j,apis,body:b,articulation,conveyor}=o.userData
  if(j){
   joints.push(j)
   counts.joints++
   if(j.enabled&&['revolute','prismatic'].includes(j.type))counts.axes++
   if(j.drive)counts.drives++
  }
  if(articulation||apis?.includes('PhysicsArticulationRootAPI'))counts.roots++
  if(conveyor)counts.conveyors++
  if(b){counts.bodies++;if(b.mode==='dynamic')counts.dynamic++;if(b.mode==='kinematic')counts.kinematic++}
 })
 const unresolved=joints.filter(j=>j.enabled&&((!j.a&&!j.b)||(j.a&&!nodes.has(j.a))||(j.b&&!nodes.has(j.b)))).length
 if(unresolved)warnings.add('Articulaciones activas sin un enlace resoluble · '+unresolved)
 if(doc.engine==='USD · Compatible')warnings.add('Lector de compatibilidad activo. Comprueba los enlaces y las formas de colisión con OpenUSD.')
 if(extensions.mdl||extensions.mtlx)warnings.add('Las redes MDL y MaterialX requieren un renderizador compatible. Se adjuntan sus archivos de origen.')
 if(counts.conveyors)warnings.add(doc.factory&&!doc.source
  ?'Cintas con velocidad de superficie PhysX en el ZIP · '+counts.conveyors+'. Comprueba el arrastre de cargas en Isaac Sim.'
  :'El comportamiento de las cintas de Easy Twin requiere un controlador de transporte en destino.')
 if(doc.factory)warnings.add('Los flujos, comunicaciones y controles interactivos de la fábrica se ejecutan en Easy Twin.')
 return {name:doc.name,engine:doc.engine||'Escena del editor',upAxis:doc.axis,metersPerUnit:doc.unit,
  layers:doc.layers?.length||1,variants:doc.variants?.length||0,sourceFiles:files.length,extensions,
  counts,unresolved,exportProfile:doc.factory?'factory-drives':'preserve',runtimeValidated:false,warnings:[...warnings]}
}
export function compatibilityPanel(r,esc){
 const c=r.counts
 const item=(n,s)=>'<div><b>'+esc(String(n))+'</b>'+s+'</div>'
 const unit=r.metersPerUnit===1?'1 m':String(r.metersPerUnit)+' m'
 const note=r.exportProfile==='factory-drives'?'En el proyecto para Isaac, las bases de los brazos quedan ancladas y los eslabones móviles pasan a control por actuadores.':'La capa de edición se coloca sobre los originales. Se incluyen las dependencias locales compatibles que hayas abierto.'
 return '<div class="isaacIntro"><strong>'+esc(r.name)+'</strong><span>Vertical '+esc(r.upAxis)+' · '+esc(unit)+' por unidad · '+r.layers+(r.layers===1?' capa':' capas')+'</span></div>'+
  '<div class="isaacGrid">'+item(c.roots,'Raíces articuladas')+item(c.axes,'Ejes activos')+item(c.drives,'Actuadores')+item(c.bodies,'Cuerpos en el visor')+item(r.variants,'Variantes')+item(r.unresolved,'Enlaces pendientes')+'</div>'+
  '<div class="isaacHelp"><strong>Proyecto para Isaac Sim</strong><p>'+note+'</p><p>Descomprime el ZIP y abre <b>EasyTwin.usda</b>. Si ese nombre ya existe, la nueva capa lleva un sufijo numérico.</p></div>'+
  (r.warnings.length?'<div class="isaacNotes">'+r.warnings.slice(0,5).map(x=>'<p>'+esc(x)+'</p>').join('')+(r.warnings.length>5?'Más avisos en Capas.':'')+'</div>':'')+
  '<p class="isaacFoot">Revisión de la escena actual. La carga y la dinámica en Isaac Sim requieren una prueba en ese entorno.</p>'
}
