import {stTypes,fail,validName} from './st-parser.js'

const trigger={input:{CLK:'BOOL'},output:{Q:'BOOL'}}
const timer={input:{IN:'BOOL',PT:'TIME'},output:{Q:'BOOL',ET:'TIME'}}
const counter={input:{CU:'BOOL',R:'BOOL',PV:'INT'},output:{Q:'BOOL',CV:'INT'}}
const standards={TON:timer,TOF:timer,R_TRIG:trigger,F_TRIG:trigger,CTU:counter}
const standardUnits=Object.entries(standards).map(([name,schema])=>{
 const fields=Object.entries(schema).flatMap(([role,ports])=>Object.entries(ports).map(([key,type])=>({id:{word:key,key},role,type})))
 return [name,{fields,ports:new Map(fields.map(f=>[f.id.key,f])),builtin:name}]
})
const integer=type=>type==='INT'||type==='DINT'
const numeric=type=>integer(type)||type==='REAL'||type==='LREAL'
const compatible=(a,b)=>a===b||numeric(a)&&numeric(b)
export function scalar(value,type,token){
 if(type==='BOOL'){
  if(typeof value!=='boolean')fail(token,'Expected TRUE or FALSE for BOOL.')
 }else{
  if(!Number.isFinite(value))fail(token,'Expected a finite number for '+type+'.')
  if(type==='INT'&&(!Number.isInteger(value)||value< -32768||value>32767))fail(token,'INT out of range (−32768 to 32767).')
  if(type==='DINT'&&(!Number.isInteger(value)||value< -2147483648||value>2147483647))fail(token,'DINT out of range.')
  if(type==='TIME'&&(!Number.isInteger(value)||value<0||value>2147483647))fail(token,'TIME requires whole milliseconds (0 to 2147483647).')
  if(type==='REAL'){
   value=Math.fround(value)
   if(!Number.isFinite(value))fail(token,'REAL out of range.')
  }
 }
 return Object.is(value,-0)?0:value
}
export function readInputs(inputs,main){
 if(!inputs||typeof inputs!=='object'||Array.isArray(inputs)||Object.keys(inputs).length>64)fail(main.id,'Expected a JSON object with up to 64 inputs.')
 const source=new Map()
 for(const [name,value] of Object.entries(inputs)){
  const key=name.toUpperCase()
  if(!validName(name,!main.declared)||source.has(key))fail(main.id,'Invalid or duplicate input '+name+'.')
  const field=main.ports.get(key)
  if(main.declared&&field?.role!=='input')fail(field?.id||main.id,name+' is not a VAR_INPUT.')
  const type=field?.type||(typeof value==='boolean'?'BOOL':Number.isInteger(value)?'DINT':'LREAL')
  // A mapped digital signal may arrive as a bit (0/1). Only the explicit
  // BOOL input boundary accepts that encoding. Expressions remain typed.
  const datum=type==='BOOL'&&(value===0||value===1)?value===1:value
  const checked=scalar(datum,main.declared?type:(type==='BOOL'?'BOOL':'LREAL'),field?.id||main.id)
  source.set(key,{name,value:checked,type})
 }
 return source
}
function assignable(target,from,token,strict){
 if(!compatible(target,from)||strict&&integer(target)&&!integer(from))fail(token,'Cannot assign '+from+' to '+target+'.')
}
function checkBody(unit,ports){
 const strict=unit.declared
 function resolve(ref,write=false){
  const {id,member}=ref,field=ports.get(id.key)
  if(!field)fail(id,'Unknown variable '+id.word+'.')
  let port=field
  if(member){
   port=field.block?.ports.get(member.key)
   if(!port||!['input','output'].includes(port.role))fail(member,id.word+' has no public member '+member.word+'.')
   if(write&&port.role!=='input')fail(member,'Block outputs are read-only.')
  }else if(field.block)fail(id,'Select a member of '+id.word+'.')
  else if(strict&&write&&field.role==='input')fail(id,'VAR_INPUT '+id.word+' is read-only.')
  return port.type
 }
 function infer(e){
  const op=e.id.key
  if(e.kind==='literal')return e.type
  if(e.kind==='variable')return resolve(e)
  if(e.kind==='unary'){
   const t=infer(e.arg)
   if(op==='NOT'?t!=='BOOL':!numeric(t))fail(e.id,op==='NOT'?'NOT requires BOOL.':'Expected a numeric operand.')
   return t
  }
  if(e.kind==='call'){
   const types=e.args.map(infer)
   if(!types.every(numeric))fail(e.id,op+' requires numeric arguments.')
   return types.every(integer)?'DINT':'LREAL'
  }
  const a=infer(e.a),b=infer(e.b)
  if(['AND','OR','XOR'].includes(op)){
   if(a!=='BOOL'||b!=='BOOL')fail(e.id,op+' requires two BOOL values.')
   return 'BOOL'
  }
  if(!compatible(a,b))fail(e.id,'Incompatible operands '+a+' and '+b+'.')
  if(op==='='||op==='<>')return 'BOOL'
  if(a==='BOOL')fail(e.id,'Expected numeric operands.')
  if(['>','<','>=','<='].includes(op))return 'BOOL'
  if(a==='TIME'){
   if(op!=='+'&&op!=='-')fail(e.id,'Expected + or - for TIME arithmetic.')
   return 'TIME'
  }
  if(strict&&op==='MOD'&&!(integer(a)&&integer(b)))fail(e.id,'MOD requires integer operands.')
  e.truncate=strict&&op==='/'&&integer(a)&&integer(b)
  return integer(a)&&integer(b)&&(op!=='/'||strict)?'DINT':'LREAL'
 }
 function assign(ref,type){
  if(!strict&&!ref.member&&!ports.has(ref.id.key))ports.set(ref.id.key,{id:ref.id,type,role:'output'})
  assignable(resolve(ref,true),type,ref.member||ref.id,strict)
 }
 function call(s){
  const target=ports.get(s.id.key)?.block
  if(!target)fail(s.id,'Unknown function block instance '+s.id.word+'.')
  const seen=new Set()
  for(const arg of s.args){
   const key=arg.id.key,port=target.ports.get(key)
   if(!port||port.role!==(arg.output?'output':'input'))fail(arg.id,'Unknown '+(arg.output?'output':'input')+' '+arg.id.word+' on '+s.id.word+'.')
   if(seen.has(key))fail(arg.id,'Duplicate argument '+arg.id.word+'.')
   seen.add(key)
   if(arg.output)assign(arg.value,port.type)
   else assignable(port.type,infer(arg.value),arg.id,true)
  }
 }
 function statements(body){
  for(const s of body){
   if(s.kind==='set')assign(s.target,infer(s.value))
   else if(s.kind==='invoke')call(s)
   else{
    if(s.kind==='case'&&!integer(infer(s.value)))fail(s.value.id,'CASE requires an integer selector.')
    for(const arm of s.arms){
     if(arm.condition&&infer(arm.condition)!=='BOOL')fail(arm.condition.id,'IF requires a BOOL condition.')
     statements(arm.body)
    }
    statements(s.otherwise)
   }
  }
 }
 for(const field of unit.fields){
  if(!field.init)continue
  if(field.block)fail(field.id,'Block instances do not take scalar initializers.')
  const initial=field.init
  if(initial.kind!=='literal'&&(initial.kind!=='unary'||initial.arg.kind!=='literal'))fail(initial.id,'Use a literal initializer.')
  assignable(field.type,infer(initial),initial.id,true)
  const value=initial.kind==='literal'?initial.value:initial.id.key==='NOT'?!initial.arg.value:initial.arg.value*(initial.id.key==='-'?-1:1)
  field.start=scalar(value,field.type,initial.id)
 }
 statements(unit.body)
}

export function linkModule(module){
 const {main,blocks}=module
 const units=new Map(standardUnits)
 for(const block of blocks){
  if(units.has(block.id.key)||block.id.key===main.id.key)fail(block.id,'Duplicate program unit '+block.id.word+'.')
  units.set(block.id.key,block)
 }
 for(const unit of [main,...blocks]){
  unit.ports=new Map()
  for(const f of unit.fields){
   if(unit.ports.has(f.id.key))fail(f.id,'Duplicate declaration of '+f.id.word+'.')
   if(!stTypes.includes(f.type)){
    f.block=units.get(f.type)
    if(!f.block)fail(f.typeId,'Unknown type '+f.typeId.word+'.')
    if(f.role!=='local')fail(f.id,'Declare block instances in VAR.')
    f.role='block'
   }
   unit.ports.set(f.id.key,f)
  }
 }
 // Bound expanded storage even for many levels of distinct block types.
 const stack=new Set()
 function measure(unit){
  if(stack.has(unit))fail(unit.id,'Recursive function blocks are not supported.')
  if(unit.size)return unit.size
  stack.add(unit)
  const size={fields:unit.fields.length,instances:0,depth:0}
  for(const field of unit.fields)if(field.block){
   const sub=measure(field.block)
   size.fields+=sub.fields
   size.instances+=sub.instances+1
   size.depth=Math.max(size.depth,sub.depth+1)
   if(size.fields>2048||size.instances>128||size.depth>12)fail(field.id,'Block instance or memory limit exceeded.')
  }
  stack.delete(unit)
  unit.size=size
  return size
 }
 for(const unit of [main,...blocks]){
  measure(unit)
  if(unit.declared)checkBody(unit,unit.ports)
 }
 return module
}
// Statement lists predate explicit declarations. Their input types come from
// the current scan, and the first assignment still declares an output.
export function inferFragment(main,inputs){
 const ports=new Map([...inputs].map(([key,{name,type}])=>[key,{id:{key,word:name,line:1,column:1},type,role:'input'}]))
 checkBody(main,ports)
 return ports
}
export function symbolsOf(module,ports=module.main.ports){
 const plain=f=>({name:f.id.word,type:f.type,role:f.role})
 return [module.main,...module.blocks].flatMap(unit=>
  [...(unit===module.main?ports:unit.ports).values()].map(f=>({
   ...plain(f),scope:unit.id.word,line:f.id.line,column:f.id.column,
   ...(f.block?{members:f.block.fields.filter(m=>m.role==='input'||m.role==='output').map(plain)}:{})
  }))
 )
}
