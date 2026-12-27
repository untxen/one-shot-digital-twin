import {inflateSync,zipSync,strToU8} from 'fflate'
import {compileModel} from './model-engine.js'

const xmlPath='modelDescription.xml',jsonPath='resources/easytwin.json'
const mb=1024**2,utf8=new TextDecoder('utf-8',{fatal:true})
function requireFMU(ok,why='Estructura de FMU no válida'){
 if(!ok)throw Error(why)
}

// Inspect only the two metadata files. Never unpack executables, source or
// resources to disk. Cross-check both ZIP headers before bounded inflation.
const crcTable=Uint32Array.from({length:256},(_,c)=>{
 for(let i=0;i<8;i++)c=(c>>>1)^(c&1?0xedb88320:0)
 return c
})
function metadata(data){
 const view=new DataView(data.buffer,data.byteOffset,data.byteLength)
 const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true)
 let end=data.length-22
 while(end>=0&&data.length-end<=65557&&u32(end)!==0x06054b50)end--
 requireFMU(end>=0&&data.length-end<=65557&&end+22+u16(end+20)===data.length)
 const count=u16(end+10),seen=new Set(),files=new Map()
 let p=u32(end+16),total=0
 requireFMU(!u32(end+4)&&count===u16(end+8)&&count<=8192&&p+u32(end+12)===end,'ZIP no compatible o demasiado grande')
 for(let i=0;i<count;i++){
  requireFMU(p+46<=end&&u32(p)===0x02014b50)
  const method=u16(p+10),compressed=u32(p+20),size=u32(p+24),len=u16(p+28),offset=u32(p+42)
  requireFMU(len>0&&len<=1024&&p+46+len<=end&&offset+30+len<=u32(end+16))
  const path=utf8.decode(data.subarray(p+46,p+46+len)),key=path.toLowerCase()
  requireFMU(!seen.has(key)&&!/[\\:\x00-\x1f]/.test(path)&&!path.replace(/\/$/,'').split('/').some(s=>!s||s==='.'||s==='..'),'Ruta insegura o duplicada en la FMU')
  seen.add(key)
  requireFMU(u32(offset)===0x04034b50&&u16(offset+26)===len&&utf8.decode(data.subarray(offset+30,offset+30+len))===path,'Cabeceras ZIP incompatibles')
  const start=offset+30+len+u16(offset+28)
  requireFMU(!(u16(p+8)&1)&&u16(offset+6)===u16(p+8)&&u16(offset+8)===method&&start+compressed<=u32(end+16))
  requireFMU((total+=size)<=512*mb,'FMU demasiado grande')
  if(path===xmlPath||path===jsonPath){
   const max=path===xmlPath?8*mb:mb/8
   requireFMU(size>0&&size<=max&&compressed<=max+65536,'Metadatos de FMU demasiado grandes')
   requireFMU(method===0||method===8,'Compresión no compatible')
   const block=data.subarray(start,start+compressed)
   const bytes=method===0?block:inflateSync(block,{out:new Uint8Array(size+1)})
   let crc=-1
   for(const c of bytes)crc=(crc>>>8)^crcTable[(crc^c)&255]
   requireFMU(bytes.length===size&&(~crc>>>0)===u32(p+16),'Metadatos ZIP dañados')
   files.set(path,utf8.decode(bytes))
  }
  p+=46+len+u16(p+30)+u16(p+32)
 }
 requireFMU(p===end&&files.has(xmlPath),'Falta modelDescription.xml en la raíz')
 return files
}

// A bounded, non-resolving XML reader for FMI elements and attributes.
// Only the five predefined entities and numeric character references exist.
const entities={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}
const unescapeXML=s=>s.replace(/&(?:(amp|lt|gt|quot|apos|#\d{1,8}|#x[\da-fA-F]{1,6});)?/g,(_,k)=>{
 requireFMU(k,'Entidad XML no admitida')
 if(k[0]!=='#')return entities[k]
 const n=k[1]==='x'?parseInt(k.slice(2),16):Number(k.slice(1))
 requireFMU((n>=32||[9,10,13].includes(n))&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff))
 return String.fromCodePoint(n)
})
function parseXML(text){
 requireFMU(!/<!\s*(DOCTYPE|ENTITY)\b/i.test(text)&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text),'XML no admitido. Desactiva DTD y entidades externas.')
 const stack=[{children:[]}],token=/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|([^<]+)|<\/([\w.:-]+)\s*>|<([\w.:-]+)/y
 const attr=/\s*(\/?>)|\s+([\w.:-]+)\s*=\s*(?:"([^"<]*)"|'([^'<]*)')/y
 let count=0
 while(token.lastIndex<text.length){
  const m=token.exec(text),parent=stack.at(-1)
  requireFMU(m&&++count<=250000&&stack.length<=80,'XML no válido o demasiado complejo')
  if(m[1]){requireFMU(stack.length>1||!m[1].trim());continue}
  if(m[2]){requireFMU(m[2]===parent.tag);stack.pop();continue}
  if(!m[3])continue
  const node={tag:m[3],a:Object.create(null),children:[]}
  parent.children.push(node)
  attr.lastIndex=token.lastIndex
  for(let n=0;;n++){
   const a=attr.exec(text)
   requireFMU(a&&n<128,'Atributos XML no válidos')
   if(a[1]){if(a[1]==='>')stack.push(node);break}
   requireFMU(!Object.hasOwn(node.a,a[2]),'Atributo XML duplicado')
   node.a[a[2]]=unescapeXML(a[3]??a[4])
  }
  token.lastIndex=attr.lastIndex
 }
 requireFMU(stack.length===1&&stack[0].children.length===1,'XML incompleto')
 return stack[0].children[0]
}
const child=(o,tag)=>o?.children.find(c=>c.tag===tag)
function initial(type,a,element){
 const raw=a.start??child(element,'Start')?.a.value
 if(raw==null)return null
 if(type==='String'||type==='Binary'||/\s/.test(raw.trim()))return raw
 if(type==='Boolean')return raw==='true'||raw==='1'
 const n=Number(raw)
 return Number.isFinite(n)&&(Math.abs(n)<=Number.MAX_SAFE_INTEGER||!type.includes('Int64'))?n:raw
}
export function inspectFMU(bytes){
 const data=typeof bytes==='string'?strToU8(bytes):bytes instanceof Uint8Array?bytes:new Uint8Array(bytes)
 requireFMU(data.length>0&&data.length<=128*mb,'El archivo debe tener entre 1 byte y 128 MiB')
 const files=data[0]===80&&data[1]===75?metadata(data):null
 requireFMU(files||data.length<=8*mb,'El XML excede 8 MiB')
 const root=parseXML(files?files.get(xmlPath):utf8.decode(data))
 const {modelName:name,fmiVersion:version}=root.a
 requireFMU(root.tag==='fmiModelDescription'&&name&&/^(2\.0|3\.\d+)(\.\d+)?$/.test(version),'Se requiere FMI 2.0 o 3.x')
 const v2=version[0]==='2',kinds=['ModelExchange','CoSimulation','ScheduledExecution'].filter(k=>child(root,k))
 const vars=child(root,'ModelVariables')?.children
 requireFMU(kinds.length&&vars?.length&&vars.length<=50000,'Falta la interfaz FMI o la lista de variables no es válida')
 const units=new Map(),seen=new Set()
 for(const type of child(root,'TypeDefinitions')?.children||[])units.set(type.a.name,(v2?type.children[0]:type)?.a.unit)
 const variables=vars.map(o=>{
  const a=o.a,spec=v2?o.children[0]:o
  requireFMU(spec&&(!v2||o.tag==='ScalarVariable')&&a.name&&!seen.has(a.name)&&/^\d+$/.test(a.valueReference)&&+a.valueReference<=4294967295,'Variable FMI no válida')
  seen.add(a.name)
  const type=spec.tag,unit=spec.a.unit??units.get(spec.a.declaredType)??''
  return {name:a.name,role:a.causality||'local',type,unit,start:initial(type,spec.a,spec),
   valueReference:+a.valueReference,description:a.description||'',variability:a.variability||''}
 })
 const result={name,version,kind:kinds.join(' + '),variables}
 if(files?.has(jsonPath)){
  const {model}=compileModel(JSON.parse(files.get(jsonPath)))
  requireFMU(v2&&kinds.includes('CoSimulation')&&model.name===name&&model.variables.length===variables.length&&model.variables.every((v,i)=>{
   const w=variables[i]
   return v.name===w.name&&v.unit===w.unit&&w.valueReference===i&&w.type==='Real'&&w.role===(v.role==='state'?'output':v.role)&&(v.role==='output'||v.start===w.start)
  }),'El modelo Easy Twin no coincide con la interfaz FMI')
  result.model=model
 }
 return result
}

const escapeXML=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const si=new Map(Object.entries({
 '1':'',m:'m="1"',m2:'m="2"',m3:'m="3"',s:'s="1"',kg:'kg="1"',rad:'rad="1"',
 'm/s':'m="1" s="-1"','m/s2':'m="1" s="-2"','m3/s':'m="3" s="-1"','rad/s':'rad="1" s="-1"',
 N:'kg="1" m="1" s="-2"','N.m':'kg="1" m="2" s="-2"',W:'kg="1" m="2" s="-3"',
 Pa:'kg="1" m="-1" s="-2"',Hz:'s="-1"',K:'K="1"',A:'A="1"',V:'kg="1" m="2" s="-3" A="-1"',
 L:'m="3" factor="0.001"','L/s':'m="3" s="-1" factor="0.001"','1/s':'s="-1"','%':'factor="0.01"',
 'kg.m2':'kg="1" m="2"','N.m.s':'kg="1" m="2" s="-1"',rpm:'rad="1" s="-1" factor="'+Math.PI/30+'"'
}))
function description({name,step,variables},id,guid){
 const units=[...new Set(variables.map(v=>v.unit).filter(Boolean))]
 const group=(tag,list)=>list.length?'<'+tag+'>'+list.join('')+'</'+tag+'>':''
 const defs=units.map(u=>'<Unit name="'+escapeXML(u)+'">'+(si.has(u)?'<BaseUnit '+si.get(u)+'/>':'')+'</Unit>')
 const outputs=[],unknowns=[]
 const vars=variables.map(({name,role,start,unit},i)=>{
  const calc=role==='output',causality=role==='state'?'output':role
  const unknown='<Unknown index="'+(i+1)+'"/>'
  if(causality==='output')outputs.push(unknown)
  if(calc)unknowns.push(unknown)
  const init=role==='input'?'':' initial="'+(calc?'calculated':'exact')+'"'
  const attrs=(unit?' unit="'+escapeXML(unit)+'"':'')+(calc?'':' start="'+start+'"')
  return '    <ScalarVariable name="'+name+'" valueReference="'+i+'" causality="'+causality+'" variability="'+(role==='parameter'?'fixed':'continuous')+'"'+init+'><Real'+attrs+'/></ScalarVariable>'
 })
 return [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<fmiModelDescription fmiVersion="2.0" modelName="'+escapeXML(name)+'" guid="'+guid+'" generationTool="Easy Twin" numberOfEventIndicators="0">',
  '  <CoSimulation modelIdentifier="'+id+'" canHandleVariableCommunicationStepSize="true">',
  '    <SourceFiles><File name="model.c"/></SourceFiles>',
  '  </CoSimulation>',
  '  '+group('UnitDefinitions',defs),
  '  <DefaultExperiment startTime="0" stepSize="'+step+'"/>',
  '  <ModelVariables>',...vars,'  </ModelVariables>',
  '  <ModelStructure>'+group('Outputs',outputs)+group('InitialUnknowns',unknowns)+'</ModelStructure>',
  '</fmiModelDescription>',''
 ].join('\n')
}

export function exportFMU(input){
 const engine=compileModel(input),model=engine.model
 const entropy=crypto.getRandomValues(new Uint8Array(16))
 entropy[6]=(entropy[6]&15)|64
 entropy[8]=(entropy[8]&63)|128
 const hex=Array.from(entropy,x=>x.toString(16).padStart(2,'0')).join(''),id='et_'+hex.slice(0,16)
 const guid='{'+[hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-')+'}'
 return zipSync({
  [xmlPath]:strToU8(description(model,id,guid)),
  'sources/model.c':strToU8(source(engine,id,guid)),
  [jsonPath]:strToU8(JSON.stringify(model))
 },{level:6})
}

// C99 source FMUs use the importing tool's FMI 2 headers. The default
// static-link prefix is the modelIdentifier. DLL builds override the prefix.
// Only numeric literals and AST-emitted expressions enter executable code.
function source({model:{variables:vars,step},order,emitC},id,guid){
 const states=[],outputs=[]
 for(const name of order)outputs.push('  v['+vars.findIndex(v=>v.name===name)+'] = '+emitC(name)+';')
 vars.forEach((v,i)=>{if(v.role==='state')states.push('  k['+i+'] = '+emitC(v.name)+';')})
 return `/* Easy Twin - FMI 2.0 Co-Simulation. Compile with the standard FMI headers.
   Define FMI2_OVERRIDE_FUNCTION_PREFIX when building a shared library. */
#if !defined(FMI2_FUNCTION_PREFIX) && !defined(FMI2_OVERRIDE_FUNCTION_PREFIX)
#define FMI2_FUNCTION_PREFIX ${id}_
#endif
#include "fmi2Functions.h"
#include <math.h>
#include <string.h>
#define N ${vars.length}
#define DT ${step.toExponential(16)}
static const double initial[N] = {${vars.map(v=>v.start.toExponential(16)).join(', ')}};
static const int writable[N] = {${vars.map(v=>v.role==='input'?2:v.role==='parameter'?1:0).join(', ')}};
enum Phase { Created, Initializing, Running, Terminated };
typedef struct {
  double t, v[N];
  enum Phase phase;
  fmi2CallbackFreeMemory release;
} Model;

static int valid(double x) { return isfinite(x) && fabs(x) <= 1e100; }
static int evaluate(double v[], double t, double *k) {
  size_t i;
  (void)t;
${outputs.join('\n')}
  for (i=0;i<N;i++) if (!valid(v[i])) return 0;
  if (k) {
${states.join('\n')}
    for (i=0;i<N;i++) if (!valid(k[i])) return 0;
  }
  return 1;
}

const char *fmi2GetTypesPlatform(void) { return fmi2TypesPlatform; }
const char *fmi2GetVersion(void) { return fmi2Version; }
fmi2Status fmi2Reset(fmi2Component c) {
  Model *m=(Model*)c;
  if (!m) return fmi2Error;
  memcpy(m->v,initial,sizeof initial);
  m->t=0; m->phase=Created;
  return fmi2OK;
}
fmi2Component fmi2Instantiate(fmi2String name,fmi2Type type,fmi2String guid,fmi2String location,
    const fmi2CallbackFunctions *cb,fmi2Boolean visible,fmi2Boolean logging) {
  Model *m;
  if (!name || !*name || type!=fmi2CoSimulation || !guid || strcmp(guid,"${guid}") ||
      !cb || !cb->allocateMemory || !cb->freeMemory) return NULL;
  m=(Model*)cb->allocateMemory(1,sizeof(Model));
  if (m) { m->release=cb->freeMemory; fmi2Reset(m); }
  return m;
}
void fmi2FreeInstance(fmi2Component c) { if (c) ((Model*)c)->release(c); }
fmi2Status fmi2SetDebugLogging(fmi2Component c,fmi2Boolean on,size_t n,const fmi2String cat[]) {
  return c ? fmi2OK : fmi2Error;
}
fmi2Status fmi2SetupExperiment(fmi2Component c,fmi2Boolean tolSet,fmi2Real tol,fmi2Real start,
    fmi2Boolean stopSet,fmi2Real stop) {
  Model *m=(Model*)c;
  if (!m || m->phase!=Created || !isfinite(start) || (stopSet && !(stop>start))) return fmi2Error;
  m->t=start;
  return fmi2OK;
}
fmi2Status fmi2EnterInitializationMode(fmi2Component c) {
  Model *m=(Model*)c;
  if (!m || m->phase!=Created) return fmi2Error;
  m->phase=Initializing;
  return fmi2OK;
}
fmi2Status fmi2ExitInitializationMode(fmi2Component c) {
  Model *m=(Model*)c;
  if (!m || m->phase!=Initializing || !evaluate(m->v,m->t,NULL)) return fmi2Error;
  m->phase=Running;
  return fmi2OK;
}
fmi2Status fmi2Terminate(fmi2Component c) {
  Model *m=(Model*)c;
  if (!m || m->phase!=Running) return fmi2Error;
  m->phase=Terminated;
  return fmi2OK;
}
fmi2Status fmi2GetReal(fmi2Component c,const fmi2ValueReference vr[],size_t n,fmi2Real value[]) {
  Model *m=(Model*)c;
  size_t j;
  if (!m || (n && (!vr || !value)) || !evaluate(m->v,m->t,NULL)) return fmi2Error;
  for (j=0;j<n;j++) {
    if (vr[j]>=N) return fmi2Error;
    value[j]=m->v[vr[j]];
  }
  return fmi2OK;
}
fmi2Status fmi2SetReal(fmi2Component c,const fmi2ValueReference vr[],size_t n,const fmi2Real value[]) {
  Model *m=(Model*)c;
  size_t j;
  if (!m || m->phase==Terminated || (n && (!vr || !value))) return fmi2Error;
  for (j=0;j<n;j++)
    if (vr[j]>=N || writable[vr[j]]<(m->phase==Running?2:1) || !valid(value[j])) return fmi2Error;
  for (j=0;j<n;j++) m->v[vr[j]]=value[j];
  return fmi2OK;
}

/* RK4 with held inputs. Recompute the algebraic outputs at every stage,
   commit only a complete step, and shorten the last substep at the boundary. */
fmi2Status fmi2DoStep(fmi2Component c,fmi2Real at,fmi2Real dt,fmi2Boolean noRollback) {
  Model *m=(Model*)c;
  size_t i,j,s;
  double v[N],z[N],k[4][N]={{0}};
  if (!m || m->phase!=Running || !isfinite(at) || !isfinite(at+dt) || !(dt>0) ||
      dt/DT>10000 || dt>60 || fabs(at-m->t)>1e-8*(1+fabs(at))) return fmi2Error;
  memcpy(v,m->v,sizeof v);
  for (j=0;j<dt/DT-1e-10;j++) {
    double h=fmin(DT,dt-j*DT),t=at+j*DT;
    if (!evaluate(v,t,k[0])) return fmi2Error;
    for (s=1;s<4;s++) {
      double q=s==3?h:h/2;
      for (i=0;i<N;i++) z[i]=v[i]+q*k[s-1][i];
      if (!evaluate(z,t+q,k[s])) return fmi2Error;
    }
    for (i=0;i<N;i++) v[i]+=h*(k[0][i]+2*k[1][i]+2*k[2][i]+k[3][i])/6;
    if (!evaluate(v,t+h,NULL)) return fmi2Error;
  }
  memcpy(m->v,v,sizeof v);
  m->t=at+dt;
  return fmi2OK;
}
fmi2Status fmi2GetRealStatus(fmi2Component c,fmi2StatusKind kind,fmi2Real *value) {
  if (!c || !value || kind!=fmi2LastSuccessfulTime) return fmi2Discard;
  *value=((Model*)c)->t;
  return fmi2OK;
}
fmi2Status fmi2GetBooleanStatus(fmi2Component c,fmi2StatusKind kind,fmi2Boolean *value) {
  if (!c || !value || kind!=fmi2Terminated) return fmi2Discard;
  *value=((Model*)c)->phase==Terminated;
  return fmi2OK;
}

/* No non-real variables, asynchronous steps, serialization or derivatives. */
#define UNSUPPORTED(name,...) fmi2Status name(fmi2Component c,__VA_ARGS__) { return fmi2Error; }
${['Integer','Boolean','String'].map(type=>
 'UNSUPPORTED(fmi2Get'+type+',const fmi2ValueReference r[],size_t n,fmi2'+type+' v[])\n'+
 'UNSUPPORTED(fmi2Set'+type+',const fmi2ValueReference r[],size_t n,const fmi2'+type+' v[])').join('\n')}
UNSUPPORTED(fmi2GetFMUstate,fmi2FMUstate *s)
UNSUPPORTED(fmi2SetFMUstate,fmi2FMUstate s)
UNSUPPORTED(fmi2FreeFMUstate,fmi2FMUstate *s)
UNSUPPORTED(fmi2SerializedFMUstateSize,fmi2FMUstate s,size_t *n)
UNSUPPORTED(fmi2SerializeFMUstate,fmi2FMUstate s,fmi2Byte b[],size_t n)
UNSUPPORTED(fmi2DeSerializeFMUstate,const fmi2Byte b[],size_t n,fmi2FMUstate *s)
UNSUPPORTED(fmi2GetDirectionalDerivative,const fmi2ValueReference u[],size_t n,const fmi2ValueReference r[],size_t k,const fmi2Real x[],fmi2Real y[])
UNSUPPORTED(fmi2SetRealInputDerivatives,const fmi2ValueReference r[],size_t n,const fmi2Integer order[],const fmi2Real v[])
UNSUPPORTED(fmi2GetRealOutputDerivatives,const fmi2ValueReference r[],size_t n,const fmi2Integer order[],fmi2Real v[])
UNSUPPORTED(fmi2GetStatus,fmi2StatusKind kind,fmi2Status *v)
UNSUPPORTED(fmi2GetIntegerStatus,fmi2StatusKind kind,fmi2Integer *v)
UNSUPPORTED(fmi2GetStringStatus,fmi2StatusKind kind,fmi2String *v)
fmi2Status fmi2CancelStep(fmi2Component c) { return fmi2Error; }
`
}
