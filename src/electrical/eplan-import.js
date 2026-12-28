// EPLAN Platform 2025, connection properties (ES/EN/DE).
// https://www.eplan.help/es-ES/Infoportal/Content/Plattform/2025/Content/htm/properties_o_main.htm
// The optional XYZ polyline is an Easy Twin extension, in world metres.
import {unzipSync} from 'fflate'

const MiB=1024**2,maxRows=2000,maxBytes=8*MiB
const formatHelp='En EPLAN, usa Fichero → Exportar → Datos de fabricación → Rotulaciones. Incluye Origen (31019) y Destino (31020) en una tabla TXT o XLSX.'
const sizeHelp='La lista de conexiones supera los 8 MiB. Exporta una parte del proyecto.'
const tableHelp='Faltan las columnas Origen y Destino. '+formatHelp
const invalidBook='Libro XLSX dañado o incompatible. Prueba a exportar como TXT.'
const fields={
 id:['Designación de conexión','31011','Connection designation','Verbindungsbezeichnung','CONNECTION_DESIGNATION','Id','Id conexión','Conexión','Wire ID','Wire number','Hilo','Ader'],
 cable:['Cable','Cable DT','Cable tag','Id cable','IME de cable','IME del cable','Kabel','Kabel-BMK'],
 source:['Origen','31019','Source','Quelle','CONNECTION_SOURCE','Desde','From','Source DT','Equipo origen','Conexión: Origen','Verbindung: Quelle'],
 sourceTerminal:['Borne origen','Borne de origen','Terminal origen','Source terminal','Anschluss Quelle','Quellklemme'],
 target:['Destino','31020','Target','Ziel','CONNECTION_DESTINATION','Destination','Hasta','To','Target DT','Equipo destino','Connection: Target','Conexión: Destino','Verbindung: Ziel'],
 targetTerminal:['Borne destino','Borne de destino','Terminal destino','Target terminal','Anschluss Ziel','Zielklemme'],
 description:['Función','31009','Descripción de conexión','Connection description','Verbindungsbeschreibung','Descripción','Description','Function','Funktion'],
 color:['Color','31004','Color / número de conexión','Connection color / number','Verbindungsfarbe / -nummer','CONNECTION_WIRENUMBER','Colour','Farbe'],
 potential:['Potencial','33000','Nombre de potencial','Name of potential','Potenzialname','POTENTIAL_NAME','Potential','Potenzial'],
 section:['Sección','31007','31002','Sección / diámetro de conexión','Connection: Cross-section / diameter','Verbindungsquerschnitt / -durchmesser','Sección / diámetro de conexión con unidad','Connection: Cross-section / diameter with unit','Verbindungsquerschnitt / -durchmesser mit Einheit','CONNECTION_WIRECROSSSECTION','CONNECTION_WIRECROSSSECTION_WITH_UNIT','Sección mm²','Section','Cross-section','Cross section mm²','Querschnitt'],
 length:['Longitud','31003','31000','Conexión: Longitud con unidad','Connection: Length with unit','Verbindung: Länge mit Einheit','CONNECTION_WIRELENGTH','Length','Länge'],
 route:['Ruta XYZ (m)','Route XYZ (m)','Route (m)','Ruta (m)','Pfad XYZ (m)']
}
const normalize=s=>s.trim().normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'')
const aliases=new Map()
for(const [field,names] of Object.entries(fields))for(const name of names)aliases.set(normalize(name),field)
for(const name of ['31000','Conexión: Longitud','Connection: Length','Verbindung: Länge','CONNECTION_WIRELENGTH_VALUE','Longitud (m)','Length (m)','Länge (m)'])aliases.set(normalize(name),'metres')
function fieldOf(s){
 const tag=s.match(/(?:^|[<([#\s])((?:31|33)\d{3})(?=$|[\s>\]):])/)
 return aliases.get(tag?.[1]||normalize(s))
}
function columns(row){
 const map=new Map()
 row.forEach((s,i)=>{
  const field=fieldOf(s)
  if(field&&!map.has(field))map.set(field,i)
 })
 return map.has('source')&&map.has('target')?map:null
}
function routeOf(text){
 let path
 try{path=JSON.parse(text)}catch{return null}
 const coord=n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=1e6
 if(!Array.isArray(path)||path.length<2||path.length>64||!path.every(p=>Array.isArray(p)&&p.length===3&&p.every(coord)))return null
 if(path.some((p,i)=>i&&p.every((n,j)=>n===path[i-1][j])))return null
 return path
}
function table(rows,warnings=[]){
 const ids=new Set(),seen=new Set(),result=[],next=new Map()
 let cols,skipped=0,duplicates=0,renamed=0,invalid=0
 for(const row of rows){
  if(!cols){cols=columns(row);continue}
  const get=field=>String(row[cols.get(field)]??'').trim().replace(/^'(?=['=+@-])/,'')
  const source=get('source'),target=get('target')
  if(!source&&!target&&row.every(s=>!s.trim()))continue
  if(!source||!target){skipped++;continue}
  if(fieldOf(source)==='source'&&fieldOf(target)==='target'&&columns(row))continue
  const item={}
  for(const field of Object.keys(fields))if(field!=='route')item[field]=get(field)
  if(!item.length&&get('metres'))item.length=get('metres')+' m'
  const path=get('route')
  if(path){
   const route=routeOf(path)
   if(route)item.route=route
   else invalid++
  }
  const key=JSON.stringify(item)
  if(seen.has(key)){duplicates++;continue}
  seen.add(key)
  const base=item.id||'W'+String(result.length+1).padStart(4,'0')
  item.id=base
  if(ids.has(item.id)){
   let n=next.get(base)||2
   do{item.id=base+'-'+n++}while(ids.has(item.id))
   next.set(base,n)
   renamed++
  }
  for(const field of Object.keys(fields))if(field!=='route'&&item[field].length>1024)throw Error('La columna '+fields[field][0]+' supera los 1024 caracteres.')
  ids.add(item.id)
  if(result.push(item)>maxRows)throw Error('Máximo de 2.000 conexiones. Divide la lista por zonas.')
 }
 if(!cols)throw Error(tableHelp)
 if(!result.length)throw Error('No hay conexiones completas con origen y destino.')
 if(skipped)warnings.push('Filas sin ambos extremos omitidas · '+skipped)
 if(duplicates)warnings.push('Filas idénticas omitidas · '+duplicates)
 if(renamed)warnings.push('Identificadores repetidos diferenciados con un sufijo · '+renamed)
 if(invalid)warnings.push('Rutas omitidas por coordenadas no válidas · '+invalid+'. Usa de 2 a 64 puntos XYZ en metros.')
 return {rows:result,warnings}
}

// CSV, TSV and delimited text. Embedded line breaks and doubled quotes are
// accepted inside quoted fields. Stop reading as soon as the limits are hit.
function* records(text,separator){
 let row=[],value='',quoted=false,closed=false,count=0
 for(let i=0;i<=text.length;i++){
  const ch=text[i]
  if(value.length>8192)throw Error('Una celda de la tabla supera los 8192 caracteres.')
  if(quoted){
   if(ch===undefined)throw Error('Hay una celda con comillas sin cerrar.')
   if(ch!=='"')value+=ch
   else if(text[i+1]==='"'){value+='"';i++}
   else{quoted=false;closed=true}
  }else if(ch===undefined||ch===separator||ch==='\r'||ch==='\n'){
   if(row.push(value)>256)throw Error('La tabla contiene más de 256 columnas.')
   value='';closed=false
   if(ch!==separator){
    if(ch==='\r'&&text[i+1]==='\n')i++
    if(row.some(s=>s.trim())){
     if(++count>10000)throw Error('La tabla contiene demasiadas filas.')
     yield row
    }
    row=[]
   }
  }else if(closed){
   if(!/\s/.test(ch))throw Error('Hay texto después de cerrar una celda entre comillas.')
  }else if(ch==='"'&&!value.trim()){quoted=true;value=''}
  else value+=ch
 }
}
function delimiter(text){
 const hint=text.match(/^sep=([;,\t])\r?\n/i)
 if(hint)return hint[1]
 for(const sep of ['\t',';',',']){
  let count=0
  try{
   for(const row of records(text,sep)){
    if(columns(row))return sep
    if(++count===100)break
   }
  }catch{/* A quoted cell may be invalid with a different delimiter. */}
 }
 throw Error(tableHelp)
}
export function parseEplan(text){
 if(typeof text!=='string'||!text.trim()||text.includes('\0'))throw Error('Se esperaba una tabla de texto. '+formatHelp)
 if(text.length>maxBytes||new TextEncoder().encode(text).length>maxBytes)throw Error(sizeHelp)
 text=text.replace(/^\uFEFF/,'')
 return table(records(text,delimiter(text)))
}
export function writeEplan(rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>maxRows)throw Error('Indica entre 1 y 2.000 conexiones.')
 // A DT may legitimately start with =, + or -. Neutralize spreadsheet
 // formulas, including @, without losing the DT on the next import.
 function quote(v,limit){
  const s=String(v??'').trim()
  if(s.length>limit||s.includes('\0'))throw Error('Celda no válida en la lista de conexiones.')
  return '"'+s.replace(/^(['=@+-])/,"'$1").replaceAll('"','""')+'"'
 }
 const lines=[Object.values(fields).map(([name])=>name).join(';')]
 for(const row of rows){
  if(!row?.source?.trim()||!row?.target?.trim())throw Error('Cada conexión necesita un origen y un destino.')
  const path=row.route?JSON.stringify(row.route):''
  if(path&&!routeOf(path))throw Error('La ruta necesita de 2 a 64 puntos XYZ distintos y consecutivos en metros.')
  lines.push(Object.keys(fields).map(field=>field==='route'?quote(path,8192):quote(row[field],1024)).join(';'))
 }
 const text='\uFEFF'+lines.join('\r\n')+'\r\n'
 if(new TextEncoder().encode(text).length>maxBytes)throw Error(sizeHelp)
 return text
}

// Only read XLSX values. Do not follow relationships to external files, load
// styles, run VBA or trust cached values of formulas. Keep this usable in Node.
function requireBook(ok){if(!ok)throw Error(invalidBook)}
const entities={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}
const decodeXML=s=>s.replace(/&(?:(amp|lt|gt|quot|apos|#\d{1,8}|#x[\da-fA-F]{1,6});)?/g,(_,name)=>{
 requireBook(name)
 if(name[0]!=='#')return entities[name]
 const n=name[1]==='x'?parseInt(name.slice(2),16):+name.slice(1)
 requireBook((n>=32||[9,10,13].includes(n))&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff))
 return String.fromCodePoint(n)
})
function readXML(bytes,onStart,onText,onEnd){
 const xml=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
 const stack=[],token=/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|([^<]+)|<\/([\w.:-]+)\s*>|<([\w.:-]+)/y
 const attr=/\s*(\/?>)|\s+([\w.:-]+)\s*=\s*(?:"([^"<]*)"|'([^'<]*)')/y
 let count=0,roots=0
 while(token.lastIndex<xml.length){
  const m=token.exec(xml)
  requireBook(m&&++count<=500000&&stack.length<=64)
  if(m[1]){
   requireBook(stack.length||!m[1].trim())
   onText?.(stack.at(-1)?.split(':').pop(),m[1])
  }else if(m[2]){
   requireBook(stack.pop()===m[2])
   onEnd?.(m[2].split(':').pop())
  }else if(m[3]){
   if(!stack.length)roots++
   const tag=m[3].split(':').pop(),a=Object.create(null)
   attr.lastIndex=token.lastIndex
   for(let i=0;;i++){
    const pair=attr.exec(xml)
    requireBook(pair&&i<128)
    if(pair[1]){
     onStart(tag,a)
     if(pair[1]==='>')stack.push(m[3])
     else onEnd?.(tag)
     break
    }
    requireBook(!Object.hasOwn(a,pair[2]))
    a[pair[2]]=decodeXML(pair[3]??pair[4])
   }
   token.lastIndex=attr.lastIndex
  }
 }
 requireBook(!stack.length&&roots===1)
}
function sheet(bytes,strings,warnings){
 const rows=[]
 let row,col,cell,value,formula=false,skipped=0,chars=0
 readXML(bytes,(tag,a)=>{
  if(tag==='row'){requireBook(!row);row=[];col=0}
  if(tag==='c'&&row){
   requireBook(!cell)
   if(a.r){
    const letters=/^([A-Z]{1,3})\d+$/.exec(a.r)?.[1]
    requireBook(letters)
    col=0
    for(const c of letters)col=col*26+c.charCodeAt(0)-64
    col--
   }
   requireBook(col<256&&row[col]===undefined)
   cell=a;value='';formula=false
  }
  if(tag==='f'&&cell)formula=true
 },(tag,raw)=>{
  if(cell&&(tag==='t'||tag==='v')){
   value+=decodeXML(raw)
   requireBook(value.length<=8192)
  }
 },tag=>{
  if(tag==='c'&&cell){
   if(formula||cell.t==='e'){value='';skipped++}
   else if(cell.t==='s'&&value){
    requireBook(/^\d+$/.test(value)&&+value<strings.length)
    value=strings[+value]
   }
   requireBook((chars+=value.length)<=maxBytes)
   row[col++]=value
   cell=null
  }else if(tag==='row'&&row){
   requireBook(!cell&&rows.length<10000)
   rows.push(row);row=null
  }
 })
 if(skipped)warnings.push('Celdas con fórmulas o errores omitidas · '+skipped)
 return rows
}
function workbook(bytes){
 const warnings=[],strings=[],sheets=[],paths=new Map(),entries=new Set()
 let files,total=0
 try{
  // Reject split/ZIP64 archives before the decompressor reads their counts.
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true)
  let end=bytes.length-22
  while(end>=0&&bytes.length-end<=65557&&u32(end)!==0x06054b50)end--
  requireBook(end>=0&&bytes.length-end<=65557&&end+22+u16(end+20)===bytes.length)
  requireBook(!u32(end+4)&&u16(end+8)===u16(end+10)&&u16(end+8)<=1024&&u32(end+16)+u32(end+12)===end)
  files=unzipSync(bytes,{filter({name,size,originalSize,compression}){
   if(!/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(name))return false
   requireBook(!entries.has(name)&&entries.size<64&&(compression===0||compression===8))
   requireBook(size<=bytes.length&&originalSize>0&&originalSize<=maxBytes)
   requireBook((total+=Math.max(size,originalSize))<=16*MiB)
   entries.add(name)
   return true
  }})
  if(files['xl/sharedStrings.xml']){
   let text
   readXML(files['xl/sharedStrings.xml'],tag=>{if(tag==='si')text=''},(tag,raw)=>{
    if(tag==='t'&&text!==undefined){
     text+=decodeXML(raw)
     requireBook(text.length<=8192)
    }
   },tag=>{if(tag==='si'){requireBook(strings.length<100000);strings.push(text);text=undefined}})
  }
  if(files['xl/workbook.xml']&&files['xl/_rels/workbook.xml.rels']){
   readXML(files['xl/_rels/workbook.xml.rels'],(tag,a)=>{
    if(tag==='Relationship'&&a.Target&&a.TargetMode!=='External')paths.set(a.Id,a.Target.startsWith('/')?a.Target.slice(1):'xl/'+a.Target)
   })
   readXML(files['xl/workbook.xml'],(tag,a)=>{
    if(tag!=='sheet'||a.state&&a.state!=='visible')return
    const path=paths.get(a['r:id'])
    if(entries.has(path)&&path.startsWith('xl/worksheets/'))sheets.push(path)
   })
  }else sheets.push(...[...entries].filter(p=>p.startsWith('xl/worksheets/')).sort())
  requireBook(sheets.length)
 }catch{throw Error(invalidBook)}
 for(const path of sheets){
  let rows
  try{rows=sheet(files[path],strings,warnings)}catch{throw Error(invalidBook)}
  if(!rows.some(columns))continue
  if(sheets.length>1)warnings.push('Se importa solo la primera hoja visible con columnas Origen y Destino.')
  return table(rows,warnings)
 }
 throw Error(tableHelp)
}
function decodeText(data){
 if(data[0]===255&&data[1]===254||data[1]===0&&data[3]===0)return new TextDecoder('utf-16le').decode(data)
 if(data[0]===254&&data[1]===255||data[0]===0&&data[2]===0)return new TextDecoder('utf-16be').decode(data)
 try{return new TextDecoder('utf-8',{fatal:true}).decode(data)}
 catch{return new TextDecoder('windows-1252').decode(data)}
}
export async function readEplan(file){
 const name=file?.name||''
 if(/\.(?:el[dkrsw]|zw\d+|xlsm?|xlsb)$/i.test(name))throw Error('No se puede leer ese formato directamente. '+formatHelp)
 if(file?.size>maxBytes||file?.byteLength>maxBytes)throw Error(sizeHelp)
 const data=file instanceof Uint8Array?file:new Uint8Array(file?.arrayBuffer?await file.arrayBuffer():file)
 if(data.length>maxBytes)throw Error(sizeHelp)
 if(/\.xlsx$/i.test(name)||data[0]===80&&data[1]===75&&data[2]===3&&data[3]===4)return workbook(data)
 return parseEplan(decodeText(data))
}
