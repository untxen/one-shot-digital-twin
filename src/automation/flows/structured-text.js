// Sandboxed ST. Compiling a unit only creates local syntax and symbol tables.
// A scan commits a new map of scalar values after every statement succeeds.
import {fail,parseModule} from './st-parser.js'
import {linkModule,inferFragment,readInputs,scalar,symbolsOf} from './st-types.js'
export {stTypes} from './st-parser.js'

export function parseST(code){
 return linkModule(parseModule(code))
}

export function lintST(code,inputs={}){
 let module,ports
 try{
  module=parseModule(code)
  linkModule(module)
  const source=readInputs(inputs,module.main)
  if(!module.main.declared)ports=inferFragment(module.main,source)
  return {diagnostics:[],symbols:symbolsOf(module,ports)}
 }catch(e){
  const {line=1,column=1,message}=e
  const ready=module&&[module.main,...module.blocks].every(x=>x.ports)
  return {diagnostics:[{line,column,message,severity:'error'}],symbols:ready?symbolsOf(module):[]}
 }
}

export function stBlockExample(en=true){
 const comment=en?'// Each feeder has an independent 300 ms delay.':'// Cada alimentador tiene su propio retardo de 300 ms.'
 const code=comment+'\n'+[
  'FUNCTION_BLOCK Feeder',
  'VAR_INPUT',
  '  request : BOOL;',
  'END_VAR',
  'VAR_OUTPUT',
  '  running : BOOL;',
  'END_VAR',
  'VAR',
  '  delay : TON;',
  'END_VAR',
  'delay(IN := request, PT := T#300ms);',
  'running := delay.Q;',
  'END_FUNCTION_BLOCK',
  '',
  'PROGRAM Conveyors',
  'VAR_INPUT',
  '  startA, startB : BOOL;',
  'END_VAR',
  'VAR_OUTPUT',
  '  motorA, motorB : BOOL;',
  'END_VAR',
  'VAR',
  '  first, second : Feeder;',
  'END_VAR',
  'first(request := startA);',
  'second(request := startB);',
  'motorA := first.running;',
  'motorB := second.running;',
  'END_PROGRAM'
 ].join('\n')
 return {code,inputs:{startA:true,startB:false}}
}

function binary(e,a,b){
 const op=e.id.key
 if((op==='/'||op==='MOD')&&b===0)fail(e.id,'Division by zero.')
 if(op==='MOD'&&(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)))fail(e.id,'MOD requires integers.')
 switch(op){
  case '+':return a+b
  case '-':return a-b
  case '*':return a*b
  case '/':return e.truncate?Math.trunc(a/b):a/b
  case 'MOD':return a%b
  case '<':return a<b
  case '>':return a>b
  case '<=':return a<=b
  case '>=':return a>=b
  case '=':return a===b
  case '<>':return a!==b
  case 'AND':return a&&b
  case 'OR':return a||b
  case 'XOR':return a!==b
 }
}
function expression(e,env,prefix,work){
 if(--work.operations<0)fail(e.id,'Expression evaluation limit reached.')
 const op=e.id.key
 if(e.kind==='literal')return e.value
 if(e.kind==='variable'){
  const key=prefix+op+(e.member?'.'+e.member.key:'')
  if(!env.has(key))fail(e.id,'Variable '+e.id.word+' has not been assigned.')
  return env.get(key)
 }
 const read=x=>expression(x,env,prefix,work)
 if(e.kind==='unary'){
  const v=read(e.arg)
  return op==='NOT'?!v:v*(op==='-'?-1:1)
 }
 if(e.kind==='binary'){
  const result=binary(e,read(e.a),read(e.b))
  if(typeof result!=='boolean'&&!Number.isFinite(result))fail(e.id,'Arithmetic overflow.')
  return result
 }
 const [a,b,c]=e.args.map(read)
 if(op==='ABS')return Math.abs(a)
 if(op==='MIN')return Math.min(a,b)
 if(op==='MAX')return Math.max(a,b)
 if(a>c)fail(e.id,'LIMIT minimum exceeds maximum.')
 return Math.max(a,Math.min(c,b))
}

// A timer receives at most one dt per scan, even if an instance is called
// twice. The first active scan contributes dt. No wall clock is consulted.
function standard(name,env,prefix,dt,cycle){
 const get=port=>env.get(prefix+port),set=(port,v)=>env.set(prefix+port,v)
 if(name==='TON'||name==='TOF'){
  const on=name==='TON',input=get('IN'),duration=get('PT')
  const step=get('#SCAN')===cycle?0:dt
  set('#SCAN',cycle)
  if(input!==on){
   set('ET',0);set('Q',input)
   set('#TIMING',!on)
  }else if(on||get('#TIMING')){
   const elapsed=Math.min(duration,get('ET')+step)
   set('ET',elapsed)
   set('Q',on?elapsed>=duration:elapsed<duration)
   if(!on&&elapsed===duration)set('#TIMING',false)
  }
  return
 }
 const clock=get(name==='CTU'?'CU':'CLK'),previous=get('#CLK')??false
 set('#CLK',clock)
 if(name==='CTU'){
  if(get('R'))set('CV',0)
  else if(clock&&!previous)set('CV',Math.min(32767,get('CV')+1))
  set('Q',get('CV')>=get('PV'))
 }else set('Q',name==='R_TRIG'?clock&&!previous:!clock&&previous)
}

function initial(main){
 const env=new Map()
 function init(unit,prefix){
  for(const field of unit.fields){
   const key=prefix+field.id.key
   if(field.block)init(field.block,key+'.')
   else env.set(key,field.start??(field.type==='BOOL'?false:0))
  }
 }
 init(main,'')
 return {env,cycle:0,timeMs:0,outputs:{},trace:[],ports:main.ports}
}

function evaluate(main,previous,inputs,dtMs){
 if(!Number.isInteger(dtMs)||dtMs<1||dtMs>60000)fail(main.id,'Scan time must be 1 to 60,000 whole milliseconds.')
 const source=readInputs(inputs,main)
 const ports=main.declared?main.ports:inferFragment(main,source)
 const env=main.declared?new Map(previous.env):new Map()
 for(const [key,input] of source)env.set(key,input.value)
 const cycle=previous.cycle+1,trace=[],assigned=new Map()
 // Bound expression work separately. A short sequence of calls can enter
 // the same long arithmetic expression many times within one scan.
 const work={operations:100000}
 let budget=20000
 function record(id,name,value){
  // Ring buffer bounds memory independently of calls per scan.
  trace.push({line:id.line,column:id.column,name,value})
  if(trace.length>=1024)trace.splice(0,512)
 }
 function execute(unit,prefix='',label=''){
  if(unit.builtin){standard(unit.builtin,env,prefix,dtMs,cycle);return}
  const value=e=>expression(e,env,prefix,work)
  function write(ref,v){
   const {id,member}=ref
   const dest=prefix+id.key+(member?'.'+member.key:'')
   const destName=label+id.word+(member?'.'+member.word:'')
   if(unit.declared){
    const field=unit.ports.get(id.key)
    v=scalar(v,member?field.block.ports.get(member.key).type:field.type,member||id)
   }else if(!assigned.has(id.key))assigned.set(id.key,id.word)
   env.set(dest,v)
   record(id,destName,v)
  }
  function invoke(s){
   const instance=unit.ports.get(s.id.key),target=instance.block
   const path=prefix+s.id.key+'.',title=label+instance.id.word+'.'
   // Evaluate all argument expressions before updating any instance pins.
   const args=[]
   for(const a of s.args)if(!a.output){
    const type=target.ports.get(a.id.key).type
    args.push([path+a.id.key,scalar(value(a.value),type,a.id)])
   }
   for(const [key,v] of args)env.set(key,v)
   execute(target,path,title)
   if(target.builtin)for(const port of target.fields)if(port.role==='output'){
    record(s.id,title+port.id.word,env.get(path+port.id.key))
   }
   for(const a of s.args)if(a.output)write(a.value,env.get(path+a.id.key))
  }
  function statements(body){
   for(const s of body){
    if(--budget<0)fail(s.id,'Execution limit of 20,000 statements per scan reached.')
    if(s.kind==='set')write(s.target,value(s.value))
    else if(s.kind==='invoke')invoke(s)
    else if(s.kind==='if')statements(s.arms.find(arm=>value(arm.condition))?.body||s.otherwise)
    else{
     const selector=value(s.value)
     statements(s.arms.find(arm=>arm.labels.some(([lo,hi])=>lo<=selector&&selector<=hi))?.body||s.otherwise)
    }
   }
  }
  statements(unit.body)
 }
 execute(main)
 if(main.declared){
  const role=main.fields.some(f=>f.role==='output')?'output':'local'
  for(const field of main.fields)if(field.role===role)assigned.set(field.id.key,field.id.word)
 }
 const outputs=Object.fromEntries([...assigned].map(([key,name])=>[name,env.get(key)]))
 return {env,ports,cycle,timeMs:previous.timeMs+dtMs,outputs,trace:trace.slice(-512)}
}

export function createST(code){
 const {main}=parseST(code)
 let state=initial(main)
 function read(){
  const {cycle,timeMs,outputs,trace,env,ports}=state,values={}
  function collect(fields,prefix,label){
   for(const field of fields){
    const key=prefix+field.id.key,name=label+field.id.word
    if(field.block)collect(field.block.fields,key+'.',name+'.')
    else if(env.has(key))values[name]=env.get(key)
   }
  }
  collect(ports.values(),'','')
  return {cycle,timeMs,outputs:{...outputs},values,trace:trace.map(item=>({...item}))}
 }
 return {
  scan(inputs={},dtMs=100){
   state=evaluate(main,state,inputs,dtMs)
   return {...state.outputs}
  },
  read,
  reset(){state=initial(main)}
 }
}

export function runST(code,inputs={},dtMs=100){
 return createST(code).scan(inputs,dtMs)
}
