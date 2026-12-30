// Runtime names can be nested (e.g. first.delay.ET). Resolve each segment
// in its declaring scope instead of inferring INT/TIME from a JS number.
const upper=value=>String(value||'').toUpperCase()
export function monitorRows({symbols,values={},inputs={},before,cycle=0}){
 const scopes=new Map(),types=new Map()
 for(const symbol of symbols){
  const scope=upper(symbol.scope)
  if(!scopes.has(scope))scopes.set(scope,new Map())
  scopes.get(scope).set(upper(symbol.name),symbol)
  if(symbol.members&&!types.has(upper(symbol.type)))types.set(upper(symbol.type),new Map(symbol.members.map(m=>[upper(m.name),m])))
 }
 const root=scopes.values().next().value
 const current=new Map(Object.entries(values))
 if(!cycle&&root){
  for(const entry of root.values()){
   if(entry.role==='block'||current.has(entry.name))continue
   current.set(entry.name,entry.role==='input'?inputs[entry.name]:undefined)
  }
 }
 return [...current].map(([name,value])=>{
  let scope=root,member
  for(const segment of name.split('.')){
   member=scope?.get(upper(segment))
   scope=scopes.get(upper(member?.type))??types.get(upper(member?.type))
  }
  const type=member?.type??(typeof value==='boolean'?'BOOL':Number.isInteger(value)?'DINT':'REAL')
  const prior=before?.[name]
  return {name,type,value,prior,changed:!!cycle&&value!==prior}
 })
}
const fmt=(type,v)=>v===undefined?'—':typeof v==='boolean'?(v?'TRUE':'FALSE'):
 type==='TIME'?v+' ms':typeof v==='number'?String(+v.toPrecision(10)):String(v)

export function paintMonitor(table,data,tr){
 const rows=monitorRows(data)
 const headers=[tr('Variable','Variable'),tr('Tipo','Type'),tr('Valor','Value'),tr('Cambio','Change')]
 // Keep rows and controls stable during a cyclic preview, including keyboard focus.
 const head=table.tHead||table.createTHead(),body=table.tBodies[0]||table.createTBody()
 if(head.rows[0]?.cells[1]?.textContent!==headers[1]){
  head.replaceChildren()
  const labels=head.insertRow()
  for(const text of headers){
   const th=document.createElement('th')
   th.textContent=text;labels.append(th)
  }
 }
 if(!rows.length){
  body.replaceChildren()
  const td=body.insertRow().insertCell()
  td.colSpan=4;td.textContent=tr('No hay variables disponibles.','No variables available.')
  return
 }
 const inputs=new Map(Object.entries(data.inputs||{}).map(([k,v])=>[upper(k),v]))
 const root=data.symbols[0]?.scope
 const switches=new Set(data.editable?data.symbols.filter(s=>s.scope===root&&s.role==='input'&&s.type==='BOOL').map(s=>upper(s.name)):[])
 while(body.rows.length>rows.length)body.deleteRow(-1)
 rows.forEach(({name,type,value,prior,changed},index)=>{
  const row=body.rows[index]||body.insertRow(),v=fmt(type,value)
  row.classList.toggle('stChanged',changed)
  const toggle=switches.has(upper(name))
  if(row.dataset.variable!==name||!!row.querySelector('input')!==toggle){
   row.replaceChildren()
   row.dataset.variable=name
   const first=row.insertCell()
   if(toggle){
    const box=document.createElement('input')
    box.type='checkbox';box.dataset.input=name
    box.setAttribute('aria-label',name)
    first.append(box)
   }
   first.append(name)
   for(let i=0;i<3;i++)row.insertCell()
  }
  if(toggle){
   const box=row.querySelector('input')
   box.title=tr('Entrada para el siguiente ciclo','Input for the next scan')
   box.checked=!!(inputs.get(upper(name))??value)
  }
  const columns=[type,v,changed?fmt(type,prior)+' → '+v:'—']
  columns.forEach((text,i)=>{if(row.cells[i+1].textContent!==text)row.cells[i+1].textContent=text})
 })
}
